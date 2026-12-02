"use client"

import { useState } from "react"
import { LoaderCircle, Sparkles } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { isAiFeatureAvailable } from "@/lib/ai-features"
import { readAnnotations, type PostingAnnotation } from "@/lib/posting-annotations"

/**
 * AI highlights for a posting. Kept apart from manual annotation so it can be gated on its own:
 * it renders nothing when the feature isn't available. Replaces earlier AI highlights and keeps manual marks.
 */
export function PostingAiHighlightsButton({
  applicationId,
  text,
  annotations,
  onChange,
}: {
  applicationId: string
  text: string
  annotations: PostingAnnotation[]
  onChange: (annotations: PostingAnnotation[]) => Promise<boolean> | void
}) {
  const [isLoading, setIsLoading] = useState(false)
  if (!isAiFeatureAvailable("posting-highlights")) return null
  const hasAi = annotations.some((item) => item.source === "ai")

  async function run() {
    setIsLoading(true)
    try {
      const response = await fetch("/api/posting-highlights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, text }),
      })
      const result: unknown = await response.json().catch(() => null)
      const record = typeof result === "object" && result !== null ? (result as Record<string, unknown>) : {}
      const found = readAnnotations(record.annotations)
      if (!response.ok || !found.length) {
        throw new Error(typeof record.error === "string" ? record.error : "Couldn't highlight this posting. Please try again.")
      }
      await onChange([...annotations.filter((item) => item.source !== "ai"), ...found])
      toast.success(`Highlighted ${found.length} key ${found.length === 1 ? "phrase" : "phrases"}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't highlight this posting. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button type="button" size="sm" variant="ghost" onClick={() => void run()} disabled={isLoading || text.trim().length < 200}>
      {isLoading ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : <Sparkles data-icon="inline-start" aria-hidden="true" />}
      {isLoading ? "Highlighting…" : hasAi ? "Redo AI highlights" : "Highlight with AI"}
    </Button>
  )
}
