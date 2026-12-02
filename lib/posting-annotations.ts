// Highlights and bold marks on a job posting. Each one stores the exact text it covers
// plus where it was, so it can be found again if the posting is edited a little.
// Manual and AI annotations share this shape; `source` keeps them apart.

export const annotationStyles = ["highlight", "bold"] as const
export type AnnotationStyle = (typeof annotationStyles)[number]

export const highlightCategories = ["requirement", "skill", "responsibility", "logistics", "compensation", "culture"] as const
export type HighlightCategory = (typeof highlightCategories)[number]

export const highlightCategoryLabels: Record<HighlightCategory, string> = {
  requirement: "Requirement",
  skill: "Skill or tool",
  responsibility: "Responsibility",
  logistics: "Logistics",
  compensation: "Pay and benefits",
  culture: "Team and culture",
}

export type PostingAnnotation = {
  id: string
  /** The exact text covered */
  quote: string
  /** Where the quote started when it was made; used to pick the right match if it appears more than once */
  start: number
  style: AnnotationStyle
  source: "manual" | "ai"
  /** AI only: why it matters for the interview */
  reason?: string
  category?: HighlightCategory
}

/** An annotation located in the current text */
export type ResolvedAnnotation = PostingAnnotation & { end: number }

const MAX_ANNOTATIONS = 200

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Keeps only well-formed annotations from saved data */
export function readAnnotations(value: unknown): PostingAnnotation[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item): PostingAnnotation[] => {
    if (!isRecord(item) || typeof item.quote !== "string" || !item.quote || typeof item.start !== "number") return []
    if (!annotationStyles.includes(item.style as AnnotationStyle)) return []
    const category = highlightCategories.includes(item.category as HighlightCategory) ? (item.category as HighlightCategory) : undefined
    return [{
      id: typeof item.id === "string" ? item.id : newId(),
      quote: item.quote,
      start: item.start,
      style: item.style as AnnotationStyle,
      source: item.source === "ai" ? "ai" : "manual",
      ...(typeof item.reason === "string" && item.reason ? { reason: item.reason.slice(0, 300) } : {}),
      ...(category ? { category } : {}),
    }]
  }).slice(0, MAX_ANNOTATIONS)
}

/** Finds each annotation in the text: where it was, else the nearest copy of its quote. Ones that no longer match are left out. */
export function resolveAnnotations(text: string, annotations: PostingAnnotation[]): ResolvedAnnotation[] {
  return annotations.flatMap((annotation) => {
    const { quote, start } = annotation
    if (text.slice(start, start + quote.length) === quote) return [{ ...annotation, end: start + quote.length }]
    let best = -1
    for (let index = text.indexOf(quote); index !== -1; index = text.indexOf(quote, index + 1)) {
      if (best === -1 || Math.abs(index - start) < Math.abs(best - start)) best = index
    }
    return best === -1 ? [] : [{ ...annotation, start: best, end: best + quote.length }]
  })
}

/** Trims whitespace off both ends of a selected range */
function trimRange(text: string, start: number, end: number) {
  while (start < end && /\s/.test(text[start])) start++
  while (end > start && /\s/.test(text[end - 1])) end--
  return { start, end }
}

/** Is [start, end) already fully covered by one annotation of this style? */
export function coveringAnnotation(resolved: ResolvedAnnotation[], start: number, end: number, style: AnnotationStyle) {
  const range = { start, end }
  return resolved.find((item) => item.style === style && item.start <= range.start && item.end >= range.end)
}

/**
 * Adds a manual mark over [start, end). Marks of the same style that touch it are merged
 * into one, so repeated highlighting doesn't stack up.
 */
export function addAnnotation(text: string, annotations: PostingAnnotation[], start: number, end: number, style: AnnotationStyle) {
  const range = trimRange(text, start, end)
  if (range.end <= range.start) return annotations
  const resolved = resolveAnnotations(text, annotations)
  const overlapping = resolved.filter((item) => item.style === style && item.start <= range.end && item.end >= range.start)
  const mergedStart = Math.min(range.start, ...overlapping.map((item) => item.start))
  const mergedEnd = Math.max(range.end, ...overlapping.map((item) => item.end))
  const removeIds = new Set(overlapping.map((item) => item.id))
  const next: PostingAnnotation = { id: newId(), quote: text.slice(mergedStart, mergedEnd), start: mergedStart, style, source: "manual" }
  return [...annotations.filter((item) => !removeIds.has(item.id)), next].slice(0, MAX_ANNOTATIONS)
}

/** Removes every mark (of one style, or any style) that overlaps [start, end) */
export function removeAnnotations(text: string, annotations: PostingAnnotation[], start: number, end: number, style?: AnnotationStyle) {
  const remove = new Set(
    resolveAnnotations(text, annotations)
      .filter((item) => (!style || item.style === style) && item.start < end && item.end > start)
      .map((item) => item.id),
  )
  return annotations.filter((item) => !remove.has(item.id))
}

/** Turns AI-picked quotes into highlights, keeping only quotes that really appear in the text */
export function aiHighlightsToAnnotations(
  text: string,
  highlights: { quote: string; reason: string; category: HighlightCategory }[],
): PostingAnnotation[] {
  const seen = new Set<number>()
  return highlights.flatMap((item) => {
    const quote = item.quote.trim()
    if (quote.length < 2) return []
    const start = text.indexOf(quote)
    if (start === -1 || seen.has(start)) return []
    seen.add(start)
    return [{ id: newId(), quote, start, style: "highlight" as const, source: "ai" as const, reason: item.reason, category: item.category }]
  })
}
