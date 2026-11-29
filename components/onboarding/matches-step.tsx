"use client"

import { useState } from "react"
import Link from "next/link"

import { JobMatchCard } from "@/components/onboarding/job-match-card"
import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { SectionLabel, StepFooter, StepHeader } from "@/components/onboarding/step-layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { effectiveSalary, findCompany, formatSalaryRange, industryLabel, matchJobs } from "@/lib/onboarding"

const initiallyShown = 6

export function MatchesStep() {
  const { answers, toggle, finish, isFinishing } = useOnboarding()
  const [showAll, setShowAll] = useState(false)

  const matches = matchJobs(answers)
  const shown = showAll ? matches : matches.slice(0, initiallyShown)
  const savedCount = matches.filter((job) => answers.savedJobIds.includes(job.id)).length
  const salary = effectiveSalary(answers)
  const basedOn = [
    ...answers.companies.flatMap((id) => findCompany(id)?.name ?? []),
    ...answers.industries.map(industryLabel),
    salary.flexible ? "Flexible salary" : formatSalaryRange(salary.min, salary.max),
  ]

  return (
    <>
      <StepHeader
        title="Jobs that match your search"
        description="We found these on job boards using your role, industries, companies and salary range. Save the ones you like to start your tracker."
      />

      <section className="mt-8 flex flex-col gap-5" aria-label="Job matches">
        <SectionLabel count={`${savedCount} saved`}>
          {matches.length} {matches.length === 1 ? "match" : "matches"} from LinkedIn, Indeed and Wellfound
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

        {matches.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {shown.map((job) => (
              <JobMatchCard
                key={job.id}
                job={job}
                saved={answers.savedJobIds.includes(job.id)}
                onToggleSave={() => toggle("savedJobIds", job.id)}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No matches in that salary range yet. Go back and widen it, or tick &ldquo;I&apos;m flexible on salary&rdquo;.
          </p>
        )}

        {matches.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <p>
              Showing {shown.length} of {matches.length}. Saved jobs land in your tracker as &ldquo;Interested&rdquo;.
            </p>
            {matches.length > initiallyShown && (
              <Button variant="link" className="h-auto px-0" onClick={() => setShowAll((value) => !value)}>
                {showAll ? "Show fewer" : `Show all ${matches.length}`}
              </Button>
            )}
          </div>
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
