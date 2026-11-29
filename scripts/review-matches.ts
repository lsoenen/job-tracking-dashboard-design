// Runs five test profiles through the real matching pipeline and prints what each would see,
// so ranking changes can be judged by eye. Run it after every change to matching:
//
//   npx --yes -p node@22 -p tsx tsx --conditions=react-server scripts/review-matches.ts
//
// Reads .env.local (Supabase keys; ANTHROPIC_API_KEY for Claude ranking, else the rules rank).

import { createClient } from "@supabase/supabase-js"

import { getJobMatches, type MatchProfile } from "@/lib/jobs/matching"
import { formatSalary } from "@/lib/onboarding"

process.loadEnvFile(".env.local")

const profiles: { name: string; profile: MatchProfile }[] = [
  {
    name: "Senior product designer in fintech",
    profile: {
      role: { title: "Senior Product Designer", yearsExperience: 6, level: "senior", direction: "grow", targetRole: "", workplace: "anywhere", city: "" },
      industries: ["fintech"],
      companies: ["stripe", "chime", "plaid", "jpmorgan"],
      salary: { min: 140_000, max: 180_000, flexible: false },
    },
  },
  {
    name: "Mid-level engineer in healthcare",
    profile: {
      role: { title: "Software Engineer", yearsExperience: 3, level: "mid", direction: "grow", targetRole: "", workplace: "remote", city: "" },
      industries: ["healthcare"],
      companies: ["oscar", "included-health"],
      salary: { min: 120_000, max: 160_000, flexible: false },
    },
  },
  {
    name: "Career changer: design to product management",
    profile: {
      role: { title: "Senior Product Designer", yearsExperience: 7, level: "senior", direction: "change", targetRole: "Product Manager", workplace: "anywhere", city: "" },
      industries: ["technology"],
      companies: ["notion", "figma", "linear"],
      salary: { min: 140_000, max: 190_000, flexible: true },
    },
  },
  {
    name: "Entry-level designer in climate",
    profile: {
      role: { title: "Junior Product Designer", yearsExperience: 1, level: "entry", direction: "grow", targetRole: "", workplace: "anywhere", city: "" },
      industries: ["climate"],
      companies: ["watershed", "arcadia"],
      salary: { min: 75_000, max: 100_000, flexible: false },
    },
  },
  {
    // A title whose last word isn't the role ("Specialist") once matched nothing
    name: "Mid-level UX design specialist, wide open",
    profile: {
      role: { title: "UX Design Specialist", yearsExperience: 6, level: "mid", direction: "grow", targetRole: "", workplace: "anywhere", city: "" },
      industries: ["fintech", "healthcare", "technology", "climate", "ecommerce", "media", "education", "professional-services"],
      companies: [],
      salary: { min: 100_000, max: 160_000, flexible: true },
    },
  },
  {
    name: "Design manager in media, New York",
    profile: {
      role: { title: "Design Manager", yearsExperience: 10, level: "manager", direction: "grow", targetRole: "", workplace: "near", city: "New York" },
      industries: ["media"],
      companies: ["spotify", "nytimes"],
      salary: { min: 180_000, max: 240_000, flexible: false },
    },
  },
]

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error("Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY to .env.local")
  const supabase = createClient(url, key, { auth: { persistSession: false } })

  let totalCost = 0
  for (const { name, profile } of profiles) {
    const result = await getJobMatches(supabase, profile)
    totalCost += result.usage?.costUsd ?? 0

    console.log(`\n${"=".repeat(80)}\n${name}`)
    console.log(
      `Ranked by ${result.rankedWith} · ${result.matches.length} strong matches · ${result.companiesSearched} companies searched` +
        (result.unlistedCompanies.length ? ` · no public board: ${result.unlistedCompanies.join(", ")}` : "") +
        (result.usage ? ` · ${result.usage.inputTokens} in / ${result.usage.outputTokens} out tokens, $${result.usage.costUsd.toFixed(4)}` : ""),
    )
    if (result.matches.length === 0) console.log("  (no strong matches)")
    for (const job of result.matches) {
      const pay = job.salaryMin !== null && job.salaryMax !== null ? `${formatSalary(job.salaryMin)}–${formatSalary(job.salaryMax)}` : "pay not listed"
      console.log(`\n  [${job.score}] ${job.title} — ${job.company.name}`)
      console.log(`        ${job.location} · ${pay} · ${job.source}${job.postedDaysAgo !== null ? `, ${job.postedDaysAgo}d ago` : ""}`)
      for (const reason of job.matchReasons) console.log(`        + ${reason}`)
      for (const concern of job.concerns) console.log(`        ! ${concern}`)
      if (job.url) console.log(`        ${job.url}`)
    }
  }
  console.log(`\nTotal Claude cost for this run: $${totalCost.toFixed(4)}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
