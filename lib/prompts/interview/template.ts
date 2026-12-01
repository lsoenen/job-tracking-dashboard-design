/**
 * Fills a prompt template. Placeholders look like {{name}} or {{name | "Default"}}.
 * A missing or blank value uses the placeholder's default, or "Unknown" if it has none,
 * so no {{...}} is ever sent to the model.
 */
export function fillTemplate(template: string, values: Record<string, string | undefined>) {
  return template.replace(/\{\{\s*(\w+)\s*(?:\|\s*"([^"]*)"\s*)?\}\}/g, (_match, name: string, fallback?: string) => {
    const value = values[name]?.trim()
    return value ? value : (fallback ?? "Unknown")
  })
}

/** The variable names a template uses, for checking a stage against the data we gather */
export function templateVariables(template: string) {
  return [...template.matchAll(/\{\{\s*(\w+)/g)].map((match) => match[1])
}
