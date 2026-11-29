import Link from "next/link"
import { ArrowRight, BriefcaseBusiness, CalendarCheck, Search, type LucideIcon } from "lucide-react"

import { CompanyLogo } from "@/components/onboarding/company-logo"
import { JobMatchCard } from "@/components/onboarding/job-match-card"
import { PursuitLogo } from "@/components/pursuit-logo"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { findCompany, findJob, onboardingSteps, type JobMatch } from "@/lib/onboarding"

const benefits: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Search,
    title: "Roles that actually fit",
    description: "Openings from LinkedIn, Indeed and Wellfound, filtered to your industries, companies and salary.",
  },
  {
    icon: BriefcaseBusiness,
    title: "A tracker that's already started",
    description: "Save the jobs you like and they land in your tracker, ready to apply.",
  },
  {
    icon: CalendarCheck,
    title: "A clear next step, every week",
    description: "We'll suggest what to do next, from follow-ups to portfolio tweaks.",
  },
]

function previewJob(id: string): JobMatch | null {
  const job = findJob(id)
  const company = job && findCompany(job.companyId)
  return job && company ? { ...job, company, isTargetCompany: true } : null
}

export function WelcomeScreen() {
  const previews = ["stripe-payments", "oscar-member"].flatMap((id) => previewJob(id) ?? [])
  const stripe = previews[0]

  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-10 lg:px-[120px] lg:py-16">
      <Link href="/" aria-label="Pursuit home">
        <PursuitLogo />
      </Link>

      <div className="mx-auto mt-16 grid max-w-[1200px] gap-16 lg:mt-28 lg:grid-cols-[minmax(0,560px)_minmax(0,456px)] lg:justify-between">
        <section>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Welcome to Pursuit</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Find your next design role, with a plan to get there.
          </h1>
          <p className="mt-6 text-muted-foreground">
            Answer 4 quick questions about what you&apos;re looking for. We&apos;ll match you with real openings and start
            your tracker for you.
          </p>

          <ul className="mt-8 flex flex-col gap-5">
            {benefits.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card ring-1 ring-foreground/10">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <span className="text-sm">
                  <span className="block font-medium">{title}</span>
                  <span className="mt-1 block text-muted-foreground">{description}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link href={onboardingSteps[0].href} className={buttonVariants({ size: "lg", className: "h-11 w-fit px-5" })}>
              Get started
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
            <p className="text-xs text-muted-foreground">Takes about 2 minutes. You can change anything later.</p>
          </div>

          <ol className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground" aria-label="Steps">
            {onboardingSteps.map((step, index) => (
              <li key={step.id} className="flex items-center gap-3">
                {index > 0 && <span aria-hidden="true" className="h-px w-5 bg-border" />}
                {index + 1} {step.label === "Salary range" ? "Salary" : step.label}
              </li>
            ))}
          </ol>
        </section>

        <section aria-label="A preview of what you'll get" className="flex flex-col gap-4">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">A preview of what you&apos;ll get</p>
          {previews.map((job) => (
            <JobMatchCard key={job.id} job={job} saved />
          ))}
          {stripe && (
            <Card className="gap-4 px-4">
              <div className="flex items-center justify-between text-sm">
                <p className="font-medium">Your tracker</p>
                <p className="text-xs text-muted-foreground">2 saved · 0 applied</p>
              </div>
              <div className="flex items-center gap-3">
                <CompanyLogo company={stripe.company} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">{stripe.title}</p>
                  <p className="truncate text-muted-foreground">
                    {stripe.company.name} · {stripe.location}
                  </p>
                </div>
                <Badge variant="secondary">Interested</Badge>
                <span className={buttonVariants({ variant: "outline", size: "sm" })}>Apply</span>
              </div>
            </Card>
          )}
        </section>
      </div>
    </main>
  )
}
