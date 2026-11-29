import { cn } from "@/lib/utils"

/** Horizontal Pursuit logo: the mark plus the wordmark */
export function PursuitLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <img src="/pursuit-mark.svg" alt="" width={32} height={32} className="size-8 shrink-0" />
      <img src="/pursuit-wordmark.svg" alt="Pursuit" width={76} height={24} className="h-6 w-[76px] max-w-none" />
    </span>
  )
}
