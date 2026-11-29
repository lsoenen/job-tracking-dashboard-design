"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Info, LoaderCircle, RotateCw } from "lucide-react"

import { JobMatchCard } from "@/components/onboarding/job-match-card"
import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { SectionLabel, StepFooter, StepHeader } from "@/components/onboarding/step-layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { effectiveSalary, findCompany, formatSalaryRange, industryLabel, joinLabels, type JobMatchResult } from "@/lib/onboarding"

function updatedLabel(iso: string | null) {
  if (!iso) return null
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return "Updated today"
  if (days === 1) return "Updated yesterday"
  return `Updated ${days} days ago`
}

export function MatchesStep() {
  const { answers, toggle, matches, loadMatches, finish, isFinishing } = useOnboarding()

  // Fetch on arrival, and again whenever earlier answers change (loadMatches skips repeats)
  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  const result = matches.status === "ready" ? matches.result : null
  const shown = result?.matches ?? []
  const savedCount = shown.filter((job) => answers.savedJobIds.includes(job.id)).length
  const salary = effectiveSalary(answers)
  const basedOn = [
    answers.role.direction === "change" && answers.role.targetRole.trim() ? answers.role.targetRole.trim() : answers.role.title.trim(),
    ...answers.companies.flatMap((id) => findCompany(id)?.name ?? []),
    ...answers.industries.map(industryLabel),
    salary.flexible ? "Flexible salary" : formatSalaryRange(salary.min, salary.max),
  ].filter(Boolean)

  return (
    <>
      <StepHeader
        title="Jobs that match your search"
        description="We searched company career pages using your role, industries, companies and salary range. Save the ones you like to start your tracker."
      />

      <section className="mt-8 flex flex-col gap-5" aria-label="Job matches" aria-busy={matches.status === "loading"}>
        <SectionLabel count={result ? `${savedCount} saved` : undefined}>
          {result
            ? `${shown.length} strong ${shown.length === 1 ? "match" : "matches"} from ${result.companiesSearched} company career pages`
            : "Searching company career pages"}
        </SectionLabel>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Based on</span>
          {basedOn.map((item) => (
            <Badge key={item} variant="outline">
              {item}
            </Badge>
          ))}
          <Link href="/onboarding/role" className="px-1 text-xs font-medium hover:underline">
            Edit
          </Link>
        </div>

        {(matches.status === "loading" || matches.status === "idle") && <LoadingMatches />}

        {matches.status === "error" && (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border p-6 text-sm">
            <p>{matches.error}</p>
            <Button variant="outline" onClick={() => loadMatches({ force: true })}>
              <RotateCw data-icon="inline-start" aria-hidden="true" />
              Try again
            </Button>
          </div>
        )}

        {result && <MatchesNotice result={result} />}

        {shown.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {shown.map((job) => (
              <JobMatchCard
                key={job.id}
                job={job}
                showReasons
                saved={answers.savedJobIds.includes(job.id)}
                onToggleSave={() => toggle("savedJobIds", job.id)}
              />
            ))}
          </div>
        )}

        {result && (
          <p className="text-sm text-muted-foreground">
            {[
              updatedLabel(result.updatedAt),
              "Each role links to the company's own posting. Saved jobs land in your tracker as “Interested”.",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </section>

      <StepFooter
        hint={
          savedCount > 0
            ? `${savedCount} saved · We'll add ${savedCount === 1 ? "it" : "them"} to your application tracker`
            : "Save a few to start your tracker, or skip for now"
        }
        nextLabel="Go to my dashboard"
        onNext={finish}
        pending={isFinishing}
      />
    </>
  )
}

function LoadingMatches() {
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        Checking open roles and picking the best fits. This takes a few seconds.
      </p>
      <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-36 animate-pulse rounded-xl bg-card ring-1 ring-foreground/10" />
        ))}
      </div>
    </div>
  )
}

/** Honest context: few or no strong matches, companies we can't see into, or ranking without AI */
function MatchesNotice({ result }: { result: JobMatchResult }) {
  const count = result.matches.length
  const notes: string[] = []

  if (count === 0) {
    notes.push(
      "No strong matches right now. We only show roles that fit you well, so try widening your salary range, picking another industry, or choosing “Anywhere in the US”.",
    )
  } else if (count < 3) {
    notes.push(
      `Only ${count} strong ${count === 1 ? "match" : "matches"} right now. We'd rather show you a few good roles than pad the list. New roles are checked daily.`,
    )
  }
  if (result.unlistedCompanies.length > 0) {
    notes.push(
      `${joinLabels(result.unlistedCompanies)} ${result.unlistedCompanies.length === 1 ? "doesn't" : "don't"} publish a public job board, so we couldn't check ${result.unlistedCompanies.length === 1 ? "its" : "their"} openings.`,
    )
  }
  if (result.rankedWith === "rules" && count > 0) {
    notes.push("Ranked by our matching rules this time; AI ranking was unavailable.")
  }
  if (notes.length === 0) return null

  return (
    <div className="flex gap-3 rounded-xl bg-muted/70 p-4 text-sm">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col gap-1.5">
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>
    </div>
  )
}
