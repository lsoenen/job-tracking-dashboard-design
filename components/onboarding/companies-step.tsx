"use client"

import { useState } from "react"
import { Search } from "lucide-react"

import { CompanyLogo } from "@/components/onboarding/company-logo"
import { useOnboarding } from "@/components/onboarding/onboarding-provider"
import { SelectableCard } from "@/components/onboarding/selectable-card"
import { SectionLabel, SelectionSummary, StepFooter, StepHeader } from "@/components/onboarding/step-layout"
import { Input } from "@/components/ui/input"
import { findCompany, industryLabel, joinLabels, suggestedCompanies } from "@/lib/onboarding"

export function CompaniesStep() {
  const { answers, toggle } = useOnboarding()
  const [query, setQuery] = useState("")

  const suggestions = suggestedCompanies(answers.industries)
  const search = query.trim().toLowerCase()
  const shown = search ? suggestions.filter((company) => company.name.toLowerCase().includes(search)) : suggestions
  const shortlist = answers.companies.flatMap((id) => findCompany(id)?.name ?? [])

  return (
    <>
      <StepHeader
        title="Where would you love to work?"
        description="Based on the industries you picked. Choose a few companies you'd be excited to join."
      />

      <section className="mt-8 flex flex-col gap-6" aria-label="Companies">
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search companies by name"
            aria-label="Search companies by name"
            className="h-10 bg-card pl-9"
          />
        </div>

        <SectionLabel count={`${answers.companies.length} selected`}>
          Suggested for {joinLabels(answers.industries.map(industryLabel))}
        </SectionLabel>

        {shown.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((company) => (
              <SelectableCard
                key={company.id}
                selected={answers.companies.includes(company.id)}
                onToggle={() => toggle("companies", company.id)}
                className="min-h-28 flex-col justify-between gap-6 pr-12"
              >
                <span className="flex items-center gap-3">
                  <CompanyLogo company={company} className="size-10" />
                  <span className="font-medium">{company.name}</span>
                </span>
                <span className="text-muted-foreground">
                  {industryLabel(company.industry)} · {company.focus}
                </span>
              </SelectableCard>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No suggested company matches &ldquo;{query.trim()}&rdquo;. You can add any company from your dashboard later.
          </p>
        )}

        <SelectionSummary label="Your shortlist" items={shortlist} />
        <p className="text-sm text-muted-foreground">
          Don&apos;t see your dream company? Search for it above, or add more later from your dashboard.
        </p>
      </section>

      <StepFooter
        hint="Suggestions are based on the industries you picked"
        nextHref="/onboarding/salary"
        canContinue={answers.companies.length > 0}
      />
    </>
  )
}
