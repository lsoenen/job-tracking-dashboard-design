"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"

import { countCanvasMatches } from "@/app/(app)/canvas/actions"

type CanvasCountValue = {
  /** How many jobs Canvas shows; null until known (or when there are no preferences yet) */
  count: number | null
  /** Canvas reports its own count, so the sidebar always matches what's on the page */
  setCount: (count: number | null) => void
}

const CanvasCountContext = createContext<CanvasCountValue>({ count: null, setCount: () => {} })

/** Loads the Canvas match count once, in the background, for the sidebar badge */
export function CanvasCountProvider({ children }: { children: ReactNode }) {
  const [count, setCountState] = useState<number | null>(null)
  // Set as soon as anyone knows the count, so the background fetch isn't needed (or duplicated)
  const known = useRef(false)

  const setCount = useCallback((next: number | null) => {
    known.current = true
    setCountState(next)
  }, [])

  useEffect(() => {
    // Child effects run first, so if the Canvas page already reported its count this skips
    if (known.current) return
    known.current = true
    void countCanvasMatches().then(
      (result) => setCountState(result),
      () => {},
    )
  }, [])

  return <CanvasCountContext.Provider value={{ count, setCount }}>{children}</CanvasCountContext.Provider>
}

export function useCanvasCount() {
  return useContext(CanvasCountContext)
}
