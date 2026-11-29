"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"

import { countInboxMatches } from "@/app/(app)/matches/actions"

type MatchesCountValue = {
  /** How many jobs Matches shows; null until known (or when there are no preferences yet) */
  count: number | null
  /** The Matches page reports its own count, so the sidebar always matches what's on the page */
  setCount: (count: number | null) => void
}

const MatchesCountContext = createContext<MatchesCountValue>({ count: null, setCount: () => {} })

/** Loads the Matches count once, in the background, for the sidebar badge */
export function MatchesCountProvider({ children }: { children: ReactNode }) {
  const [count, setCountState] = useState<number | null>(null)
  // Set as soon as anyone knows the count, so the background fetch isn't needed (or duplicated)
  const known = useRef(false)

  const setCount = useCallback((next: number | null) => {
    known.current = true
    setCountState(next)
  }, [])

  useEffect(() => {
    // Child effects run first, so if the Matches page already reported its count this skips
    if (known.current) return
    known.current = true
    void countInboxMatches().then(
      (result) => setCountState(result),
      () => {},
    )
  }, [])

  return <MatchesCountContext.Provider value={{ count, setCount }}>{children}</MatchesCountContext.Provider>
}

export function useMatchesCount() {
  return useContext(MatchesCountContext)
}
