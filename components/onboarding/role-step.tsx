"use client"

import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { SelectableCard } from "@/components/onboarding/selectable-card"
import { SectionLabel, StepFooter, StepHeader } from "@/components/onboarding/step-layout"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { careerLevels, directionSuggestions, isRoleComplete, workplaceOptions, type CareerDirection } from "@/lib/onboarding"
import { cn } from "@/lib/utils"

const directions: { id: CareerDirection; title: string; description: string }[] = [
  { id: "grow", title: "Grow in my current path", description: "Same craft, next level. Senior → Lead, for example." },
  { id: "change", title: "Change direction", description: "A new role or field. We'll ask what you're aiming for." },
]

export function RoleStep() {
  const { answers, updateRole } = useOnboarding()
  const { role } = answers

  return (
    <>
      <StepHeader
        title="What do you do today?"
        description="Your current role shapes everything: the jobs we match, the salary range we suggest and the plan we build."
      />

      <div className="mt-8 flex flex-col gap-8">
        <section aria-label="Your current role" className="flex flex-col gap-3">
          <SectionLabel>Your current role</SectionLabel>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Field>
              <FieldLabel htmlFor="role-title">Job title</FieldLabel>
              <Input
                id="role-title"
                value={role.title}
                onChange={(event) => updateRole({ title: event.target.value })}
                placeholder="e.g. Senior Product Designer"
                autoComplete="organization-title"
                maxLength={120}
                className="h-11 bg-card px-3"
              />
              <FieldDescription>Or your most recent role if you&apos;re between jobs.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="role-years">Years of experience</FieldLabel>
              <div className="relative">
                <Input
                  id="role-years"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={80}
                  value={role.yearsExperience ?? ""}
                  onChange={(event) => {
                    const value = event.target.value
                    updateRole({ yearsExperience: value === "" ? null : Math.max(0, Math.min(80, Math.round(Number(value)))) })
                  }}
                  placeholder="0"
                  className="h-11 bg-card px-3 pr-16 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                  {role.yearsExperience === 1 ? "year" : "years"}
                </span>
              </div>
            </Field>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <SectionLabel>Level</SectionLabel>
          <div role="radiogroup" aria-label="Level" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {careerLevels.map((level) => (
              <SelectableCard
                key={level.id}
                role="radio"
                selected={role.level === level.id}
                onToggle={() => updateRole({ level: level.id })}
                checkPlacement="inline"
                className="h-11 items-center justify-center gap-2 p-0 font-medium"
              >
                {level.label}
              </SelectableCard>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <SectionLabel>What&apos;s next for you</SectionLabel>
          <div role="radiogroup" aria-label="What's next for you" className="grid gap-4 sm:grid-cols-2">
            {directions.map((direction) => (
              <SelectableCard
                key={direction.id}
                role="radio"
                selected={role.direction === direction.id}
                onToggle={() => updateRole({ direction: direction.id })}
                className="flex-col gap-2 px-6 py-5 pr-14"
              >
                <span className="font-medium">{direction.title}</span>
                <span className="text-muted-foreground">{direction.description}</span>
              </SelectableCard>
            ))}
          </div>

          {role.direction === "change" && (
            <Field className="mt-4">
              <FieldLabel htmlFor="role-target">What role are you aiming for?</FieldLabel>
              <Input
                id="role-target"
                value={role.targetRole}
                onChange={(event) => updateRole({ targetRole: event.target.value })}
                placeholder="e.g. Product Manager"
                maxLength={120}
                className="h-11 bg-card px-3"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>Common moves from product design:</span>
                {directionSuggestions.map((suggestion) => {
                  const selected = role.targetRole.trim().toLowerCase() === suggestion.toLowerCase()
                  return (
                    <Button
                      key={suggestion}
                      type="button"
                      variant="outline"
                      size="xs"
                      aria-pressed={selected}
                      onClick={() => updateRole({ targetRole: suggestion })}
                      className={cn("rounded-full bg-card px-2.5 text-foreground", selected && "border-primary ring-1 ring-primary")}
                    >
                      {suggestion}
                    </Button>
                  )
                })}
              </div>
              <FieldDescription>
                We&apos;ll match roles where your design experience counts, and size salary for the new path.
              </FieldDescription>
            </Field>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <SectionLabel>Where do you want to work?</SectionLabel>
          <div role="radiogroup" aria-label="Where do you want to work?" className="grid gap-3 sm:grid-cols-3">
            {workplaceOptions.map((option) => (
              <SelectableCard
                key={option.id}
                role="radio"
                selected={role.workplace === option.id}
                onToggle={() => updateRole({ workplace: option.id })}
                checkPlacement="inline"
                className="h-11 items-center justify-center gap-2 p-0 font-medium"
              >
                {option.label}
              </SelectableCard>
            ))}
          </div>
          {role.workplace === "near" && (
            <Field className="mt-1 max-w-md">
              <FieldLabel htmlFor="role-city">City</FieldLabel>
              <Input
                id="role-city"
                value={role.city}
                onChange={(event) => updateRole({ city: event.target.value })}
                placeholder="e.g. New York"
                autoComplete="address-level2"
                maxLength={80}
                className="h-11 bg-card px-3"
              />
              <FieldDescription>We&apos;ll include remote roles too.</FieldDescription>
            </Field>
          )}
        </section>

        <p className="text-sm text-muted-foreground">We use this to tune your matches and salary range. Private to you.</p>
      </div>

      <StepFooter
        secondary="later"
        hint="About 2 minutes · You can edit these later"
        nextHref="/onboarding/industries"
        canContinue={isRoleComplete(role)}
      />
    </>
  )
}
