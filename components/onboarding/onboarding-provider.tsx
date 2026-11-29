"use client"

import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"

import { completeOnboarding } from "@/app/(onboarding)/onboarding/actions"
import {
  emptyAnswers,
  furthestAllowedStep,
  matchJobs,
  onboardingSteps,
  suggestedCompanies,
  type OnboardingAnswers,
} from "@/lib/onboarding"

// The answers live here, shared by every step, and are only saved to the account when the
// user finishes. A draft copy is kept in this browser so a refresh or "finish later" doesn't lose it.
const draftKey = "pursuit:onboarding-draft"

type OnboardingContextValue = {
  answers: OnboardingAnswers
  /** False until the browser draft has been read, so steps don't flash empty */
  ready: boolean
  currentStepIndex: number
  update: (patch: Partial<OnboardingAnswers>) => void
  toggle: (key: "industries" | "companies" | "savedJobIds", id: string) => void
  finish: () => void
  isFinishing: boolean
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null)

function readDraft(): OnboardingAnswers | null {
  try {
    const raw = window.localStorage.getItem(draftKey)
    if (!raw) return null
    const draft = JSON.parse(raw) as Partial<OnboardingAnswers>
    return {
      industries: Array.isArray(draft.industries) ? draft.industries : [],
      companies: Array.isArray(draft.companies) ? draft.companies : [],
      salary: draft.salary && typeof draft.salary.min === "number" ? draft.salary : emptyAnswers.salary,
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

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [answers, setAnswers] = useState<OnboardingAnswers>(emptyAnswers)
  const [ready, setReady] = useState(false)
  const [isFinishing, startFinishing] = useTransition()

  const currentStepIndex = Math.max(
    0,
    onboardingSteps.findIndex((step) => pathname.startsWith(step.href)),
  )

  useEffect(() => {
    const draft = readDraft()
    if (draft) setAnswers(draft)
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

  function finish() {
    // A job saved earlier may no longer match after going back and changing answers
    const matchIds = new Set(matchJobs(answers).map((job) => job.id))
    const toSave = { ...answers, savedJobIds: answers.savedJobIds.filter((id) => matchIds.has(id)) }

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
      value={{ answers, ready, currentStepIndex, update, toggle, finish, isFinishing }}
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
