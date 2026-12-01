"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, LoaderCircle, MessageSquareText, RotateCw, Sparkles } from "lucide-react"

import { InterviewCallDetailsCard, StagePrepView, type InterviewCallDetails } from "@/components/interview-stage-prep"
import { useJobProfile } from "@/components/job-profile-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import type { Application } from "@/lib/applications"
import { getQuestionInterviewer, hasStructuredPrep, questionInterviewers, type QuestionInterviewerId } from "@/lib/interview-prep"
import { flattenQuestions, normalizeInterviewPrep, type InterviewPrep } from "@/lib/prompts/interview/schema"
import { createClient } from "@/lib/supabase/client"

type PreparedQuestion = {
  question: string
  why: string
  answerFocus: string[]
}

/** Progress on a set of questions, kept by question index */
type Progress = {
  selectedIndex: number
  notes: Record<number, string>
  practiced: number[]
}

/** One interviewer's generated questions (the original, simpler format) */
type QuestionSet = Progress & {
  questions: PreparedQuestion[]
}

/** Prep from a stage prompt in lib/prompts/interview (checklist, grouped questions, red flags…) */
type StructuredSet = Progress & {
  version: 2
  prep: InterviewPrep
  generatedAt: string
  /** Prompt variables that were sent as "Unknown" */
  missing: string[]
}

type PrepSet = QuestionSet | StructuredSet

type QuestionSets = Partial<Record<QuestionInterviewerId, PrepSet>>

/** Saved as the "interview-prep" row in application_materials */
type SavedInterviewPrep = { sets: QuestionSets; interviewer: QuestionInterviewerId; details?: InterviewCallDetails }

const emptyDetails: InterviewCallDetails = { format: "", notes: "" }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isStructured(set: PrepSet | undefined): set is StructuredSet {
  return Boolean(set && "version" in set && set.version === 2)
}

/** Saved progress, with indexes checked against how many questions there are */
function readProgress(set: Record<string, unknown>, count: number): Progress {
  const notes = isRecord(set.notes)
    ? Object.fromEntries(
        Object.entries(set.notes)
          .filter(([key, value]) => typeof value === "string" && Number(key) < count)
          .map(([key, value]) => [Number(key), value as string]),
      )
    : {}
  const practiced = Array.isArray(set.practiced)
    ? set.practiced.filter((index): index is number => Number.isInteger(index) && index >= 0 && index < count)
    : []
  const selectedIndex = typeof set.selectedIndex === "number" && set.selectedIndex >= 0 && set.selectedIndex < count ? set.selectedIndex : 0
  return { notes, practiced, selectedIndex }
}

/**
 * Reads saved prep defensively, keeping only well-formed sets for known interviewers.
 * Older saves (the original question format) still load as they were.
 */
function readSavedPrep(content: unknown): SavedInterviewPrep | null {
  if (!isRecord(content) || !isRecord(content.sets)) return null
  const sets: QuestionSets = {}

  for (const option of questionInterviewers) {
    const set = content.sets[option.id]
    if (!isRecord(set)) continue

    if (set.version === 2) {
      const prep = normalizeInterviewPrep(set.prep)
      if (!prep) continue
      sets[option.id] = {
        version: 2,
        prep,
        generatedAt: typeof set.generatedAt === "string" ? set.generatedAt : "",
        missing: Array.isArray(set.missing) ? set.missing.filter((item): item is string => typeof item === "string") : [],
        ...readProgress(set, flattenQuestions(prep).length),
      }
      continue
    }

    if (!Array.isArray(set.questions) || set.questions.length === 0) continue
    const questions = set.questions.filter(
      (item): item is PreparedQuestion =>
        isRecord(item) && typeof item.question === "string" && typeof item.why === "string" && Array.isArray(item.answerFocus),
    )
    if (!questions.length) continue
    sets[option.id] = { questions, ...readProgress(set, questions.length) }
  }

  const interviewer = getQuestionInterviewer(content.interviewer)?.id ?? (Object.keys(sets)[0] as QuestionInterviewerId | undefined) ?? "hiring-manager"
  const details = isRecord(content.details)
    ? {
        format: typeof content.details.format === "string" ? content.details.format : "",
        notes: typeof content.details.notes === "string" ? content.details.notes : "",
      }
    : emptyDetails
  return { sets, interviewer, details }
}

export function ApplicationInterviewPrep({ application }: { application: Application }) {
  const { profile } = useJobProfile()
  // Each interviewer keeps its own set, so switching roles never loses work
  const [sets, setSets] = useState<QuestionSets>({})
  const [interviewerId, setInterviewerId] = useState<QuestionInterviewerId>("hiring-manager")
  const [callDetails, setCallDetails] = useState<InterviewCallDetails>(emptyDetails)
  const [generatingId, setGeneratingId] = useState<QuestionInterviewerId | null>(null)
  const [error, setError] = useState("")
  const [loadState, setLoadState] = useState<"loading" | "ready">("loading")
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle")
  // The load itself shouldn't trigger a save
  const skipNextSave = useRef(true)
  const pendingSave = useRef<(() => Promise<void>) | null>(null)

  // Load previously generated questions and progress for this application
  useEffect(() => {
    let cancelled = false
    setLoadState("loading")

    createClient()
      .from("application_materials")
      .select("content")
      .eq("application_id", application.id)
      .eq("kind", "interview-prep")
      .maybeSingle()
      .then(({ data, error: loadError }: { data: { content: unknown } | null; error: { message: string } | null }) => {
        if (cancelled) return
        if (loadError) console.error("Loading interview prep failed:", loadError.message)
        const saved = readSavedPrep(data?.content)
        skipNextSave.current = true
        setSets(saved?.sets ?? {})
        setCallDetails(saved?.details ?? emptyDetails)
        if (saved) setInterviewerId(saved.interviewer)
        setLoadState("ready")
      })

    return () => {
      cancelled = true
    }
  }, [application.id])

  // Save shortly after changes, like the other generated materials
  useEffect(() => {
    if (loadState !== "ready") return
    if (skipNextSave.current) {
      skipNextSave.current = false
      return
    }

    const content: SavedInterviewPrep = { sets, interviewer: interviewerId, details: callDetails }
    const save = async () => {
      pendingSave.current = null
      setSaveState("saving")
      const { error: saveError } = await createClient()
        .from("application_materials")
        .upsert({ application_id: application.id, kind: "interview-prep", content }, { onConflict: "application_id,kind" })
      if (saveError) {
        console.error("Saving interview prep failed:", saveError.message)
        setSaveState("error")
        return
      }
      setSaveState("saved")
    }

    pendingSave.current = save
    const timer = setTimeout(() => void save(), 800)
    return () => clearTimeout(timer)
  }, [sets, interviewerId, callDetails, loadState, application.id])

  // Don't drop a change that was still waiting to save when leaving the tab or page
  useEffect(() => {
    const flush = () => void pendingSave.current?.()
    window.addEventListener("pagehide", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      flush()
    }
  }, [])

  const interviewer = getQuestionInterviewer(interviewerId) ?? questionInterviewers[1]
  const activeSet = sets[interviewerId]
  const usesStructuredPrep = hasStructuredPrep(interviewerId)
  const structuredSet = isStructured(activeSet) ? activeSet : undefined
  const legacySet = activeSet && !isStructured(activeSet) ? activeSet : undefined
  const hasAnySet = Object.keys(sets).length > 0
  const questions = legacySet?.questions ?? []
  const selectedIndex = activeSet?.selectedIndex ?? 0
  const notes = activeSet?.notes ?? {}
  const practiced = activeSet?.practiced ?? []
  const isGenerating = generatingId !== null
  const isGeneratingThis = generatingId === interviewerId
  const selectedQuestion = questions[selectedIndex]
  const isPracticed = practiced.includes(selectedIndex)

  function updateActiveSet(update: (set: Progress) => Partial<Progress>) {
    setSets((current) => {
      const set = current[interviewerId]
      return set ? { ...current, [interviewerId]: { ...set, ...update(set) } } : current
    })
  }

  const setSelectedIndex = (index: number) => updateActiveSet(() => ({ selectedIndex: index }))
  const setNotes = (update: (current: Record<number, string>) => Record<number, string>) =>
    updateActiveSet((set) => ({ notes: update(set.notes) }))
  const setPracticed = (update: (current: number[]) => number[]) =>
    updateActiveSet((set) => ({ practiced: update(set.practiced) }))

  function switchInterviewer(id: QuestionInterviewerId) {
    setInterviewerId(id)
    setError("")
  }

  async function generateQuestions() {
    if (hasStructuredPrep(interviewerId)) return generateStagePrep()

    // Results land on the role they were requested for, even if the person switches meanwhile
    const requestedId = interviewerId
    setGeneratingId(requestedId)
    setError("")

    try {
      const response = await fetch("/api/application-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "interview-questions",
          interviewer: requestedId,
          application: {
            company: application.company,
            role: application.role,
            description: application.description ?? "",
          },
          profile: {
            fullName: profile.fullName,
            headline: profile.headline,
            background: profile.background,
            skills: profile.skills,
          },
        }),
      })
      const result = await response.json()

      if (!response.ok || !Array.isArray(result.questions)) {
        throw new Error(result.error || "Could not create an interview question set.")
      }

      setSets((current) => ({
        ...current,
        [requestedId]: { questions: result.questions, selectedIndex: 0, notes: {}, practiced: [] },
      }))
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "Could not create an interview question set.")
    } finally {
      setGeneratingId(null)
    }
  }

  /** Prep from the stage's prompt file. A failed or unusable reply leaves any earlier prep in place. */
  async function generateStagePrep() {
    const requestedId = interviewerId
    setGeneratingId(requestedId)
    setError("")

    try {
      const response = await fetch("/api/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: application.id,
          stage: requestedId,
          format: callDetails.format,
          notes: callDetails.notes,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      })
      const result: unknown = await response.json().catch(() => null)
      const prep = isRecord(result) ? normalizeInterviewPrep(result.prep) : null

      if (!response.ok || !prep || !isRecord(result)) {
        const message = isRecord(result) && typeof result.error === "string" ? result.error : ""
        throw new Error(message || "Could not prepare this interview. Please try again.")
      }

      setSets((current) => ({
        ...current,
        [requestedId]: {
          version: 2,
          prep,
          generatedAt: typeof result.generatedAt === "string" ? result.generatedAt : new Date().toISOString(),
          missing: Array.isArray(result.missing) ? result.missing.filter((item): item is string => typeof item === "string") : [],
          selectedIndex: 0,
          notes: {},
          practiced: [],
        },
      }))
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "Could not prepare this interview. Please try again.")
    } finally {
      setGeneratingId(null)
    }
  }

  function togglePracticed() {
    togglePracticedAt(selectedIndex)
  }

  function togglePracticedAt(index: number) {
    setPracticed((current) => (current.includes(index) ? current.filter((item) => item !== index) : [...current, index]))
  }

  return (
    <section aria-label="Interview prep" className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <p id="interviewer-picker-label" className="text-xs font-medium text-muted-foreground">
            {hasAnySet ? "Practice with a different interviewer" : "Who's interviewing you?"}
          </p>
          <div role="group" aria-labelledby="interviewer-picker-label" className="flex flex-wrap gap-2">
            {questionInterviewers.map((option) => {
              const isSelected = option.id === interviewerId
              return (
                <Button
                  key={option.id}
                  type="button"
                  size="sm"
                  variant={isSelected ? "secondary" : "outline"}
                  aria-pressed={isSelected}
                  onClick={() => switchInterviewer(option.id)}
                >
                  {generatingId === option.id && <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" />}
                  {option.label}
                  {sets[option.id] && <span className="sr-only">(questions ready)</span>}
                </Button>
              )
            })}
          </div>
        </div>
        {activeSet && (
          <Button type="button" variant="outline" onClick={generateQuestions} disabled={isGenerating} className="w-full shrink-0 sm:w-auto">
            {isGeneratingThis ? (
              <LoaderCircle aria-hidden="true" data-icon="inline-start" className="animate-spin" />
            ) : (
              <RotateCw aria-hidden="true" data-icon="inline-start" />
            )}
            {isGeneratingThis
              ? usesStructuredPrep ? "Preparing your screen" : "Building your question set"
              : usesStructuredPrep ? "Regenerate prep" : "Refresh question set"}
          </Button>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <Sparkles aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <p>
          AI-generated prompts tailored to the role, company, and your profile—not verified reports of past interviews. Your profile and role details are sent with the request; leave out sensitive information.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {usesStructuredPrep && loadState === "ready" && (
        <InterviewCallDetailsCard details={callDetails} onChange={setCallDetails} missing={structuredSet?.missing} />
      )}

      {usesStructuredPrep && legacySet && loadState === "ready" && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            There's a fuller {interviewer.label.toLowerCase()} prep now, with a screening checklist, the source of each question, and compensation advice. Regenerating replaces these questions and their notes.
          </p>
          <Button type="button" size="sm" onClick={generateQuestions} disabled={isGenerating} className="shrink-0">
            {isGeneratingThis ? <LoaderCircle aria-hidden="true" data-icon="inline-start" className="animate-spin" /> : <Sparkles aria-hidden="true" data-icon="inline-start" />}
            {isGeneratingThis ? "Preparing your screen" : "Use the new prep"}
          </Button>
        </div>
      )}

      {loadState === "loading" ? (
        <Card className="border-border shadow-none">
          <CardContent role="status" className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            Loading your interview prep
          </CardContent>
        </Card>
      ) : structuredSet ? (
        <StagePrepView
          prep={structuredSet.prep}
          stageLabel={interviewer.label}
          companyName={application.company}
          selectedIndex={structuredSet.selectedIndex}
          notes={structuredSet.notes}
          practiced={structuredSet.practiced}
          saveState={saveState}
          onSelect={setSelectedIndex}
          onNotesChange={(index, value) => setNotes((current) => ({ ...current, [index]: value }))}
          onTogglePracticed={togglePracticedAt}
        />
      ) : questions.length ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(250px,0.82fr)_minmax(0,1.28fr)]">
          <Card className="border-border shadow-none">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-base">{interviewer.label} questions</CardTitle>
                <Badge variant="outline">{questions.length} prompts</Badge>
              </div>
              <CardDescription>Select a question to prepare an answer.</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="flex list-none flex-col gap-2 p-0">
                {questions.map((question, index) => {
                  const isSelected = index === selectedIndex
                  const isComplete = practiced.includes(index)

                  return (
                    <li key={`${question.question}-${index}`}>
                      <Button
                        type="button"
                        variant={isSelected ? "secondary" : "ghost"}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedIndex(index)}
                        className="h-auto w-full justify-start gap-3 whitespace-normal px-3 py-3 text-left"
                      >
                        <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-background text-[11px] font-medium text-muted-foreground">
                          {isComplete ? <Check className="size-3.5 text-primary" /> : String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1 text-xs leading-relaxed">{question.question}</span>
                      </Button>
                    </li>
                  )
                })}
              </ol>
              <div className="mt-5 border-t border-border pt-4">
                <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium">Practice progress</span>
                  <span className="text-muted-foreground">{practiced.length} / {questions.length}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${application.company} interview question practice progress`}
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

          {selectedQuestion && (
            <Card className="border-border shadow-none">
              <CardHeader className="gap-3">
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="outline">Question {selectedIndex + 1} of {questions.length}</Badge>
                  {isPracticed && <Badge variant="secondary"><Check data-icon="inline-start" aria-hidden="true" />Practiced</Badge>}
                </div>
                <CardTitle className="text-lg leading-relaxed sm:text-xl">{selectedQuestion.question}</CardTitle>
                <CardDescription>{selectedQuestion.why}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border border-border bg-muted/30 p-4">
                  <h3 className="text-sm font-medium">Points worth bringing into your answer</h3>
                  <ul className="mt-3 flex list-none flex-col gap-2 p-0">
                    {selectedQuestion.answerFocus.map((focus) => (
                      <li key={focus} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                        <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-primary" />
                        {focus}
                      </li>
                    ))}
                  </ul>
                </div>

                <FieldGroup className="mt-5">
                  <Field>
                    <FieldLabel htmlFor="interview-answer-outline">Your answer outline</FieldLabel>
                    <Textarea
                      id="interview-answer-outline"
                      value={notes[selectedIndex] ?? ""}
                      onChange={(event) => setNotes((current) => ({ ...current, [selectedIndex]: event.target.value }))}
                      placeholder="Jot down a real example, the decision you made, and what changed."
                      rows={5}
                      maxLength={2000}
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
                  <Button type="button" variant={isPracticed ? "secondary" : "default"} aria-pressed={isPracticed} onClick={togglePracticed}>
                    {isPracticed && <Check data-icon="inline-start" aria-hidden="true" />}
                    {isPracticed ? "Mark as unpracticed" : "Mark as practiced"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={questions.length < 2}
                    onClick={() => setSelectedIndex((selectedIndex + 1) % questions.length)}
                  >
                    Next question <ArrowRight data-icon="inline-end" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <Card className="border-border shadow-none">
          <CardContent className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
            <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MessageSquareText className="size-5" />
            </span>
            <h3 className="mt-4 text-base font-semibold">
              {hasAnySet || usesStructuredPrep ? `Prepare for the ${interviewer.label.toLowerCase()}` : "A smarter practice set starts with this role"}
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {usesStructuredPrep
                ? "Get a screening checklist from the posting's requirements, the questions they're most likely to ask and why, compensation advice, and the parts of your background to be ready for. This takes about a minute."
                : hasAnySet
                  ? `Generate the questions a ${interviewer.label.toLowerCase()} would likely ask, what each one is testing, and a few answer angles.`
                  : "Pick who you're meeting, then generate the questions they'd likely ask, what each one is testing, and a few answer angles based on the position and your profile."}
            </p>
            <Button type="button" onClick={generateQuestions} disabled={isGenerating} className="mt-5">
              {isGeneratingThis ? <LoaderCircle aria-hidden="true" data-icon="inline-start" className="animate-spin" /> : <Sparkles aria-hidden="true" data-icon="inline-start" />}
              {isGeneratingThis
                ? usesStructuredPrep ? "Preparing your screen" : "Building your question set"
                : usesStructuredPrep ? `Prepare for the ${interviewer.label.toLowerCase()} screen` : `Generate ${interviewer.label.toLowerCase()} questions`}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <p className="text-sm text-muted-foreground">Want more guided practice? Switch between interviewer perspectives.</p>
        <Link
          href={`/interviews/hiring-manager?applicationId=${encodeURIComponent(application.id)}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Open full practice space <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </section>
  )
}
