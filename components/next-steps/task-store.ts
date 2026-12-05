"use client"

import { useEffect, useState } from "react"

import { createClient } from "@/lib/supabase/client"
import { taskColumns, taskFromRow, taskToRow, type Task, type TaskRow } from "@/lib/tasks"

/** Fired whenever steps are saved outside the Next steps widget, so it can reload */
export const tasksChangedEvent = "pursuit:tasks-changed"

export function notifyTasksChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(tasksChangedEvent))
}

/** A next step typed into a form, before it's saved */
export type StepDraft = { key: string; title: string; dueDate: string }

export function newStepDraft(): StepDraft {
  return { key: Math.random().toString(36).slice(2), title: "", dueDate: "" }
}

/**
 * Saves new steps and removes deleted ones for one application.
 * Returns an error message, or null when everything saved.
 */
export async function saveApplicationSteps(applicationId: string, drafts: StepDraft[], removedIds: string[] = []) {
  const supabase = createClient()
  const rows = drafts
    .filter((draft) => draft.title.trim())
    .map((draft) => taskToRow({ applicationId, title: draft.title, dueDate: draft.dueDate || undefined, source: "manual" }))
  if (!rows.length && !removedIds.length) return null

  if (rows.length) {
    const { error } = await supabase.from("application_tasks").insert(rows)
    if (error) {
      console.error("Saving next steps failed:", error.message)
      return "The extra next steps couldn't be saved. Please try again."
    }
  }
  if (removedIds.length) {
    const { error } = await supabase.from("application_tasks").delete().in("id", removedIds)
    if (error) {
      console.error("Removing next steps failed:", error.message)
      return "Some next steps couldn't be removed. Please try again."
    }
  }
  notifyTasksChanged()
  return null
}

/** Open steps for one application (beyond its main next step) */
export function useOpenApplicationSteps(applicationId: string | null) {
  const [steps, setSteps] = useState<Task[]>([])

  useEffect(() => {
    if (!applicationId) {
      setSteps([])
      return
    }
    let cancelled = false
    createClient()
      .from("application_tasks")
      .select(taskColumns)
      .eq("application_id", applicationId)
      .eq("status", "open")
      .order("created_at", { ascending: true })
      .then(({ data, error }: { data: TaskRow[] | null; error: { message: string } | null }) => {
        if (cancelled) return
        if (error) console.error("Loading next steps failed:", error.message)
        setSteps((data ?? []).map(taskFromRow))
      })
    return () => {
      cancelled = true
    }
  }, [applicationId])

  return steps
}
