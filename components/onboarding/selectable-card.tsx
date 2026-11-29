import type { ReactNode } from "react"
import { CircleCheck } from "lucide-react"

import { cn } from "@/lib/utils"

/** A card that toggles on and off, used for picking industries and companies */
export function SelectableCard({
  selected,
  onToggle,
  children,
  className,
  checkPlacement = "corner",
  role,
}: {
  selected: boolean
  onToggle: () => void
  children: ReactNode
  className?: string
  /** "corner" for cards, "inline" (after the text) for compact options */
  checkPlacement?: "corner" | "inline"
  /** Use "radio" (inside a role="radiogroup") when only one option can be picked */
  role?: "radio"
}) {
  const check = (
    <CircleCheck
      aria-hidden="true"
      className={cn(
        "size-5 shrink-0 fill-primary text-primary-foreground",
        checkPlacement === "corner" && "absolute top-3.5 right-3.5",
      )}
    />
  )

  return (
    <button
      type="button"
      role={role}
      aria-pressed={role ? undefined : selected}
      aria-checked={role ? selected : undefined}
      onClick={onToggle}
      className={cn(
        "relative flex w-full rounded-xl bg-card p-4 text-left text-sm ring-1 ring-foreground/10 transition-[box-shadow,background-color] outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50",
        selected && "bg-card ring-2 ring-primary hover:bg-card",
        className,
      )}
    >
      {children}
      {selected && check}
    </button>
  )
}
