// Role families decide which postings get stored and which users see them.
// To support a new kind of role later, add a family here: no other code changes needed.
export type RoleFamily = {
  id: string
  label: string
  /** Titles matching these are always kept (unless they are recruiting roles) */
  strong: RegExp[]
  /** Otherwise a job title must match one of these… */
  include: RegExp[]
  /** …and none of these */
  exclude: RegExp[]
  /** A user's headline that matches this is shown this family */
  headline: RegExp
  /** Skills/tools to look for in descriptions (used for fit scores) */
  vocabulary: string[]
}

export const roleFamilies: RoleFamily[] = [
  {
    id: "product-design",
    label: "Product & UX design",
    strong: [/\bproduct design(er|ers)?\b/i, /\bux design(er)?\b/i, /\bdesign op(s|erations)\b/i],
    include: [
      /\b(product|ux|ui|interaction|experience|visual|content|service|mobile|web)\s*(\/\s*\w+\s*)?design(er|ers)?\b/i,
      /\bproduct designer\b/i,
      /\b(ux|ui\/ux|user experience)\b/i,
      /\bdesign systems?\b/i,
      /\b(head|director|vp|manager|lead|leader)\b.*\bdesign\b/i,
      /\bdesigner\b/i,
      /\bdesign (lead|leader|manager|director)\b/i,
      /\b(user|ux|design|experience) research(er)?\b/i,
    ],
    exclude: [
      /\b(learning|instructional|advocate)\b/i,
      /\bengineer(ing)?\b/i,
      /\b(sales|account|compensation|policy|organi[sz]ational|construction|program manager|project manager|people partner|administrative|support)\b/i,
      /\b(brand|motion|graphic|presentation|production|marketing|creative studio|illustrat|animator|3d|industrial|interior|bim)\b/i,
      /\b(chip|mechanical|electrical|data center|rtl|physical design|molecul|antibody)\b/i,
    ],
    headline: /\b(design(er)?|ux|ui|user experience|interaction|researcher)\b/i,
    vocabulary: [
      "Figma", "Sketch", "Framer", "Prototyping", "Prototype", "Wireframing", "User research", "Usability testing",
      "Interaction design", "Visual design", "Design systems", "Information architecture", "Accessibility", "WCAG",
      "Mobile design", "iOS", "Android", "Responsive", "Product strategy", "Journey mapping", "Service design",
      "Content design", "UX writing", "Data visualization", "Dashboards", "Motion", "Animation", "HTML", "CSS",
      "React", "SwiftUI", "A/B testing", "Experimentation", "Analytics", "Growth", "Onboarding", "B2B", "SaaS",
      "Enterprise", "Consumer", "Fintech", "Payments", "E-commerce", "Marketplace", "AI", "Machine learning",
      "LLM", "Developer tools", "Workshops", "Storytelling", "Cross-functional", "Mentorship", "Design critique",
      "Zero to one", "0 to 1", "End-to-end", "Craft", "Portfolio", "Personas", "Qualitative", "Quantitative",
    ],
  },
  {
    // Engineers who sit with design: the most common move from product design into engineering
    id: "design-engineering",
    label: "Design engineering",
    strong: [/\bdesign engineer(ing)?\b/i, /\b(ux|ui) engineer\b/i, /\bdesign technologist\b/i, /\bcreative technologist\b/i],
    include: [],
    exclude: [],
    headline: /\b(design engineer|design technologist|ux engineer|ui engineer|creative technologist)\b/i,
    vocabulary: ["React", "TypeScript", "CSS", "Design systems", "Prototyping", "Figma", "Animation", "Accessibility", "Front-end"],
  },
  {
    id: "product-management",
    label: "Product management",
    strong: [/\b(senior |sr\.? |staff |principal |lead |group )?product manager\b/i, /\bproduct owner\b/i, /\b(head|director|vp) of product\b/i],
    include: [/\bproduct (lead|management)\b/i],
    exclude: [
      /\bproduct marketing\b/i,
      /\b(sales|account|program manager|project manager|operations|support|partner|merchandis|supply|manufactur|hardware)\b/i,
    ],
    headline: /\bproduct (manager|management|owner|lead)\b|\bhead of product\b/i,
    vocabulary: [
      "Roadmap", "Strategy", "Discovery", "User research", "Experimentation", "A/B testing", "Analytics", "SQL",
      "Metrics", "OKRs", "Prioritization", "Stakeholders", "Go-to-market", "B2B", "SaaS", "Consumer", "Growth",
      "Payments", "Platform", "API", "AI", "Machine learning", "0 to 1", "Cross-functional",
    ],
  },
  {
    id: "software-engineering",
    label: "Software engineering",
    strong: [
      /\b(software|front[- ]?end|back[- ]?end|full[- ]?stack|mobile|ios|android|web|platform|infrastructure|product) (engineer|developer)\b/i,
      /\bsoftware development engineer\b/i,
      /\b(engineering manager|manager, (software )?engineering|head of engineering|director of engineering)\b/i,
    ],
    include: [/\bengineer\b/i],
    exclude: [
      /\b(sales|solutions?|support|customer|field|forward[- ]deployed|implementation|integration|deployment|technical account|recruit)/i,
      /\b(mechanical|electrical|hardware|manufactur|civil|chemical|process|quality|test equipment|rf|asic|fpga|chip|silicon|firmware)\b/i,
      /\b(network|it |systems administrator|help ?desk|security operations|data center|facilities)\b/i,
    ],
    headline: /\b(software|front[- ]?end|back[- ]?end|full[- ]?stack|mobile|ios|android|web|platform)? ?(engineer|developer)\b/i,
    vocabulary: [
      "TypeScript", "JavaScript", "React", "Node.js", "Python", "Go", "Java", "Kotlin", "Swift", "Ruby", "Rails",
      "SQL", "Postgres", "AWS", "GCP", "Kubernetes", "APIs", "Distributed systems", "Microservices", "Testing",
      "CI/CD", "Mobile", "iOS", "Android", "Machine learning", "Data pipelines", "Healthcare", "HIPAA", "Payments",
    ],
  },
]

export function classifyTitle(title: string): RoleFamily | undefined {
  if (/recruit/i.test(title)) return undefined

  return roleFamilies.find(
    (family) =>
      family.strong.some((pattern) => pattern.test(title)) ||
      (family.include.some((pattern) => pattern.test(title)) && !family.exclude.some((pattern) => pattern.test(title))),
  )
}

/** Families relevant to someone's headline. Empty if nothing matches. */
export function familiesForHeadline(headline: string) {
  return roleFamilies.filter((family) => family.headline.test(headline))
}

/** Rough minimum years of experience implied by a title */
export function minimumYearsFromTitle(title: string) {
  const value = title.toLowerCase()
  if (/\b(intern|internship|new grad|graduate|apprentice|junior|associate)\b/.test(value)) return 0
  if (/\b(head|director|vp|vice president)\b/.test(value)) return 10
  if (/\b(principal|staff)\b/.test(value)) return 8
  if (/\b(lead|manager)\b/.test(value)) return 7
  if (/\b(senior|sr\.?)\b/.test(value)) return 5
  if (/\b(ii|2)\b/.test(value)) return 2
  return 3
}
