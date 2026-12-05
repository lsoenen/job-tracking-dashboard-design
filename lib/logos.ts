// Company logos, everywhere in the app, come through logoSrc(). Applications store a logo link
// that names the company's domain; with a Logo.dev key set, it's shown from Logo.dev's image
// CDN, so every screen shows the same image for the same company. Without a key, the stored
// link is shown as is.

const token = process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN?.trim()

/** True when logos come from Logo.dev (and its attribution link should show) */
export const logoDevEnabled = Boolean(token)

/** The company domain a stored logo link points at, if it names one */
export function logoDomain(logo?: string | null): string | undefined {
  if (!logo) return undefined
  try {
    const url = new URL(logo)
    if (url.hostname === "img.logo.dev") return decodeURIComponent(url.pathname.slice(1)) || undefined
    const domain = url.searchParams.get("domain")
    if (domain) return domain
    // Older Google favicon links: ...faviconV2?url=https://example.com
    const target = url.searchParams.get("url")
    if (target) return new URL(target).hostname.replace(/^www\./, "")
  } catch {
    return undefined
  }
  return undefined
}

/** The Logo.dev image for a domain (404 when there's no logo, so the initials show instead) */
export function logoDevUrl(domain: string, size = 128) {
  return `https://img.logo.dev/${encodeURIComponent(domain)}?token=${token}&size=${size}&format=png&retina=true&fallback=404`
}

/** What to put in <img src> for a stored logo */
export function logoSrc(logo?: string | null, size = 128): string | undefined {
  if (!logo) return undefined
  if (!token) return logo
  const domain = logoDomain(logo)
  return domain ? logoDevUrl(domain, size) : logo
}
