"use client"

import {
  BriefcaseBusiness,
  Clapperboard,
  Cpu,
  GraduationCap,
  HeartPulse,
  Landmark,
  Leaf,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react"

import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { SelectableCard } from "@/components/onboarding/selectable-card"
import { SectionLabel, SelectionSummary, StepFooter, StepHeader } from "@/components/onboarding/step-layout"
import { industries, industryLabel, type IndustryId } from "@/lib/onboarding"

const industryIcons: Record<IndustryId, LucideIcon> = {
  fintech: Landmark,
  healthcare: HeartPulse,
  technology: Cpu,
  climate: Leaf,
  ecommerce: ShoppingCart,
  media: Clapperboard,
  education: GraduationCap,
  "professional-services": BriefcaseBusiness,
}

export function IndustriesStep() {
  const { answers, toggle } = useOnboarding()
  const picked = answers.industries

  return (
    <>
      <StepHeader
        title="What industries excite you?"
        description="Choose the spaces you want to make an impact in. We'll suggest companies to match."
      />

      <section className="mt-8 flex flex-col gap-6" aria-label="Industries">
        <SectionLabel count={`${picked.length} selected`}>Follow your interests</SectionLabel>
        <div className="grid gap-4 sm:grid-cols-2">
          {industries.map((industry) => {
            const Icon = industryIcons[industry.id]
            return (
              <SelectableCard
                key={industry.id}
                selected={picked.includes(industry.id)}
                onToggle={() => toggle("industries", industry.id)}
                className="items-center gap-4 pr-12"
              >
                <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                <span>
                  <span className="block font-medium">{industry.label}</span>
                  <span className="mt-1 block text-muted-foreground">{industry.description}</span>
                </span>
              </SelectableCard>
            )
          })}
        </div>
        <SelectionSummary label="Your interests" items={picked.map(industryLabel)} />
        <p className="text-sm text-muted-foreground">
          These help shape your search. They won&apos;t limit which jobs you can track.
        </p>
      </section>

      <StepFooter
        secondary="later"
        hint="About 2 minutes · You can edit these later"
        nextHref="/onboarding/companies"
        canContinue={picked.length > 0}
      />
    </>
  )
}
