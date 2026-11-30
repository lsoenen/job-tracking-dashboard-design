"use client"

import { Check } from "lucide-react"

import { cn } from "cn"

/** A single-choice row of pill options (Send as, Tone, How do you know them) */
export function ChoiceChips<Value extends string>({
  labelId,
  options,
  labels,
  value,
  onChange,
  disabled,
}: {
  /** id of the visible label element */
  labelId: string
  options: readonly Value[]
  labels: Record<Value, string>
  value: Value
  onChange: (value: Value) => void
  disabled?: boolean
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isSelected = option === value
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-[13px] font-medium text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
              isSelected ? "border-[1.5px] border-primary" : "border-border",
            )}
          >
            {isSelected && <Check aria-hidden="true" className="size-3.5 text-primary" />}
            {labels[option]}
          </button>
        )
      })}
    </div>
  )
}
