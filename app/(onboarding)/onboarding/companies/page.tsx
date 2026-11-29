import type { Metadata } from "next"

import { CompaniesStep } from "@/components/onboarding/companies-step"

export const metadata: Metadata = { title: "Companies | Pursuit" }

export default function Page() {
  return <CompaniesStep />
}
