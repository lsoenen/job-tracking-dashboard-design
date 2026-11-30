// Drafted networking messages: the options a person picks and what comes back.

export const outreachChannels = ["connection-note", "linkedin-message", "email"] as const
export type OutreachChannel = (typeof outreachChannels)[number]

export const channelLabels: Record<OutreachChannel, string> = {
  "connection-note": "Connection note",
  "linkedin-message": "LinkedIn message",
  email: "Email",
}

/** LinkedIn's limit on connection request notes */
export const connectionNoteLimit = 300

export const outreachTones = ["warm", "direct", "brief"] as const
export type OutreachTone = (typeof outreachTones)[number]

export const toneLabels: Record<OutreachTone, string> = {
  warm: "Warm",
  direct: "Direct",
  brief: "Brief",
}

/** First message, a nudge after no reply, or continuing a conversation */
export const outreachModes = ["intro", "follow-up", "reply"] as const
export type OutreachMode = (typeof outreachModes)[number]

export type OutreachDraft = {
  message: string
  subject?: string
  reasons: string[]
  generatedWith: "ai" | "template"
}
