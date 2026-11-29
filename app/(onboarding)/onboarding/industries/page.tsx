import type { Metadata } from "next"

import { IndustriesStep } from "@/components/onboarding/industries-step"

export const metadata: Metadata = { title: "Industries | Pursuit" }

export default function Page() {
  return <IndustriesStep />
}
