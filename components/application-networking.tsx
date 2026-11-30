"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import { CalendarClock, Check, ChevronDown, Ellipsis, Pencil, Plus, Search, Send, Sparkles, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { ContactSheet, emptyContactDraft } from "@/components/contact-sheet"
import { AddPersonDialog } from "@/components/networking/add-person-dialog"
import { DraftMessageSheet } from "@/components/networking/draft-message-sheet"
import { LinkedInIcon } from "@/components/networking/linkedin-icon"
import { useApplicationContacts, type ContactDraft } from "@/components/use-application-contacts"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { companyInitials } from "@/lib/data"
import { avatarTint } from "@/lib/avatar-tint"
import type { Application } from "@/lib/applications"
import {
  contactDateForStatus,
  followUpDate,
  hasReplied,
  linkedInPeopleSearchUrl,
  outreachLabels,
  outreachStatuses,
  parseCompanyListing,
  relationshipLabels,
  searchKeywords,
  type Contact,
  type NetworkingPlan,
  type NetworkingTarget,
  type OutreachStatus,
} from "@/lib/networking"
import type { OutreachMode } from "@/lib/outreach"
import { cn } from "cn"

/** Conversations to aim for before an interview */
const conversationGoal = 2
/** "Who to look for" splits into the first few to start with and the rest */
const startHereCount = 3

function todayIsoDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function formatDate(value?: string) {
  if (!value) return undefined
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`))
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

/** One line on why a suggested role matters */
function shortWhy(target: NetworkingTarget) {
  if (target.namedPerson) return "Named in the posting"
  const byId: Record<string, string> = {
    "product-partner": "Often sits on the interview panel",
    "engineering-partner": "The posting stresses working with engineering",
    "research-partner": "The posting mentions research",
  }
  if (byId[target.id]) return byId[target.id]
  switch (target.relationship) {
    case "hiring-manager":
      return "Likely your hiring manager"
    case "teammate":
      return "Teammates know the real work and often refer"
    case "recruiter":
      return "Can tell you where your application stands"
    case "leader":
      return "Shapes what the team values"
    default:
      return target.why.replace(/\.$/, "")
  }
}

function slotTitle(target: NetworkingTarget) {
  switch (target.relationship) {
    case "hiring-manager":
      return "Add the hiring manager"
    case "teammate":
      return "Add a future teammate"
    case "recruiter":
      return "Add a recruiter"
    default:
      return `Add a ${target.role}`
  }
}

/** Why messaging this person now is worth it */
function messageReason(contact: Contact) {
  const first = firstName(contact.name)
  switch (contact.relationship) {
    case "hiring-manager":
      return `${first} is likely the hiring manager. A short, specific note now puts a face to your application.`
    case "recruiter":
      return `${first} can tell you where your application stands. A short note keeps you top of mind.`
    case "teammate":
      return `${first} can tell you what the work is really like, and teammates often refer.`
    case "partner":
      return `${first} works closely with this role and may sit on the interview panel.`
    case "leader":
      return `${first} shapes what the team values. Keep it brief and specific.`
    default:
      return "A short, specific note now puts a face to your application."
  }
}

/** The gray hint under a contact when there are no notes of their own */
function contactHint(contact: Contact, role: string) {
  const first = firstName(contact.name)
  switch (contact.outreachStatus) {
    case "not-contacted":
      return `Ask about the ${role} role and suggest a 20-minute coffee chat.`
    case "reached-out":
      return contact.lastContactedOn
        ? `Contacted ${formatDate(contact.lastContactedOn)}. If ${first} hasn’t replied by ${formatDate(followUpDate(contact.lastContactedOn))}, we’ll draft a short follow-up.`
        : `If ${first} doesn’t reply in a few days, we’ll draft a short follow-up.`
    case "replied":
      return `${first} replied. Suggest a time for a 20-minute coffee chat.`
    case "coffee-chat":
      return "Send a thank-you within a day, and ask who else you should talk to."
    case "referred":
      return `${first} referred you. Send a thank-you, and let ${first} know how it goes.`
    case "no-response":
      return "No reply yet. It’s fine to move on to someone else on the team."
  }
}

function draftModeFor(contact: Contact): OutreachMode {
  if (contact.outreachStatus === "not-contacted") return "intro"
  if (contact.outreachStatus === "reached-out" || contact.outreachStatus === "no-response") return "follow-up"
  return "reply"
}

type NextStep =
  | { kind: "message"; contact: Contact; isDue: boolean }
  | { kind: "follow-up"; contact: Contact }
  | { kind: "find"; target: NetworkingTarget; praise?: string }

const iconButtonClass = cn(buttonVariants({ variant: "outline", size: "icon" }), "size-8 shrink-0 rounded-lg")

export function ApplicationNetworking({ application }: { application: Application }) {
  const { contacts, status: contactsStatus, addContact, updateContact, deleteContact } = useApplicationContacts(application.id)
  const [plan, setPlan] = useState<NetworkingPlan | null>(null)
  const [planStatus, setPlanStatus] = useState<"loading" | "ready" | "error">("loading")
  const [adding, setAdding] = useState<{ open: boolean; target?: NetworkingTarget }>({ open: false })
  const [editing, setEditing] = useState<{ contactId: string; initial: ContactDraft } | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const [draft, setDraft] = useState<{ contactId: string; mode: OutreachMode } | null>(null)
  const [isDraftOpen, setIsDraftOpen] = useState(false)
  const [skippedTargetIds, setSkippedTargetIds] = useState<string[]>([])
  const [expandedTargetId, setExpandedTargetId] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const handledDraftLink = useRef(false)

  const company = parseCompanyListing(application.company).name
  const today = todayIsoDate()
  const targets = useMemo(() => plan?.targets ?? [], [plan])

  const loadPlan = useCallback(async () => {
    setPlanStatus("loading")
    try {
      const response = await fetch("/api/networking-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: application.id }),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const { plan: next } = (await response.json()) as { plan: NetworkingPlan }
      setPlan(next)
      setPlanStatus("ready")
    } catch (error) {
      console.error("Loading networking plan failed:", error)
      setPlanStatus("error")
    }
  }, [application.id])

  useEffect(() => {
    void loadPlan()
  }, [loadPlan])

  const contactFor = useCallback(
    (target: NetworkingTarget) =>
      contacts.find(
        (contact) =>
          (target.namedPerson && contact.name.toLowerCase() === target.namedPerson.toLowerCase()) ||
          (contact.relationship === target.relationship && contact.title.trim().toLowerCase() === target.role.toLowerCase()),
      ),
    [contacts],
  )

  const uncoveredTargets = targets.filter((target) => !contactFor(target))
  const draftContact = draft ? contacts.find((contact) => contact.id === draft.contactId) ?? null : null

  // Links from the dashboard (?draft=<contactId>) open the message drafter for that person
  useEffect(() => {
    const requested = searchParams.get("draft")
    if (!requested || handledDraftLink.current || contactsStatus !== "ready") return
    handledDraftLink.current = true
    const contact = contacts.find((item) => item.id === requested)
    if (contact) openDraft(contact)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contactsStatus, contacts, searchParams])

  function openDraft(contact: Contact, mode = draftModeFor(contact)) {
    setDraft({ contactId: contact.id, mode })
    setIsDraftOpen(true)
  }

  // The single most useful thing to do next
  const nextStep: NextStep | null = useMemo(() => {
    const notContacted = contacts
      .filter((contact) => contact.outreachStatus === "not-contacted")
      .sort((left, right) => (left.lastContactedOn ?? "").localeCompare(right.lastContactedOn ?? ""))
    const dueFirstMessage = notContacted.find((contact) => !contact.lastContactedOn || contact.lastContactedOn <= today)
    const dueFollowUp = contacts.find(
      (contact) => contact.outreachStatus === "reached-out" && contact.lastContactedOn && followUpDate(contact.lastContactedOn) <= today,
    )
    if (dueFollowUp) return { kind: "follow-up", contact: dueFollowUp }
    if (dueFirstMessage) return { kind: "message", contact: dueFirstMessage, isDue: true }

    const target = uncoveredTargets.find((item) => !skippedTargetIds.includes(item.id))
    if (target) {
      const lastContacted = contacts
        .filter((contact) => contact.outreachStatus === "reached-out" && contact.lastContactedOn === today)
        .at(-1)
      return { kind: "find", target, praise: lastContacted ? `Nice work reaching out to ${firstName(lastContacted.name)}.` : undefined }
    }
    if (notContacted[0]) return { kind: "message", contact: notContacted[0], isDue: false }
    return null
  }, [contacts, skippedTargetIds, today, uncoveredTargets])

  function markSent(contact: Contact, mode: OutreachMode = draftModeFor(contact)) {
    const previous = { outreachStatus: contact.outreachStatus, lastContactedOn: contact.lastContactedOn ?? "" }
    const followUpOn = formatDate(followUpDate(today))
    void updateContact(contact.id, { outreachStatus: "reached-out", lastContactedOn: today }).then((saved) => {
      if (!saved) return
      toast.success(
        mode === "follow-up"
          ? `Follow-up recorded. We’ll check back ${followUpOn}.`
          : `${firstName(contact.name)} marked as contacted. We’ll remind you to follow up ${followUpOn}.`,
        { action: { label: "Undo", onClick: () => void updateContact(contact.id, previous) } },
      )
    })
  }

  function setOutreach(contact: Contact, outreachStatus: OutreachStatus) {
    void updateContact(contact.id, {
      outreachStatus,
      lastContactedOn: contactDateForStatus(contact.outreachStatus, outreachStatus, contact.lastContactedOn, today),
    })
  }

  // Outreach progress against the goal
  const counts = {
    found: contacts.length,
    contacted: contacts.filter((contact) => contact.outreachStatus !== "not-contacted").length,
    replied: contacts.filter((contact) => hasReplied(contact.outreachStatus)).length,
    coffee: contacts.filter((contact) => contact.outreachStatus === "coffee-chat").length,
  }
  const stages = [
    { label: "Found", count: counts.found },
    { label: "Contacted", count: counts.contacted },
    { label: "Replied", count: counts.replied },
    { label: "Coffee chat", count: counts.coffee },
  ]
  const openSlotTarget = uncoveredTargets[0]

  return (
    <div className="flex flex-col gap-4">
      {nextStep && (
        <NextStepCard
          step={nextStep}
          company={company}
          onDraft={(contact, mode) => openDraft(contact, mode)}
          onMarkSent={(contact, mode) => markSent(contact, mode)}
          onSkip={(target) => setSkippedTargetIds((current) => [...current, target.id])}
        />
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Your people */}
        <section aria-labelledby="your-people-title" className="flex min-w-0 flex-col gap-5 rounded-[14px] border border-border bg-card p-5">
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 id="your-people-title" className="text-base font-semibold">Your people</h2>
              <p className="text-sm text-muted-foreground">Who you’ve found at {company} and where each conversation stands.</p>
            </div>
            <Button type="button" variant="outline" onClick={() => setAdding({ open: true })}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Add person
            </Button>
          </div>

          <ol aria-label="Outreach progress" className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-4">
            {stages.map((stage) => (
              <li key={stage.label} className="flex min-w-0 flex-col gap-2">
                <span aria-hidden="true" className={cn("h-1 rounded-sm", stage.count > 0 ? "bg-foreground" : "bg-muted")} />
                <span className={cn("flex items-baseline gap-1.5", stage.count > 0 ? "text-foreground" : "text-muted-foreground")}>
                  <span className="text-sm font-semibold tabular-nums">{stage.count}</span>
                  <span className={cn("truncate text-[13px]", stage.count > 0 && "text-muted-foreground")}>{stage.label}</span>
                </span>
              </li>
            ))}
          </ol>

          <p className="text-[13px] text-muted-foreground">
            {counts.replied >= conversationGoal
              ? `Goal reached: ${conversationGoal} conversations for this role. Nice work.`
              : `Goal for this role: ${conversationGoal} conversations before your interview.`}
          </p>

          {contactsStatus === "loading" ? (
            <div aria-label="Loading your people" className="h-32 animate-pulse rounded-[10px] bg-muted/50" />
          ) : contactsStatus === "error" ? (
            <p className="text-sm text-muted-foreground">Your people couldn’t be loaded. Refresh the page to try again.</p>
          ) : (
            <ul className="flex flex-col overflow-hidden rounded-[10px] border border-border">
              {contacts.map((contact) => (
                <ContactRow
                  key={contact.id}
                  contact={contact}
                  role={application.role}
                  today={today}
                  onStatusChange={(status) => setOutreach(contact, status)}
                  onDraft={() => openDraft(contact)}
                  onEdit={() =>
                    setEditing({
                      contactId: contact.id,
                      initial: {
                        name: contact.name,
                        title: contact.title,
                        relationship: contact.relationship,
                        linkedinUrl: contact.linkedinUrl ?? "",
                        email: contact.email ?? "",
                        outreachStatus: contact.outreachStatus,
                        lastContactedOn: contact.lastContactedOn ?? "",
                        notes: contact.notes,
                        connection: contact.connection,
                      },
                    })
                  }
                  onDelete={() => setDeleting(contact)}
                />
              ))}
              {/* An open slot suggests who to add next */}
              <li className="flex flex-wrap items-center gap-3 border-t border-border py-3.5 pr-3 pl-4 first:border-t-0">
                <button
                  type="button"
                  onClick={() => setAdding({ open: true, target: openSlotTarget })}
                  aria-label={openSlotTarget ? slotTitle(openSlotTarget) : "Add a person"}
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-border text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <Plus aria-hidden="true" className="size-3.5" />
                </button>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="text-sm font-medium">
                    {openSlotTarget ? slotTitle(openSlotTarget) : contacts.length ? "Add someone else" : "Add the first person"}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {openSlotTarget
                      ? openSlotTarget.why
                      : planStatus === "loading"
                        ? "Finding who to look for at this company…"
                        : `Anyone at ${company} who can tell you about this role.`}
                  </p>
                </div>
                {openSlotTarget ? (
                  <a
                    href={linkedInPeopleSearchUrl(searchKeywords(company, openSlotTarget))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <LinkedInIcon />
                    Find on LinkedIn
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  <Button type="button" variant="outline" onClick={() => setAdding({ open: true })}>
                    <Plus data-icon="inline-start" aria-hidden="true" />
                    Add person
                  </Button>
                )}
              </li>
            </ul>
          )}
        </section>

        {/* Who to look for */}
        <section aria-labelledby="who-to-look-for-title" className="flex min-w-0 flex-col gap-4 rounded-[14px] border border-border bg-card p-5">
          <div className="flex flex-col gap-1">
            <h2 id="who-to-look-for-title" className="text-base font-semibold">Who to look for</h2>
            <p className="text-sm text-muted-foreground">Picked from this posting. Start with the top three.</p>
          </div>

          {planStatus === "loading" ? (
            <div aria-label="Loading suggestions" className="flex flex-col gap-4">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="flex animate-pulse flex-col gap-2">
                  <span className="h-4 w-32 rounded bg-muted" />
                  <span className="h-3 w-2/3 rounded bg-muted/70" />
                </div>
              ))}
            </div>
          ) : planStatus === "error" && !plan ? (
            <div className="flex flex-col items-start gap-3 text-sm text-muted-foreground">
              Suggestions couldn’t be loaded.
              <Button type="button" size="sm" variant="outline" onClick={() => void loadPlan()}>
                Try again
              </Button>
            </div>
          ) : (
            <>
              {[
                { label: "Start here", items: targets.slice(0, startHereCount) },
                { label: "Also worth knowing", items: targets.slice(startHereCount) },
              ]
                .filter((group) => group.items.length > 0)
                .map((group) => (
                  <div key={group.label} className="flex flex-col gap-1.5">
                    <h3 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{group.label}</h3>
                    <ul className="flex flex-col divide-y divide-border">
                      {group.items.map((target) => (
                        <TargetRow
                          key={target.id}
                          target={target}
                          company={company}
                          addedContact={contactFor(target)}
                          isExpanded={expandedTargetId === target.id}
                          onToggle={() => setExpandedTargetId((current) => (current === target.id ? null : target.id))}
                          onAdd={() => setAdding({ open: true, target })}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
            </>
          )}
          <p className="text-xs text-muted-foreground">Searches open LinkedIn in your browser. Nothing is collected automatically.</p>
        </section>
      </div>

      <AddPersonDialog
        open={adding.open}
        onOpenChange={(open) => setAdding((current) => ({ ...current, open }))}
        company={company}
        targets={targets}
        initialTarget={adding.target}
        onAdd={async (draftContact) => {
          const saved = await addContact(draftContact)
          if (saved) toast.success(`Added ${draftContact.name}`)
          return saved
        }}
      />

      <DraftMessageSheet
        open={isDraftOpen && draftContact !== null}
        onOpenChange={setIsDraftOpen}
        contact={draftContact}
        mode={draft?.mode ?? "intro"}
        company={company}
        role={application.role}
        description={application.description}
        onSent={markSent}
      />

      <ContactSheet
        open={editing !== null}
        mode="edit"
        initial={editing?.initial ?? emptyContactDraft}
        company={company}
        onOpenChange={(open) => !open && setEditing(null)}
        onSave={async (draftContact) => {
          if (!editing) return false
          const saved = await updateContact(editing.contactId, draftContact)
          if (saved) toast.success("Contact updated")
          return saved
        }}
      />

      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        {deleting && (
          <DialogContent className="sm:max-w-md">
            <div className="p-6">
              <DialogHeader>
                <DialogTitle>Remove {deleting.name}?</DialogTitle>
                <DialogDescription>They’ll be removed from this application’s people, along with your notes.</DialogDescription>
              </DialogHeader>
            </div>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
              <Button
                type="button"
                variant="destructive"
                onClick={async () => {
                  const contact = deleting
                  setDeleting(null)
                  if (await deleteContact(contact.id)) toast(`Removed ${contact.name}`)
                }}
              >
                <Trash2 data-icon="inline-start" aria-hidden="true" />
                Remove
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

function NextStepCard({
  step,
  company,
  onDraft,
  onMarkSent,
  onSkip,
}: {
  step: NextStep
  company: string
  onDraft: (contact: Contact, mode: OutreachMode) => void
  onMarkSent: (contact: Contact, mode: OutreachMode) => void
  onSkip: (target: NetworkingTarget) => void
}) {
  let icon: ReactNode
  let title: string
  let description: string
  let actions: ReactNode

  if (step.kind === "find") {
    icon = <Search aria-hidden="true" className="size-[18px]" />
    title = `Find a ${step.target.role} at ${company}`
    description = [step.praise, step.target.why].filter(Boolean).join(" ")
    actions = (
      <>
        <Button type="button" variant="ghost" size="lg" onClick={() => onSkip(step.target)}>
          Skip for now
        </Button>
        <a
          href={linkedInPeopleSearchUrl(searchKeywords(company, step.target))}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ size: "lg" })}
        >
          <LinkedInIcon />
          Find on LinkedIn
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </>
    )
  } else if (step.kind === "follow-up") {
    const { contact } = step
    icon = <CalendarClock aria-hidden="true" className="size-[18px]" />
    title = `Follow up with ${contact.name}`
    description = `You reached out ${formatDate(contact.lastContactedOn)}. A short, friendly nudge often gets a reply.`
    actions = (
      <>
        <Button type="button" variant="outline" size="lg" onClick={() => onMarkSent(contact, "follow-up")}>
          <Check data-icon="inline-start" aria-hidden="true" />
          Mark as sent
        </Button>
        <Button type="button" size="lg" onClick={() => onDraft(contact, "follow-up")}>
          <Sparkles data-icon="inline-start" aria-hidden="true" />
          Draft follow-up
        </Button>
      </>
    )
  } else {
    const { contact } = step
    icon = <Send aria-hidden="true" className="size-[18px]" />
    title = step.isDue ? `Message ${contact.name} today` : `Message ${contact.name} by ${formatDate(contact.lastContactedOn)}`
    description = messageReason(contact)
    actions = (
      <>
        <Button type="button" variant="outline" size="lg" onClick={() => onMarkSent(contact, "intro")}>
          <Check data-icon="inline-start" aria-hidden="true" />
          Mark as sent
        </Button>
        <Button type="button" size="lg" onClick={() => onDraft(contact, "intro")}>
          <Sparkles data-icon="inline-start" aria-hidden="true" />
          Draft message
        </Button>
      </>
    )
  }

  return (
    <section aria-label="Next step" className="flex flex-col gap-4 rounded-[14px] border border-border bg-card p-5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-muted">
          {icon}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Next step</p>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
    </section>
  )
}

function ContactRow({
  contact,
  role,
  today,
  onStatusChange,
  onDraft,
  onEdit,
  onDelete,
}: {
  contact: Contact
  role: string
  today: string
  onStatusChange: (status: OutreachStatus) => void
  onDraft: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const mode = draftModeFor(contact)
  const dueLabel =
    contact.outreachStatus === "not-contacted"
      ? contact.lastContactedOn
        ? contact.lastContactedOn <= today
          ? "Reach out today"
          : `Reach out ${formatDate(contact.lastContactedOn)}`
        : undefined
      : contact.outreachStatus === "reached-out" && contact.lastContactedOn
        ? `Follow up ${formatDate(followUpDate(contact.lastContactedOn))}`
        : contact.lastContactedOn
          ? `Last contact ${formatDate(contact.lastContactedOn)}`
          : undefined

  return (
    <li className="flex items-start gap-3 border-t border-border py-4 pr-3 pl-4 first:border-t-0">
      <span
        aria-hidden="true"
        style={avatarTint(contact.name)}
        className="grid size-8 shrink-0 place-items-center rounded-full border text-[11px] font-medium"
      >
        {companyInitials(contact.name)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-semibold">{contact.name}</span>
              {contact.linkedinUrl && (
                <a
                  href={contact.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${contact.name} on LinkedIn (opens in a new tab)`}
                  className="rounded-sm text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <LinkedInIcon className="size-3.5" />
                </a>
              )}
            </div>
            <p className="truncate text-[13px] text-muted-foreground">
              {[contact.title, relationshipLabels[contact.relationship]].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button type="button" variant="ghost" onClick={onDraft}>
              <Sparkles data-icon="inline-start" aria-hidden="true" />
              {mode === "follow-up" ? "Draft follow-up" : "Draft message"}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button type="button" size="icon" variant="ghost" aria-label={`More actions for ${contact.name}`} />}
              >
                <Ellipsis aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-36">
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil aria-hidden="true" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onDelete} className="text-destructive data-highlighted:bg-destructive/10 [&_svg]:text-destructive">
                  <Trash2 aria-hidden="true" />
                  Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select value={contact.outreachStatus} onValueChange={(value) => value && onStatusChange(value as OutreachStatus)}>
            <SelectTrigger size="sm" aria-label={`Outreach status for ${contact.name}`} className="h-[30px] w-auto gap-1.5 pr-2 pl-2.5 text-[13px] font-medium">
              <SelectValue>{(value: OutreachStatus) => outreachLabels[value]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {outreachStatuses.map((status) => (
                  <SelectItem key={status} value={status}>{outreachLabels[status]}</SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {dueLabel && (
            <span className="flex items-center gap-1.5 text-[13px]">
              <CalendarClock aria-hidden="true" className="size-3.5" />
              {dueLabel}
            </span>
          )}
        </div>

        <p className="rounded-lg bg-muted/50 px-3 py-2 text-[13px] whitespace-pre-line text-muted-foreground line-clamp-3">
          {contact.notes || contactHint(contact, role)}
        </p>
      </div>
    </li>
  )
}

function TargetRow({
  target,
  company,
  addedContact,
  isExpanded,
  onToggle,
  onAdd,
}: {
  target: NetworkingTarget
  company: string
  addedContact?: Contact
  isExpanded: boolean
  onToggle: () => void
  onAdd: () => void
}) {
  const summary = shortWhy(target)
  const hasMore = Boolean(target.evidence) || summary !== target.why.replace(/\.$/, "")
  const title = target.namedPerson ? `${target.namedPerson} · ${target.role}` : target.role
  const detailsId = `target-details-${target.id}`

  return (
    <li className="flex items-start gap-2 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {hasMore ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isExpanded}
            aria-controls={detailsId}
            className="group flex flex-col items-start gap-0.5 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex items-center gap-1 text-sm font-medium">
              {title}
              <ChevronDown aria-hidden="true" className={cn("size-3.5 text-muted-foreground opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100", isExpanded && "rotate-180 opacity-100")} />
            </span>
            <span className="text-[13px] text-muted-foreground">{summary}</span>
          </button>
        ) : (
          <>
            <p className="text-sm font-medium">{title}</p>
            <p className="text-[13px] text-muted-foreground">{summary}</p>
          </>
        )}
        {isExpanded && hasMore && (
          <div id={detailsId} className="mt-1.5 flex flex-col gap-1.5">
            {summary !== target.why.replace(/\.$/, "") && <p className="text-xs text-muted-foreground">{target.why}</p>}
            {target.evidence && (
              <blockquote className="border-l-2 border-border pl-3 text-xs text-muted-foreground">“{target.evidence}”</blockquote>
            )}
          </div>
        )}
      </div>
      {addedContact ? (
        <span className="flex shrink-0 items-center gap-1 self-center text-xs font-medium">
          <Check aria-hidden="true" className="size-3.5 text-primary" />
          {firstName(addedContact.name)} added
        </span>
      ) : (
        <div className="flex shrink-0 items-center gap-2 self-center">
          <a
            href={linkedInPeopleSearchUrl(searchKeywords(company, target))}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Search LinkedIn for a ${target.namedPerson ?? target.role} at ${company} (opens in a new tab)`}
            title="Search LinkedIn"
            className={iconButtonClass}
          >
            <LinkedInIcon />
          </a>
          <Button type="button" variant="outline" size="icon" className="size-8 rounded-lg" aria-label={`Add a ${target.role}`} title="Add person" onClick={onAdd}>
            <Plus aria-hidden="true" />
          </Button>
        </div>
      )}
    </li>
  )
}
