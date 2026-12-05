import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { companyInitials } from "@/lib/data"
import { avatarTint } from "@/lib/avatar-tint"
import { companyLogoUrl } from "@/lib/jobs/sources"
import { logoSrc } from "@/lib/logos"
import type { OnboardingCompany } from "@/lib/onboarding"
import { cn } from "@/lib/utils"

/** A company's logo in a rounded tile, with initials while it loads or if it can't */
export function CompanyLogo({
  company,
  className,
}: {
  company: Pick<OnboardingCompany, "name" | "domain">
  className?: string
}) {
  const src = logoSrc(companyLogoUrl(company.domain))

  return (
    <Avatar className={cn("size-9 rounded-lg bg-card after:rounded-lg", className)}>
      {src && <AvatarImage src={src} alt="" className="rounded-lg p-1 object-contain" />}
      <AvatarFallback style={avatarTint(company.name)} className="rounded-lg text-xs font-medium">{companyInitials(company.name)}</AvatarFallback>
    </Avatar>
  )
}
