import { Heart } from "lucide-react"

import { CompanyLogo } from "@/components/onboarding/company-logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatSalaryRange, industryLabel, postedLabel, type JobMatch } from "@/lib/onboarding"
import { cn } from "@/lib/utils"

/** One job match: who, where, pay, and a heart to save it to the tracker */
export function JobMatchCard({
  job,
  saved,
  onToggleSave,
  className,
}: {
  job: JobMatch
  saved: boolean
  /** Leave out for a static preview */
  onToggleSave?: () => void
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-3 rounded-xl bg-card p-4 text-sm ring-1 ring-foreground/10", className)}>
      <div className="flex items-start gap-3">
        <CompanyLogo company={job.company} />
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug">{job.title}</p>
          <p className="truncate text-muted-foreground">
            {job.company.name} <span aria-hidden="true">·</span> {job.location}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-pressed={saved}
          aria-label={saved ? `Unsave ${job.title} at ${job.company.name}` : `Save ${job.title} at ${job.company.name}`}
          onClick={onToggleSave}
          disabled={!onToggleSave}
          className="disabled:opacity-100"
        >
          <Heart className={cn(saved ? "fill-rose-500 text-rose-500" : "text-foreground")} />
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">{formatSalaryRange(job.salaryMin, job.salaryMax)}</Badge>
        <Badge variant="outline">{job.isTargetCompany ? "Target company" : industryLabel(job.company.industry)}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {job.source} · {postedLabel(job.postedDaysAgo)}
      </p>
    </div>
  )
}
