"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowRight, LoaderCircle } from "lucide-react"

import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { onboardingSteps } from "@/lib/onboarding"
import { cn } from "@/lib/utils"

export function StepHeader({ title, description }: { title: string; description: ReactNode }) {
  const { currentStepIndex } = useOnboarding()

  return (
    <header>
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Personalize your search <span aria-hidden="true">/</span> Step {currentStepIndex + 1} of {onboardingSteps.length}
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-4 text-muted-foreground">{description}</p>
    </header>
  )
}

/** Small uppercase label above a group, with an optional count on the right */
export function SectionLabel({ children, count }: { children: ReactNode; count?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{children}</p>
      {count && <p className="shrink-0 text-xs text-muted-foreground">{count}</p>}
    </div>
  )
}

/** The chips under a grid that echo back what's been picked */
export function SelectionSummary({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <SectionLabel>{label}</SectionLabel>
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item}>
            <Badge variant="outline">{item}</Badge>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function StepFooter({
  hint,
  secondary = "back",
  nextLabel = "Continue",
  nextHref,
  onNext,
  canContinue = true,
  pending = false,
}: {
  hint: ReactNode
  /** The quiet button on the left */
  secondary?: "back" | "later" | "none"
  nextLabel?: string
  /** Where Continue goes; or pass `onNext` for a final action */
  nextHref?: string
  onNext?: () => void
  canContinue?: boolean
  pending?: boolean
}) {
  const { currentStepIndex } = useOnboarding()
  const previous = onboardingSteps[currentStepIndex - 1]

  return (
    <footer className="mt-auto pt-10">
      <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center">
        {secondary === "back" && previous && (
          <Link href={previous.href} className={buttonVariants({ variant: "ghost", size: "lg", className: "px-4" })}>
            Back
          </Link>
        )}
        {secondary === "later" && (
          // Answers are kept in this browser, so the user can come back and pick up here
          <Link href="/" className={buttonVariants({ variant: "ghost", size: "lg", className: "px-4" })}>
            Save and finish later
          </Link>
        )}
        <p className="text-xs text-muted-foreground sm:flex-1">{hint}</p>
        {nextHref && !onNext ? (
          canContinue ? (
            <Link href={nextHref} className={cn(buttonVariants({ size: "lg" }), "h-10 px-5")}>
              {nextLabel}
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          ) : (
            <Button size="lg" className="h-10 px-5" disabled>
              {nextLabel}
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
          )
        ) : (
          <Button size="lg" className="h-10 px-5" onClick={onNext} disabled={!canContinue || pending}>
            {pending && <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" />}
            {nextLabel}
            {!pending && <ArrowRight data-icon="inline-end" aria-hidden="true" />}
          </Button>
        )}
      </div>
    </footer>
  )
}
