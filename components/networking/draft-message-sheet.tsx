"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Check, ExternalLink, LoaderCircle, Mail, RefreshCw, Sparkles } from "lucide-react"
import { toast } from "sonner"

import { useJobProfile } from "@/components/job-profile-provider"
import { ChoiceChips } from "@/components/networking/choice-chips"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { companyInitials } from "@/lib/data"
import { avatarTint } from "@/lib/avatar-tint"
import { linkedInPeopleSearchUrl, relationshipLabels, type Contact } from "@/lib/networking"
import {
  channelLabels,
  connectionNoteLimit,
  outreachChannels,
  outreachTones,
  toneLabels,
  type OutreachChannel,
  type OutreachDraft,
  type OutreachMode,
  type OutreachTone,
} from "@/lib/outreach"
import { cn } from "cn"

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

function defaultChannel(contact: Contact, mode: OutreachMode): OutreachChannel {
  if (contact.email && !contact.linkedinUrl) return "email"
  // Connection notes are only for a first hello on LinkedIn
  return mode === "intro" && contact.connection !== "know" ? "connection-note" : "linkedin-message"
}

export function DraftMessageSheet({
  open,
  onOpenChange,
  contact,
  mode,
  company,
  role,
  description,
  onSent,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  contact: Contact | null
  mode: OutreachMode
  company: string
  role: string
  description?: string
  /** Called after copying when the person chose to record it as sent */
  onSent: (contact: Contact, mode: OutreachMode) => void
}) {
  const { profile } = useJobProfile()
  const [channel, setChannel] = useState<OutreachChannel>("connection-note")
  const [tone, setTone] = useState<OutreachTone>("warm")
  const [message, setMessage] = useState("")
  const [subject, setSubject] = useState("")
  // The latest generated draft, and the choices it was generated with
  const [draft, setDraft] = useState<(OutreachDraft & { channel: OutreachChannel; tone: OutreachTone }) | null>(null)
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle")
  const [recordSent, setRecordSent] = useState(true)
  // Skip the AI and type a message from scratch
  const [isWritingOwn, setIsWritingOwn] = useState(false)
  const requestId = useRef(0)

  const generate = useCallback(
    async (nextChannel: OutreachChannel, nextTone: OutreachTone) => {
      if (!contact) return
      const id = ++requestId.current
      setStatus("loading")
      try {
        const response = await fetch("/api/outreach-draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            channel: nextChannel,
            tone: nextTone,
            application: { company, role, description: description ?? "" },
            contact: {
              name: contact.name,
              title: contact.title,
              relationship: relationshipLabels[contact.relationship],
              connection: contact.connection,
              lastContactedOn: contact.lastContactedOn ?? "",
            },
            profile: {
              fullName: profile.fullName,
              headline: profile.headline,
              background: profile.background,
              skills: profile.skills,
            },
          }),
        })
        const result = (await response.json()) as OutreachDraft & { error?: string }
        if (id !== requestId.current) return
        if (!response.ok || !result.message) throw new Error(result.error || "No draft")
        setDraft({ ...result, channel: nextChannel, tone: nextTone })
        setMessage(result.message)
        setSubject(result.subject ?? "")
        setStatus("ready")
      } catch (error) {
        if (id !== requestId.current) return
        console.error("Drafting a message failed:", error)
        setStatus("error")
      }
    },
    [company, contact, description, mode, profile.background, profile.fullName, profile.headline, profile.skills, role],
  )

  // Start fresh each time the panel opens for someone. Nothing is drafted until they press
  // Generate, so they can pick how to send it and the tone first.
  useEffect(() => {
    if (!open || !contact) return
    requestId.current += 1
    setChannel(defaultChannel(contact, mode))
    setTone("warm")
    setMessage("")
    setSubject("")
    setDraft(null)
    setStatus("idle")
    setIsWritingOwn(false)
    setRecordSent(mode !== "reply")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contact?.id, mode])

  if (!contact) return null

  const first = firstName(contact.name)
  const isConnectionNote = channel === "connection-note"
  const isOverLimit = isConnectionNote && message.length > connectionNoteLimit
  const isLoading = status === "loading"
  const recordLabel =
    mode === "follow-up" ? "Record this follow-up when I copy it" : `Mark ${first} as contacted when I copy this`

  // Choices apply on the next Generate or Rewrite, so edits are never overwritten by surprise
  const hasMessageArea = draft !== null || isWritingOwn || message.length > 0
  const choicesChanged = draft !== null && (draft.channel !== channel || draft.tone !== tone)

  async function copy(openAfter: boolean) {
    if (!contact) return
    const text = channel === "email" && subject ? `Subject: ${subject}\n\n${message}` : message

    // Open the destination right away so the browser treats it as part of the click
    if (openAfter) {
      const destination =
        channel === "email"
          ? `mailto:${encodeURIComponent(contact.email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
          : contact.linkedinUrl || linkedInPeopleSearchUrl(`${contact.name} ${company}`)
      if (channel === "email") window.location.href = destination
      else window.open(destination, "_blank", "noopener,noreferrer")
    }

    try {
      await navigator.clipboard.writeText(text)
      if (!(recordSent && mode !== "reply")) toast.success("Message copied")
    } catch {
      toast.error("Couldn't copy automatically. Select the message and copy it instead.")
      return
    }

    if (recordSent && mode !== "reply") {
      onSent(contact, mode)
      onOpenChange(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-[480px]">
        <SheetHeader className="flex-row items-start gap-3 px-6 pt-6 pb-5">
          <span
            aria-hidden="true"
            style={avatarTint(contact.name)}
            className="grid size-8 shrink-0 place-items-center rounded-full border text-[11px] font-medium"
          >
            {companyInitials(contact.name)}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <SheetTitle className="text-base font-semibold">
              {mode === "follow-up" ? `Follow up with ${contact.name}` : `Message ${contact.name}`}
            </SheetTitle>
            <SheetDescription className="text-[13px]">
              {[contact.title ? `${contact.title} at ${company}` : company, relationshipLabels[contact.relationship]].join(" · ")}
            </SheetDescription>
          </div>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-col gap-2">
            <span id="draft-channel-label" className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Send as</span>
            <ChoiceChips labelId="draft-channel-label" options={outreachChannels} labels={channelLabels} value={channel} onChange={setChannel} disabled={isLoading} />
          </div>

          <div className="flex flex-col gap-2">
            <span id="draft-tone-label" className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Tone</span>
            <ChoiceChips labelId="draft-tone-label" options={outreachTones} labels={toneLabels} value={tone} onChange={setTone} disabled={isLoading} />
          </div>

          {channel === "email" && hasMessageArea && (
            <div className="flex flex-col gap-2">
              <label htmlFor="draft-subject" className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Subject</label>
              <Input id="draft-subject" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={160} className="h-10" disabled={isLoading} />
            </div>
          )}

          {!hasMessageArea ? (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Message</span>
              <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-[10px] border-[1.5px] border-dashed border-border px-6 py-8 text-center">
                {isLoading ? (
                  <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    Drafting a {mode === "follow-up" ? "follow-up" : "message"} for {first}
                  </p>
                ) : (
                  <>
                    <p className="max-w-xs text-sm text-muted-foreground">
                      {status === "error"
                        ? "Couldn't draft a message. Try again, or write your own."
                        : `Pick how you’ll send it and the tone, then generate a ${mode === "follow-up" ? "follow-up" : "draft"} from your profile and this posting.`}
                    </p>
                    <Button type="button" size="lg" onClick={() => void generate(channel, tone)}>
                      <Sparkles data-icon="inline-start" aria-hidden="true" />
                      {status === "error" ? "Try again" : mode === "follow-up" ? "Generate follow-up" : "Generate draft"}
                    </Button>
                    <Button type="button" variant="link" size="sm" onClick={() => setIsWritingOwn(true)}>
                      Or write your own
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : (
          <div className="flex flex-col gap-2">
            <label htmlFor="draft-message" className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Message</label>
            <div
              className={cn(
                "flex flex-col gap-3 rounded-[10px] border-[1.5px] bg-card px-3.5 pt-3.5 pb-3 transition-colors focus-within:border-primary",
                isOverLimit ? "border-destructive focus-within:border-destructive" : "border-border",
              )}
            >
              {isLoading && !message ? (
                <div role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  Drafting a message for {first}
                </div>
              ) : (
                <textarea
                  id="draft-message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={9}
                  maxLength={3000}
                  aria-busy={isLoading}
                  aria-describedby="draft-message-meta"
                  autoFocus={isWritingOwn && !draft}
                  placeholder={`Hi ${first}, …`}
                  className={cn(
                    "min-h-40 w-full resize-none bg-transparent text-sm leading-[22px] text-foreground outline-none",
                    isLoading && "opacity-50",
                  )}
                />
              )}
              <div id="draft-message-meta" className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  {status === "error"
                    ? "Couldn't draft a message. Try again, or keep writing your own."
                    : choicesChanged
                      ? "Press Rewrite to use your new choices."
                      : !draft
                        ? "Writing your own. Generate a draft anytime."
                        : draft.generatedWith === "template"
                          ? "A starter template. Make it your own before sending."
                          : "Drafted from your profile and this posting"}
                </span>
                {isConnectionNote && (
                  <span className={cn("shrink-0 font-medium tabular-nums", isOverLimit && "text-destructive")}>
                    {message.length} / {connectionNoteLimit}
                  </span>
                )}
              </div>
            </div>
            {isOverLimit && (
              <p className="text-xs text-destructive">LinkedIn connection notes are limited to {connectionNoteLimit} characters. Trim it, or send it as a LinkedIn message.</p>
            )}
          </div>
          )}

          {draft && draft.reasons.length > 0 && (
            <div className="flex flex-col gap-2 rounded-[10px] bg-muted/50 px-3.5 py-3">
              <p className="text-[13px] font-semibold">Why this works</p>
              <ul className="flex flex-col gap-2">
                {draft.reasons.map((reason) => (
                  <li key={reason} className="flex items-start gap-2 text-[13px] text-muted-foreground">
                    <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-foreground" />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <SheetFooter className="flex-col items-stretch gap-3.5 px-6 pt-4 pb-5">
          {mode !== "reply" && (
            <label className="flex cursor-pointer items-center gap-2 text-[13px]">
              <Checkbox checked={recordSent} onCheckedChange={(checked) => setRecordSent(checked === true)} />
              {recordLabel}
            </label>
          )}
          <div className="flex items-center gap-2">
            {hasMessageArea && (
              <Button type="button" variant="ghost" size="lg" disabled={isLoading} onClick={() => void generate(channel, tone)}>
                {draft ? (
                  <RefreshCw data-icon="inline-start" aria-hidden="true" className={isLoading ? "animate-spin" : undefined} />
                ) : (
                  <Sparkles data-icon="inline-start" aria-hidden="true" />
                )}
                {draft ? "Rewrite" : "Generate draft"}
              </Button>
            )}
            <span className="flex-1" />
            <Button type="button" variant="outline" size="lg" disabled={!message.trim() || isLoading} onClick={() => void copy(false)}>
              Copy
            </Button>
            <Button type="button" size="lg" disabled={!message.trim() || isLoading} onClick={() => void copy(true)}>
              {channel === "email" ? <Mail data-icon="inline-start" aria-hidden="true" /> : <ExternalLink data-icon="inline-start" aria-hidden="true" />}
              {channel === "email" ? "Copy & open email" : "Copy & open LinkedIn"}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
