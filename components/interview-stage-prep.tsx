"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight, Check, CircleAlert, ClipboardCheck, Lightbulb, MessageCircleQuestion, Quote, Search, Target } from "lucide-react"

import { useJobProfile } from "@/components/job-profile-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RichTextEditor } from "@/components/ui/rich-text-editor"
import { Textarea } from "@/components/ui/textarea"
import { interviewFormats } from "@/lib/interview-prep"
import { flattenQuestions, type CandidateStatus, type ChecklistItem, type InterviewPrep } from "@/lib/prompts/interview/schema"

/** Per-application details the person adds before generating, saved with the prep */
export type InterviewCallDetails = { format: string; notes: string }

const statusStyles: Record<CandidateStatus, { label: string; className: string }> = {
  meets: { label: "Meets", className: "border-success/20 bg-success/5 text-success" },
  partially_meets: { label: "Partially meets", className: "border-warning/20 bg-warning/5 text-warning" },
  unclear: { label: "Unclear", className: "border-warning/20 bg-warning/5 text-warning" },
  does_not_meet: { label: "Doesn't meet", className: "border-destructive/20 bg-destructive/5 text-destructive" },
}

/** The checklist rolled up by color: green (meets), yellow (partial or unclear), red (doesn't meet) */
const checklistTones = [
  { id: "met", label: "met", statuses: ["meets"], bar: "bg-success", text: "text-success" },
  { id: "check", label: "to clarify", statuses: ["partially_meets", "unclear"], bar: "bg-warning", text: "text-warning" },
  { id: "gap", label: "not met", statuses: ["does_not_meet"], bar: "bg-destructive", text: "text-destructive" },
] as const

/** A secondary button that shows its detail in a popover on hover (or on tap/click, for touch and keyboard) */
function HoverDetail({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger openOnHover delay={100} render={<Button type="button" size="sm" variant="secondary" />}>
        {icon}
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <PopoverTitle className="text-xs font-medium text-muted-foreground">{label}</PopoverTitle>
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A compact button that opens a dialog with the full detail */
function DrillDownButton({ icon, title, meta }: { icon: ReactNode; title: string; meta?: string }) {
  return (
    <DialogTrigger render={<Button type="button" size="sm" variant="secondary" />}>
      {icon}
      {title}
      {meta && <span className="font-normal text-muted-foreground">{meta}</span>}
    </DialogTrigger>
  )
}

/** Shared layout for the prep's detail dialogs */
function DetailDialogContent({ title, description, wide, children }: { title: string; description?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <DialogContent className={wide ? "p-0 sm:max-w-2xl" : "p-0 sm:max-w-xl"}>
      <DialogHeader className="border-b border-border px-6 py-5 pr-14">
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription render={<div />}>{description}</DialogDescription>}
      </DialogHeader>
      <div className="min-h-0 overflow-y-auto px-6">{children}</div>
    </DialogContent>
  )
}

function ScreeningSummaryDialog({ summary, stageLabel }: { summary: string; stageLabel: string }) {
  const title = `What the ${stageLabel.toLowerCase()} is screening for`
  return (
    <Dialog>
      <DrillDownButton icon={<Target data-icon="inline-start" aria-hidden="true" />} title="What they're screening for" />
      <DetailDialogContent title={title}>
        <p className="py-5 text-sm leading-relaxed">{summary}</p>
      </DetailDialogContent>
    </Dialog>
  )
}

function ScreeningChecklistDialog({ checklist }: { checklist: ChecklistItem[] }) {
  const counts = checklistTones.map((tone) => ({
    ...tone,
    count: checklist.filter((item) => (tone.statuses as readonly CandidateStatus[]).includes(item.candidate_status)).length,
  }))
  const summary = counts.filter((tone) => tone.count > 0).map((tone) => `${tone.count} ${tone.label}`).join(" · ")
  const met = counts[0].count

  return (
    <Dialog>
      <DrillDownButton
        icon={<ClipboardCheck data-icon="inline-start" aria-hidden="true" />}
        title="Screening checklist"
        meta={`${met}/${checklist.length} met`}
      />
      <DetailDialogContent
        wide
        title="Screening checklist"
        description={
          <div className="flex flex-col gap-3">
            <p>Requirements from the posting that could decide the call on their own.</p>
            <span aria-hidden="true" className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
              {counts.map((tone) =>
                tone.count ? <span key={tone.id} className={tone.bar} style={{ width: `${(tone.count / checklist.length) * 100}%` }} /> : null,
              )}
            </span>
            <p className="flex flex-wrap gap-x-3 text-xs">
              <span className="sr-only">{checklist.length} requirements: {summary}</span>
              {counts.map((tone) =>
                tone.count ? (
                  <span key={tone.id} aria-hidden="true">
                    <span className={`font-semibold ${tone.text}`}>{tone.count}</span> {tone.label}
                  </span>
                ) : null,
              )}
            </p>
          </div>
        }
      >
        <ul className="flex list-none flex-col divide-y divide-border p-0">
          {checklist.map((item, itemIndex) => {
            const status = statusStyles[item.candidate_status]
            return (
              <li key={`${item.requirement}-${itemIndex}`} className="flex flex-col gap-2 py-4 sm:flex-row sm:gap-4">
                <div className="sm:w-32 sm:shrink-0">
                  <Badge variant="outline" className={status.className}>{status.label}</Badge>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{item.requirement}</p>
                  {item.source && <p className="mt-1 text-xs italic text-muted-foreground">“{item.source}”</p>}
                  {item.talking_point && <p className="mt-2 text-xs leading-relaxed">{item.talking_point}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      </DetailDialogContent>
    </Dialog>
  )
}

function RedFlagsDialog({ redFlags }: { redFlags: InterviewPrep["red_flags_to_prepare_for"] }) {
  return (
    <Dialog>
      <DrillDownButton icon={<CircleAlert data-icon="inline-start" aria-hidden="true" />} title="Red flags to prepare for" meta={String(redFlags.length)} />
      <DetailDialogContent title="Red flags to prepare for" description="Parts of your background a recruiter may ask about, and how to address them briefly.">
        <ul className="flex list-none flex-col divide-y divide-border p-0">
          {redFlags.map((flag) => (
            <li key={flag.topic} className="py-4">
              <p className="text-sm font-medium">{flag.topic}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{flag.approach}</p>
            </li>
          ))}
        </ul>
      </DetailDialogContent>
    </Dialog>
  )
}

function QuestionsToAskDialog({ questions }: { questions: string[] }) {
  return (
    <Dialog>
      <DrillDownButton icon={<MessageCircleQuestion data-icon="inline-start" aria-hidden="true" />} title="Questions to ask them" meta={String(questions.length)} />
      <DetailDialogContent title="Questions to ask them" description="Good questions for the end of the call, including what the posting leaves unclear.">
        <ol className="flex list-none flex-col divide-y divide-border p-0">
          {questions.map((question, questionIndex) => (
            <li key={question} className="flex items-start gap-3 py-3.5 text-sm leading-relaxed">
              <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-medium text-muted-foreground">
                {questionIndex + 1}
              </span>
              {question}
            </li>
          ))}
        </ol>
      </DetailDialogContent>
    </Dialog>
  )
}

/** Friendly names for prompt variables that came back empty */
const missingLabels: Record<string, string> = {
  recruiter_name: "recruiter's name (add them on the Networking tab)",
  interview_date: "interview date (set it on the Overview tab)",
  format: "call format",
  preferred_location: "location (Account page)",
  target_salary: "target salary (set it on Matches)",
  work_authorization: "work authorization",
  availability: "availability",
}

// ---------------------------------------------------------------------------
// Call details: what the prep needs that isn't on the application
// ---------------------------------------------------------------------------
export function InterviewCallDetailsCard({
  details,
  onChange,
  missing,
}: {
  details: InterviewCallDetails
  onChange: (details: InterviewCallDetails) => void
  /** Variables the last generation had to fill as "Unknown" */
  missing?: string[]
}) {
  const { profile, saveProfile } = useJobProfile()
  const [workAuthorization, setWorkAuthorization] = useState(profile.workAuthorization)
  const [availability, setAvailability] = useState(profile.availability)
  const [profileMessage, setProfileMessage] = useState("")

  useEffect(() => setWorkAuthorization(profile.workAuthorization), [profile.workAuthorization])
  useEffect(() => setAvailability(profile.availability), [profile.availability])

  // These live on the profile, so they're reused for every application
  async function saveProfileDetails() {
    if (workAuthorization.trim() === profile.workAuthorization && availability.trim() === profile.availability) return
    setProfileMessage("Saving…")
    const error = await saveProfile({ ...profile, workAuthorization, availability })
    setProfileMessage(error ?? "Saved to your profile.")
  }

  const unknowns = (missing ?? []).filter((key) => key in missingLabels).map((key) => missingLabels[key])

  return (
    <Card className="border-border shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Call details</CardTitle>
        <CardDescription>These make the prep more specific. Anything left blank is treated as unknown.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
            <Field>
              <p id="interview-format-label" className="text-sm font-medium">Format</p>
              <div role="group" aria-labelledby="interview-format-label" className="flex flex-wrap gap-2">
                {interviewFormats.map((format) => {
                  const isSelected = details.format === format
                  return (
                    <Button
                      key={format}
                      type="button"
                      size="sm"
                      variant={isSelected ? "secondary" : "outline"}
                      aria-pressed={isSelected}
                      onClick={() => onChange({ ...details, format: isSelected ? "" : format })}
                    >
                      {format}
                    </Button>
                  )
                })}
              </div>
            </Field>
            <div className="hidden sm:block" />
            <Field>
              <FieldLabel htmlFor="interview-work-authorization">Work authorization</FieldLabel>
              <Input
                id="interview-work-authorization"
                maxLength={200}
                placeholder="e.g. US citizen, or needs sponsorship"
                value={workAuthorization}
                onChange={(event) => setWorkAuthorization(event.currentTarget.value)}
                onBlur={saveProfileDetails}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="interview-availability">Notice period or availability</FieldLabel>
              <Input
                id="interview-availability"
                maxLength={200}
                placeholder="e.g. Two weeks' notice"
                value={availability}
                onChange={(event) => setAvailability(event.currentTarget.value)}
                onBlur={saveProfileDetails}
              />
            </Field>
          </div>
          <FieldDescription role="status" className="-mt-3">
            {profileMessage || "Work authorization and availability are saved to your profile."}
          </FieldDescription>
          <Field>
            <FieldLabel htmlFor="interview-call-notes">Your notes for this call</FieldLabel>
            <Textarea
              id="interview-call-notes"
              rows={3}
              maxLength={2000}
              placeholder="Anything the recruiter may ask about, e.g. a gap you want to explain or why you're leaving."
              value={details.notes}
              onChange={(event) => onChange({ ...details, notes: event.target.value })}
            />
          </Field>
        </FieldGroup>
        {unknowns.length > 0 && (
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            The last prep didn't have your {unknowns.join(", ")}. Add them and regenerate for more specific advice.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// The generated prep
// ---------------------------------------------------------------------------
type StagePrepViewProps = {
  prep: InterviewPrep
  stageLabel: string
  companyName: string
  selectedIndex: number
  notes: Record<number, string>
  practiced: number[]
  saveState: "idle" | "saving" | "saved" | "error"
  onSelect: (index: number) => void
  onNotesChange: (index: number, value: string) => void
  onTogglePracticed: (index: number) => void
}

export function StagePrepView({
  prep,
  stageLabel,
  companyName,
  selectedIndex,
  notes,
  practiced,
  saveState,
  onSelect,
  onNotesChange,
  onTogglePracticed,
}: StagePrepViewProps) {
  const questions = flattenQuestions(prep)
  const selected = questions[selectedIndex] ?? questions[0]
  const index = questions[selectedIndex] ? selectedIndex : 0
  const isPracticed = practiced.includes(index)
  let position = 0

  // Keep the selected question in view when "Next question" moves past the visible part of the list
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = listRef.current
    const button = list?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!list || !button) return
    const top = button.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
    if (top < list.scrollTop || top + button.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - 8, behavior: "smooth" })
    }
  }, [index])

  const checklist = prep.screening_checklist ?? []
  const redFlags = prep.red_flags_to_prepare_for

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Prep details" className="flex flex-wrap gap-2">
        <ScreeningSummaryDialog summary={prep.summary} stageLabel={stageLabel} />
        {checklist.length > 0 && <ScreeningChecklistDialog checklist={checklist} />}
        {redFlags.length > 0 && <RedFlagsDialog redFlags={redFlags} />}
        {prep.questions_to_ask_them.length > 0 && <QuestionsToAskDialog questions={prep.questions_to_ask_them} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(250px,0.82fr)_minmax(0,1.28fr)]">
        {/* On wide screens the list fills the row the question card sets, and scrolls within it */}
        <div className="lg:relative">
        <Card className="flex max-h-[30rem] flex-col border-border shadow-none lg:absolute lg:inset-0 lg:max-h-none">
          <CardHeader className="shrink-0 pb-3">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">Likely questions</CardTitle>
              <Badge variant="outline">{questions.length} prompts</Badge>
            </div>
            <CardDescription>Most likely first. Select one to prepare an answer.</CardDescription>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col">
            <div ref={listRef} className="-mx-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2">
              {prep.question_groups.map((group) => (
                <section key={group.theme} aria-label={group.theme}>
                  <h3 className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{group.theme}</h3>
                  <ol className="flex list-none flex-col gap-1 p-0">
                    {group.questions.map((question) => {
                      const questionIndex = position++
                      const isSelected = questionIndex === index
                      const isComplete = practiced.includes(questionIndex)
                      return (
                        <li key={`${question.question}-${questionIndex}`}>
                          <Button
                            type="button"
                            variant={isSelected ? "secondary" : "ghost"}
                            aria-pressed={isSelected}
                            onClick={() => onSelect(questionIndex)}
                            className="h-auto w-full justify-start gap-3 whitespace-normal px-3 py-3 text-left"
                          >
                            <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-background text-[11px] font-medium text-muted-foreground">
                              {isComplete ? <Check className="size-3.5 text-primary" /> : String(questionIndex + 1).padStart(2, "0")}
                            </span>
                            <span className="min-w-0 flex-1 text-xs leading-relaxed">{question.question}</span>
                          </Button>
                        </li>
                      )
                    })}
                  </ol>
                </section>
              ))}
            </div>
            <div className="mt-4 shrink-0 border-t border-border pt-4">
              <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                <span className="font-medium">Practice progress</span>
                <span className="text-muted-foreground">{practiced.length} / {questions.length}</span>
              </div>
              <div
                role="progressbar"
                aria-label={`${companyName} interview question practice progress`}
                aria-valuemin={0}
                aria-valuemax={questions.length}
                aria-valuenow={practiced.length}
                className="h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(practiced.length / questions.length) * 100}%` }} />
              </div>
            </div>
          </CardContent>
        </Card>
        </div>

        {selected && (
          <Card className="border-border shadow-none">
            <CardHeader className="gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">Question {index + 1} of {questions.length}</Badge>
                  <Badge variant="secondary">{selected.theme}</Badge>
                </div>
                {isPracticed && <Badge variant="secondary"><Check data-icon="inline-start" aria-hidden="true" />Practiced</Badge>}
              </div>
              <CardTitle className="text-lg leading-relaxed sm:text-xl">{selected.question}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {selected.source && (
                  <HoverDetail icon={<Quote data-icon="inline-start" aria-hidden="true" />} label="Where it came from">
                    <p className="text-xs italic leading-relaxed text-muted-foreground">“{selected.source}”</p>
                  </HoverDetail>
                )}
                {selected.why_they_ask && (
                  <HoverDetail icon={<Search data-icon="inline-start" aria-hidden="true" />} label="Why they're asking">
                    <p className="text-xs leading-relaxed">{selected.why_they_ask}</p>
                  </HoverDetail>
                )}
                <HoverDetail icon={<Lightbulb data-icon="inline-start" aria-hidden="true" />} label="Give me a hint">
                  <p className="text-xs leading-relaxed">{selected.how_to_answer}</p>
                </HoverDetail>
              </div>

              <FieldGroup className="mt-5">
                <Field>
                  <FieldLabel id="interview-answer-outline-label">Your answer outline</FieldLabel>
                  <RichTextEditor
                    labelledBy="interview-answer-outline-label"
                    value={notes[index] ?? ""}
                    onChange={(html) => onNotesChange(index, html)}
                    placeholder="Keep it short: the point you want to land and one real example."
                  />
                  <FieldDescription role="status" className={saveState === "error" ? "text-destructive" : undefined}>
                    {saveState === "saving"
                      ? "Saving…"
                      : saveState === "error"
                        ? "Couldn't save your latest changes. Keep typing to try again."
                        : "Your notes save automatically. Use your own examples and wording."}
                  </FieldDescription>
                </Field>
              </FieldGroup>

              <div className="mt-5 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button type="button" variant={isPracticed ? "secondary" : "default"} aria-pressed={isPracticed} onClick={() => onTogglePracticed(index)}>
                  {isPracticed && <Check data-icon="inline-start" aria-hidden="true" />}
                  {isPracticed ? "Mark as unpracticed" : "Mark as practiced"}
                </Button>
                <Button type="button" variant="outline" disabled={questions.length < 2} onClick={() => onSelect((index + 1) % questions.length)}>
                  Next question <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Missing something? Update your <Link href="/account" className="text-primary underline-offset-4 hover:underline">profile</Link> or the job details, then regenerate.
      </p>
    </div>
  )
}
