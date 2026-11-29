import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { boardIndustry, boardsInIndustries } from "@/lib/jobs/industries"
import { rerankWithClaude, type RerankCandidate, type RerankUsage } from "@/lib/jobs/rerank"
import { classifyTitle, familiesForHeadline, roleFamilies } from "@/lib/jobs/roles"
import {
  fitsLocation,
  isRemote,
  levelFromTitle,
  levelIndex,
  salaryFromText,
  titleStems,
  type JobLevel,
} from "@/lib/jobs/signals"
import { boardKey, jobBoards, type JobBoard } from "@/lib/jobs/sources"
import { sourceLabels } from "@/lib/jobs/types"
import {
  companyBoards,
  findCompany,
  formatSalary,
  industryLabel,
  levelLabel,
  workplaceOptions,
  type JobMatch,
  type JobMatchResult,
  type OnboardingAnswers,
  type SalaryRange,
} from "@/lib/onboarding"

/** Jobs to leave out: by posting id, or by "company|title" for tracker entries added by hand */
export type MatchExclusions = { jobIds: Set<string>; roles: Set<string> }

export function roleKey(company: string, title: string) {
  return `${company.trim().toLowerCase()}|${title.trim().toLowerCase()}`
}

/** What matching needs from onboarding, with the salary already resolved */
export type MatchProfile = Pick<OnboardingAnswers, "role" | "industries" | "companies"> & { salary: SalaryRange }

const lookbackDays = 30
const minScore = 70
const maxShown = 8
/** How many candidates get their full text read (for pay) */
const detailLimit = 120
/** How many candidates Claude scores */
const rerankLimit = 30

type JobRow = {
  id: string
  source: JobBoard["source"]
  board: string
  company: string
  company_domain: string | null
  title: string
  location: string | null
  is_remote: boolean
  url: string
  posted_at: string | null
  first_seen_at: string
  last_seen_at: string
}

type Candidate = JobRow & {
  level: JobLevel | null
  industry: ReturnType<typeof boardIndustry>
  isTargetCompany: boolean
  postedDaysAgo: number | null
  salary: { min: number; max: number } | null
  description: string
  rules: { score: number; reasons: string[]; concerns: string[]; titleFits: boolean }
}

function daysSince(iso: string | null) {
  if (!iso) return null
  const ms = Date.now() - new Date(iso).getTime()
  return Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 86_400_000)) : null
}

/** The title we search for: the target role when changing direction, else their current title */
function searchTitle(profile: MatchProfile) {
  const target = profile.role.targetRole.trim()
  return profile.role.direction === "change" && target ? target : profile.role.title.trim()
}

function overlaps(salary: { min: number; max: number }, want: SalaryRange) {
  return salary.max >= want.min && salary.min <= want.max
}

/**
 * The words that name the role, without the team: "Staff Visual Designer, Product Creative" →
 * visual, design. Falls back to the whole title when the first part is too short ("Principal, Product Manager").
 */
function roleStems(title: string) {
  const main = titleStems(title.split(/,|\(| - | – | \| /)[0])
  return main.length >= 2 ? main : titleStems(title)
}

/** Words that name a different craft than the one asked for (as title stems) */
const craftStems = new Set([
  // Design neighbours
  "creative", "visual", "brand", "content", "graphic", "motion", "marketing", "illustrat", "copywrit", "writ", "writing", "research", "researcher",
  // Engineering specialties
  "security", "data", "machine", "ml", "qa", "test",
])

/** "Senior Product Designer" → "Product Designer"; "senior ux designer" → "ux designer" (case kept as typed) */
function withoutLevel(title: string) {
  const plain = title
    .replace(/\b(senior|sr\.?|junior|jr\.?|lead|staff|principal|associate|entry[- ]level|i{1,3}|iv)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
  return plain || title.trim()
}

/** The words a family's job titles always contain (as title stems): "designer" → "design" */
const familyCores: Record<string, string[]> = {
  "product-design": ["design"],
  "design-engineering": ["engine", "technologist"],
  "product-management": ["manag", "owner"],
  "software-engineering": ["engine", "develop"],
}

/** What a job title has to match: the family's core word, or the specific craft they named */
type TitleTarget = { stems: string[]; cores: string[]; label: string }

function titleTarget(title: string, family: { id: string; label: string }): TitleTarget {
  const stems = titleStems(title)
  // "UX Researcher" or "Visual Designer" asks for that craft specifically, not design in general
  const crafts = stems.filter((stem) => craftStems.has(stem))
  return { stems, cores: crafts.length > 0 ? crafts : (familyCores[family.id] ?? stems.slice(-1)), label: family.label }
}

/** Simple, explainable scoring: used to pick what Claude sees, and on its own if Claude is unavailable */
function scoreByRules(candidate: Omit<Candidate, "rules">, profile: MatchProfile, target: TitleTarget) {
  const wanted = target.stems
  const reasons: string[] = []
  const concerns: string[] = []
  let score = 35

  if (candidate.isTargetCompany) {
    score += 30
    reasons.push(`At ${candidate.company}, one of your target companies`)
  } else if (candidate.industry && profile.industries.includes(candidate.industry)) {
    score += 15
    reasons.push(`${industryLabel(candidate.industry)} company, one of your industries`)
  }

  const stems = new Set(roleStems(candidate.title))
  const shared = wanted.filter((stem) => stems.has(stem)).length
  // Jobs are already limited to the right family, so the family's core word is what must match:
  // "UX Design Specialist" and "UX Designer" both fit "Product Designer" (all "design").
  // A neighbouring craft ("Product Creative Designer", "Visual Designer") isn't the same role.
  const otherCraft = [...stems].some((stem) => craftStems.has(stem) && !wanted.includes(stem))
  const titleFits = target.cores.some((core) => stems.has(core)) && !otherCraft
  const changing = profile.role.direction === "change" && profile.role.targetRole.trim().length > 0
  if (titleFits) {
    // Every word of their title present ("UX Designer" → "Senior UX Designer") ranks a little higher
    const exact = shared === wanted.length
    score += exact ? 20 : 15
    reasons.push(
      changing
        ? `Your ${profile.role.title.trim()} background carries over to ${profile.role.targetRole.trim()} work`
        : exact
          ? `A ${withoutLevel(profile.role.title)} role, close to what you do today`
          : `A ${target.label.charAt(0).toLowerCase() + target.label.slice(1)} role, close to what you do today`,
    )
  } else if (shared > 0) {
    score += 10
  }

  const userLevel = profile.role.level
  if (candidate.level && userLevel && candidate.level === userLevel) {
    score += 10
    reasons.push(`${levelLabel(userLevel)} level, in line with your experience`)
  } else {
    // Already within their level range (the hard filter), just not an exact match or not stated
    score += 5
  }

  const age = candidate.postedDaysAgo
  if (age !== null) score += age <= 7 ? 5 : age <= 14 ? 3 : 0

  if (candidate.salary) {
    if (overlaps(candidate.salary, profile.salary)) {
      score += 5
      reasons.push(`Listed pay ${formatSalary(candidate.salary.min, { compact: true })}–${formatSalary(candidate.salary.max, { compact: true })} fits your range`)
    } else if (!profile.salary.flexible) {
      concerns.push("Listed pay is outside your range")
    }
  } else {
    concerns.push("Pay range not listed")
  }

  return { score: Math.min(100, score), reasons: reasons.slice(0, 3), concerns, titleFits }
}

function describeProfile(profile: MatchProfile, unlisted: string[]) {
  const { role } = profile
  const workplace = workplaceOptions.find((option) => option.id === role.workplace)?.label ?? "Anywhere in the US"
  const companies = profile.companies.map((id) => findCompany(id)?.name).filter(Boolean)
  return [
    `Current role: ${role.title.trim()}${role.yearsExperience !== null ? `, ${role.yearsExperience} years of experience` : ""}, ${levelLabel(role.level) || "unknown"} level.`,
    role.direction === "change"
      ? `Changing direction: aiming for ${role.targetRole.trim()} roles, where their ${role.title.trim()} experience should transfer.`
      : "Growing in their current path (same craft, same or next level).",
    `Industries they picked: ${profile.industries.map(industryLabel).join(", ") || "none"}.`,
    `Target companies: ${companies.join(", ") || "none"}${unlisted.length ? ` (no public job board for ${unlisted.join(", ")})` : ""}.`,
    `Salary target: ${formatSalary(profile.salary.min)}–${formatSalary(profile.salary.max)} a year${profile.salary.flexible ? ", but flexible for the right role" : ""}.`,
    `Location: ${role.workplace === "near" ? `near ${role.city.trim()} (remote is fine too)` : workplace}.`,
  ].join("\n")
}

function toJobMatch(candidate: Candidate, scored: { score: number; matchReasons: string[]; concerns: string[] }): JobMatch {
  return {
    id: candidate.id,
    title: candidate.title,
    company: { name: candidate.company, domain: candidate.company_domain ?? "", industry: candidate.industry },
    location: candidate.location ?? (candidate.is_remote ? "Remote" : "Location not listed"),
    salaryMin: candidate.salary?.min ?? null,
    salaryMax: candidate.salary?.max ?? null,
    source: sourceLabels[candidate.source] ?? candidate.source,
    postedDaysAgo: candidate.postedDaysAgo,
    url: candidate.url,
    isTargetCompany: candidate.isTargetCompany,
    score: scored.score,
    matchReasons: scored.matchReasons,
    concerns: scored.concerns,
  }
}

/**
 * Real job matches from companies' public job boards (Greenhouse, Lever, Ashby), synced daily
 * into the `jobs` table. Hard rules filter first; then Claude (or simple rules, if Claude is
 * unavailable) scores what's left. Only strong matches (70+) come back, never padding.
 *
 * Onboarding uses the defaults (Claude, best 8). Matches lists every strong match by the rules,
 * so it stays instant and free on each visit.
 */
export async function getJobMatches(
  supabase: SupabaseClient,
  profile: MatchProfile,
  options: { useClaude?: boolean; limit?: number; exclude?: MatchExclusions } = {},
): Promise<JobMatchResult & { usage?: RerankUsage }> {
  const { useClaude = true, limit = maxShown, exclude } = options
  const startedAt = Date.now()
  const title = searchTitle(profile)
  const family = classifyTitle(title) ?? familiesForHeadline(title)[0] ?? roleFamilies[0]

  // Which companies to search: their target companies, plus every company in their industries
  const targetKeys = new Set(profile.companies.map((id) => companyBoards[id]).filter(Boolean))
  const unlistedCompanies = profile.companies
    .filter((id) => !companyBoards[id])
    .flatMap((id) => findCompany(id)?.name ?? [])
  const boards = new Map<string, JobBoard>()
  for (const board of jobBoards) if (targetKeys.has(boardKey(board))) boards.set(boardKey(board), board)
  for (const board of boardsInIndustries(profile.industries)) boards.set(boardKey(board), board)

  const empty: JobMatchResult = { matches: [], rankedWith: "rules", updatedAt: null, unlistedCompanies, companiesSearched: boards.size }
  if (boards.size === 0) return empty

  const cutoff = new Date(Date.now() - lookbackDays * 86_400_000).toISOString()
  const { data, error } = await supabase
    .from("jobs")
    .select("id, source, board, company, company_domain, title, location, is_remote, url, posted_at, first_seen_at, last_seen_at")
    .eq("is_active", true)
    .eq("role_family", family.id)
    .in("board", [...new Set([...boards.values()].map((board) => board.board))])
    .or(`posted_at.gte.${cutoff},and(posted_at.is.null,first_seen_at.gte.${cutoff})`)
    .order("posted_at", { ascending: false, nullsFirst: false })
    .limit(2000)
  if (error) throw new Error(`Couldn't load jobs: ${error.message}`)

  const rows = ((data ?? []) as JobRow[]).filter((row) => boards.has(`${row.source}:${row.board}`))
  const updatedAt = rows.reduce<string | null>((latest, row) => (!latest || row.last_seen_at > latest ? row.last_seen_at : latest), null)

  // Hard filters: level (same or one up; one down too when changing direction), location, duplicates
  const userLevel = levelIndex(profile.role.level ?? "senior")
  const changing = profile.role.direction === "change"
  const target = titleTarget(title, family)
  const seen = new Set<string>()
  const filtered: Omit<Candidate, "rules" | "salary" | "description">[] = []

  for (const row of rows) {
    // Already in their tracker, or marked "Not interested": not shown again
    if (exclude && (exclude.jobIds.has(row.id) || exclude.roles.has(roleKey(row.company, row.title)))) continue
    const level = levelFromTitle(row.title)
    if (level === null) {
      // Titles without a level ("Product Designer") suit entry to senior people
      if (userLevel > levelIndex("senior")) continue
    } else {
      const diff = levelIndex(level) - userLevel
      if (!(diff === 0 || diff === 1 || (changing && diff === -1))) continue
    }
    if (!fitsLocation(row.location, row.is_remote, profile.role.workplace, profile.role.city)) continue

    // The same role posted in several cities (or on two boards) shows once: the newest copy
    const key = [row.company.toLowerCase(), row.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()].join("|")
    if (seen.has(key)) continue
    seen.add(key)

    filtered.push({
      ...row,
      level,
      industry: boardIndustry(boards.get(`${row.source}:${row.board}`)!),
      isTargetCompany: targetKeys.has(`${row.source}:${row.board}`),
      postedDaysAgo: daysSince(row.posted_at ?? row.first_seen_at),
    })
  }

  // Read the full text of the most promising ones, for pay and for Claude
  const roughlyRanked = filtered
    .map((candidate) => ({ candidate, rough: scoreByRules({ ...candidate, salary: null, description: "" }, profile, target).score }))
    .sort((a, b) => b.rough - a.rough)
    .slice(0, detailLimit)
    .map(({ candidate }) => candidate)

  const descriptions = new Map<string, string>()
  for (let index = 0; index < roughlyRanked.length; index += 60) {
    const ids = roughlyRanked.slice(index, index + 60).map((candidate) => candidate.id)
    const { data: detail, error: detailError } = await supabase.from("jobs").select("id, description").in("id", ids)
    if (detailError) throw new Error(`Couldn't load job details: ${detailError.message}`)
    for (const row of (detail ?? []) as { id: string; description: string }[]) descriptions.set(row.id, row.description)
  }

  const candidates: Candidate[] = []
  for (const candidate of roughlyRanked) {
    const description = descriptions.get(candidate.id) ?? ""
    const salary = salaryFromText(description)
    // Pay only rules a job out when the posting states it and they aren't flexible
    if (salary && !profile.salary.flexible && !overlaps(salary, profile.salary)) continue
    const withText = { ...candidate, salary, description }
    candidates.push({ ...withText, rules: scoreByRules(withText, profile, target) })
  }
  candidates.sort((a, b) => b.rules.score - a.rules.score)
  const shortlist = candidates.slice(0, rerankLimit)

  // Claude scores the shortlist; if it can't (or isn't asked to), the rules' scores stand
  const reranked = !useClaude ? null : await rerankWithClaude(
    describeProfile(profile, unlistedCompanies),
    shortlist.map(
      (candidate): RerankCandidate => ({
        id: candidate.id,
        company: candidate.company,
        industry: candidate.industry ? industryLabel(candidate.industry) : null,
        title: candidate.title,
        level: candidate.level ?? "not stated",
        location: candidate.location ?? "not listed",
        remote: isRemote(candidate.location, candidate.is_remote),
        pay: candidate.salary
          ? `${formatSalary(candidate.salary.min)}–${formatSalary(candidate.salary.max)} a year (stated in posting)`
          : "not listed",
        postedDaysAgo: candidate.postedDaysAgo,
        isTargetCompany: candidate.isTargetCompany,
        excerpt: candidate.description.replace(/\s+/g, " ").slice(0, 700),
      }),
    ),
  )

  let matches: JobMatch[]
  if (reranked) {
    const byId = new Map(shortlist.map((candidate) => [candidate.id, candidate]))
    matches = reranked.results
      .filter((result) => result.score >= minScore && byId.has(result.id))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((result) => toJobMatch(byId.get(result.id)!, result))
  } else {
    // Without Claude to judge nearby crafts (e.g. visual vs. product design), the title must clearly fit
    matches = candidates
      .filter((candidate) => candidate.rules.titleFits && candidate.rules.score >= minScore)
      .slice(0, limit)
      .map((candidate) =>
        toJobMatch(candidate, { score: candidate.rules.score, matchReasons: candidate.rules.reasons, concerns: candidate.rules.concerns }),
      )
  }

  // One line per refresh, so the cost per user is visible in the logs
  console.info(
    "[job-matches]",
    JSON.stringify({
      family: family.id,
      companiesSearched: boards.size,
      postings: rows.length,
      afterFilters: filtered.length,
      sentToClaude: reranked ? shortlist.length : 0,
      shown: matches.length,
      rankedWith: reranked ? "claude" : "rules",
      inputTokens: reranked?.usage.inputTokens ?? 0,
      outputTokens: reranked?.usage.outputTokens ?? 0,
      costUsd: Number((reranked?.usage.costUsd ?? 0).toFixed(5)),
      ms: Date.now() - startedAt,
    }),
  )

  return {
    matches,
    rankedWith: reranked ? "claude" : "rules",
    updatedAt,
    unlistedCompanies,
    companiesSearched: boards.size,
    usage: reranked?.usage,
  }
}
