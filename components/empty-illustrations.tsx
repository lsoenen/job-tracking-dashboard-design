// Small, decorative empty-state illustrations. Brand purple comes from --primary and the grays
// from the theme, so they work in both light and dark mode.

const surface = "var(--card)"
const line = "var(--border)"
const fillSoft = "color-mix(in oklab, var(--muted-foreground) 14%, transparent)"
const fillSofter = "color-mix(in oklab, var(--muted-foreground) 9%, transparent)"
const brand = "var(--primary)"

export function ChecklistIllustration({ className }: { className?: string }) {
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden="true" className={className}>
      <circle cx="66" cy="50" r="44" fill={brand} fillOpacity="0.06" />
      <rect x="30" y="16" width="72" height="66" rx="10" fill={surface} stroke={line} strokeWidth="1.5" />
      <rect x="42" y="30" width="12" height="12" rx="3.5" fill={brand} />
      <path d="M45 36.2 L47.4 38.6 L51.2 33.8" stroke="var(--primary-foreground)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="60" y="32.5" width="30" height="7" rx="3.5" fill={fillSoft} />
      <rect x="42" y="49" width="12" height="12" rx="3.5" fill={surface} stroke={line} strokeWidth="1.5" />
      <rect x="60" y="51.5" width="24" height="7" rx="3.5" fill={fillSofter} />
      <rect x="42" y="66" width="12" height="12" rx="3.5" fill={surface} stroke={line} strokeWidth="1.5" opacity="0.8" />
      <rect x="60" y="68.5" width="18" height="7" rx="3.5" fill={fillSofter} />
      <circle cx="104" cy="20" r="3" fill={brand} fillOpacity="0.35" />
      <circle cx="24" cy="70" r="2.5" fill={brand} fillOpacity="0.25" />
      <path d="M108 34 v6 M105 37 h6" stroke={brand} strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export function CalendarIllustration({ className }: { className?: string }) {
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden="true" className={className}>
      <circle cx="66" cy="50" r="44" fill={brand} fillOpacity="0.06" />
      <rect x="22" y="20" width="66" height="60" rx="10" fill={surface} stroke={line} strokeWidth="1.5" />
      <path d="M22 30 a10 10 0 0 1 10 -10 h46 a10 10 0 0 1 10 10 v4 h-66 z" fill={brand} fillOpacity="0.12" />
      <rect x="36" y="15" width="3" height="10" rx="1.5" fill={line} />
      <rect x="71" y="15" width="3" height="10" rx="1.5" fill={line} />
      {[32, 47].map((x) => <rect key={`a${x}`} x={x} y="42" width="10" height="9" rx="2.5" fill={fillSofter} />)}
      <rect x="62" y="42" width="10" height="9" rx="2.5" fill={brand} fillOpacity="0.85" />
      {[32, 47, 62].map((x) => <rect key={`b${x}`} x={x} y="56" width="10" height="9" rx="2.5" fill={fillSofter} />)}
      <path
        d="M76 52 h28 a8 8 0 0 1 8 8 v10 a8 8 0 0 1 -8 8 h-14 l-6 6 v-6 h-8 a8 8 0 0 1 -8 -8 v-10 a8 8 0 0 1 8 -8 z"
        fill={surface}
        stroke={line}
        strokeWidth="1.5"
      />
      <rect x="76" y="60" width="22" height="4.5" rx="2.25" fill={fillSoft} />
      <rect x="76" y="67" width="14" height="4.5" rx="2.25" fill={fillSofter} />
      <circle cx="106" cy="24" r="3" fill={brand} fillOpacity="0.35" />
      <path d="M112 38 v6 M109 41 h6" stroke={brand} strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/** Centered empty state with an illustration */
export function IllustratedEmpty({ illustration, title, children }: { illustration: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-muted/40 px-6 py-6 text-center">
      {illustration}
      <p className="mt-2 text-sm font-medium">{title}</p>
      <div className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">{children}</div>
    </div>
  )
}
