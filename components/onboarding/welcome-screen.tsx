"use client"

import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { SectionLabel, StepFooter } from "@/components/onboarding/step-layout"
import { onboardingSteps } from "@/lib/onboarding"

const numberWords = ["Zero", "One", "Two", "Three", "Four", "Five", "Six"]

export function WelcomeScreen() {
  const { firstName } = useOnboarding()
  const stepCount = numberWords[onboardingSteps.length] ?? String(onboardingSteps.length)

  return (
    <>
      <header>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Welcome to Pursuit</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          {firstName ? `Hi ${firstName}, let's set up your search.` : "Let's set up your search."}
        </h1>
        <p className="mt-4 text-muted-foreground">
          {stepCount} quick steps. Your answers shape the roles we find and the plan we build with you.
        </p>
      </header>

      <section className="mt-10 flex max-w-[640px] flex-col gap-3" aria-label="What we'll ask">
        <SectionLabel>What we&apos;ll ask</SectionLabel>
        <ol className="overflow-hidden rounded-xl bg-card text-sm ring-1 ring-foreground/10">
          {onboardingSteps.map((step, index) => (
            <li
              key={step.id}
              className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-b border-border px-5 py-4 last:border-0 sm:grid-cols-[1.5rem_8.5rem_minmax(0,1fr)]"
            >
              <span className="text-muted-foreground tabular-nums">{index + 1}</span>
              <span className="font-medium">{step.label === "Salary range" ? "Salary" : step.label}</span>
              <span className="col-start-2 text-muted-foreground sm:col-start-3">{step.summary}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">Takes about 3 minutes. You can change any of this later.</p>
      </section>

      <StepFooter
        secondary="none"
        hint="No credit card needed. Your answers stay private."
        nextLabel="Get started"
        nextHref={onboardingSteps[0].href}
      />
    </>
  )
}
