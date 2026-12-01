// The shape every interview-stage prompt returns. Safe to import on the client: it has no
// prompts in it, only the schema and the helpers that read saved results.
//
// Every stage returns the base sections. A stage can also return the optional sections
// (a screening checklist, compensation guidance), and the UI shows whichever are present.

import { z } from "zod"

export const candidateStatuses = ["meets", "partially_meets", "unclear", "does_not_meet"] as const
export type CandidateStatus = (typeof candidateStatuses)[number]

export const prepQuestionSchema = z.object({
  question: z.string(),
  why_they_ask: z.string(),
  source: z.string(),
  how_to_answer: z.string(),
})

export const questionGroupSchema = z.object({
  theme: z.string(),
  questions: z.array(prepQuestionSchema),
})

export const redFlagSchema = z.object({ topic: z.string(), approach: z.string() })

export const checklistItemSchema = z.object({
  requirement: z.string(),
  source: z.string(),
  candidate_status: z.enum(candidateStatuses),
  talking_point: z.string(),
})

export const compensationGuidanceSchema = z.object({
  posted_ranges: z.array(z.string()),
  suggested_approach: z.string(),
})

/** Sections every stage returns. A new stage can use this schema as is. */
export const basePrepSchema = z.object({
  summary: z.string(),
  question_groups: z.array(questionGroupSchema),
  questions_to_ask_them: z.array(z.string()),
  red_flags_to_prepare_for: z.array(redFlagSchema),
})

/** The recruiter screen adds the screening checklist and compensation guidance */
export const recruiterPrepSchema = basePrepSchema.extend({
  screening_checklist: z.array(checklistItemSchema),
  compensation_guidance: compensationGuidanceSchema,
})

export type PrepQuestion = z.infer<typeof prepQuestionSchema>
export type ChecklistItem = z.infer<typeof checklistItemSchema>

/** What the UI renders, for any stage */
export type InterviewPrep = z.infer<typeof basePrepSchema> & {
  screening_checklist?: ChecklistItem[]
  compensation_guidance?: z.infer<typeof compensationGuidanceSchema>
}

// ---------------------------------------------------------------------------
// Cleaning a result, whether it just came from the model or was loaded from storage
// ---------------------------------------------------------------------------

const limits = { text: 600, short: 240, groups: 6, questionsPerGroup: 8, totalQuestions: 16, list: 10 }

function clean(value: string, max = limits.text) {
  return value.trim().slice(0, max)
}

/**
 * Validates a result against the full schema and trims it to sane sizes. Drops empty
 * entries. Returns null when the result isn't usable (no summary, or too few questions).
 */
export function normalizeInterviewPrep(value: unknown): InterviewPrep | null {
  const parsed = basePrepSchema
    .extend({
      screening_checklist: z.array(checklistItemSchema).optional(),
      compensation_guidance: compensationGuidanceSchema.optional(),
    })
    .safeParse(value)
  if (!parsed.success) return null
  const data = parsed.data

  let remaining = limits.totalQuestions
  const question_groups = data.question_groups.slice(0, limits.groups).flatMap((group) => {
    const questions = group.questions
      .map((item) => ({
        question: clean(item.question, 400),
        why_they_ask: clean(item.why_they_ask),
        source: clean(item.source, 400),
        how_to_answer: clean(item.how_to_answer),
      }))
      .filter((item) => item.question && item.how_to_answer)
      .slice(0, Math.min(limits.questionsPerGroup, remaining))
    remaining -= questions.length
    const theme = clean(group.theme, 80)
    return questions.length && theme ? [{ theme, questions }] : []
  })

  const questionCount = question_groups.reduce((total, group) => total + group.questions.length, 0)
  const summary = clean(data.summary, 800)
  if (!summary || questionCount < 3) return null

  const result: InterviewPrep = {
    summary,
    question_groups,
    questions_to_ask_them: data.questions_to_ask_them.map((item) => clean(item, 300)).filter(Boolean).slice(0, limits.list),
    red_flags_to_prepare_for: data.red_flags_to_prepare_for
      .map((item) => ({ topic: clean(item.topic, limits.short), approach: clean(item.approach) }))
      .filter((item) => item.topic && item.approach)
      .slice(0, limits.list),
  }

  if (data.screening_checklist) {
    result.screening_checklist = data.screening_checklist
      .map((item) => ({
        requirement: clean(item.requirement, limits.short),
        source: clean(item.source, 400),
        candidate_status: item.candidate_status,
        talking_point: clean(item.talking_point),
      }))
      .filter((item) => item.requirement)
      .slice(0, 12)
  }

  if (data.compensation_guidance) {
    result.compensation_guidance = {
      posted_ranges: data.compensation_guidance.posted_ranges.map((item) => clean(item, limits.short)).filter(Boolean).slice(0, 8),
      suggested_approach: clean(data.compensation_guidance.suggested_approach, 800),
    }
  }

  return result
}

/** Questions in display order, so practice notes and progress can be kept by index */
export function flattenQuestions(prep: InterviewPrep) {
  return prep.question_groups.flatMap((group) => group.questions.map((question) => ({ ...question, theme: group.theme })))
}
