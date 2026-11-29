"use client"

import { Slider as SliderPrimitive } from "@base-ui/react/slider"

import { cn } from "@/lib/utils"

/** Pass an array as `value` for a range with one thumb per value */
function Slider({
  className,
  thumbLabels,
  ...props
}: SliderPrimitive.Root.Props<number | readonly number[]> & { thumbLabels?: string[] }) {
  const values = Array.isArray(props.value ?? props.defaultValue)
    ? (props.value ?? props.defaultValue) as readonly number[]
    : [0]

  return (
    <SliderPrimitive.Root data-slot="slider" className={cn("w-full touch-none select-none", className)} {...props}>
      <SliderPrimitive.Control className="flex h-5 w-full items-center">
        <SliderPrimitive.Track className="relative h-1 w-full rounded-full bg-muted">
          <SliderPrimitive.Indicator className="rounded-full bg-primary" />
          {values.map((_, index) => (
            <SliderPrimitive.Thumb
              key={index}
              index={index}
              aria-label={thumbLabels?.[index]}
              className="size-4 rounded-full border-2 border-primary bg-background shadow-sm outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50 data-dragging:ring-3 data-dragging:ring-ring/30"
            />
          ))}
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
