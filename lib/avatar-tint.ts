import type { CSSProperties } from "react"

// Soft, muted hues for initials avatars, so rows are easy to tell apart at a glance
const avatarHues = [
  "oklch(0.62 0.13 255)", // blue
  "oklch(0.62 0.12 160)", // green
  "oklch(0.66 0.13 60)", // amber
  "oklch(0.6 0.15 300)", // violet
  "oklch(0.63 0.13 20)", // rose
  "oklch(0.64 0.11 200)", // teal
]

/**
 * A light tint for an initials avatar (shown when there's no logo or photo), picked from a
 * name so the same company or person keeps the same color everywhere in the app.
 */
export function avatarTint(name: string): CSSProperties {
  let hash = 0
  for (const char of name.trim().toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) | 0
  const hue = avatarHues[Math.abs(hash) % avatarHues.length]
  // Mixing with the theme's own colors keeps the tint gentle in light and dark mode
  return {
    backgroundColor: `color-mix(in oklch, ${hue} 14%, var(--background))`,
    borderColor: `color-mix(in oklch, ${hue} 28%, var(--background))`,
    color: `color-mix(in oklch, ${hue} 75%, var(--foreground))`,
  }
}
