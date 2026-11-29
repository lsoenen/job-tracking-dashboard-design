"use client"

import type { ReactNode } from "react"

import { OnboardingProvider, useOnboarding } from "@/components/onboarding/onboarding-provider"
import { OnboardingMobileHeader, OnboardingSidebar } from "@/components/onboarding/onboarding-sidebar"
import type { RoleAnswers } from "@/lib/onboarding"

/** Sidebar + content for the welcome screen and the five steps, sharing one set of answers */
export function StepsFrame({
  children,
  firstName,
  initialRole,
}: {
  children: ReactNode
  firstName: string
  initialRole: Partial<RoleAnswers>
}) {
  return (
    <OnboardingProvider firstName={firstName} initialRole={initialRole}>
      <div className="flex min-h-screen bg-background">
        <OnboardingSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <OnboardingMobileHeader />
          <main className="mx-auto flex w-full max-w-[1048px] flex-1 flex-col px-4 py-10 sm:px-10 lg:px-14 lg:py-16">
            <StepContent>{children}</StepContent>
          </main>
        </div>
      </div>
    </OnboardingProvider>
  )
}

function StepContent({ children }: { children: ReactNode }) {
  const { ready } = useOnboarding()
  // Wait for the saved draft so a refresh doesn't flash empty answers
  if (!ready) return null
  return <div className="flex flex-1 flex-col">{children}</div>
}
