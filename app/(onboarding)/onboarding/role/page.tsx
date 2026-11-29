import type { Metadata } from "next"

import { RoleStep } from "@/components/onboarding/role-step"

export const metadata: Metadata = { title: "Your role | Pursuit" }

export default function Page() {
  return <RoleStep />
}
