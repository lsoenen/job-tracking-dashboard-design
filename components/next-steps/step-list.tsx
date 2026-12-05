"use client"

import { useId, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { addBusinessDays, addDays, differenceInCalendarDays, format, nextMonday } from "date-fns"
import {
  CalendarClock,
  CircleHelp,
  Ellipsis,
  Hourglass,
  MailCheck,
  MessageSquareText,
  Send,
} from "lucide-react"

import { CompanyAvatar as SharedCompanyAvatar } from "@/components/company-avatar"
import { stepValues, type InterviewOutcome, type NextStepsActions, type StepValues } from "@/components/next-steps/use-next-steps"
import { Button, buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { interviewStages, type Application } from "@/lib/applications"
import { interviewRoundLabels } from "@/lib/dashboard-metrics"
import type { DoneItem, PastInterview, StepItem } from "@/lib/next-steps"

const iso = (date: Date) => format(date, "yyyy-MM-dd")

/** The same logo (or initials) the rest of the app shows for this company */
function CompanyAvatar({ application }: { application: Application }) {
  return <SharedCompanyAvatar company={application.company} logo={application.logo} initials={application.initials} className="mt-0.5 border" />
}

const panelClass = "mb-3 ml-7 flex flex-col gap-4 rounded-lg border border-border bg-card p-4 shadow-sm"

// ---------------------------------------------------------------------------
// Edit a step
// ---------------------------------------------------------------------------
export function StepEditor({
  initial,
  heading,
  submitLabel = "Save",
  onSave,
  onCancel,
  onDelete,
  deleteLabel = "Delete",
  note,
  dateOnly = false,
  children,
  inPopover = false,
}: {
  initial: StepValues
  heading: string
  submitLabel?: string
  onSave: (values: StepValues) => Promise<boolean>
  onCancel: () => void
  onDelete?: () => void
  deleteLabel?: string
  /** Explains what saving does, for suggested steps */
  note?: string
  /** Only the date and time can change (interviews) */
  dateOnly?: boolean
  /** Extra fields above the step fields, e.g. choosing the application */
  children?: ReactNode
  /** Inside a popover: no border or margin of its own */
  inPopover?: boolean
}) {
  const id = useId()
  const [values, setValues] = useState(initial)
  const [saving, setSaving] = useState(false)
  const set = (patch: Partial<StepValues>) => setValues((current) => ({ ...current, ...patch }))

  async function submit() {
    setSaving(true)
    const ok = await onSave(values)
    setSaving(false)
    if (ok) onCancel()
  }

  return (
    <form
      className={inPopover ? "flex flex-col gap-4 p-4" : panelClass}
      data-step-editor=""
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel()
      }}
    >
      <div>
        <p className="text-sm font-semibold">{heading}</p>
        {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
      </div>
      {children}
      {!dateOnly && (
        <Field>
          <FieldLabel htmlFor={`${id}-title`}>What&apos;s next</FieldLabel>
          <Input id={`${id}-title`} value={values.title} onChange={(event) => set({ title: event.target.value })} maxLength={300} autoFocus={!inPopover} required />
        </Field>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-date`}>{values.waiting ? "Check in on" : "Due"}</FieldLabel>
          <Input id={`${id}-date`} type="date" value={values.dueDate} onChange={(event) => set({ dueDate: event.target.value })} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-time`}>{dateOnly ? "Time" : "Time (optional)"}</FieldLabel>
          <Input id={`${id}-time`} type="time" value={values.dueTime} onChange={(event) => set({ dueTime: event.target.value })} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted-foreground">Quick:</span>
        <Button type="button" size="xs" variant="outline" onClick={() => set({ dueDate: iso(new Date()) })}>Today</Button>
        <Button type="button" size="xs" variant="outline" onClick={() => set({ dueDate: iso(addDays(new Date(), 1)) })}>Tomorrow</Button>
        <Button type="button" size="xs" variant="outline" onClick={() => set({ dueDate: iso(nextMonday(new Date())) })}>Next week</Button>
        {!dateOnly && <Button type="button" size="xs" variant="ghost" onClick={() => set({ dueDate: "", dueTime: "" })}>No date</Button>}
      </div>
      {!dateOnly && (
        <label className="flex items-start gap-2.5 text-sm">
          <Checkbox checked={values.waiting} onCheckedChange={(checked) => set({ waiting: Boolean(checked) })} className="mt-0.5" />
          <span>
            <span className="font-medium">Waiting on them</span>
            <span className="block text-xs text-muted-foreground">Shows as waiting, then reminds you to check in on the date.</span>
          </span>
        </label>
      )}
      <div className="flex items-center gap-2 border-t border-border pt-3">
        {onDelete && (
          <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={onDelete}>
            {deleteLabel}
          </Button>
        )}
        <span className="flex-1" />
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={saving || !values.title.trim()}>{submitLabel}</Button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// "How did it go?" after an interview
// ---------------------------------------------------------------------------
export function InterviewOutcomePanel({
  application,
  round,
  onSave,
  onCancel,
}: {
  application: Application
  round: string
  onSave: (outcome: InterviewOutcome) => Promise<boolean>
  onCancel: () => void
}) {
  const id = useId()
  const [choice, setChoice] = useState<"waiting" | "next-round" | "not-moving-forward">("waiting")
  const [title, setTitle] = useState("Hear back about the next round")
  const [dueDate, setDueDate] = useState(iso(addBusinessDays(new Date(), 5)))
  const [nextAt, setNextAt] = useState("")
  const [saving, setSaving] = useState(false)
  const stageIndex = interviewStages.indexOf(application.interviewStage ?? "recruiter")
  const nextStage = interviewStages[Math.min(stageIndex + 1, interviewStages.length - 1)]

  const options = [
    { id: "waiting" as const, title: "Waiting to hear back", description: "Add a step to hear back, with a check-in date" },
    { id: "next-round" as const, title: "Got the next round", description: `Move to ${interviewRoundLabels[nextStage].toLowerCase()} and add the date` },
    { id: "not-moving-forward" as const, title: "Not moving forward", description: "Close this application" },
  ]

  async function save(outcome: InterviewOutcome) {
    setSaving(true)
    const ok = await onSave(outcome)
    setSaving(false)
    if (ok) onCancel()
  }

  function submit() {
    if (choice === "waiting") return save({ kind: "waiting", title, dueDate })
    if (choice === "next-round") return save({ kind: "next-round", interviewAt: nextAt ? new Date(nextAt).toISOString() : "" })
    return save({ kind: "not-moving-forward" })
  }

  return (
    <div className={panelClass} onKeyDown={(event) => event.key === "Escape" && onCancel()}>
      <div>
        <p className="text-sm font-semibold">How did it go?</p>
        <p className="text-xs text-muted-foreground">{round} · {application.company}</p>
      </div>
      <div role="radiogroup" aria-label="How did it go?" className="flex flex-col gap-2">
        {options.map((option) => {
          const selected = choice === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setChoice(option.id)}
              className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${selected ? "border-primary bg-primary/[0.06]" : "border-border hover:bg-muted/50"}`}
            >
              <span aria-hidden="true" className={`mt-0.5 size-4 shrink-0 rounded-full border ${selected ? "border-[5px] border-primary" : "border-input"}`} />
              <span>
                <span className="block text-sm font-medium">{option.title}</span>
                <span className="block text-xs text-muted-foreground">{option.description}</span>
              </span>
            </button>
          )
        })}
      </div>
      {choice === "waiting" && (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <Field>
            <FieldLabel htmlFor={`${id}-title`}>Next step</FieldLabel>
            <Input id={`${id}-title`} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={300} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-date`}>Check in on</FieldLabel>
            <Input id={`${id}-date`} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            <p className="text-xs text-muted-foreground">5 business days from today. Change it if they gave you a date.</p>
          </Field>
        </div>
      )}
      {choice === "next-round" && (
        <Field className="border-t border-border pt-3">
          <FieldLabel htmlFor={`${id}-next`}>When is the {interviewRoundLabels[nextStage].toLowerCase()}?</FieldLabel>
          <Input id={`${id}-next`} type="datetime-local" value={nextAt} onChange={(event) => setNextAt(event.target.value)} />
          <p className="text-xs text-muted-foreground">Leave it blank if it isn&apos;t scheduled yet.</p>
        </Field>
      )}
      <div className="flex items-center gap-2 border-t border-border pt-3">
        <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => void save({ kind: "just-done" })}>
          Just mark done
        </Button>
        <span className="flex-1" />
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="button" size="sm" disabled={saving} onClick={() => void submit()}>
          {choice === "waiting" ? "Save next step" : "Save"}
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------
const actionIcons = { practice: MessageSquareText, "follow-up": MailCheck, outreach: Send } as const

function StepRow({ item, actions, highlight }: { item: StepItem; actions: NextStepsActions; highlight?: boolean }) {
  const router = useRouter()
  const [panel, setPanel] = useState<"edit" | "outcome" | null>(null)
  const titleRef = useRef<HTMLButtonElement>(null)
  const [checking, setChecking] = useState(false)
  const ownStep = item.kind === "task" || item.kind === "next-step"
  const suggestion = item.kind === "outreach" || item.kind === "follow-up"
  const { application } = item
  const ActionIcon = item.action ? actionIcons[item.action.kind] : null

  async function check() {
    if (item.kind === "interview") return setPanel(panel === "outcome" ? null : "outcome")
    setChecking(true)
    await actions.complete(item)
    setChecking(false)
  }

  const initialValues = stepValues(item)
  const urgencyClass = item.urgency === "urgent" ? "font-medium text-destructive" : item.urgency === "soon" ? "font-medium text-warning" : ""
  const editorNote =
    item.kind === "outreach" && item.outreachKind === "reach-out"
      ? "Changing the date updates the planned reach-out on this contact. Changing the wording saves it as your own step."
      : suggestion
        ? "Saving turns this suggestion into your own step, so it keeps your changes."
        : item.kind === "interview"
          ? `Updates the interview time on ${application.company}.`
          : undefined

  return (
    <li className={`flex flex-col ${highlight ? "-mx-2 rounded-md bg-primary/[0.04] px-2" : ""}`}>
      <div className="flex items-start gap-3 py-3">
        {item.waiting ? (
          <span className="mt-1.5 grid size-4 shrink-0 place-items-center text-muted-foreground" title="Waiting on them">
            <Hourglass aria-hidden="true" className="size-4" />
            <span className="sr-only">Waiting on them</span>
          </span>
        ) : (
          <Checkbox
            checked={checking || panel === "outcome"}
            onCheckedChange={() => void check()}
            aria-label={item.kind === "interview" ? `Log how it went: ${item.title}, ${application.company}` : `Mark done: ${item.title}, ${application.company}`}
            className="mt-1.5"
          />
        )}
        <CompanyAvatar application={application} />
        <div className="min-w-0 flex-1">
          {/* The editor floats over the list, anchored to the title, so nothing shifts */}
          <Popover open={panel === "edit"} onOpenChange={(open) => setPanel(open ? "edit" : null)}>
            <PopoverTrigger
              render={
                <button
                  ref={titleRef}
                  type="button"
                  title="Edit this step"
                  className={`text-left text-sm font-medium leading-snug hover:underline ${item.waiting ? "text-muted-foreground" : ""}`}
                />
              }
            >
              {item.title}
            </PopoverTrigger>
            {panel === "edit" && (
              <PopoverContent
                align="start"
                side="bottom"
                sideOffset={8}
                className="w-[min(28rem,calc(100vw-2rem))] gap-0 p-0"
                // Move focus ourselves, after the popover is positioned and without scrolling the page
                initialFocus={() => {
                  requestAnimationFrame(() =>
                    document.querySelector<HTMLInputElement>("[data-step-editor] input")?.focus({ preventScroll: true }),
                  )
                  return false
                }}
                finalFocus={() => {
                  titleRef.current?.focus({ preventScroll: true })
                  return false
                }}
              >
                <StepEditor
                  inPopover
                  heading={item.kind === "interview" ? "Reschedule interview" : "Edit step"}
                  note={editorNote}
                  dateOnly={item.kind === "interview"}
                  initial={initialValues}
                  onSave={(values) => actions.saveEdit(item, values)}
                  onCancel={() => setPanel(null)}
                  onDelete={ownStep || suggestion ? () => void actions.remove(item) : undefined}
                  deleteLabel={ownStep ? "Delete" : "Dismiss"}
                />
              </PopoverContent>
            )}
          </Popover>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
            <span>{application.company}</span>
            <span aria-hidden="true">·</span>
            <span className={`flex items-center gap-1 ${urgencyClass}`}>
              {item.waiting ? <Hourglass aria-hidden="true" className="size-3.5" /> : <CalendarClock aria-hidden="true" className="size-3.5" />}
              {item.dueLabel}
              {item.urgency && <span className="sr-only">{item.urgency === "urgent" ? " (urgent)" : " (due soon)"}</span>}
            </span>
          </p>
        </div>
        {item.action && ActionIcon && (
          <Link href={item.action.href} className={`${buttonVariants({ variant: "outline", size: "sm" })} shrink-0 self-center`}>
            <ActionIcon data-icon="inline-start" aria-hidden="true" />
            {item.action.label}
          </Link>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button type="button" size="icon-sm" variant="ghost" className="shrink-0 self-center" aria-label={`More actions for ${item.title}`} />}>
            <Ellipsis aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => requestAnimationFrame(() => setPanel("edit"))}>{item.kind === "interview" ? "Reschedule" : "Edit"}</DropdownMenuItem>
            {item.kind === "interview" && <DropdownMenuItem onClick={() => setPanel("outcome")}>Log how it went</DropdownMenuItem>}
            {item.waiting && <DropdownMenuItem onClick={() => void actions.complete(item)}>Heard back · mark done</DropdownMenuItem>}
            {item.kind === "outreach" && <DropdownMenuItem onClick={() => void actions.complete(item)}>Mark as reached out</DropdownMenuItem>}
            {item.kind !== "interview" && !item.waiting && (
              <>
                <DropdownMenuItem onClick={() => void actions.snooze(item, iso(addDays(new Date(), 1)))}>Snooze to tomorrow</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void actions.snooze(item, iso(nextMonday(new Date())))}>Snooze to next week</DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem onClick={() => router.push(item.href)}>Open application</DropdownMenuItem>
            {(ownStep || suggestion) && (
              <DropdownMenuItem onClick={() => void actions.remove(item)} className="text-destructive data-highlighted:bg-destructive/10">
                {ownStep ? "Delete" : "Dismiss"}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {panel === "outcome" && application.interviewAt && (
        <InterviewOutcomePanel
          application={application}
          round={item.title}
          onSave={(outcome) => actions.logInterview(application, application.interviewAt!, outcome)}
          onCancel={() => setPanel(null)}
        />
      )}
    </li>
  )
}

export function StepList({ items, actions, highlightFirst, label }: { items: StepItem[]; actions: NextStepsActions; highlightFirst?: boolean; label: string }) {
  return (
    <ol aria-label={label} className="flex flex-col divide-y divide-border">
      {items.map((item, index) => (
        <StepRow key={item.key} item={item} actions={actions} highlight={highlightFirst && index === 0} />
      ))}
    </ol>
  )
}

function doneLabel(completedAt: string) {
  const days = differenceInCalendarDays(new Date(), new Date(completedAt))
  if (days === 0) return "Done today"
  if (days === 1) return "Done yesterday"
  return `Done ${format(new Date(completedAt), "EEE")}`
}

export function DoneList({ items, actions }: { items: DoneItem[]; actions: NextStepsActions }) {
  return (
    <ol aria-label="Done this week" className="flex flex-col divide-y divide-border">
      {items.map((item) => (
        <li key={item.key} className="flex items-start gap-3 py-3">
          <Checkbox checked onCheckedChange={() => void actions.reopen(item)} aria-label={`Undo done: ${item.title}`} className="mt-1.5" />
          <CompanyAvatar application={item.application} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium leading-snug text-muted-foreground line-through">{item.title}</p>
            <p className="mt-1 text-xs text-muted-foreground">{item.application.company} · {doneLabel(item.completedAt)}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

// ---------------------------------------------------------------------------
// "Did your interview happen?"
// ---------------------------------------------------------------------------
export function PastInterviewPrompt({ past, actions }: { past: PastInterview; actions: NextStepsActions }) {
  const [logging, setLogging] = useState(false)
  const when = format(new Date(past.interviewAt), "EEE, MMM d · h:mm a")
  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 rounded-lg border border-primary/25 bg-primary/[0.05] p-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <CircleHelp aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-sm font-medium">Did your {past.application.company} interview happen?</p>
            <p className="text-xs text-muted-foreground">{past.round} · {when}</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-1.5 pl-6 sm:pl-0">
          <Button type="button" size="sm" onClick={() => setLogging((value) => !value)} aria-expanded={logging}>Log how it went</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => void actions.dismissPastInterview(past)}>Dismiss</Button>
        </div>
      </div>
      {logging && (
        <div className="mt-2">
          <InterviewOutcomePanel
            application={past.application}
            round={past.round}
            onSave={(outcome) => actions.logInterview(past.application, past.interviewAt, outcome)}
            onCancel={() => setLogging(false)}
          />
        </div>
      )}
    </div>
  )
}
