"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { contactColumns, contactFromRow, followUpDate, type Contact, type ContactRow } from "@/lib/networking"
import type { PlannedOutreach, RecruiterContact } from "@/lib/dashboard-metrics"
import { createClient } from "@/lib/supabase/client"

export type ContactDraft = Omit<Contact, "id" | "applicationId">

function toRow(draft: Partial<ContactDraft>) {
  const row: Record<string, unknown> = {}
  const text = (value: string | undefined) => (value === undefined ? undefined : value.trim() || null)
  if (draft.name !== undefined) row.name = draft.name.trim()
  if (draft.title !== undefined) row.title = draft.title.trim()
  if (draft.relationship !== undefined) row.relationship = draft.relationship
  if (draft.linkedinUrl !== undefined) row.linkedin_url = text(draft.linkedinUrl)
  if (draft.email !== undefined) row.email = text(draft.email)
  if (draft.outreachStatus !== undefined) row.outreach_status = draft.outreachStatus
  if (draft.lastContactedOn !== undefined) row.last_contacted_on = draft.lastContactedOn || null
  if (draft.notes !== undefined) row.notes = draft.notes.trim()
  if (draft.connection !== undefined) row.connection = draft.connection
  return row
}

/** True when the database doesn't have the `connection` column yet (migration not run) */
function isMissingConnectionColumn(error: { message: string; code?: string } | null) {
  return Boolean(error && (error.code === "PGRST204" || /connection/i.test(error.message)))
}

function withoutConnection(row: Record<string, unknown>) {
  const { connection: _connection, ...rest } = row
  return rest
}

/** The latest date the user contacted someone for each application, for "Last activity" */
export function useContactActivity() {
  const [activity, setActivity] = useState<ReadonlyMap<string, string>>(new Map())

  useEffect(() => {
    let cancelled = false

    createClient()
      .from("application_contacts")
      .select("application_id, last_contacted_on")
      // A not-contacted person's date is a planned reach-out, not activity
      .neq("outreach_status", "not-contacted")
      .not("last_contacted_on", "is", null)
      .then(
        ({
          data,
          error,
        }: {
          data: Pick<ContactRow, "application_id" | "last_contacted_on">[] | null
          error: { message: string } | null
        }) => {
          if (cancelled) return
          if (error) {
            console.error("Loading contact activity failed:", error.message)
            return
          }
          const latest = new Map<string, string>()
          for (const row of data ?? []) {
            const current = latest.get(row.application_id)
            if (row.last_contacted_on && (!current || row.last_contacted_on > current)) latest.set(row.application_id, row.last_contacted_on)
          }
          setActivity(latest)
        },
      )

    return () => {
      cancelled = true
    }
  }, [])

  return activity
}

/** Recruiters logged across all applications, for follow-up nudges on the dashboard */
export function useRecruiterContacts(version = 0) {
  const [recruiters, setRecruiters] = useState<RecruiterContact[]>([])

  useEffect(() => {
    let cancelled = false

    createClient()
      .from("application_contacts")
      .select("id, application_id, name, outreach_status")
      .eq("relationship", "recruiter")
      .order("created_at", { ascending: true })
      .then(
        ({
          data,
          error,
        }: {
          data: Pick<ContactRow, "id" | "application_id" | "name" | "outreach_status">[] | null
          error: { message: string } | null
        }) => {
          if (cancelled) return
          if (error) {
            console.error("Loading recruiters failed:", error.message)
            return
          }
          setRecruiters(
            (data ?? []).map((row) => ({
              contactId: row.id,
              applicationId: row.application_id,
              name: row.name,
              // "No response" still counts: they already followed up once
              contacted: row.outreach_status !== "not-contacted",
            })),
          )
        },
      )

    return () => {
      cancelled = true
    }
  }, [version])

  return recruiters
}

/**
 * Contacts across all applications with a dated next move: a planned first reach-out, or a
 * follow-up a few days after reaching out without a reply
 */
export function usePlannedOutreach(version = 0) {
  const [outreach, setOutreach] = useState<PlannedOutreach[]>([])

  useEffect(() => {
    let cancelled = false

    createClient()
      .from("application_contacts")
      .select("id, application_id, name, outreach_status, last_contacted_on")
      .in("outreach_status", ["not-contacted", "reached-out"])
      .not("last_contacted_on", "is", null)
      .then(
        ({
          data,
          error,
        }: {
          data: Pick<ContactRow, "id" | "application_id" | "name" | "outreach_status" | "last_contacted_on">[] | null
          error: { message: string } | null
        }) => {
          if (cancelled) return
          if (error) {
            console.error("Loading planned outreach failed:", error.message)
            return
          }
          setOutreach(
            (data ?? []).flatMap((row): PlannedOutreach[] => {
              if (!row.last_contacted_on) return []
              const base = { contactId: row.id, applicationId: row.application_id, name: row.name }
              return row.outreach_status === "reached-out"
                ? [{ ...base, kind: "follow-up", reachOutOn: followUpDate(row.last_contacted_on) }]
                : [{ ...base, kind: "reach-out", reachOutOn: row.last_contacted_on }]
            }),
          )
        },
      )

    return () => {
      cancelled = true
    }
  }, [version])

  return outreach
}

/** Contacts for one application, with optimistic saves */
export function useApplicationContacts(applicationId: string) {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const contactsRef = useRef(contacts)
  contactsRef.current = contacts

  useEffect(() => {
    let cancelled = false
    setStatus("loading")

    createClient()
      .from("application_contacts")
      .select(contactColumns)
      .eq("application_id", applicationId)
      .order("created_at", { ascending: true })
      .then(({ data, error }: { data: ContactRow[] | null; error: { message: string } | null }) => {
        if (cancelled) return
        if (error) {
          console.error("Loading contacts failed:", error.message)
          setStatus("error")
          return
        }
        setContacts((data ?? []).map(contactFromRow))
        setStatus("ready")
      })

    return () => {
      cancelled = true
    }
  }, [applicationId])

  const addContact = useCallback(
    async (draft: ContactDraft) => {
      const row = { application_id: applicationId, ...toRow(draft) }
      const insert = (values: Record<string, unknown>) =>
        createClient().from("application_contacts").insert(values).select(contactColumns).single()
      let { data, error } = await insert(row)
      if (isMissingConnectionColumn(error)) ({ data, error } = await insert(withoutConnection(row)))

      if (error) {
        console.error("Adding contact failed:", error.message)
        toast.error("Couldn't save this contact. Please try again.")
        return false
      }
      setContacts((current) => [...current, contactFromRow(data as ContactRow)])
      return true
    },
    [applicationId],
  )

  const updateContact = useCallback(async (contactId: string, patch: Partial<ContactDraft>) => {
    const previous = contactsRef.current.find((contact) => contact.id === contactId)
    if (!previous) return false
    setContacts((current) => current.map((contact) => (contact.id === contactId ? { ...contact, ...patch } : contact)))

    const update = (values: Record<string, unknown>) =>
      createClient().from("application_contacts").update(values).eq("id", contactId).select(contactColumns).single()
    let { data, error } = await update(toRow(patch))
    if (isMissingConnectionColumn(error)) ({ data, error } = await update(withoutConnection(toRow(patch))))

    if (error) {
      console.error("Updating contact failed:", error.message)
      setContacts((current) => current.map((contact) => (contact.id === contactId ? previous : contact)))
      toast.error("Couldn't update this contact. Your change was undone.")
      return false
    }
    setContacts((current) => current.map((contact) => (contact.id === contactId ? contactFromRow(data as ContactRow) : contact)))
    return true
  }, [])

  const deleteContact = useCallback(async (contactId: string) => {
    const previous = contactsRef.current
    setContacts((current) => current.filter((contact) => contact.id !== contactId))

    const { error } = await createClient().from("application_contacts").delete().eq("id", contactId)
    if (error) {
      console.error("Deleting contact failed:", error.message)
      setContacts(previous)
      toast.error("Couldn't delete this contact. Please try again.")
      return false
    }
    return true
  }, [])

  return { contacts, status, addContact, updateContact, deleteContact }
}
