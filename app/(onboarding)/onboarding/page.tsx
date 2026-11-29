import type { Metadata } from "next"

import { WelcomeScreen } from "@/components/onboarding/welcome-screen"

export const metadata: Metadata = { title: "Welcome | Pursuit" }

export default function OnboardingWelcomePage() {
  return <WelcomeScreen />
}
