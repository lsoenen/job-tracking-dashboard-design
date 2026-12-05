"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { format, subDays } from "date-fns"
import { toast } from "sonner"

import { useApplications } from "@/components/applications-provider"
import { tasksChangedEvent } from "@/components/next-steps/task-store"
import { usePlannedOutreach, useRecruiterContacts } from "@/components/use-application-contacts"
import { interviewStages, type Application } from "@/lib/applications"
import { buildNextSteps, roundLabel, type DoneItem, type PastInterview, type StepItem } from "@/lib/next-steps"
import { followUpKey, interviewKey, outreachKey, taskColumns, taskFromRow, taskToRow, type Task, type TaskDraft, type TaskRow } from "@/lib/tasks"
import { createClient } from "@/lib/supabase/client"

export type StepValues = { title: string; dueDate: string; dueTime: string; waiting: boolean }

export type InterviewOutcome =
  | { kind: "waiting"; title: string; dueDate: string }
  | { kind: "next-round"; interviewAt: string }
  | { kind: "not-moving-forward" }
  | { kind: "just-done" }

const todayString = () => format(new Date(), "yyyy-MM-dd")

/** The editor's starting values for any step */
export function stepValues(item: StepItem): StepValues {
  if (item.kind === "interview" && item.application.interviewAt) {
    const at = new Date(item.application.interviewAt)
    return { title: item.title, dueDate: format(at, "yyyy-MM-dd"), dueTime: format(at, "HH:mm"), waiting: false }
  }
  if (item.task) return { title: item.title, dueDate: item.task.dueDate ?? "", dueTime: item.task.dueTime ?? "", waiting: item.task.waiting }
  if (item.kind === "next-step") return { title: item.title, dueDate: item.application.dueDate ?? "", dueTime: "", waiting: false }
  return { title: item.title, dueDate: item.dueDate?.slice(0, 10) ?? "", dueTime: "", waiting: false }
}
const notSetUp = "Next steps can't be saved yet. The application_tasks migration needs to run on the database."

function undoToast(message: string, description: string | undefined, undo: () => Promise<void> | void) {
  toast.success(message, { description, action: { label: "Undo", onClick: () => void undo() } })
}

/** Next steps across all applications, with the actions the widget and drawer need */
export function useNextSteps() {
  const { applications, updateApplication, updateApplicationStatus } = useApplications()
  const [version, setVersion] = useState(0)
  const outreach = usePlannedOutreach(version)
  const recruiters = useRecruiterContacts(version)
  const [tasks, setTasks] = useState<Task[]>([])
  const [tasksAvailable, setTasksAvailable] = useState(true)
  const tasksRef = useRef(tasks)
  tasksRef.current = tasks
  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    let cancelled = false
    function load() {
      const since = subDays(new Date(), 60).toISOString()
      supabase
        .from("application_tasks")
        .select(taskColumns)
        .or(`status.eq.open,completed_at.gte.${since}`)
        .order("created_at", { ascending: true })
        .then(({ data, error }: { data: TaskRow[] | null; error: { message: string } | null }) => {
          if (cancelled) return
          if (error) {
            // Most likely the migration hasn't run yet; suggested steps still show
            console.error("Loading next steps failed:", error.message)
            setTasksAvailable(false)
            return
          }
          setTasksAvailable(true)
          setTasks((data ?? []).map(taskFromRow))
        })
    }
    load()
    // Steps added from the application panels
    window.addEventListener(tasksChangedEvent, load)
    return () => {
      cancelled = true
      window.removeEventListener(tasksChangedEvent, load)
    }
  }, [supabase])

  const steps = useMemo(() => buildNextSteps({ applications, outreach, recruiters, tasks }), [applications, outreach, recruiters, tasks])

  // ---------- task rows ----------
  const insertTask = useCallback(
    async (draft: Partial<TaskDraft> & { applicationId: string; title: string }) => {
      const { data, error } = await supabase.from("application_tasks").insert(taskToRow(draft)).select(taskColumns).single()
      if (error || !data) {
        console.error("Saving a next step failed:", error?.message)
        toast.error(tasksAvailable ? "Couldn't save that step. Please try again." : notSetUp)
        return null
      }
      const task = taskFromRow(data as TaskRow)
      setTasks((current) => [...current, task])
      return task
    },
    [supabase, tasksAvailable],
  )

  const updateTask = useCallback(
    async (id: string, patch: Partial<TaskDraft>) => {
      const previous = tasksRef.current.find((task) => task.id === id)
      if (!previous) return false
      setTasks((current) => current.map((task) => (task.id === id ? { ...task, ...patch } : task)))
      const { error } = await supabase.from("application_tasks").update(taskToRow(patch)).eq("id", id)
      if (error) {
        console.error("Updating a next step failed:", error.message)
        setTasks((current) => current.map((task) => (task.id === id ? previous : task)))
        toast.error("Couldn't update that step. Please try again.")
        return false
      }
      return true
    },
    [supabase],
  )

  const deleteTask = useCallback(
    async (id: string) => {
      const previous = tasksRef.current
      setTasks((current) => current.filter((task) => task.id !== id))
      const { error } = await supabase.from("application_tasks").delete().eq("id", id)
      if (error) {
        console.error("Deleting a next step failed:", error.message)
        setTasks(previous)
        toast.error("Couldn't remove that step. Please try again.")
        return false
      }
      return true
    },
    [supabase],
  )

  /** A done record for the Done list (and, with a key, to stop a suggestion coming back) */
  const record = useCallback(
    (application: Application, title: string, source: TaskDraft["source"], sourceKey?: string, status: "done" | "dismissed" = "done") =>
      insertTask({ applicationId: application.id, title, source, sourceKey, status, completedAt: new Date().toISOString() }),
    [insertTask],
  )

  // ---------- contacts ----------
  const markContacted = useCallback(
    async (contactId: string) => {
      const { data: before } = await supabase.from("application_contacts").select("outreach_status, last_contacted_on").eq("id", contactId).maybeSingle()
      const { error } = await supabase.from("application_contacts").update({ outreach_status: "reached-out", last_contacted_on: todayString() }).eq("id", contactId)
      if (error) {
        toast.error("Couldn't update that contact. Please try again.")
        return null
      }
      setVersion((value) => value + 1)
      return async () => {
        if (before) await supabase.from("application_contacts").update(before).eq("id", contactId)
        setVersion((value) => value + 1)
      }
    },
    [supabase],
  )

  // ---------- actions ----------
  /** Checks off a step. Interviews aren't completed here: they open "How did it go?" instead. */
  const complete = useCallback(
    async (item: StepItem) => {
      const { application } = item
      if (item.kind === "task" && item.task) {
        const task = item.task
        if (await updateTask(task.id, { status: "done", completedAt: new Date().toISOString() })) {
          undoToast("Marked done", task.title, () => void updateTask(task.id, { status: "open", completedAt: "" }))
        }
        return
      }
      if (item.kind === "next-step") {
        const previous = { nextStep: application.nextStep, dueDate: application.dueDate ?? "" }
        const done = await record(application, item.title, "next-step")
        if (!done) return
        await updateApplication(application.id, { nextStep: "—", dueDate: "" })
        undoToast("Marked done", item.title, async () => {
          await updateApplication(application.id, previous)
          await deleteTask(done.id)
        })
        return
      }
      if (item.kind === "follow-up") {
        const done = await record(application, item.title, "follow-up", followUpKey(application.id))
        if (done) undoToast("Marked done", item.title, () => void deleteTask(done.id))
        return
      }
      if (item.kind === "outreach" && item.contactId) {
        const revert = await markContacted(item.contactId)
        if (!revert) return
        const done = await record(application, item.title, "outreach")
        undoToast(item.outreachKind === "follow-up" ? "Follow-up logged" : "Marked as reached out", `${item.title}. We'll remind you to follow up in a few days.`, async () => {
          await revert()
          if (done) await deleteTask(done.id)
        })
      }
    },
    [deleteTask, markContacted, record, updateApplication, updateTask],
  )

  /** Undo a completion from the Done list */
  const reopen = useCallback(
    async (item: DoneItem) => {
      const { task, application } = item
      if (task.source === "manual") return void updateTask(task.id, { status: "open", completedAt: "" })
      if (task.source === "next-step") await updateApplication(application.id, { nextStep: task.title })
      await deleteTask(task.id)
    },
    [deleteTask, updateApplication, updateTask],
  )

  /** The key that hides a suggested step once it's been edited into the user's own step or dismissed */
  const suggestionKey = (item: StepItem) =>
    item.kind === "follow-up" ? followUpKey(item.application.id)
      : item.kind === "outreach" && item.contactId && item.dueDate ? outreachKey(item.contactId, item.dueDate)
        : undefined

  /**
   * Saves edits to any step:
   * - your own steps update in place (a timed or waiting next step moves into the tasks list)
   * - an interview is rescheduled on the application
   * - a contact reach-out's date updates the contact's planned date
   * - otherwise a suggested step becomes your own step, and the suggestion is retired
   */
  const saveEdit = useCallback(
    async (item: StepItem, values: StepValues) => {
      const title = values.title.trim()
      const { application } = item
      if (!title) return false
      if (item.kind === "task" && item.task) {
        return updateTask(item.task.id, { title, dueDate: values.dueDate, dueTime: values.dueTime, waiting: values.waiting })
      }
      if (item.kind === "next-step") {
        if (values.waiting || values.dueTime) {
          const task = await insertTask({ applicationId: application.id, title, dueDate: values.dueDate || undefined, dueTime: values.dueTime || undefined, waiting: values.waiting })
          if (!task) return false
          return updateApplication(application.id, { nextStep: "—", dueDate: "" })
        }
        return updateApplication(application.id, { nextStep: title, dueDate: values.dueDate })
      }
      if (item.kind === "interview") {
        if (!values.dueDate) {
          toast.error("Pick a date for the interview.")
          return false
        }
        const at = new Date(`${values.dueDate}T${values.dueTime || "09:00"}`)
        const ok = await updateApplication(application.id, { interviewAt: at.toISOString() })
        if (ok) toast.success("Interview rescheduled", { description: `${item.title} · ${format(at, "EEE, MMM d · h:mm a")}` })
        return ok
      }
      const sameWording = title === item.title
      if (item.kind === "outreach" && item.outreachKind === "reach-out" && item.contactId && sameWording && !values.waiting && !values.dueTime) {
        if (!values.dueDate) {
          toast.error("Pick a date to reach out.")
          return false
        }
        // The contact's planned reach-out date is the step's date
        const { error } = await supabase.from("application_contacts").update({ last_contacted_on: values.dueDate }).eq("id", item.contactId)
        if (error) {
          toast.error("Couldn't change the date. Please try again.")
          return false
        }
        setVersion((value) => value + 1)
        return true
      }
      // Suggested steps: save the edited version as your own step and retire the suggestion
      const key = suggestionKey(item)
      const task = await insertTask({ applicationId: application.id, title, dueDate: values.dueDate || undefined, dueTime: values.dueTime || undefined, waiting: values.waiting })
      if (!task) return false
      if (key) await record(application, item.title, item.kind === "follow-up" ? "follow-up" : "outreach", key, "dismissed")
      return true
    },
    [insertTask, record, supabase, updateApplication, updateTask],
  )

  const snooze = useCallback(
    (item: StepItem, dueDate: string) => saveEdit(item, { ...stepValues(item), dueDate }),
    [saveEdit],
  )

  const remove = useCallback(
    async (item: StepItem) => {
      if (item.kind === "task" && item.task) {
        const task = item.task
        if (await deleteTask(task.id)) {
          undoToast("Step removed", task.title, () => void insertTask({ ...task }))
        }
        return
      }
      if (item.kind === "next-step") {
        const previous = { nextStep: item.application.nextStep, dueDate: item.application.dueDate ?? "" }
        if (await updateApplication(item.application.id, { nextStep: "—", dueDate: "" })) {
          undoToast("Step removed", item.title, () => void updateApplication(item.application.id, previous))
        }
        return
      }
      const key = suggestionKey(item)
      if (key) {
        const dismissed = await record(item.application, item.title, item.kind === "follow-up" ? "follow-up" : "outreach", key, "dismissed")
        if (dismissed) undoToast("Reminder dismissed", item.title, () => void deleteTask(dismissed.id))
      }
    },
    [deleteTask, insertTask, record, updateApplication],
  )

  /** Logs how an interview went and sets up what comes next */
  const logInterview = useCallback(
    async (application: Application, interviewAt: string, outcome: InterviewOutcome) => {
      const undo: (() => Promise<unknown> | unknown)[] = []
      const done = await record(application, roundLabel(application), "interview", interviewKey(application.id, interviewAt))
      if (!done) return false
      undo.push(() => deleteTask(done.id))

      let message = "Interview logged"
      if (outcome.kind === "waiting") {
        const next = await insertTask({ applicationId: application.id, title: outcome.title.trim() || "Hear back about the next round", dueDate: outcome.dueDate || undefined, waiting: true })
        if (next) undo.push(() => deleteTask(next.id))
        message = "Interview logged · next step saved"
      } else if (outcome.kind === "next-round") {
        const index = interviewStages.indexOf(application.interviewStage ?? "recruiter")
        const nextStage = interviewStages[Math.min(index + 1, interviewStages.length - 1)]
        const previous = { interviewStage: application.interviewStage, interviewAt: application.interviewAt ?? "" }
        await updateApplication(application.id, { interviewStage: nextStage, interviewAt: outcome.interviewAt })
        undo.push(() => updateApplication(application.id, previous))
        message = "Interview logged · next round added"
      } else if (outcome.kind === "not-moving-forward") {
        const previousStatus = application.status
        updateApplicationStatus(application.id, "Not moving forward")
        undo.push(() => updateApplicationStatus(application.id, previousStatus))
        message = "Interview logged · application closed"
      }
      undoToast(message, `${roundLabel(application)} · ${application.company}`, async () => {
        for (const step of undo.reverse()) await step()
      })
      return true
    },
    [deleteTask, insertTask, record, updateApplication, updateApplicationStatus],
  )

  const dismissPastInterview = useCallback(
    async (past: PastInterview) => {
      const dismissed = await record(past.application, past.round, "interview", past.key, "dismissed")
      if (dismissed) undoToast("Dismissed", `${past.round} · ${past.application.company}`, () => void deleteTask(dismissed.id))
    },
    [deleteTask, record],
  )

  const addStep = useCallback(
    async (applicationId: string, values: StepValues) => {
      const task = await insertTask({ applicationId, title: values.title, dueDate: values.dueDate || undefined, dueTime: values.dueTime || undefined, waiting: values.waiting })
      if (task) toast.success("Step added", { description: task.title })
      return Boolean(task)
    },
    [insertTask],
  )

  return {
    ...steps,
    applications,
    tasksAvailable,
    actions: { complete, reopen, saveEdit, snooze, remove, logInterview, dismissPastInterview, addStep },
  }
}

export type NextStepsState = ReturnType<typeof useNextSteps>
export type NextStepsActions = NextStepsState["actions"]
