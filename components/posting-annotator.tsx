"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Bold, Eraser, Highlighter } from "lucide-react"

import { JobDescription } from "@/components/job-description"
import { Button } from "@/components/ui/button"
import {
  addAnnotation,
  coveringAnnotation,
  removeAnnotations,
  resolveAnnotations,
  type AnnotationStyle,
  type PostingAnnotation,
} from "@/lib/posting-annotations"

type Selected = { start: number; end: number; top: number; left: number }

/**
 * The job description with highlights and bold marks. Select text to mark it up; marks are
 * saved through onChange. AI highlights arrive through the same list (see PostingAiHighlightsButton).
 */
export function PostingAnnotator({
  text,
  annotations,
  onChange,
  collapsed = false,
}: {
  text: string
  annotations: PostingAnnotation[]
  onChange: (annotations: PostingAnnotation[]) => void
  /** Show only the top of a long description */
  collapsed?: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<Selected | null>(null)
  const resolved = useMemo(() => resolveAnnotations(text, annotations), [text, annotations])

  /** Maps the browser selection to offsets in the posting text, if it's inside the description */
  const readSelection = useCallback(() => {
    const selection = window.getSelection()
    const container = textRef.current
    const root = rootRef.current
    if (!selection || selection.isCollapsed || !selection.rangeCount || !container || !root) return setSelected(null)
    const range = selection.getRangeAt(0)
    if (!container.contains(range.commonAncestorContainer)) return setSelected(null)

    const spans = Array.from(container.querySelectorAll<HTMLElement>("[data-start]")).filter((span) => range.intersectsNode(span))
    if (!spans.length) return setSelected(null)
    const first = spans[0]
    const last = spans[spans.length - 1]
    const firstStart = Number(first.dataset.start)
    const lastStart = Number(last.dataset.start)
    const start = range.startContainer.parentElement === first ? firstStart + range.startOffset : firstStart
    const end = range.endContainer.parentElement === last ? lastStart + range.endOffset : lastStart + (last.textContent?.length ?? 0)
    if (end <= start) return setSelected(null)

    const rect = range.getBoundingClientRect()
    const box = root.getBoundingClientRect()
    setSelected({ start, end, top: rect.top - box.top, left: Math.min(Math.max(rect.left - box.left + rect.width / 2, 90), box.width - 90) })
  }, [])

  // Hide the toolbar once the selection goes away
  useEffect(() => {
    const onChange = () => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) setSelected(null)
    }
    document.addEventListener("selectionchange", onChange)
    return () => document.removeEventListener("selectionchange", onChange)
  }, [])

  function finish(next: PostingAnnotation[]) {
    onChange(next)
    window.getSelection()?.removeAllRanges()
    setSelected(null)
  }

  function toggle(style: AnnotationStyle) {
    if (!selected) return
    const covered = coveringAnnotation(resolved, selected.start, selected.end, style)
    finish(covered ? removeAnnotations(text, annotations, selected.start, selected.end, style) : addAnnotation(text, annotations, selected.start, selected.end, style))
  }

  const overlapsAny = selected ? resolved.some((item) => item.start < selected.end && item.end > selected.start) : false
  const isHighlighted = selected ? Boolean(coveringAnnotation(resolved, selected.start, selected.end, "highlight")) : false
  const isBold = selected ? Boolean(coveringAnnotation(resolved, selected.start, selected.end, "bold")) : false

  return (
    <div ref={rootRef} className="relative">
      {selected && (
        <div
          role="toolbar"
          aria-label="Mark up selected text"
          className="absolute z-20 flex -translate-x-1/2 -translate-y-full items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md"
          style={{ top: selected.top - 6, left: selected.left }}
          // Keep the text selected while clicking the toolbar
          onMouseDown={(event) => event.preventDefault()}
        >
          <Button type="button" size="sm" variant={isHighlighted ? "secondary" : "ghost"} aria-pressed={isHighlighted} onClick={() => toggle("highlight")}>
            <Highlighter data-icon="inline-start" aria-hidden="true" />
            Highlight
          </Button>
          <Button type="button" size="sm" variant={isBold ? "secondary" : "ghost"} aria-pressed={isBold} onClick={() => toggle("bold")}>
            <Bold data-icon="inline-start" aria-hidden="true" />
            Bold
          </Button>
          {overlapsAny && (
            <Button type="button" size="sm" variant="ghost" onClick={() => finish(removeAnnotations(text, annotations, selected.start, selected.end))}>
              <Eraser data-icon="inline-start" aria-hidden="true" />
              Remove
            </Button>
          )}
        </div>
      )}

      <div
        ref={textRef}
        onMouseUp={readSelection}
        onKeyUp={readSelection}
        className={`relative selection:bg-primary/20 ${collapsed ? "max-h-96 overflow-hidden" : ""}`}
      >
        <JobDescription text={text} annotations={resolved} />
        {collapsed && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-card to-transparent" />
        )}
      </div>
    </div>
  )
}

/** Counts, a legend, and a way to clear marks */
export function AnnotationSummary({
  text,
  annotations,
  onChange,
}: {
  text: string
  annotations: PostingAnnotation[]
  onChange: (annotations: PostingAnnotation[]) => void
}) {
  const resolved = resolveAnnotations(text, annotations)
  const manualHighlights = resolved.filter((item) => item.style === "highlight" && item.source === "manual").length
  const bold = resolved.filter((item) => item.style === "bold").length
  const ai = resolved.filter((item) => item.source === "ai").length
  const lost = annotations.length - resolved.length

  if (!annotations.length) {
    return <p className="text-xs text-muted-foreground">Select any text to highlight or bold it, so the important parts are easy to find later.</p>
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {manualHighlights > 0 && (
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-yellow-200 dark:bg-yellow-400/40" />
          {manualHighlights} {manualHighlights === 1 ? "highlight" : "highlights"}
        </span>
      )}
      {bold > 0 && <span className="font-semibold text-foreground/80">{bold} bold</span>}
      {ai > 0 && (
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-primary/25" />
          {ai} AI {ai === 1 ? "highlight" : "highlights"} · hover one to see why
        </span>
      )}
      {lost > 0 && <span>{lost} no longer match the edited text</span>}
      <span className="flex gap-1">
        {ai > 0 && (
          <Button type="button" variant="ghost" size="xs" onClick={() => onChange(annotations.filter((item) => item.source !== "ai"))}>
            Clear AI
          </Button>
        )}
        <Button type="button" variant="ghost" size="xs" onClick={() => onChange([])}>
          Clear all
        </Button>
      </span>
    </div>
  )
}
