"use client"

// The row preview from screen C of the "Table Improvements" mockups:
// https://www.figma.com/design/xucFHzn6D4Y3XmAe7lEkXi/All-mockups?node-id=143-3936

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { differenceInCalendarDays, format, parseISO } from "date-fns"
import { ArrowUp, ArrowDown, ArrowUpRight, CalendarDays, Check, Plus, Trash2, X } from "lucide-react"

import { useApplications } from "@/components/applications-provider"
import { ApplicationStatusControl } from "@/components/application-status-control"
import { CompanyAvatar } from "@/components/company-avatar"
import { useCompleteNextSteps } from "@/components/next-steps/use-complete-next-steps"
import { Checkbox } from "@/components/ui/checkbox"
import { useApplicationContacts } from "@/components/use-application-contacts"
import { useApplicationDetails } from "@/components/use-application-details"
import { Input } from "@/components/ui/input"
import { Button, buttonVariants } from "@/components/ui/button"
import { safeExternalUrl } from "@/lib/application-helpers"
import { furthestStageLabels, statusLabel, type Application, type ApplicationStatus } from "@/lib/applications"
import { formatSalary, jobSourceLabels } from "@/lib/job-details"
import { parseCompanyListing, relationshipLabels } from "@/lib/networking"
import { cn } from "cn"

/** A small keyboard key, for hints like "Esc to close" */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1 font-sans text-[11px] font-medium text-muted-foreground">
      {children}
    </kbd>
  )
}

function toDate(value: string) {
  return value.length === 10 ? parseISO(value) : new Date(value)
}

/** "Due tomorrow · Dec 7", and how urgent it is */
function dueInfo(dueDate: string | undefined) {
  if (!dueDate) return null
  const date = toDate(dueDate)
  const days = differenceInCalendarDays(date, new Date())
  const day = format(date, "MMM d")
  if (days < 0) return { label: `Overdue · ${day}`, tone: "overdue" as const }
  if (days === 0) return { label: `Due today · ${day}`, tone: "soon" as const }
  if (days === 1) return { label: `Due tomorrow · ${day}`, tone: "soon" as const }
  return { label: `Due ${format(date, "EEE, MMM d")}`, tone: days <= 3 ? ("soon" as const) : ("later" as const) }
}

function SectionTitle({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h3 id={id} className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  )
}

export function ApplicationPreviewPanel({
  application,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
  focusNextStep = false,
  showKeyboardHints = false,
  className,
}: {
  application: Application
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  /** Lets the stage be changed from the preview */
  onStatusChange: (applicationId: string, status: ApplicationStatus) => void
  /** Open the next step for editing (from "Add a step") */
  focusNextStep?: boolean
  /** Show the ↑ ↓ / Esc hints (the list view supports them) */
  showKeyboardHints?: boolean
  className?: string
}) {
  const { updateApplication, statusEvents } = useApplications()
  const { details, suggested } = useApplicationDetails(application)
  const { contacts } = useApplicationContacts(application.id)
  const jobPostingUrl = safeExternalUrl(application.sourceUrl)
  const fullPageHref = `/applications/${encodeURIComponent(application.id)}`
  const company = parseCompanyListing(application.company).name || application.company

  const savedStep = application.nextStep === "—" ? "" : application.nextStep.trim()
  const [editing, setEditing] = useState(focusNextStep)
  const [stepText, setStepText] = useState(savedStep)
  const [stepDue, setStepDue] = useState(application.dueDate ?? "")
  const stepInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (focusNextStep) setEditing(true)
  }, [focusNextStep, application.id])
  useEffect(() => {
    if (editing) stepInput.current?.focus()
  }, [editing])
  // Pick up changes saved elsewhere (e.g. the edit panel) while not editing here
  useEffect(() => {
    if (editing) return
    setStepText(savedStep)
    setStepDue(application.dueDate ?? "")
  }, [editing, savedStep, application.dueDate])

  const completeNextSteps = useCompleteNextSteps()
  const [completing, setCompleting] = useState(false)
  const [justCompleted, setJustCompleted] = useState(false)

  async function markDone() {
    setCompleting(true)
    const done = await completeNextSteps([application])
    setCompleting(false)
    if (done) setJustCompleted(true)
  }

  async function saveStep() {
    const text = stepText.trim()
    const patch: Partial<Application> = {}
    if (text !== savedStep) patch.nextStep = text
    if (stepDue !== (application.dueDate ?? "")) patch.dueDate = stepDue
    if (Object.keys(patch).length > 0) await updateApplication(application.id, patch)
    setEditing(false)
  }

  // Saved details first, then what the posting suggests
  const facts = { ...suggested, ...details }
  const workplace = [facts.workArrangement, facts.location && facts.location !== facts.workArrangement ? facts.location : undefined]
    .filter(Boolean)
    .join(" · ")
  const subtitle = [company, facts.workArrangement, facts.employmentType].filter(Boolean).join(" · ")
  const primaryContact =
    contacts.find((contact) => contact.relationship === "recruiter") ??
    contacts.find((contact) => contact.relationship === "hiring-manager") ??
    contacts[0]
  const detailRows = [
    { label: "Salary", value: formatSalary(facts) },
    { label: "Workplace", value: workplace || undefined },
    { label: "Found on", value: facts.source ? (jobSourceLabels[facts.source] ?? facts.source) : undefined },
    {
      label: "Contact",
      value: primaryContact
        ? [primaryContact.name, relationshipLabels[primaryContact.relationship]].filter(Boolean).join(" · ")
        : undefined,
    },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value))

  const activity = useMemo(() => {
    const items = statusEvents
      .filter((event) => event.applicationId === application.id)
      .map((event) => ({
        key: `status-${event.changedAt}-${event.toStatus}`,
        label: event.fromStatus ? `Moved to ${statusLabel(event.toStatus)}` : `Added as ${statusLabel(event.toStatus)}`,
        date: event.changedAt,
      }))
    for (const contact of contacts) {
      if (contact.outreachStatus === "not-contacted" || !contact.lastContactedOn) continue
      items.push({ key: `contact-${contact.id}`, label: `Reached out to ${contact.name}`, date: contact.lastContactedOn })
    }
    return items.sort((left, right) => toDate(right.date).getTime() - toDate(left.date).getTime()).slice(0, 5)
  }, [statusEvents, contacts, application.id])

  const due = dueInfo(application.dueDate)

  return (
    <aside aria-labelledby="application-preview-title" className={cn("flex min-w-0 flex-col bg-card", className)}>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        {/* Who and what */}
        <div className="flex items-start gap-3">
          <CompanyAvatar
            company={application.company}
            logo={application.logo}
            initials={application.initials}
            className="size-11 rounded-xl border *:rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <h2 id="application-preview-title" className="text-xl leading-snug font-semibold tracking-tight">
              {application.role}
            </h2>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{subtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {showKeyboardHints && (
              <span className="hidden lg:inline-flex" aria-hidden="true">
                <Kbd>Esc</Kbd>
              </span>
            )}
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Close application preview" title="Close (Esc)" onClick={onClose}>
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={fullPageHref} className={buttonVariants({ size: "sm" })}>
            <ArrowUpRight data-icon="inline-start" aria-hidden="true" />
            Open full page
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            Edit
          </Button>
          {jobPostingUrl && (
            <a href={jobPostingUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Open posting
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ApplicationStatusControl application={application} onStatusChange={onStatusChange} size="md" />
          <span className="flex items-center gap-1.5 text-sm text-foreground">
            <CalendarDays aria-hidden="true" className="size-4 text-muted-foreground" />
            {application.appliedDate ? `Applied ${format(parseISO(application.appliedDate), "MMM d, yyyy")}` : "Not applied yet"}
          </span>
        </div>
        {application.status === "Not moving forward" && (
          <p className="-mt-2 text-xs text-muted-foreground">
            Reached: {furthestStageLabels[application.interviewStage ?? "none"].toLowerCase()}
            {!application.interviewStage && (
              <>
                {" · "}
                <button type="button" onClick={onEdit} className="underline underline-offset-2 hover:text-foreground">
                  Got further?
                </button>
              </>
            )}
          </p>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-6 px-5 pb-5 sm:px-6">
        {/* Next step: the thing to do, highlighted by how soon it's due */}
        <section aria-labelledby="preview-next-step-title" className="flex flex-col gap-2">
          <SectionTitle id="preview-next-step-title">Next step</SectionTitle>
          {editing ? (
            <form
              className="flex flex-col gap-2 rounded-lg border border-primary/30 bg-primary/[0.04] p-3"
              onSubmit={(event) => {
                event.preventDefault()
                void saveStep()
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation()
                  setEditing(false)
                }
              }}
            >
              <label className="sr-only" htmlFor="preview-next-step">Next step</label>
              <Input
                ref={stepInput}
                id="preview-next-step"
                value={stepText}
                maxLength={200}
                placeholder="e.g. Follow up with recruiter"
                onChange={(event) => setStepText(event.currentTarget.value)}
                className="bg-background text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Due
                  <Input type="date" value={stepDue} onChange={(event) => setStepDue(event.currentTarget.value)} className="h-8 w-40 bg-background text-sm" />
                </label>
                <div className="flex gap-1.5">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
                  <Button type="submit" size="sm">Save</Button>
                </div>
              </div>
            </form>
          ) : savedStep ? (
            <div
              className={cn(
                "flex items-start gap-3 rounded-lg border py-3 pr-3 pl-4 transition-colors",
                due?.tone === "overdue"
                  ? "border-destructive/25 bg-destructive/[0.05]"
                  : due?.tone === "soon"
                    ? "border-warning/35 bg-warning/10"
                    : "border-border bg-muted/40",
              )}
            >
              <Checkbox
                checked={completing}
                disabled={completing}
                onCheckedChange={() => void markDone()}
                aria-label={`Mark done: ${savedStep}`}
                className="mt-0.5 rounded-full border-muted-foreground/50 bg-background hover:border-primary"
              />
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label={`Next step: ${savedStep}${due ? `, ${due.label}` : ""}. Edit`}
                title="Edit next step"
                className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="text-sm font-medium text-foreground">{savedStep}</span>
                {due && (
                  <span
                    className={cn(
                      "text-xs",
                      due.tone === "overdue" ? "text-destructive" : due.tone === "soon" ? "text-warning" : "text-muted-foreground",
                    )}
                  >
                    {due.label}
                  </span>
                )}
              </button>
              <Button type="button" variant="outline" size="sm" className="shrink-0 bg-background" disabled={completing} onClick={() => void markDone()}>
                <Check data-icon="inline-start" aria-hidden="true" />
                Mark done
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="flex items-center gap-1.5 rounded-lg border border-dashed border-border px-4 py-3 text-left text-sm font-medium text-primary hover:bg-primary/[0.04] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Plus aria-hidden="true" className="size-4" />
              {justCompleted ? "Done. Add the next step" : "Add a next step"}
            </button>
          )}
        </section>

        <section aria-labelledby="preview-details-title" className="flex flex-col gap-2.5">
          <SectionTitle id="preview-details-title">Details</SectionTitle>
          {detailRows.length > 0 ? (
            <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              {detailRows.map((row) => (
                <div key={row.label} className="contents">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="truncate text-foreground" title={row.value}>{row.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">
              No salary, workplace or contact yet.{" "}
              <Link href={fullPageHref} className="font-medium text-primary hover:underline">Add details</Link>
            </p>
          )}
        </section>

        {activity.length > 0 && (
          <section aria-labelledby="preview-activity-title" className="flex flex-col gap-2.5">
            <SectionTitle id="preview-activity-title">Recent activity</SectionTitle>
            <ul className="flex flex-col gap-2">
              {activity.map((item) => (
                <li key={item.key} className="flex items-center gap-2.5 text-sm">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50" />
                  <span className="min-w-0 flex-1 truncate text-foreground">{item.label}</span>
                  <time dateTime={item.date} className="shrink-0 text-xs text-muted-foreground">
                    {format(toDate(item.date), "MMM d")}
                  </time>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          {showKeyboardHints ? (
            <p className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
              <Kbd><ArrowUp aria-hidden="true" className="size-3" /></Kbd>
              <Kbd><ArrowDown aria-hidden="true" className="size-3" /></Kbd>
              switch application without closing
            </p>
          ) : (
            <span />
          )}
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={onDelete}>
            <Trash2 data-icon="inline-start" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>
    </aside>
  )
}
