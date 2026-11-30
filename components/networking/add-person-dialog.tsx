"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { CalendarClock, LoaderCircle, Plus } from "lucide-react"

import { ChoiceChips } from "@/components/networking/choice-chips"
import { LinkedInIcon } from "@/components/networking/linkedin-icon"
import type { ContactDraft } from "@/components/use-application-contacts"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  connectionLabels,
  contactConnections,
  nameFromLinkedInUrl,
  type ContactConnection,
  type NetworkingTarget,
} from "@/lib/networking"

const otherRole = "other"

function isoDate(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** The next weekday, a sensible default for a first reach-out */
function nextWeekday() {
  const date = new Date()
  do date.setDate(date.getDate() + 1)
  while (date.getDay() === 0 || date.getDay() === 6)
  return isoDate(date)
}

function normalizeLinkedInUrl(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ""
  const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  if (!/(^|\.)linkedin\.com$/i.test(url.hostname)) throw new Error("not linkedin")
  return url.toString()
}

export function AddPersonDialog({
  open,
  onOpenChange,
  company,
  targets,
  initialTarget,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  company: string
  targets: NetworkingTarget[]
  /** The suggested role this person was added from, if any */
  initialTarget?: NetworkingTarget
  onAdd: (draft: ContactDraft) => Promise<boolean>
}) {
  const [linkedinUrl, setLinkedinUrl] = useState("")
  const [name, setName] = useState("")
  const [roleId, setRoleId] = useState<string>(otherRole)
  const [otherTitle, setOtherTitle] = useState("")
  const [connection, setConnection] = useState<ContactConnection>("not-met")
  const [reachOutBy, setReachOutBy] = useState(nextWeekday)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  // Only fill the name from the profile link while the person hasn't typed their own
  const nameWasAutofilled = useRef(true)

  useEffect(() => {
    if (!open) return
    setLinkedinUrl("")
    setName(initialTarget?.namedPerson ?? "")
    setRoleId(initialTarget?.id ?? targets[0]?.id ?? otherRole)
    setOtherTitle("")
    setConnection("not-met")
    setReachOutBy(nextWeekday())
    setError(null)
    nameWasAutofilled.current = !initialTarget?.namedPerson
    // Reset each time the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const selectedTarget = targets.find((target) => target.id === roleId)
  const title = initialTarget ? `Add a ${initialTarget.role}` : "Add a person"

  function handleLinkedInChange(value: string) {
    setLinkedinUrl(value)
    const guessed = nameFromLinkedInUrl(value)
    if (guessed && (nameWasAutofilled.current || !name.trim())) {
      setName(guessed)
      nameWasAutofilled.current = true
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!name.trim()) {
      setError("Add their name.")
      return
    }
    let url = ""
    try {
      url = normalizeLinkedInUrl(linkedinUrl)
    } catch {
      setError("Enter a LinkedIn profile link, like linkedin.com/in/their-name, or leave it blank.")
      return
    }
    const roleTitle = selectedTarget ? selectedTarget.role : otherTitle.trim()

    setIsSaving(true)
    const saved = await onAdd({
      name: name.trim(),
      title: roleTitle === "Named in the posting" ? "" : roleTitle,
      relationship: selectedTarget?.relationship ?? "other",
      linkedinUrl: url,
      email: "",
      outreachStatus: "not-contacted",
      lastContactedOn: reachOutBy,
      notes: "",
      connection,
    })
    setIsSaving(false)
    if (saved) onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="gap-1 px-6 pt-6 pb-1">
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
            <DialogDescription>Paste their LinkedIn profile and we’ll fill in the rest.</DialogDescription>
          </DialogHeader>

          <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-6 pt-5 pb-6">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="person-linkedin" className="text-[13px] font-medium">LinkedIn profile</label>
              <div className="relative">
                <LinkedInIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-foreground" />
                <Input
                  id="person-linkedin"
                  inputMode="url"
                  autoComplete="off"
                  value={linkedinUrl}
                  onChange={(event) => handleLinkedInChange(event.target.value)}
                  placeholder="linkedin.com/in/"
                  className="h-10 pl-9"
                  autoFocus
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="person-name" className="text-[13px] font-medium">Name</label>
                <Input
                  id="person-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    nameWasAutofilled.current = false
                  }}
                  placeholder="Full name"
                  maxLength={120}
                  className="h-10"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="person-role" className="text-[13px] font-medium">Role at {company}</label>
                <Select value={roleId} onValueChange={(value) => value && setRoleId(value)}>
                  <SelectTrigger id="person-role" className="h-10 w-full">
                    <SelectValue>
                      {(value: string) => targets.find((target) => target.id === value)?.role ?? "Someone else"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {targets.map((target) => (
                        <SelectItem key={target.id} value={target.id}>
                          {target.namedPerson ? `${target.namedPerson} · ${target.role}` : target.role}
                        </SelectItem>
                      ))}
                      <SelectItem value={otherRole}>Someone else</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {roleId === otherRole && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="person-title" className="text-[13px] font-medium">Their title</label>
                <Input
                  id="person-title"
                  value={otherTitle}
                  onChange={(event) => setOtherTitle(event.target.value)}
                  placeholder="e.g. Staff Designer, Payments"
                  maxLength={160}
                  className="h-10"
                />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <span id="person-connection-label" className="text-[13px] font-medium">How do you know them?</span>
              <ChoiceChips
                labelId="person-connection-label"
                options={contactConnections}
                labels={connectionLabels}
                value={connection}
                onChange={setConnection}
              />
              <p className="text-xs text-muted-foreground">We’ll tailor the message to how warm the connection is.</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="person-reach-out" className="text-[13px] font-medium">Reach out by</label>
              <div className="relative">
                <CalendarClock aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                <Input
                  id="person-reach-out"
                  type="date"
                  value={reachOutBy}
                  onChange={(event) => setReachOutBy(event.target.value)}
                  className="h-10 pl-9"
                />
              </div>
            </div>

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter className="bg-muted/40">
            <DialogClose render={<Button type="button" variant="outline" size="lg" disabled={isSaving} />}>Cancel</DialogClose>
            <Button type="submit" size="lg" disabled={isSaving}>
              {isSaving ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : <Plus data-icon="inline-start" aria-hidden="true" />}
              Add person
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
