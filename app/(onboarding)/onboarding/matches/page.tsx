import type { Metadata } from "next"

import { MatchesStep } from "@/components/onboarding/matches-step"

export const metadata: Metadata = { title: "Job matches | Pursuit" }

// Finding matches reads the job boards and asks Claude to rank them, which can take a few seconds
export const maxDuration = 60

export default function Page() {
  return <MatchesStep />
}
