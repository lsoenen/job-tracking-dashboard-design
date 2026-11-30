import type { CSSProperties, ReactNode } from "react"
import Link from "next/link"
import { ArrowRight, CircleCheck, FileText, MessageSquareText, Users, type LucideIcon } from "lucide-react"

import {
  ApplicationsPreview,
  DashboardPreview,
  DraftMessagePreview,
  InterviewPrepPreview,
  InterviewRateCard,
  MatchesPreview,
  MaterialsPreview,
  NextStepsPreview,
  PipelinePreview,
  WhoToLookForPreview,
} from "@/components/marketing/product-previews"
import { CompanyLogo } from "@/components/onboarding/company-logo"
import { PursuitLogo } from "@/components/pursuit-logo"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

const eyebrow = "text-xs font-medium tracking-wide text-muted-foreground uppercase"

export function LandingPage() {
  return (
    <div className="bg-card text-foreground">
      <SiteHeader />
      <main>
        <Hero />
        <LogoStrip />
        <WhyPursuit />
        <div id="features" className="scroll-mt-20">
          <FeatureRow
            badge="Free"
            title="Pursuit tells you what to do next"
            description="Every application gets one clear next move, lined up on your dashboard by when it's due: prep for tomorrow's recruiter screen, message the hiring manager, nudge a recruiter who's gone quiet. Each reminder has a button that takes you straight to doing it, and when you're done, Pursuit schedules the next one."
            points={[
              "Interview prep, right before the interview",
              "Reach-outs on the day you planned them",
              "Follow-up nudges when a week goes quiet",
              "One click from reminder to done",
            ]}
            visual={<NextStepsPreview />}
            tint="primary"
            highlighted
          />
          <FeatureRow
            badge="AI-assisted"
            title="A tailored resume and cover letter for every role"
            description="One click rewrites your resume and drafts a cover letter for the exact posting. They download as Word files that keep your design and sound like you."
            points={["Keeps your own resume's layout and fonts", "Shows exactly what changed, and why", "Download as .docx, ready to send"]}
            visual={<MaterialsPreview />}
            tint="neutral"
            reverse
          />
          <FeatureRow
            badge="AI-assisted"
            title="See who's behind every job posting"
            description="Pursuit reads the posting and tells you who to find: the likely hiring manager, future teammates, the recruiter. Each one comes with the reason, straight from the posting."
            points={["A ranked list: start with the top three", "One-click LinkedIn search for each role", "Nothing is scraped. You stay in control"]}
            visual={<WhoToLookForPreview />}
            tint="neutral"
          />
          <FeatureRow
            badge="AI-assisted"
            title="Messages that get replies"
            description="Pick how you'll send it and the tone, and Pursuit drafts a short, specific note from your profile and the posting. Copy it, send it, and we'll remind you to follow up."
            points={["Connection notes, LinkedIn messages or email", "Warm, direct or brief, always editable", "Follow-up reminders five days later"]}
            visual={<DraftMessagePreview />}
            tint="neutral"
            reverse
          />
          <FeatureRow
            badge="AI-assisted"
            title="Practice for the person you're meeting"
            description="A recruiter screen isn't a hiring manager interview. Choose who you're meeting and get the questions they're likely to ask about this role, with what each one is really testing."
            points={["Recruiter, hiring manager, team or executive", "Answer angles drawn from your experience", "Your notes and progress are saved"]}
            visual={<InterviewPrepPreview />}
            tint="neutral"
          />
          <FeatureRow
            badge="Free"
            title="See what's working"
            description="Your numbers, explained. Know whether to send more applications, sharpen your portfolio or lean on your network."
            points={["Response and interview rates, benchmarked", "Your whole pipeline at a glance", "Weekly activity against your goal"]}
            visual={
              <div className="flex flex-col gap-4">
                <InterviewRateCard className="w-full max-w-60 shadow-lg shadow-foreground/5" />
                <PipelinePreview className="shadow-lg shadow-foreground/5" />
              </div>
            }
            tint="neutral"
            reverse
          />
          <FeatureRow
            badge="Free"
            title="Every application, in one clean list"
            description="Log a role in seconds and always know where it stands. No more digging through emails to remember who you talked to."
            points={["Stages from saved to offer", "A next step on every application", "Search and filter instantly"]}
            visual={<ApplicationsPreview />}
            tint="neutral"
          />
          <FeatureRow
            badge="Pro · Coming soon"
            title="Matches worth your time"
            description="Tell us your industries, companies and salary. We'll surface roles from company career pages that actually fit, and save them to your tracker in one tap."
            points={["Roles straight from company career pages", "Filtered to what you care about", "Save a job and it's tracked automatically"]}
            visual={<MatchesPreview />}
            tint="primary"
            reverse
          />
        </div>
        <HowItWorks />
        <Pricing />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1200px] items-center justify-between gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Pursuit home">
          <PursuitLogo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-8 text-sm md:flex">
          <a href="#how-it-works" className="hover:text-muted-foreground">How it works</a>
          <a href="#features" className="hover:text-muted-foreground">Features</a>
          <a href="#pricing" className="hover:text-muted-foreground">Pricing</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
            Log in
          </Link>
          <Link href="/signup" className={buttonVariants()}>
            Start free
          </Link>
        </div>
      </div>
    </header>
  )
}

/** Email box that carries the address over to the sign-up form */
function SignupCapture({ dark = false }: { dark?: boolean }) {
  return (
    <form action="/signup" method="get" className="mx-auto flex w-full max-w-[540px] flex-col gap-3 sm:flex-row">
      <Input
        type="email"
        name="email"
        required
        autoComplete="email"
        placeholder="you@email.com"
        aria-label="Email address"
        className={cn("h-11 flex-1 bg-card px-3 text-base", dark && "border-transparent text-foreground")}
      />
      <Button type="submit" className="h-11 px-5">
        Create free account
        <ArrowRight data-icon="inline-end" aria-hidden="true" />
      </Button>
    </form>
  )
}

/** Staggers the hero's load-in animation: each step starts 90ms after the last */
function reveal(step: number) {
  return { "--reveal-delay": `${100 + step * 90}ms` } as CSSProperties
}

function Hero() {
  return (
    <section className="bg-gradient-to-b from-card via-card to-accent/60 px-4 pt-20 pb-24 text-center sm:px-6">
      <div className="hero-reveal" style={reveal(0)}>
        <Badge variant="outline">Built for product designers</Badge>
      </div>
      <h1
        className="hero-reveal mx-auto mt-6 max-w-4xl text-5xl font-semibold tracking-tighter text-balance sm:text-7xl"
        style={reveal(1)}
      >
        Apply smarter. Reach the right people. Walk in prepared.
      </h1>
      <p className="hero-reveal mx-auto mt-6 max-w-2xl text-lg text-muted-foreground" style={reveal(2)}>
        Pursuit tells you the next step on every application, then helps you take it: a tailored resume and cover letter,
        the right person to message, the note to send, and prep for each interview.
      </p>
      <div className="hero-reveal mt-8" style={reveal(3)}>
        <SignupCapture />
      </div>
      <p className="hero-reveal mt-4 text-sm text-muted-foreground" style={reveal(4)}>
        Free forever for tracking. No credit card needed.
      </p>
      <div className="hero-reveal hero-reveal-media mx-auto mt-14 max-w-[1120px]" style={reveal(5)}>
        <DashboardPreview />
      </div>
    </section>
  )
}

const stripCompanies = [
  { name: "Stripe", domain: "stripe.com" },
  { name: "JPMorgan Chase", domain: "jpmorganchase.com" },
  { name: "Notion", domain: "notion.so" },
  { name: "Figma", domain: "figma.com" },
  { name: "Airbnb", domain: "airbnb.com" },
  { name: "Spotify", domain: "spotify.com" },
  { name: "Robinhood", domain: "robinhood.com" },
  { name: "Plaid", domain: "plaid.com" },
  { name: "Headspace", domain: "headspace.com" },
]

function LogoStrip() {
  return (
    <section className="border-b border-border px-4 py-14 text-center">
      <p className="text-sm text-muted-foreground">Track and land roles at companies like</p>
      <ul className="mt-6 flex flex-wrap justify-center gap-6">
        {stripCompanies.map((company) => (
          <li key={company.name} title={company.name}>
            <CompanyLogo company={company} className="size-11" />
            <span className="sr-only">{company.name}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const reasons: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: FileText,
    title: "Tailored in a click",
    description: "A resume and cover letter written for each posting, in your own format and voice.",
  },
  {
    icon: Users,
    title: "The right people, the right note",
    description: "See who's behind every role, then send a message that actually gets a reply.",
  },
  {
    icon: MessageSquareText,
    title: "Ready for every interview",
    description: "Practice the questions your recruiter, hiring manager or future team will really ask.",
  },
]

function WhyPursuit() {
  return (
    <section className="bg-background px-4 py-24 sm:px-6">
      <div className="mx-auto max-w-[1200px] text-center">
        <p className={eyebrow}>Why Pursuit</p>
        <h2 className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Job hunting shouldn&apos;t feel like a second job.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
          Most trackers just store your applications. Pursuit does the next step with you, from the first draft to the
          final round.
        </p>
        <div className="mt-12 grid gap-6 text-left md:grid-cols-3">
          {reasons.map(({ icon: Icon, title, description }) => (
            <Card key={title} className="gap-4 px-7 py-7">
              <span className="flex size-11 items-center justify-center rounded-lg ring-1 ring-foreground/10">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <h3 className="text-lg font-medium">{title}</h3>
              <p className="text-muted-foreground">{description}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item} className="flex items-center gap-3 font-medium">
          <CircleCheck aria-hidden="true" className="size-5 shrink-0 fill-primary text-primary-foreground" />
          {item}
        </li>
      ))}
    </ul>
  )
}

function FeatureRow({
  badge,
  title,
  description,
  points,
  visual,
  tint,
  reverse = false,
  highlighted = false,
}: {
  badge: string
  title: string
  description: string
  points: string[]
  visual: ReactNode
  tint: "neutral" | "primary"
  reverse?: boolean
  /** A tinted band that sets the section apart from the rest */
  highlighted?: boolean
}) {
  const isPro = badge.startsWith("Pro")
  return (
    <section className={cn("px-4 py-20 sm:px-6 lg:py-28", highlighted && "bg-primary/[0.04]")}>
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div className={cn("min-w-0", reverse && "lg:order-2")}>
          <Badge variant="outline" className={cn(isPro && "border-primary/30 text-primary")}>
            {badge}
          </Badge>
          <h2 className="mt-5 text-4xl font-semibold tracking-tight text-balance">{title}</h2>
          <p className="mt-5 text-lg text-muted-foreground">{description}</p>
          <div className="mt-8">
            <CheckList items={points} />
          </div>
        </div>
        <div
          className={cn(
            "min-w-0 rounded-3xl p-6 sm:p-10",
            highlighted ? "bg-card ring-1 ring-primary/10" : tint === "primary" ? "bg-accent/60" : "bg-background",
            reverse && "lg:order-1",
          )}
        >
          {visual}
        </div>
      </div>
    </section>
  )
}

const steps = [
  { title: "Tell us what you want", description: "Pick your industries, dream companies and salary range. It takes about two minutes." },
  { title: "Track every application", description: "Save matches or add roles yourself. Each one gets a stage and a next step." },
  { title: "Do the next step", description: "Tailor your resume, message the right people and prep for each interview, all from one place." },
]

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-background px-4 py-24 sm:px-6">
      <div className="mx-auto max-w-[1200px] text-center">
        <p className={eyebrow}>How it works</p>
        <h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Up and running in two minutes.</h2>
        <ol className="mt-12 grid gap-6 text-left md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full gap-4 px-7 py-7">
                <span className="flex size-8 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background">
                  {index + 1}
                </span>
                <h3 className="text-lg font-medium">{step.title}</h3>
                <p className="text-muted-foreground">{step.description}</p>
              </Card>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 px-4 py-24 sm:px-6">
      <div className="mx-auto max-w-[904px] text-center">
        <p className={eyebrow}>Pricing</p>
        <h2 className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Start free. Upgrade when you want help.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
          Everything you do by hand is free, forever. Pro adds the features that do the work with you.
        </p>

        <div className="mt-12 grid gap-6 text-left md:grid-cols-2">
          <PlanCard
            name="Free"
            price="$0"
            per="forever"
            summary="Everything you need to stay organized and see your progress."
            cta={
              <Link href="/signup" className={buttonVariants({ className: "h-11 w-full" })}>
                Create free account
              </Link>
            }
            features={[
              "Unlimited applications and contacts",
              "Pipeline stages from saved to offer",
              "Dashboard with response and interview rates",
              "Next steps and reminders you set",
              "Notes for every role and interview",
            ]}
          />
          <PlanCard
            name="Pro"
            badge="Coming soon"
            price="$12"
            per="per month"
            note="or $96 a year, about $8 a month"
            summary="Features that do the next step with you."
            cta={
              <Link href="/signup" className={buttonVariants({ variant: "outline", className: "h-11 w-full" })}>
                Join the waitlist
              </Link>
            }
            features={[
              "Tailored resumes and cover letters",
              "Who to reach out to, for every posting",
              "Drafted outreach and follow-ups",
              "Interview prep for each interviewer",
              "Smart job matches from company career pages",
            ]}
            highlighted
          />
        </div>
      </div>
    </section>
  )
}

function PlanCard({
  name,
  badge,
  price,
  per,
  note,
  summary,
  cta,
  features,
  highlighted = false,
}: {
  name: string
  badge?: string
  price: string
  per: string
  note?: string
  summary: string
  cta: ReactNode
  features: string[]
  highlighted?: boolean
}) {
  return (
    <Card className={cn("gap-6 px-8 py-8", highlighted && "bg-accent/40 ring-primary/20")}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">{name}</h3>
        {badge && (
          <Badge variant="outline" className="border-primary/30 text-primary">
            {badge}
          </Badge>
        )}
      </div>
      <div>
        <p className="flex items-baseline gap-3">
          <span className="text-5xl font-semibold tracking-tight">{price}</span>
          <span className="text-muted-foreground">{per}</span>
        </p>
        {note && <p className="mt-3 text-muted-foreground">{note}</p>}
        <p className="mt-3 text-muted-foreground">{summary}</p>
      </div>
      {cta}
      <Separator />
      <CheckList items={features} />
    </Card>
  )
}

function FinalCta() {
  return (
    <section className="bg-foreground px-4 py-24 text-center text-background sm:px-6">
      <h2 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Your next role starts with a plan.</h2>
      <p className="mt-5 text-lg text-background/70">
        Create your free account and set up your search in about two minutes.
      </p>
      <div className="mt-8">
        <SignupCapture dark />
      </div>
      <p className="mt-4 text-sm text-background/60">Free forever for tracking. No credit card needed.</p>
    </section>
  )
}

function SiteFooter() {
  return (
    <footer className="px-4 py-10 sm:px-6">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <PursuitLogo />
          <p className="mt-2 text-sm text-muted-foreground">Your search, on your terms.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-6 text-sm">
          <a href="#features" className="hover:text-muted-foreground">Features</a>
          <a href="#pricing" className="hover:text-muted-foreground">Pricing</a>
          <Link href="/login" className="hover:text-muted-foreground">Log in</Link>
        </nav>
        <p className="text-sm text-muted-foreground">© 2026 Pursuit</p>
      </div>
    </footer>
  )
}
