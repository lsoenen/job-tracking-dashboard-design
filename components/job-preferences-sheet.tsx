"use client"

import { useEffect, useState, useTransition, type ReactNode } from "react"
import { Check, LoaderCircle, Save } from "lucide-react"

import { saveCanvasPreferences } from "@/app/(app)/canvas/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { MatchProfile } from "@/lib/jobs/matching"
import {
  careerLevels,
  directionSuggestions,
  emptyRole,
  formatSalary,
  industries,
  salaryMarket,
  suggestedCompanies,
  workplaceOptions,
  type JobMatchResult,
} from "@/lib/onboarding"
import { cn } from "@/lib/utils"

/** A pill that toggles; `single` makes it one choice in a radio group */
function Chip({
  selected,
  onClick,
  single = false,
  children,
}: {
  selected: boolean
  onClick: () => void
  single?: boolean
  children: ReactNode
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      role={single ? "radio" : undefined}
      aria-checked={single ? selected : undefined}
      aria-pressed={single ? undefined : selected}
      onClick={onClick}
      className={cn("rounded-full bg-card", selected && "border-primary bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary")}
    >
      {selected && <Check data-icon="inline-start" aria-hidden="true" />}
      {children}
    </Button>
  )
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium">{title}</legend>
      {description && <p className="-mt-1 text-xs text-muted-foreground">{description}</p>}
      {children}
    </fieldset>
  )
}

function blankPreferences(title: string): MatchProfile {
  return { role: { ...emptyRole, title }, industries: [], companies: [], salary: salaryMarket(null).suggested }
}

function problemWith(draft: MatchProfile) {
  if (!draft.role.title.trim()) return "Add your job title."
  if (!draft.role.level) return "Pick your level."
  if (draft.role.direction === "change" && !draft.role.targetRole.trim()) return "Add the role you're aiming for."
  if (draft.role.workplace === "near" && draft.role.city.trim().length < 2) return "Add the city you want to work near."
  if (draft.industries.length === 0) return "Pick at least one industry."
  if (!(draft.salary.min > 0) || draft.salary.max < draft.salary.min) return "Check your salary range: the maximum should be at least the minimum."
  return null
}

export function JobPreferencesSheet({
  open,
  onOpenChange,
  preferences,
  suggestedTitle,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  preferences: MatchProfile | null
  suggestedTitle: string
  onSaved: (preferences: MatchProfile, result: JobMatchResult | null, error?: string) => void
}) {
  const [draft, setDraft] = useState<MatchProfile>(() => preferences ?? blankPreferences(suggestedTitle))
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, startSaving] = useTransition()

  // Start from what's saved each time the sheet opens
  useEffect(() => {
    if (open) {
      setDraft(preferences ?? blankPreferences(suggestedTitle))
      setFormError(null)
    }
  }, [open, preferences, suggestedTitle])

  const role = draft.role
  const setRole = (patch: Partial<MatchProfile["role"]>) => setDraft((current) => ({ ...current, role: { ...current.role, ...patch } }))

  function toggleIndustry(id: MatchProfile["industries"][number]) {
    setDraft((current) => {
      const picked = current.industries.includes(id) ? current.industries.filter((item) => item !== id) : [...current.industries, id]
      // Companies only make sense inside the chosen industries
      const allowed = new Set(suggestedCompanies(picked).map((company) => company.id))
      return { ...current, industries: picked, companies: current.companies.filter((company) => allowed.has(company)) }
    })
  }

  function toggleCompany(id: string) {
    setDraft((current) => ({
      ...current,
      companies: current.companies.includes(id) ? current.companies.filter((item) => item !== id) : [...current.companies, id],
    }))
  }

  function setSalary(key: "min" | "max", value: string) {
    const amount = Number(value.replace(/[^0-9]/g, ""))
    setDraft((current) => ({ ...current, salary: { ...current.salary, [key]: Number.isFinite(amount) ? amount : 0 } }))
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const problem = problemWith(draft)
    if (problem) {
      setFormError(problem)
      return
    }
    setFormError(null)
    startSaving(async () => {
      const response = await saveCanvasPreferences(draft)
      if (response.preferences) {
        onSaved(response.preferences, response.result ?? null, response.error)
        onOpenChange(false)
      } else {
        setFormError(response.error ?? "We couldn't save your preferences. Please try again.")
      }
    })
  }

  const suggested = salaryMarket(role.level).suggested

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Your job preferences</SheetTitle>
          <SheetDescription>Canvas shows open roles that fit these. Changes save to your profile.</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-7 overflow-y-auto px-6 py-5">
            <FieldGroup className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
              <Field>
                <FieldLabel htmlFor="pref-title">Job title</FieldLabel>
                <Input id="pref-title" value={role.title} onChange={(event) => setRole({ title: event.target.value })} maxLength={120} />
              </Field>
              <Field>
                <FieldLabel htmlFor="pref-years">Years</FieldLabel>
                <Input
                  id="pref-years"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={80}
                  value={role.yearsExperience ?? ""}
                  onChange={(event) =>
                    setRole({ yearsExperience: event.target.value === "" ? null : Math.max(0, Math.min(80, Math.round(Number(event.target.value)))) })
                  }
                />
              </Field>
            </FieldGroup>

            <Section title="Level">
              <div role="radiogroup" aria-label="Level" className="flex flex-wrap gap-2">
                {careerLevels.map((level) => (
                  <Chip key={level.id} single selected={role.level === level.id} onClick={() => setRole({ level: level.id })}>
                    {level.label}
                  </Chip>
                ))}
              </div>
            </Section>

            <Section title="What's next for you">
              <div role="radiogroup" aria-label="What's next for you" className="flex flex-wrap gap-2">
                <Chip single selected={role.direction === "grow"} onClick={() => setRole({ direction: "grow" })}>
                  Grow in my current path
                </Chip>
                <Chip single selected={role.direction === "change"} onClick={() => setRole({ direction: "change" })}>
                  Change direction
                </Chip>
              </div>
              {role.direction === "change" && (
                <Field>
                  <FieldLabel htmlFor="pref-target">Role you're aiming for</FieldLabel>
                  <Input id="pref-target" value={role.targetRole} onChange={(event) => setRole({ targetRole: event.target.value })} maxLength={120} />
                  <div className="flex flex-wrap gap-2">
                    {directionSuggestions.map((suggestion) => (
                      <Chip
                        key={suggestion}
                        selected={role.targetRole.trim().toLowerCase() === suggestion.toLowerCase()}
                        onClick={() => setRole({ targetRole: suggestion })}
                      >
                        {suggestion}
                      </Chip>
                    ))}
                  </div>
                </Field>
              )}
            </Section>

            <Section title="Where do you want to work?">
              <div role="radiogroup" aria-label="Where do you want to work?" className="flex flex-wrap gap-2">
                {workplaceOptions.map((option) => (
                  <Chip key={option.id} single selected={role.workplace === option.id} onClick={() => setRole({ workplace: option.id })}>
                    {option.label}
                  </Chip>
                ))}
              </div>
              {role.workplace === "near" && (
                <Field>
                  <FieldLabel htmlFor="pref-city">City</FieldLabel>
                  <Input id="pref-city" value={role.city} onChange={(event) => setRole({ city: event.target.value })} placeholder="e.g. New York" maxLength={80} />
                  <FieldDescription>Remote roles are included too.</FieldDescription>
                </Field>
              )}
            </Section>

            <Section title="Industries">
              <div className="flex flex-wrap gap-2">
                {industries.map((industry) => (
                  <Chip key={industry.id} selected={draft.industries.includes(industry.id)} onClick={() => toggleIndustry(industry.id)}>
                    {industry.label}
                  </Chip>
                ))}
              </div>
            </Section>

            <Section title="Target companies" description="Optional. Roles at these come first.">
              {draft.industries.length === 0 ? (
                <p className="text-xs text-muted-foreground">Pick an industry to see companies.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {suggestedCompanies(draft.industries).map((company) => (
                    <Chip key={company.id} selected={draft.companies.includes(company.id)} onClick={() => toggleCompany(company.id)}>
                      {company.name}
                    </Chip>
                  ))}
                </div>
              )}
            </Section>

            <Section title="Salary (USD per year)">
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor="pref-min">Minimum</FieldLabel>
                  <Input id="pref-min" inputMode="numeric" value={draft.salary.min ? formatSalary(draft.salary.min) : ""} onChange={(event) => setSalary("min", event.target.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="pref-max">Maximum</FieldLabel>
                  <Input id="pref-max" inputMode="numeric" value={draft.salary.max ? formatSalary(draft.salary.max) : ""} onChange={(event) => setSalary("max", event.target.value)} />
                </Field>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={draft.salary.flexible}
                    onCheckedChange={(checked) => setDraft((current) => ({ ...current, salary: { ...current.salary, flexible: checked } }))}
                  />
                  I&apos;m flexible for the right role
                </label>
                <Button
                  type="button"
                  variant="link"
                  className="h-auto px-0 text-xs"
                  onClick={() => setDraft((current) => ({ ...current, salary: { ...suggested, flexible: current.salary.flexible } }))}
                >
                  Use suggested ({formatSalary(suggested.min, { compact: true })}–{formatSalary(suggested.max, { compact: true })})
                </Button>
              </div>
            </Section>

            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}
          </div>

          <SheetFooter>
            <SheetClose render={<Button type="button" variant="outline" disabled={isSaving} />}>Cancel</SheetClose>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" />
              ) : (
                <Save data-icon="inline-start" aria-hidden="true" />
              )}
              Save and update jobs
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
