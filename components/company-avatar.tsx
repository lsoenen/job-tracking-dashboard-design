import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { avatarTint } from "@/lib/avatar-tint"
import { logoDevEnabled, logoSrc } from "@/lib/logos"
import { cn } from "@/lib/utils"

/** A company's logo in a circle, with tinted initials while it loads or when there isn't one */
export function CompanyAvatar({
  company,
  logo,
  initials,
  className,
  fallbackClassName,
}: {
  company: string
  logo?: string
  initials: string
  className?: string
  fallbackClassName?: string
}) {
  const src = logoSrc(logo, 96)
  return (
    <Avatar className={cn("size-7 shrink-0 rounded-full border-0 bg-background after:hidden", className)}>
      {src && <AvatarImage src={src} alt={`${company} logo`} className="rounded-full object-contain" />}
      <AvatarFallback style={avatarTint(company)} className={cn("rounded-full text-[11px] font-medium", fallbackClassName)}>
        {initials}
      </AvatarFallback>
    </Avatar>
  )
}

/** Logo.dev's free plan asks for a visible link near logos in commercial apps */
export function LogoAttribution({ className }: { className?: string }) {
  if (!logoDevEnabled) return null
  return (
    <a
      href="https://logo.dev"
      target="_blank"
      rel="noopener noreferrer"
      className={cn("text-xs text-muted-foreground underline-offset-4 hover:underline", className)}
    >
      Logos provided by Logo.dev
    </a>
  )
}
