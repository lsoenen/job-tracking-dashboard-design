"use client"

import { useEffect, useState } from "react"
import { Info, SlidersHorizontal } from "lucide-react"
import { toast } from "sonner"

import { useApplications } from "@/components/applications-provider"
import { useCanvasCount } from "@/components/canvas-count-provider"
import { DashboardSidebar } from "@/components/dashboard-sidebar"
import { JobPreferencesSheet } from "@/components/job-preferences-sheet"
import { JobMatchCard } from "@/components/onboarding/job-match-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { MatchProfile } from "@/lib/jobs/matching"
import { companyLogoUrl } from "@/lib/jobs/sources"
import {
  findCompany,
  formatSalaryRange,
  industryLabel,
  joinLabels,
  workplaceOptions,
  type JobMatch,
  type JobMatchResult,
} from "@/lib/onboarding"

function updatedLabel(iso: string | null) {
  if (!iso) return null
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return "Updated today"
  if (days === 1) return "Updated yesterday"
  return `Updated ${days} days ago`
}

function summaryChips(preferences: MatchProfile) {
  const { role, salary } = preferences
  const title = role.direction === "change" && role.targetRole.trim() ? role.targetRole.trim() : role.title.trim()
  const where = role.workplace === "near" ? `Near ${role.city.trim()}` : workplaceOptions.find((option) => option.id === role.workplace)?.label
  return [
    title,
    where,
    ...preferences.industries.map(industryLabel),
    ...preferences.companies.flatMap((id) => findCompany(id)?.name ?? []),
    salary.flexible ? "Flexible salary" : formatSalaryRange(salary.min, salary.max),
  ].filter((chip): chip is string => Boolean(chip))
}

/** Canvas: every strong match for the user's saved preferences, as cards, with preferences editable in place */
export function CanvasMatches({
  initialPreferences,
  initialResult,
  loadFailed,
  suggestedTitle,
}: {
  initialPreferences: MatchProfile | null
  initialResult: JobMatchResult | null
  loadFailed: boolean
  suggestedTitle: string
}) {
  const { applications, addApplication } = useApplications()
  const [preferences, setPreferences] = useState(initialPreferences)
  const [result, setResult] = useState(initialResult)
  const [error, setError] = useState<string | null>(loadFailed ? "We couldn't load jobs right now. Refresh the page to try again." : null)
  const [editing, setEditing] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)
  const { setCount } = useCanvasCount()

  // Keep the sidebar badge in step with what this page shows
  useEffect(() => {
    if (!loadFailed) setCount(result ? result.matches.length : null)
  }, [result, loadFailed, setCount])

  function isTracked(job: JobMatch) {
    return applications.some(
      (application) =>
        application.canvasJobId === job.id ||
        (application.company.toLowerCase() === job.company.name.toLowerCase() && application.role.toLowerCase() === job.title.toLowerCase()),
    )
  }

  async function save(job: JobMatch) {
    if (isTracked(job) || savingId) return
    setSavingId(job.id)
    const created = await addApplication({
      company: job.company.name,
      role: job.title,
      logo: companyLogoUrl(job.company.domain),
      sourceUrl: job.url ?? undefined,
      companyUrl: job.company.domain ? `https://${job.company.domain}` : undefined,
      status: "Interested",
      canvasJobId: job.id,
      nextStep: "Apply",
    })
    setSavingId(null)
    if (created) toast.success(`Saved to your tracker: ${job.title} at ${job.company.name}`)
  }

  const jobs = result?.matches ?? []

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <DashboardSidebar activePage="canvas" />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9">
          <section aria-labelledby="page-title" className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 id="page-title" className="text-[28px] font-semibold tracking-tight sm:text-[32px]">
                Canvas
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Open roles from company career pages that fit what you&apos;re looking for. Save one and it lands in your tracker.
              </p>
            </div>
            {preferences && (
              <Button variant="outline" onClick={() => setEditing(true)}>
                <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
                Edit preferences
              </Button>
            )}
          </section>

          {!preferences ? (
            <div className="flex flex-col items-start gap-4 rounded-xl bg-card p-6 ring-1 ring-foreground/10">
              <div>
                <h2 className="font-medium">Tell us what you&apos;re looking for</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pick your role, industries and salary range, and Canvas will show open roles that fit.
                </p>
              </div>
              <Button onClick={() => setEditing(true)}>
                <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
                Set your preferences
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">Based on</span>
                {summaryChips(preferences).map((chip) => (
                  <Badge key={chip} variant="outline">
                    {chip}
                  </Badge>
                ))}
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-dashed border-border p-4 text-sm">
                  {error}
                </p>
              )}

              {result && (
                <>
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {jobs.length} strong {jobs.length === 1 ? "match" : "matches"} from {result.companiesSearched} company career pages
                    {updatedLabel(result.updatedAt) ? ` · ${updatedLabel(result.updatedAt)}` : ""}
                  </p>
                  <CanvasNotice result={result} onEdit={() => setEditing(true)} />
                  {jobs.length > 0 && (
                    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                      {jobs.map((job) => {
                        const tracked = isTracked(job)
                        return (
                          <JobMatchCard
                            key={job.id}
                            job={job}
                            showReasons
                            saved={tracked}
                            onToggleSave={tracked || savingId === job.id ? undefined : () => void save(job)}
                          />
                        )
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>
      </div>

      <JobPreferencesSheet
        open={editing}
        onOpenChange={setEditing}
        preferences={preferences}
        suggestedTitle={suggestedTitle}
        onSaved={(saved, nextResult, saveError) => {
          setPreferences(saved)
          if (nextResult) setResult(nextResult)
          setError(saveError ?? null)
          toast.success("Preferences saved")
        }}
      />
    </div>
  )
}

function CanvasNotice({ result, onEdit }: { result: JobMatchResult; onEdit: () => void }) {
  const notes: string[] = []
  if (result.matches.length === 0) {
    notes.push("No strong matches right now. We only show roles that fit you well; try widening your salary range, adding an industry, or choosing “Anywhere in the US”.")
  }
  if (result.unlistedCompanies.length > 0) {
    notes.push(
      `${joinLabels(result.unlistedCompanies)} ${result.unlistedCompanies.length === 1 ? "doesn't" : "don't"} publish a public job board, so we can't show ${result.unlistedCompanies.length === 1 ? "its" : "their"} openings.`,
    )
  }
  if (notes.length === 0) return null

  return (
    <div className="flex gap-3 rounded-xl bg-muted/70 p-4 text-sm">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col items-start gap-1.5">
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        {result.matches.length === 0 && (
          <Button variant="link" className="h-auto px-0" onClick={onEdit}>
            Edit preferences
          </Button>
        )}
      </div>
    </div>
  )
}
