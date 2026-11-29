import type { Metadata } from "next"

import { SalaryStep } from "@/components/onboarding/salary-step"

export const metadata: Metadata = { title: "Salary range | Pursuit" }

export default function Page() {
  return <SalaryStep />
}
