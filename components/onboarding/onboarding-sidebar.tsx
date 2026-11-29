"use client"

import Link from "next/link"
import { BriefcaseBusiness, Building2, CircleCheck, DollarSign, Target, UserRound, type LucideIcon } from "lucide-react"

import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { PursuitLogo } from "@/components/pursuit-logo"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { furthestAllowedStep, onboardingSteps, type OnboardingStepId } from "@/lib/onboarding"
import { cn } from "@/lib/utils"

const stepIcons: Record<OnboardingStepId, LucideIcon> = {
  role: UserRound,
  industries: Target,
  companies: Building2,
  salary: DollarSign,
  matches: BriefcaseBusiness,
}

export function OnboardingSidebar() {
  const { answers, currentStepIndex } = useOnboarding()
  const allowed = furthestAllowedStep(answers)
  // Steps before the current one are done; on the welcome screen (-1) none are
  const completed = Math.max(0, currentStepIndex)

  return (
    <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 flex-col border-r border-border bg-card px-6 py-8 lg:flex">
      <Link href="/" aria-label="Pursuit home" className="px-2">
        <PursuitLogo />
      </Link>

      <div className="mt-16 px-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Your next chapter</p>
        <p className="mt-4 font-semibold">Let&apos;s make it personal.</p>
        <p className="mt-2 text-sm text-muted-foreground">A few details. A more focused job search.</p>
      </div>

      <nav aria-label="Onboarding steps" className="mt-10">
        <ol className="flex flex-col gap-2">
          {onboardingSteps.map((step, index) => {
            const isCurrent = index === currentStepIndex
            const isDone = index < currentStepIndex
            const canOpen = index <= allowed
            const Icon = isDone ? CircleCheck : stepIcons[step.id]
            const content = (
              <>
                <Icon aria-hidden="true" className={cn("size-4", isDone && "text-muted-foreground")} />
                {index + 1}. {step.label}
              </>
            )
            const className = cn(
              "flex h-9 items-center gap-2 rounded-lg px-2 text-sm",
              isCurrent ? "bg-muted font-medium" : "text-foreground/80",
            )

            return (
              <li key={step.id}>
                {canOpen && !isCurrent ? (
                  <Link href={step.href} className={cn(className, "hover:bg-muted/60")}>
                    {content}
                  </Link>
                ) : (
                  <span className={cn(className, !canOpen && "text-muted-foreground")} aria-current={isCurrent ? "step" : undefined}>
                    {content}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="mt-12 px-2">
        <p className="text-xs text-muted-foreground">
          {completed} of {onboardingSteps.length} steps complete
        </p>
        <Progress className="mt-3" value={(completed / onboardingSteps.length) * 100} aria-label="Onboarding progress" />
      </div>

      <div className="mt-auto px-2">
        <p className="text-sm font-semibold">Your search, on your terms.</p>
        <p className="mt-3 text-sm text-muted-foreground">
          Build a search around what you want. Not the other way around.
        </p>
        <Separator className="mt-10" />
      </div>
    </aside>
  )
}

/** On small screens the sidebar is hidden; this keeps the logo and progress visible */
export function OnboardingMobileHeader() {
  const { currentStepIndex } = useOnboarding()

  return (
    <div className="flex items-center justify-between gap-6 border-b border-border bg-card px-4 py-3 lg:hidden">
      <Link href="/" aria-label="Pursuit home">
        <PursuitLogo />
      </Link>
      <Progress
        className="max-w-32"
        value={(Math.max(0, currentStepIndex) / onboardingSteps.length) * 100}
        aria-label="Onboarding progress"
      />
    </div>
  )
}
