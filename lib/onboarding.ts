// Onboarding: the four questions, the answers they produce, and the mock data
// (companies, salary market, job matches) the steps show for now.
// Swap the mock lists for real data later; the step components only use the helpers below.

import { companyLogoUrl } from "@/lib/jobs/sources"

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------
export const onboardingSteps = [
  { id: "role", label: "Your role", summary: "What you do today and where you want to grow", href: "/onboarding/role" },
  { id: "industries", label: "Industries", summary: "The spaces you want to work in", href: "/onboarding/industries" },
  { id: "companies", label: "Companies", summary: "Teams you'd be excited to join", href: "/onboarding/companies" },
  { id: "salary", label: "Salary range", summary: "A range we'll suggest from the market", href: "/onboarding/salary" },
  { id: "matches", label: "Job matches", summary: "Save openings to start your tracker", href: "/onboarding/matches" },
] as const

export type OnboardingStepId = (typeof onboardingSteps)[number]["id"]

// ---------------------------------------------------------------------------
// Role
// ---------------------------------------------------------------------------
export const careerLevels = [
  { id: "entry", label: "Entry" },
  { id: "mid", label: "Mid" },
  { id: "senior", label: "Senior" },
  { id: "lead", label: "Lead / Staff" },
  { id: "manager", label: "Manager" },
] as const

export type CareerLevel = (typeof careerLevels)[number]["id"]
export const careerLevelIds = careerLevels.map((level) => level.id) as [CareerLevel, ...CareerLevel[]]

export type CareerDirection = "grow" | "change"

/** Common next roles for someone leaving product design */
export const directionSuggestions = ["Product Manager", "UX Researcher", "Design Engineer", "Design Ops"]

export type RoleAnswers = {
  title: string
  yearsExperience: number | null
  level: CareerLevel | null
  direction: CareerDirection
  /** Only used when changing direction */
  targetRole: string
}

// ---------------------------------------------------------------------------
// Answers: one shared object for the whole flow, saved when the user finishes
// ---------------------------------------------------------------------------
export type SalaryRange = { min: number; max: number; flexible: boolean }

export type OnboardingAnswers = {
  role: RoleAnswers
  industries: IndustryId[]
  /** Company ids from `onboardingCompanies` */
  companies: string[]
  /** Null until the user adjusts it; until then the market suggestion for their level is used */
  salary: SalaryRange | null
  /** Job ids from `onboardingJobs` the user favorited */
  savedJobIds: string[]
}

// ---------------------------------------------------------------------------
// Industries
// ---------------------------------------------------------------------------
export const industries = [
  { id: "fintech", label: "Fintech", description: "Payments, banking & investing" },
  { id: "healthcare", label: "Healthcare", description: "Better care, healthier lives" },
  { id: "technology", label: "Technology", description: "Software, AI & infrastructure" },
  { id: "climate", label: "Climate & energy", description: "A more sustainable future" },
  { id: "ecommerce", label: "E-commerce", description: "Retail & digital marketplaces" },
  { id: "media", label: "Media & entertainment", description: "Content, music & experiences" },
  { id: "education", label: "Education", description: "Learning & skill development" },
  { id: "professional-services", label: "Professional services", description: "Consulting & expert advice" },
] as const

export type IndustryId = (typeof industries)[number]["id"]

export const industryIds = industries.map((industry) => industry.id) as [IndustryId, ...IndustryId[]]

export function industryLabel(id: IndustryId) {
  return industries.find((industry) => industry.id === id)?.label ?? id
}

/** "Fintech and Healthcare", "Fintech, Healthcare and Education" */
export function joinLabels(labels: string[]) {
  if (labels.length <= 1) return labels[0] ?? ""
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`
}

// ---------------------------------------------------------------------------
// Companies (mock)
// ---------------------------------------------------------------------------
export type OnboardingCompany = {
  id: string
  name: string
  domain: string
  industry: IndustryId
  /** Shown after the industry, e.g. "Fintech · Payments" */
  focus: string
}

const company = (id: string, name: string, domain: string, industry: IndustryId, focus: string): OnboardingCompany => ({
  id,
  name,
  domain,
  industry,
  focus,
})

export const onboardingCompanies: OnboardingCompany[] = [
  company("stripe", "Stripe", "stripe.com", "fintech", "Payments"),
  company("jpmorgan", "JPMorgan Chase", "jpmorganchase.com", "fintech", "Banking"),
  company("chime", "Chime", "chime.com", "fintech", "Consumer banking"),
  company("robinhood", "Robinhood", "robinhood.com", "fintech", "Investing"),
  company("plaid", "Plaid", "plaid.com", "fintech", "Financial data"),
  company("oscar", "Oscar Health", "hioscar.com", "healthcare", "Health insurance"),
  company("unitedhealth", "UnitedHealth Group", "unitedhealthgroup.com", "healthcare", "Health services"),
  company("included-health", "Included Health", "includedhealth.com", "healthcare", "Virtual care"),
  company("headspace", "Headspace", "headspace.com", "healthcare", "Mental health"),
  company("figma", "Figma", "figma.com", "technology", "Design tools"),
  company("notion", "Notion", "notion.so", "technology", "Productivity"),
  company("linear", "Linear", "linear.app", "technology", "Developer tools"),
  company("vercel", "Vercel", "vercel.com", "technology", "Cloud platform"),
  company("watershed", "Watershed", "watershed.com", "climate", "Carbon accounting"),
  company("arcadia", "Arcadia", "arcadia.com", "climate", "Clean energy"),
  company("rivian", "Rivian", "rivian.com", "climate", "Electric vehicles"),
  company("octopus", "Octopus Energy", "octopusenergy.com", "climate", "Energy supply"),
  company("shopify", "Shopify", "shopify.com", "ecommerce", "Commerce platform"),
  company("etsy", "Etsy", "etsy.com", "ecommerce", "Marketplace"),
  company("instacart", "Instacart", "instacart.com", "ecommerce", "Grocery delivery"),
  company("faire", "Faire", "faire.com", "ecommerce", "Wholesale"),
  company("spotify", "Spotify", "spotify.com", "media", "Music & audio"),
  company("netflix", "Netflix", "netflix.com", "media", "Streaming"),
  company("nytimes", "The New York Times", "nytimes.com", "media", "News"),
  company("duolingo", "Duolingo", "duolingo.com", "education", "Language learning"),
  company("coursera", "Coursera", "coursera.org", "education", "Online courses"),
  company("khan-academy", "Khan Academy", "khanacademy.org", "education", "Nonprofit learning"),
  company("quizlet", "Quizlet", "quizlet.com", "education", "Study tools"),
  company("ideo", "IDEO", "ideo.com", "professional-services", "Design consultancy"),
  company("mckinsey", "McKinsey & Company", "mckinsey.com", "professional-services", "Management consulting"),
  company("accenture", "Accenture Song", "accenture.com", "professional-services", "Digital agency"),
]

export function findCompany(id: string) {
  return onboardingCompanies.find((item) => item.id === id)
}

export function companyLogo(item: OnboardingCompany) {
  return companyLogoUrl(item.domain)
}

/** Companies in the chosen industries, in the order the industries were picked */
export function suggestedCompanies(industryIdsPicked: IndustryId[]) {
  return industryIdsPicked.flatMap((id) => onboardingCompanies.filter((item) => item.industry === id))
}

// ---------------------------------------------------------------------------
// Salary market (mock)
// ---------------------------------------------------------------------------
const salaryStep = 5_000

/** Mock market numbers per level: median and the range we suggest */
const marketByLevel: Record<CareerLevel, { median: number; min: number; max: number }> = {
  entry: { median: 86_000, min: 75_000, max: 95_000 },
  mid: { median: 118_000, min: 105_000, max: 130_000 },
  senior: { median: 146_000, min: 130_000, max: 160_000 },
  lead: { median: 176_000, min: 160_000, max: 195_000 },
  manager: { median: 182_000, min: 165_000, max: 200_000 },
}

export type SalaryMarket = {
  median: number
  suggested: SalaryRange
  bounds: { min: number; max: number; step: number }
  /** Relative number of postings in each $5k bucket, shaped like a typical market */
  histogram: { bucketStart: number; weight: number }[]
}

export function salaryMarket(level: CareerLevel | null): SalaryMarket {
  const { median, min, max } = marketByLevel[level ?? "senior"]
  // A $120k-wide window around the median, e.g. $90k–$210k for senior roles
  const boundsMin = Math.floor((median - 56_000) / salaryStep) * salaryStep
  const bounds = { min: boundsMin, max: boundsMin + 120_000, step: salaryStep }
  const histogram = Array.from({ length: (bounds.max - bounds.min) / salaryStep + 1 }, (_, index) => {
    const bucketStart = bounds.min + index * salaryStep
    const spread = 22_000
    const weight = Math.exp(-((bucketStart + salaryStep / 2 - median) ** 2) / (2 * spread ** 2))
    return { bucketStart, weight: Math.max(0.06, Math.round(weight * 100) / 100) }
  })
  return { median, suggested: { min, max, flexible: false }, bounds, histogram }
}

/** The salary range in effect: the user's own, or the suggestion for their level */
export function effectiveSalary(answers: Pick<OnboardingAnswers, "salary" | "role">): SalaryRange {
  return answers.salary ?? salaryMarket(answers.role.level).suggested
}

export function levelLabel(level: CareerLevel | null) {
  return careerLevels.find((item) => item.id === level)?.label ?? ""
}

export function formatSalary(value: number, { compact = false } = {}) {
  if (compact) return `$${Math.round(value / 1000)}k`
  return `$${Math.round(value).toLocaleString("en-US")}`
}

export function formatSalaryRange(min: number, max: number) {
  return `${formatSalary(min, { compact: true })} – ${formatSalary(max, { compact: true })}`
}

// ---------------------------------------------------------------------------
// Job matches (mock)
// ---------------------------------------------------------------------------
export type JobSource = "LinkedIn" | "Indeed" | "Wellfound"

export type OnboardingJob = {
  id: string
  companyId: string
  title: string
  location: string
  salaryMin: number
  salaryMax: number
  source: JobSource
  postedDaysAgo: number
}

const job = (
  id: string,
  companyId: string,
  title: string,
  location: string,
  salaryMin: number,
  salaryMax: number,
  source: JobSource,
  postedDaysAgo: number,
): OnboardingJob => ({ id, companyId, title, location, salaryMin, salaryMax, source, postedDaysAgo })

export const onboardingJobs: OnboardingJob[] = [
  job("stripe-payments", "stripe", "Product Designer, Payments", "Remote (US)", 130_000, 150_000, "LinkedIn", 2),
  job("stripe-dashboard", "stripe", "Senior Product Designer, Dashboard", "San Francisco · Hybrid", 165_000, 195_000, "Wellfound", 6),
  job("jpmorgan-ux", "jpmorgan", "Senior UX Designer", "New York · Hybrid", 125_000, 145_000, "Indeed", 1),
  job("chime-lending", "chime", "UX Designer, Lending", "Remote (US)", 110_000, 135_000, "Indeed", 5),
  job("robinhood-investing", "robinhood", "Product Designer, Investing", "Menlo Park · Hybrid", 140_000, 160_000, "Wellfound", 4),
  job("plaid-link", "plaid", "Product Designer, Link", "Remote (US)", 135_000, 165_000, "LinkedIn", 9),
  job("oscar-member", "oscar", "Product Designer, Member Experience", "Remote (US)", 115_000, 140_000, "LinkedIn", 3),
  job("unitedhealth-ux", "unitedhealth", "UX Designer, Consumer Digital", "Remote (US)", 100_000, 128_000, "Indeed", 8),
  job("included-care", "included-health", "Product Designer, Care Navigation", "Remote (US)", 120_000, 145_000, "Wellfound", 7),
  job("headspace-content", "headspace", "Senior Product Designer, Content", "Remote (US)", 145_000, 170_000, "LinkedIn", 10),
  job("figma-editor", "figma", "Product Designer, Editor", "San Francisco · Hybrid", 160_000, 200_000, "LinkedIn", 3),
  job("notion-growth", "notion", "Product Designer, Growth", "New York · Hybrid", 150_000, 185_000, "Wellfound", 2),
  job("linear-product", "linear", "Product Designer", "Remote (US)", 155_000, 190_000, "Wellfound", 12),
  job("vercel-dashboard", "vercel", "Product Designer, Dashboard", "Remote (US)", 140_000, 175_000, "LinkedIn", 4),
  job("watershed-platform", "watershed", "Product Designer, Platform", "San Francisco · Hybrid", 140_000, 170_000, "Wellfound", 6),
  job("arcadia-consumer", "arcadia", "Product Designer, Consumer", "Remote (US)", 115_000, 140_000, "LinkedIn", 3),
  job("rivian-digital", "rivian", "UX Designer, Digital Experience", "Palo Alto · On-site", 125_000, 150_000, "Indeed", 5),
  job("octopus-app", "octopus", "Product Designer, Customer App", "Remote (US)", 105_000, 130_000, "LinkedIn", 11),
  job("shopify-checkout", "shopify", "Senior Product Designer, Checkout", "Remote (US)", 150_000, 180_000, "LinkedIn", 2),
  job("etsy-buyer", "etsy", "Product Designer, Buyer Experience", "Brooklyn · Hybrid", 125_000, 150_000, "Indeed", 4),
  job("instacart-shopper", "instacart", "Product Designer, Shopper", "Remote (US)", 135_000, 160_000, "Wellfound", 7),
  job("faire-retailer", "faire", "Product Designer, Retailer", "San Francisco · Hybrid", 140_000, 165_000, "Wellfound", 9),
  job("spotify-listening", "spotify", "Product Designer, Listening Experience", "New York · Hybrid", 135_000, 165_000, "LinkedIn", 3),
  job("netflix-ux", "netflix", "UX Designer, Member Experience", "Los Gatos · Hybrid", 170_000, 210_000, "LinkedIn", 6),
  job("nytimes-games", "nytimes", "Product Designer, Games", "New York · Hybrid", 120_000, 145_000, "Indeed", 8),
  job("duolingo-learning", "duolingo", "Product Designer, Learning", "Pittsburgh · Hybrid", 125_000, 155_000, "Wellfound", 5),
  job("coursera-learner", "coursera", "Product Designer, Learner Experience", "Remote (US)", 120_000, 145_000, "LinkedIn", 6),
  job("khan-tutor", "khan-academy", "Product Designer, AI Tutor", "Remote (US)", 110_000, 135_000, "Indeed", 4),
  job("quizlet-study", "quizlet", "Product Designer, Study Tools", "San Francisco · Hybrid", 125_000, 150_000, "Wellfound", 10),
  job("ideo-interaction", "ideo", "Interaction Designer", "San Francisco · Hybrid", 115_000, 140_000, "LinkedIn", 7),
  job("mckinsey-digital", "mckinsey", "Product Designer, Digital", "New York · Hybrid", 130_000, 160_000, "Indeed", 3),
  job("accenture-ux", "accenture", "Senior UX Designer", "Chicago · Hybrid", 120_000, 145_000, "Indeed", 5),
]

export function findJob(id: string) {
  return onboardingJobs.find((item) => item.id === id)
}

export type JobMatch = OnboardingJob & {
  company: OnboardingCompany
  isTargetCompany: boolean
}

/**
 * Jobs at the user's chosen companies or in their industries. Unless they're flexible on
 * salary, a job's range has to overlap theirs. Chosen companies come first, then newest.
 */
export function matchJobs(answers: Pick<OnboardingAnswers, "industries" | "companies" | "salary" | "role">): JobMatch[] {
  const chosen = new Set(answers.companies)
  const chosenIndustries = new Set(answers.industries)
  const salary = effectiveSalary(answers)

  return onboardingJobs
    .flatMap((item) => {
      const itemCompany = findCompany(item.companyId)
      if (!itemCompany) return []
      const isTargetCompany = chosen.has(itemCompany.id)
      if (!isTargetCompany && !chosenIndustries.has(itemCompany.industry)) return []
      const overlaps = item.salaryMax >= salary.min && item.salaryMin <= salary.max
      if (!salary.flexible && !overlaps) return []
      return [{ ...item, company: itemCompany, isTargetCompany }]
    })
    .sort((a, b) => Number(b.isTargetCompany) - Number(a.isTargetCompany) || a.postedDaysAgo - b.postedDaysAgo)
}

export function postedLabel(daysAgo: number) {
  if (daysAgo <= 0) return "Posted today"
  if (daysAgo === 1) return "Posted 1 day ago"
  if (daysAgo < 7) return `Posted ${daysAgo} days ago`
  const weeks = Math.floor(daysAgo / 7)
  return weeks === 1 ? "Posted 1 week ago" : `Posted ${weeks} weeks ago`
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------
export const emptyRole: RoleAnswers = {
  title: "",
  yearsExperience: null,
  level: null,
  direction: "grow",
  targetRole: "",
}

export const emptyAnswers: OnboardingAnswers = {
  role: emptyRole,
  industries: [],
  companies: [],
  salary: null,
  savedJobIds: [],
}

export function isRoleComplete(role: RoleAnswers) {
  return (
    role.title.trim().length > 0 &&
    role.level !== null &&
    (role.direction === "grow" || role.targetRole.trim().length > 0)
  )
}

/** Whether a step's answer is complete enough to move past it */
export function isStepComplete(step: OnboardingStepId, answers: OnboardingAnswers) {
  switch (step) {
    case "role":
      return isRoleComplete(answers.role)
    case "industries":
      return answers.industries.length > 0
    case "companies":
      return answers.companies.length > 0
    case "salary": {
      const salary = effectiveSalary(answers)
      return salary.min > 0 && salary.max >= salary.min
    }
    case "matches":
      return true
  }
}

/** The furthest step the user may open: the first one whose earlier steps aren't all complete */
export function furthestAllowedStep(answers: OnboardingAnswers) {
  const index = onboardingSteps.findIndex((step) => !isStepComplete(step.id, answers))
  return index === -1 ? onboardingSteps.length - 1 : index
}
