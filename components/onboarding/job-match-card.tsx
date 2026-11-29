import { Check, ExternalLink, Heart, ListPlus, TriangleAlert, X } from "lucide-react"

import { CompanyLogo } from "@/components/onboarding/company-logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatSalaryRange, industryLabel, postedLabel, type JobMatch } from "@/lib/onboarding"
import { cn } from "@/lib/utils"

/** One job match: who, where, pay (when the posting states it), why it fits, and a heart to save it */
export function JobMatchCard({
  job,
  saved = false,
  onToggleSave,
  onSave,
  onDismiss,
  busy = false,
  showReasons = false,
  className,
}: {
  job: JobMatch
  saved?: boolean
  /** Heart toggle (onboarding). Leave out for a static preview */
  onToggleSave?: () => void
  /** Inbox actions (Matches): replace the heart with "Add to tracker" and "Not interested" */
  onSave?: () => void
  onDismiss?: () => void
  busy?: boolean
  showReasons?: boolean
  className?: string
}) {
  const inbox = Boolean(onSave || onDismiss)
  const tag = job.isTargetCompany ? "Target company" : job.company.industry ? industryLabel(job.company.industry) : null

  return (
    <div className={cn("flex flex-col gap-3 rounded-xl bg-card p-4 text-sm ring-1 ring-foreground/10", className)}>
      <div className="flex items-start gap-3">
        <CompanyLogo company={job.company} />
        <div className="min-w-0 flex-1">
          {job.url ? (
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-start gap-1 font-medium leading-snug hover:underline"
            >
              {job.title}
              <ExternalLink aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span className="sr-only">(opens the posting in a new tab)</span>
            </a>
          ) : (
            <p className="font-medium leading-snug">{job.title}</p>
          )}
          <p className="truncate text-muted-foreground">
            {job.company.name} <span aria-hidden="true">·</span> {job.location}
          </p>
        </div>
        {!inbox && (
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
        )}
      </div>

      {(job.salaryMin !== null && job.salaryMax !== null) || tag ? (
        <div className="flex flex-wrap gap-2">
          {job.salaryMin !== null && job.salaryMax !== null && (
            <Badge variant="outline">{formatSalaryRange(job.salaryMin, job.salaryMax)}</Badge>
          )}
          {tag && <Badge variant="outline">{tag}</Badge>}
        </div>
      ) : null}

      {showReasons && job.matchReasons.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Why this matches">
          {job.matchReasons.map((reason) => (
            <li key={reason} className="flex items-start gap-2">
              <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>{reason}</span>
            </li>
          ))}
          {job.concerns.map((concern) => (
            <li key={concern} className="flex items-start gap-2 text-muted-foreground">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>{concern}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-auto text-xs text-muted-foreground">
        {job.source}
        {job.postedDaysAgo !== null && <> · {postedLabel(job.postedDaysAgo)}</>}
      </p>

      {inbox && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          {onSave && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onSave}
              disabled={busy}
              aria-label={`Add ${job.title} at ${job.company.name} to your tracker`}
            >
              <ListPlus data-icon="inline-start" aria-hidden="true" />
              Add to tracker
            </Button>
          )}
          {onDismiss && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onDismiss}
              disabled={busy}
              aria-label={`Not interested in ${job.title} at ${job.company.name}`}
            >
              <X data-icon="inline-start" aria-hidden="true" />
              Not interested
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
