import type { ReactNode } from "react"

import { highlightCategoryLabels, type ResolvedAnnotation } from "@/lib/posting-annotations"

type Line = { text: string; start: number }

/** Splits the text into blocks (blank-line separated) of lines, keeping each line's position in the text */
function parseBlocks(text: string) {
  const blocks: Line[][] = []
  let current: Line[] = []
  let position = 0
  for (const raw of text.split("\n")) {
    if (raw.trim()) current.push({ text: raw, start: position })
    else if (current.length) {
      blocks.push(current)
      current = []
    }
    position += raw.length + 1
  }
  if (current.length) blocks.push(current)
  return blocks
}

/** Renders one stretch of text with its marks. Every run of text sits in a span with data-start, so selections map back to offsets. */
function Marked({ text, start, annotations }: { text: string; start: number; annotations: ResolvedAnnotation[] }) {
  const end = start + text.length
  const relevant = annotations.filter((item) => item.start < end && item.end > start)
  if (!relevant.length) return <span data-start={start}>{text}</span>

  const cuts = new Set([start, end])
  for (const item of relevant) {
    cuts.add(Math.max(start, item.start))
    cuts.add(Math.min(end, item.end))
  }
  const points = [...cuts].sort((a, b) => a - b)
  const parts: ReactNode[] = []

  for (let index = 0; index < points.length - 1; index++) {
    const from = points[index]
    const to = points[index + 1]
    const active = relevant.filter((item) => item.start <= from && item.end >= to)
    const ai = active.find((item) => item.style === "highlight" && item.source === "ai")
    const manual = active.some((item) => item.style === "highlight" && item.source === "manual")
    const bold = active.some((item) => item.style === "bold")
    let node: ReactNode = <span data-start={from}>{text.slice(from - start, to - start)}</span>
    if (bold) node = <strong className="font-semibold text-foreground">{node}</strong>
    if (manual) node = <mark className="rounded-[3px] bg-yellow-200/80 px-0.5 text-foreground dark:bg-yellow-400/30">{node}</mark>
    else if (ai) {
      const label = ai.category ? highlightCategoryLabels[ai.category] : "Key point"
      node = (
        <mark
          title={ai.reason ? `${label}: ${ai.reason}` : label}
          className="rounded-[3px] bg-primary/15 px-0.5 text-foreground underline decoration-primary/50 decoration-dotted underline-offset-4"
        >
          {node}
        </mark>
      )
    }
    parts.push(<span key={from}>{node}</span>)
  }
  return <>{parts}</>
}

/** Renders plain-text job descriptions: blank lines split paragraphs, "• " lines become bullets */
export function JobDescription({ text, annotations = [] }: { text: string; annotations?: ResolvedAnnotation[] }) {
  const blocks = parseBlocks(text)

  return (
    <div className="flex flex-col gap-3 text-sm leading-relaxed text-foreground/85">
      {blocks.map((lines, blockIndex) => {
        const bullets = lines.filter((line) => line.text.startsWith("• "))
        const intro = lines.filter((line) => !line.text.startsWith("• "))

        return (
          <div key={blockIndex} className="flex flex-col gap-2">
            {intro.map((line) => {
              const isHeading = line.text.length < 70 && !/[.!?]$/.test(line.text) && (bullets.length > 0 || lines.length === 1)
              const content = <Marked text={line.text} start={line.start} annotations={annotations} />
              return isHeading ? (
                <h4 key={line.start} className="font-semibold text-foreground">{content}</h4>
              ) : (
                <p key={line.start}>{content}</p>
              )
            })}
            {bullets.length > 0 && (
              <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-muted-foreground">
                {bullets.map((line) => (
                  <li key={line.start}>
                    <Marked text={line.text.slice(2)} start={line.start + 2} annotations={annotations} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}
