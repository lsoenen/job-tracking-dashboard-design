"use client"

import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"

import { completeOnboarding, findJobMatches } from "@/app/(onboarding)/onboarding/actions"
import {
  careerLevelIds,
  effectiveSalary,
  emptyAnswers,
  emptyRole,
  furthestAllowedStep,
  onboardingSteps,
  suggestedCompanies,
  workplaceIds,
  type JobMatchResult,
  type OnboardingAnswers,
  type RoleAnswers,
} from "@/lib/onboarding"

export type MatchesState =
  | { status: "idle" }
  | { status: "loading"; key: string }
  | { status: "ready"; key: string; result: JobMatchResult }
  | { status: "error"; key: string; error: string }

/** The answers that decide matches; when this changes, matches are fetched again */
function searchKey(answers: OnboardingAnswers) {
  const { role, industries, companies } = answers
  return JSON.stringify({ role, industries, companies, salary: effectiveSalary(answers) })
}

// The answers live here, shared by every step, and are only saved to the account when the
// user finishes. A draft copy is kept in this browser so a refresh or "finish later" doesn't lose it.
const draftKey = "pursuit:onboarding-draft"

type OnboardingContextValue = {
  answers: OnboardingAnswers
  /** The signed-in user's first name, for greetings */
  firstName: string
  /** False until the browser draft has been read, so steps don't flash empty */
  ready: boolean
  /** -1 on the welcome screen, then 0–4 for the steps */
  currentStepIndex: number
  update: (patch: Partial<OnboardingAnswers>) => void
  updateRole: (patch: Partial<RoleAnswers>) => void
  toggle: (key: "industries" | "companies" | "savedJobIds", id: string) => void
  matches: MatchesState
  /** Fetches matches for the current answers, unless they're already loaded or loading */
  loadMatches: (options?: { force?: boolean }) => void
  finish: () => void
  isFinishing: boolean
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null)

function readDraft(): Partial<OnboardingAnswers> | null {
  try {
    const raw = window.localStorage.getItem(draftKey)
    if (!raw) return null
    const draft = JSON.parse(raw) as Partial<OnboardingAnswers>
    const role = draft.role
    return {
      role:
        role && typeof role.title === "string"
          ? {
              title: role.title,
              yearsExperience: typeof role.yearsExperience === "number" ? role.yearsExperience : null,
              level: role.level && careerLevelIds.includes(role.level) ? role.level : null,
              direction: role.direction === "change" ? "change" : "grow",
              targetRole: typeof role.targetRole === "string" ? role.targetRole : "",
              workplace: role.workplace && workplaceIds.includes(role.workplace) ? role.workplace : "anywhere",
              city: typeof role.city === "string" ? role.city : "",
            }
          : undefined,
      industries: Array.isArray(draft.industries) ? draft.industries : [],
      companies: Array.isArray(draft.companies) ? draft.companies : [],
      salary: draft.salary && typeof draft.salary.min === "number" ? draft.salary : null,
      savedJobIds: Array.isArray(draft.savedJobIds) ? draft.savedJobIds : [],
    }
  } catch {
    return null
  }
}

function writeDraft(answers: OnboardingAnswers | null) {
  try {
    if (answers) window.localStorage.setItem(draftKey, JSON.stringify(answers))
    else window.localStorage.removeItem(draftKey)
  } catch {
    // Storage can be unavailable (private windows); the flow still works without it
  }
}

export function OnboardingProvider({
  children,
  firstName,
  initialRole,
}: {
  children: ReactNode
  firstName: string
  /** Prefilled from the profile when the user has already told us their title or experience */
  initialRole: Partial<RoleAnswers>
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [answers, setAnswers] = useState<OnboardingAnswers>({ ...emptyAnswers, role: { ...emptyRole, ...initialRole } })
  const [ready, setReady] = useState(false)
  const [isFinishing, startFinishing] = useTransition()
  const [matches, setMatches] = useState<MatchesState>({ status: "idle" })
  const requestedKey = useRef<string | null>(null)

  const currentStepIndex = onboardingSteps.findIndex((step) => pathname.startsWith(step.href))

  useEffect(() => {
    const draft = readDraft()
    if (draft) {
      setAnswers((current) => ({
        ...current,
        ...draft,
        role: draft.role ?? current.role,
      }))
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (ready) writeDraft(answers)
  }, [answers, ready])

  // Opening a later step directly (or refreshing on it) without earlier answers goes back
  useEffect(() => {
    if (!ready) return
    const allowed = furthestAllowedStep(answers)
    if (currentStepIndex > allowed) router.replace(onboardingSteps[allowed].href)
  }, [ready, answers, currentStepIndex, router])

  function update(patch: Partial<OnboardingAnswers>) {
    setAnswers((current) => ({ ...current, ...patch }))
  }

  function updateRole(patch: Partial<RoleAnswers>) {
    setAnswers((current) => ({ ...current, role: { ...current.role, ...patch } }))
  }

  function toggle(key: "industries" | "companies" | "savedJobIds", id: string) {
    setAnswers((current) => {
      const list = current[key] as string[]
      const nextList = list.includes(id) ? list.filter((item) => item !== id) : [...list, id]
      const next = { ...current, [key]: nextList }
      // Dropping an industry drops the companies picked from it
      if (key === "industries") {
        const stillSuggested = new Set(suggestedCompanies(next.industries).map((company) => company.id))
        next.companies = next.companies.filter((companyId) => stillSuggested.has(companyId))
      }
      return next
    })
  }

  function loadMatches({ force = false } = {}) {
    const key = searchKey(answers)
    // Same answers as last time: keep what we have (after an error, only "Try again" retries).
    // A ref, not state, so two calls in the same render (e.g. React's dev double effects) don't both fetch.
    if (!force && requestedKey.current === key) return
    requestedKey.current = key
    setMatches({ status: "loading", key })
    void findJobMatches({ ...answers, salary: effectiveSalary(answers) }).then(
      (response) => {
        // Ignore a slow reply for answers that have since changed
        setMatches((current) => {
          if (current.status !== "loading" || current.key !== key) return current
          return response.result
            ? { status: "ready", key, result: response.result }
            : { status: "error", key, error: response.error ?? "We couldn't load job matches right now." }
        })
      },
      () => setMatches({ status: "error", key, error: "We couldn't reach Pursuit. Check your connection and try again." }),
    )
  }

  function finish() {
    // A job saved earlier may no longer be among the matches after going back and changing answers
    const matchIds = new Set(matches.status === "ready" ? matches.result.matches.map((job) => job.id) : [])
    const toSave = {
      ...answers,
      salary: effectiveSalary(answers),
      savedJobIds: answers.savedJobIds.filter((id) => matchIds.has(id)),
    }

    startFinishing(async () => {
      const result = await completeOnboarding(toSave)
      if (result.error) {
        toast.error(result.error)
        return
      }
      writeDraft(null)
      router.push("/")
      router.refresh()
    })
  }

  return (
    <OnboardingContext.Provider
      value={{ answers, firstName, ready, currentStepIndex, update, updateRole, toggle, matches, loadMatches, finish, isFinishing }}
    >
      {children}
    </OnboardingContext.Provider>
  )
}

export function useOnboarding() {
  const context = useContext(OnboardingContext)
  if (!context) throw new Error("useOnboarding must be used inside OnboardingProvider")
  return context
}
