import { cn } from "cn"

/**
 * The LinkedIn mark from the design (public/icons/linkedin.svg). Drawn as a mask so it takes
 * the current text color and works in dark mode.
 */
export function LinkedInIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden="true"
      data-icon="inline-start"
      className={cn("inline-block size-4 shrink-0 bg-current", className)}
      style={{
        maskImage: "url(/icons/linkedin.svg)",
        WebkitMaskImage: "url(/icons/linkedin.svg)",
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
      {...props}
    />
  )
}
