import type { ReactNode } from "react"
import { CircleCheck } from "lucide-react"

import { cn } from "@/lib/utils"

/** A card that toggles on and off, used for picking industries and companies */
export function SelectableCard({
  selected,
  onToggle,
  children,
  className,
}: {
  selected: boolean
  onToggle: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        "relative flex w-full rounded-xl bg-card p-4 text-left text-sm ring-1 ring-foreground/10 transition-[box-shadow,background-color] outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50",
        selected && "bg-card ring-2 ring-primary hover:bg-card",
        className,
      )}
    >
      {children}
      {selected && (
        <CircleCheck
          aria-hidden="true"
          className="absolute top-3.5 right-3.5 size-5 fill-primary text-primary-foreground"
        />
      )}
    </button>
  )
}
