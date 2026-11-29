"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Inbox, Info, SlidersHorizontal } from "lucide-react"
import { toast } from "sonner"

import { useApplications } from "@/components/applications-provider"
import { useMatchesCount } from "@/components/matches-count-provider"
import { DashboardSidebar } from "@/components/dashboard-sidebar"
import { JobPreferencesSheet } from "@/components/job-preferences-sheet"
import { JobMatchCard } from "@/components/onboarding/job-match-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { MatchProfile } from "@/lib/jobs/matching"
import { companyLogoUrl } from "@/lib/jobs/sources"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import {
  findCompany,
  formatSalaryRange,
  industryLabel,
  joinLabels,
  workplaceOptions,
  type JobMatch,
  type JobMatchResult,
} from "@/lib/onboarding"

/** Remembers what someone did with a job (job_events), so dismissed jobs stay hidden next time */
async function recordEvent(jobId: string, action: "saved" | "dismissed") {
  const { error } = await createClient().from("job_events").insert({ job_id: jobId, action })
  // Already recorded (e.g. dismissed, undone in another tab, dismissed again) counts as done
  if (error && error.code !== "23505") {
    console.error(`Recording "${action}" failed:`, error.message)
    return false
  }
  return true
}

async function forgetEvent(jobId: string, action: "saved" | "dismissed") {
  const { error } = await createClient().from("job_events").delete().eq("job_id", jobId).eq("action", action)
  if (error) console.error(`Undoing "${action}" failed:`, error.message)
}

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

/** Matches: every strong match for the user's saved preferences, as cards, with preferences editable in place */
export function MatchesInbox({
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
  const router = useRouter()
  const { applications, addApplication, deleteApplication } = useApplications()
  const [preferences, setPreferences] = useState(initialPreferences)
  const [result, setResult] = useState(initialResult)
  const [error, setError] = useState<string | null>(loadFailed ? "We couldn't load jobs right now. Refresh the page to try again." : null)
  const [editing, setEditing] = useState(false)
  // Matches is an inbox: saved jobs move to the tracker, dismissed ones are hidden
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set())
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set())
  const [busyId, setBusyId] = useState<string | null>(null)
  const { setCount } = useMatchesCount()

  function isTracked(job: JobMatch) {
    return applications.some(
      (application) =>
        application.canvasJobId === job.id ||
        (application.company.toLowerCase() === job.company.name.toLowerCase() && application.role.toLowerCase() === job.title.toLowerCase()),
    )
  }

  const allJobs = result?.matches ?? []
  const jobs = allJobs.filter((job) => !dismissed.has(job.id) && !isTracked(job))

  // Keep the sidebar badge in step with what's left to review
  useEffect(() => {
    if (!loadFailed) setCount(result ? jobs.length : null)
  }, [result, loadFailed, setCount, jobs.length])

  function setIn(setter: typeof setLeaving, id: string, present: boolean) {
    setter((current) => {
      const next = new Set(current)
      if (present) next.add(id)
      else next.delete(id)
      return next
    })
  }

  /** Fades the card out while `work` runs; if the work fails, the card comes back */
  async function leaveWhile(job: JobMatch, work: () => Promise<boolean>) {
    setBusyId(job.id)
    setIn(setLeaving, job.id, true)
    const [ok] = await Promise.all([work(), new Promise((resolve) => setTimeout(resolve, 220))])
    setIn(setLeaving, job.id, false)
    setBusyId(null)
    return ok
  }

  async function save(job: JobMatch) {
    if (busyId || isTracked(job)) return
    let createdId: string | null = null
    const ok = await leaveWhile(job, async () => {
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
      createdId = created?.id ?? null
      return Boolean(created)
    })
    if (!ok || !createdId) return // the tracker already showed what went wrong
    void recordEvent(job.id, "saved")
    const applicationId: string = createdId

    toast("Added to Applications", {
      description: `${job.title} at ${job.company.name}`,
      // Black with white text (Sonner reads these variables; its action button inverts them)
      style: { "--normal-bg": "#000", "--normal-text": "#fff", "--normal-border": "#000" } as React.CSSProperties,
      descriptionClassName: "!text-white/70",
      action: {
        label: "Undo",
        onClick: () => {
          // Back to Matches: remove the tracker entry that was just added
          void deleteApplication(applicationId).then((removed) => {
            if (removed) void forgetEvent(job.id, "saved")
          })
        },
      },
      cancel: { label: "View", onClick: () => router.push("/applications") },
    })
  }

  async function dismiss(job: JobMatch) {
    if (busyId) return
    const ok = await leaveWhile(job, () => recordEvent(job.id, "dismissed"))
    if (!ok) {
      toast.error("We couldn't hide this job. Please try again.")
      return
    }
    setIn(setDismissed, job.id, true)

    toast("Hidden from Matches", {
      description: `${job.title} at ${job.company.name}`,
      action: {
        label: "Undo",
        onClick: () => {
          setIn(setDismissed, job.id, false)
          void forgetEvent(job.id, "dismissed")
        },
      },
    })
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <DashboardSidebar activePage="matches" />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9">
          <section aria-labelledby="page-title" className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 id="page-title" className="text-[28px] font-semibold tracking-tight sm:text-[32px]">
                Matches
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                New roles from company career pages that fit what you&apos;re looking for. Save the ones you want to your tracker and
                set aside the rest.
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
                  Pick your role, industries and salary range, and Matches will show open roles that fit.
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
                    {jobs.length} {jobs.length === 1 ? "role" : "roles"} to review from {result.companiesSearched} company career pages
                    {updatedLabel(result.updatedAt) ? ` · ${updatedLabel(result.updatedAt)}` : ""}
                  </p>
                  <MatchesNotice result={result} onEdit={() => setEditing(true)} />
                  {allJobs.length > 0 && jobs.length === 0 && (
                    <div className="flex flex-col items-center gap-2 rounded-xl bg-card px-6 py-10 text-center ring-1 ring-foreground/10">
                      <Inbox aria-hidden="true" className="size-6 text-muted-foreground" />
                      <p className="font-medium">You&apos;re all caught up</p>
                      <p className="max-w-md text-sm text-muted-foreground">
                        Every match has been saved to your tracker or set aside. New roles are checked daily.
                      </p>
                    </div>
                  )}
                  {jobs.length > 0 && (
                    <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-label="Roles to review">
                      {jobs.map((job) => (
                        <li
                          key={job.id}
                          className={cn(
                            "flex transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
                            leaving.has(job.id) && "scale-[0.97] opacity-0",
                          )}
                        >
                          <JobMatchCard
                            job={job}
                            showReasons
                            className="w-full"
                            busy={busyId !== null}
                            onSave={() => void save(job)}
                            onDismiss={() => void dismiss(job)}
                          />
                        </li>
                      ))}
                    </ul>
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

function MatchesNotice({ result, onEdit }: { result: JobMatchResult; onEdit: () => void }) {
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
