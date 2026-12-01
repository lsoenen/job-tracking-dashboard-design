import "server-only"

import { recruiterPrompt } from "@/lib/prompts/interview/recruiter"
import type { InterviewStagePrompt } from "@/lib/prompts/interview/types"

/**
 * Interview stages that use the structured prep (checklist, grouped questions, red flags…).
 * To add a stage: write lib/prompts/interview/<stage>.ts like recruiter.ts, add it here,
 * and add its id to structuredPrepStages in lib/interview-prep.ts.
 */
const stagePrompts: InterviewStagePrompt[] = [recruiterPrompt]

export function getStagePrompt(id: unknown) {
  return stagePrompts.find((stage) => stage.id === id)
}
