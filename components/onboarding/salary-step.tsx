"use client"

import { useState } from "react"

import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { StepFooter, StepHeader } from "@/components/onboarding/step-layout"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import {
  effectiveSalary,
  formatSalary,
  industryLabel,
  joinLabels,
  salaryMarket,
  type SalaryRange,
} from "@/lib/onboarding"
import { cn } from "@/lib/utils"

type Period = "year" | "month"
const periodLabels: Record<Period, string> = { year: "USD · Per year", month: "USD · Per month" }

export function SalaryStep() {
  const { answers, update } = useOnboarding()
  const { role } = answers
  const salary = effectiveSalary(answers)
  const market = salaryMarket(role.level)
  const { bounds, histogram, median: marketMedian } = market
  const axisTicks = [0, 1, 2, 3, 4].map((index) => bounds.min + ((bounds.max - bounds.min) / 4) * index)
  // Always stored per year; per month only changes how numbers are shown and typed
  const [period, setPeriod] = useState<Period>("year")
  const toDisplay = (yearly: number) => (period === "month" ? Math.round(yearly / 12) : yearly)
  const fromDisplay = (value: number) => (period === "month" ? value * 12 : value)

  const setSalary = (patch: Partial<SalaryRange>) => update({ salary: { ...salary, ...patch } })
  const isSuggested = salary.min === market.suggested.min && salary.max === market.suggested.max
  const span = bounds.max - bounds.min
  const percentOf = (value: number) => ((Math.min(Math.max(value, bounds.min), bounds.max) - bounds.min) / span) * 100
  const industriesText = joinLabels(answers.industries.map((id) => industryLabel(id).toLowerCase()))
  const years = role.yearsExperience !== null ? `, ${role.yearsExperience} ${role.yearsExperience === 1 ? "yr" : "yrs"}` : ""
  const basis =
    role.direction === "change" && role.targetRole.trim()
      ? `Based on ${role.targetRole.trim()} roles for someone moving over from ${role.title.trim() || "design"}${years}`
      : `Based on your role (${role.title.trim()}${years})`

  return (
    <>
      <StepHeader
        title="What salary are you aiming for?"
        description="We suggested a range based on the market for your role. Adjust it until it feels right."
      />

      <Card className="mt-8 gap-8 p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Your target range</h2>
            <p className="mt-1 text-muted-foreground">
              {basis} in {industriesText || "your industries"}, remote US.
            </p>
          </div>
          <Select value={period} onValueChange={(value) => value && setPeriod(value as Period)}>
            <SelectTrigger aria-label="Currency and pay period" className="h-9 w-44 bg-card">
              <SelectValue>{(value: Period) => periodLabels[value]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {(Object.keys(periodLabels) as Period[]).map((value) => (
                  <SelectItem key={value} value={value}>
                    {periodLabels[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl" aria-live="polite">
              {formatSalary(toDisplay(salary.min))} – {formatSalary(toDisplay(salary.max))}
            </p>
            {isSuggested && <Badge variant="outline">Suggested</Badge>}
          </div>
          <div className="text-right text-sm">
            <p className="text-muted-foreground">Market median</p>
            <p className="font-semibold tabular-nums">{formatSalary(toDisplay(marketMedian))}</p>
          </div>
        </div>

        <div>
          {/* Decorative: the same information is in the numbers and inputs */}
          <div aria-hidden="true" className="relative mt-6 flex h-28 items-end gap-1">
            {histogram.map((bucket) => {
              const inRange = bucket.bucketStart >= salary.min && bucket.bucketStart < salary.max
              return (
                <div
                  key={bucket.bucketStart}
                  className={cn("flex-1 rounded-sm transition-colors", inRange ? "bg-primary/80" : "bg-muted")}
                  style={{ height: `${bucket.weight * 100}%` }}
                />
              )
            })}
            <div
              className="absolute inset-y-0 border-l border-dashed border-foreground/50"
              style={{ left: `${percentOf(marketMedian)}%` }}
            >
              <span className="absolute -top-5 left-1.5 text-xs whitespace-nowrap text-muted-foreground">
                Median {formatSalary(toDisplay(marketMedian), { compact: true })}
              </span>
            </div>
          </div>

          <Slider
            className="mt-3"
            min={bounds.min}
            max={bounds.max}
            step={bounds.step}
            minStepsBetweenValues={1}
            value={[
              Math.min(Math.max(salary.min, bounds.min), bounds.max),
              Math.min(Math.max(salary.max, bounds.min), bounds.max),
            ]}
            onValueChange={(value) => {
              const [min, max] = value as number[]
              setSalary({ min, max })
            }}
            thumbLabels={["Minimum salary", "Maximum salary"]}
          />
          <div aria-hidden="true" className="mt-2 flex justify-between text-xs text-muted-foreground">
            {axisTicks.map((tick, index) => (
              <span key={tick}>
                {formatSalary(toDisplay(tick), { compact: true })}
                {index === axisTicks.length - 1 && "+"}
              </span>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <SalaryInput
            id="salary-min"
            label="Minimum"
            value={toDisplay(salary.min)}
            onCommit={(value) => setSalary({ min: Math.min(fromDisplay(value), salary.max) })}
          />
          <SalaryInput
            id="salary-max"
            label="Maximum"
            value={toDisplay(salary.max)}
            onCommit={(value) => setSalary({ max: Math.max(fromDisplay(value), salary.min) })}
          />
        </div>
      </Card>

      <div className="mt-6 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-3">
          <Checkbox checked={salary.flexible} onCheckedChange={(checked) => setSalary({ flexible: checked })} />
          I&apos;m flexible on salary for the right opportunity
        </label>
        <p className="text-muted-foreground">Private to you. Never shared with employers.</p>
      </div>

      <StepFooter hint="Your preferences stay with you." nextHref="/onboarding/matches" />
    </>
  )
}

/** A dollar amount that's formatted while you read it and plain while you type it */
function SalaryInput({
  id,
  label,
  value,
  onCommit,
}: {
  id: string
  label: string
  value: number
  onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft === null) return
    const parsed = Number(draft.replace(/[^0-9.]/g, ""))
    if (Number.isFinite(parsed) && parsed > 0) onCommit(Math.round(parsed))
    setDraft(null)
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        inputMode="numeric"
        value={draft ?? formatSalary(value)}
        onFocus={() => setDraft(String(value))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur()
        }}
        className="h-10 bg-card"
      />
    </Field>
  )
}
