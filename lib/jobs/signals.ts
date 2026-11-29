// Facts read straight from a posting's title, location and text. No guessing: when a posting
// doesn't say something (like pay), these return null and the UI shows nothing.

import type { CareerLevel } from "@/lib/onboarding"

// ---------------------------------------------------------------------------
// Level
// ---------------------------------------------------------------------------
/** Our five onboarding levels plus "executive" (director and above), in order */
export const levelOrder = ["entry", "mid", "senior", "lead", "manager", "executive"] as const
export type JobLevel = (typeof levelOrder)[number]

/** The level a title states, or null when it doesn't say (e.g. plain "Product Designer") */
export function levelFromTitle(title: string): JobLevel | null {
  const value = title.toLowerCase()
  if (/\b(vp|vice president|head of|director|chief)\b/.test(value)) return "executive"
  if (/\b(manager|management)\b/.test(value) && !/\bproduct manager\b|\bproduct management\b/.test(value)) return "manager"
  if (/\b(group|director of) product\b/.test(value)) return "manager"
  if (/\b(staff|principal|lead|distinguished)\b/.test(value)) return "lead"
  if (/\b(senior|sr\.?|iii)\b/.test(value)) return "senior"
  if (/\b(intern|internship|new grad|graduate|apprentice|junior|jr\.?|entry[- ]level|associate)\b/.test(value)) return "entry"
  if (/\b(ii|2)\b/.test(value)) return "mid"
  if (/\b(i|1)\b$/.test(value.trim())) return "entry"
  return null
}

export function levelIndex(level: JobLevel | CareerLevel) {
  return levelOrder.indexOf(level)
}

// ---------------------------------------------------------------------------
// Salary
// ---------------------------------------------------------------------------
const amount = String.raw`(\d{2,3}(?:,\d{3})+(?:\.\d+)?|\d{2,3}(?:\.\d+)?\s?[kK])`
const rangePattern = new RegExp(String.raw`\$\s?${amount}\s*(?:-|–|—|to)\s*\$?\s?${amount}`, "g")

function toDollars(raw: string) {
  const value = raw.replace(/[,\s]/g, "")
  return /k$/i.test(value) ? Number(value.slice(0, -1)) * 1000 : Number(value)
}

/**
 * The yearly USD range a posting states, e.g. "$150,000 – $180,000" or "$150K-$200K".
 * Several ranges (pay zones) are combined into the full span. Hourly rates and odd values are ignored.
 */
export function salaryFromText(text: string): { min: number; max: number } | null {
  let min = Infinity
  let max = 0
  for (const match of text.matchAll(rangePattern)) {
    const after = text.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 25)
    if (/hour|\/\s?hr|hourly|per month|\/\s?mo/i.test(after)) continue
    const low = toDollars(match[1])
    const high = toDollars(match[2])
    if (!(low >= 30_000 && high >= low && high <= 1_500_000 && high / low <= 3)) continue
    min = Math.min(min, low)
    max = Math.max(max, high)
  }
  return max > 0 ? { min, max } : null
}

// ---------------------------------------------------------------------------
// Location (US-focused for now, like the rest of onboarding)
// ---------------------------------------------------------------------------
const usCities =
  /\b(san francisco|sf|bay area|new york|nyc|brooklyn|seattle|austin|boston|chicago|los angeles|denver|atlanta|miami|washington|pittsburgh|portland|san diego|san jose|palo alto|menlo park|mountain view|sunnyvale|oakland|salt lake|phoenix|philadelphia|dallas|houston|raleigh|minneapolis|nashville|detroit|los gatos|irvine|boulder|columbus|charlotte)\b/i
const usState =
  /,\s?(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/
const usCountry = /\b(united states|usa|u\.s\.a?\.?|us|us-based|north america|americas)\b/i
const nonUs =
  /\b(london|uk|united kingdom|england|ireland|dublin|canada|toronto|vancouver|montreal|germany|berlin|munich|france|paris|netherlands|amsterdam|spain|madrid|barcelona|portugal|lisbon|poland|warsaw|sweden|stockholm|denmark|copenhagen|switzerland|zurich|italy|milan|india|bangalore|bengaluru|hyderabad|pune|singapore|japan|tokyo|korea|seoul|australia|sydney|melbourne|new zealand|mexico|brazil|s[aã]o paulo|argentina|colombia|bogot[aá]|chile|israel|tel aviv|emea|apac|latam|europe|philippines|manila|nigeria|lagos|kenya|south africa|uae|dubai)\b/i

export function isRemote(location: string | null, isRemoteFlag: boolean) {
  return isRemoteFlag || /\bremote\b/i.test(location ?? "")
}

/** Whether a posting is open to someone in the US: a US location, or remote without naming another region */
export function isUsFriendly(location: string | null, isRemoteFlag: boolean) {
  const value = location ?? ""
  if (usCities.test(value) || usState.test(value) || usCountry.test(value)) return true
  if (nonUs.test(value)) return false
  return isRemote(value, isRemoteFlag)
}

export type WorkplacePreference = "remote" | "near" | "anywhere"

export function fitsLocation(
  location: string | null,
  isRemoteFlag: boolean,
  preference: WorkplacePreference,
  city: string,
) {
  if (!isUsFriendly(location, isRemoteFlag)) return false
  const remote = isRemote(location, isRemoteFlag)
  if (preference === "remote") return remote
  if (preference === "near") {
    const wanted = city.split(",")[0].trim().toLowerCase()
    // Remote roles are open to people anywhere in the US, so they fit too
    return remote || (wanted.length > 1 && (location ?? "").toLowerCase().includes(wanted))
  }
  return true
}

/** Lowercased word stems, minus seniority words, for comparing titles ("Senior Product Designer" → product, design) */
export function titleStems(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((word) => word && !/^(senior|sr|junior|jr|lead|staff|principal|associate|entry|level|intern|head|director|vp|of|and|the|i|ii|iii|iv|1|2|3)$/.test(word))
    .map((word) => word.replace(/(ers|er|s)$/, ""))
}
