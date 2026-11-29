import type { Metadata } from "next"

import { MatchesStep } from "@/components/onboarding/matches-step"

export const metadata: Metadata = { title: "Job matches | Pursuit" }

export default function Page() {
  return <MatchesStep />
}
