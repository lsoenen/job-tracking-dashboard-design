// AI features in one place, so they can be gated (e.g. behind a paid plan) with a single check.
// The UI hides an AI control when its feature isn't available, and each AI route checks again
// on the server. Manual features never go through here.

export const aiFeatures = {
  "posting-highlights": { label: "AI highlights for job postings" },
} as const

export type AiFeature = keyof typeof aiFeatures

/** Who's asking. Add plan details here when billing exists. */
export type AiFeatureContext = { userId?: string }

/** Every AI feature is available to everyone for now. Change this one function to add a paywall. */
export function isAiFeatureAvailable(_feature: AiFeature, _context: AiFeatureContext = {}): boolean {
  return true
}

export const aiFeatureUnavailable = {
  error: "This AI feature isn't included in your plan.",
  code: "ai-feature-unavailable",
  status: 402,
} as const
