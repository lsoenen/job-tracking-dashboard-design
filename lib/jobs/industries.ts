// Maps each company board's industry label (lib/jobs/sources.ts) to one of the eight
// industries people pick in onboarding. Fixed by hand, so it's free and never drifts:
// a fintech pick means Stripe, Chime and Plaid, not any posting that mentions "fintech".

import { jobBoards, type JobBoard } from "@/lib/jobs/sources"
import type { IndustryId } from "@/lib/onboarding"

const industryByLabel: Record<string, IndustryId> = {
  Fintech: "fintech",
  Crypto: "fintech",
  Healthcare: "healthcare",
  "Developer tools": "technology",
  "Productivity software": "technology",
  AI: "technology",
  "AI developer tools": "technology",
  "Data & AI": "technology",
  "Data & analytics": "technology",
  "Cloud infrastructure": "technology",
  "Security & compliance": "technology",
  "Website builders": "technology",
  "Design tools": "technology",
  Automation: "technology",
  "HR & payroll": "technology",
  Communications: "technology",
  "Social & communication": "technology",
  Climate: "climate",
  "E-commerce": "ecommerce",
  "Travel & hospitality": "ecommerce",
  Transportation: "ecommerce",
  Media: "media",
  "Social media": "media",
  "Music & audio streaming": "media",
  Education: "education",
  "Design consultancy": "professional-services",
}

export function boardIndustry(board: Pick<JobBoard, "industry">): IndustryId | null {
  return industryByLabel[board.industry] ?? null
}

/** Every board whose company is in one of these industries */
export function boardsInIndustries(industries: IndustryId[]) {
  const wanted = new Set(industries)
  return jobBoards.filter((board) => {
    const industry = boardIndustry(board)
    return industry !== null && wanted.has(industry)
  })
}
