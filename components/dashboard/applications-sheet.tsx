"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowRight, Hourglass } from "lucide-react"

import { CompanyAvatar } from "@/components/company-avatar"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { Application } from "@/lib/applications"
import { cn } from "@/lib/utils"

export type SheetRow = { application: Application; meta?: ReactNode; action?: ReactNode }
export type SheetGroup = {
  key: string
  label?: string
  /** Amber block for things that need attention */
  tone?: "warning"
  note?: string
  headerAction?: ReactNode
  rows: SheetRow[]
}

/**
 * The right-hand drawer behind every number on the dashboard: stage columns, stats, and the
 * waiting-time banner all open this with the applications behind them.
 */
export function ApplicationsSheet({
  open,
  onOpenChange,
  title,
  description,
  dot,
  headerExtra,
  groups,
  emptyText = "Nothing here right now.",
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Stage dot color class */
  dot?: string
  headerExtra?: ReactNode
  groups: SheetGroup[]
  emptyText?: string
}) {
  const total = groups.reduce((sum, group) => sum + group.rows.length, 0)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-lg">
        <SheetHeader className="gap-2 border-b border-border p-6 pr-14">
          <SheetTitle className="flex items-center gap-2 text-lg">
            {dot && <span aria-hidden="true" className={cn("size-2 rounded-full", dot)} />}
            {title}
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums">{total}</span>
          </SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
          {headerExtra}
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
          {total === 0 && <p className="text-sm text-muted-foreground">{emptyText}</p>}
          {groups.filter((group) => group.rows.length > 0).map((group) => (
            <section
              key={group.key}
              aria-label={group.label}
              className={cn(group.tone === "warning" && "rounded-xl border border-warning/30 bg-warning/10 px-3.5 pb-1")}
            >
              {group.label && (
                <div className={cn("flex items-center gap-2 pb-1.5", group.tone === "warning" ? "pt-3" : "pt-1")}>
                  {group.tone === "warning" && <Hourglass aria-hidden="true" className="size-3.5 text-warning" />}
                  <h3 className={cn("text-xs font-semibold uppercase tracking-wide", group.tone === "warning" ? "text-warning" : "text-muted-foreground")}>
                    {group.label} · {group.rows.length}
                  </h3>
                  <span className="flex-1" />
                  {group.headerAction}
                </div>
              )}
              {group.note && <p className="pb-1 text-xs text-warning">{group.note}</p>}
              <ul className="flex flex-col divide-y divide-border">
                {group.rows.map(({ application, meta, action }) => (
                  <li key={application.id} className="flex items-center gap-3 py-3">
                    <CompanyAvatar company={application.company} logo={application.logo} initials={application.initials} className="size-9 border" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/applications/${application.id}`} className="block truncate text-sm font-medium hover:underline">
                        {application.company}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">{application.role}</p>
                      {meta && <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div>}
                    </div>
                    {action}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <SheetFooter className="flex-row items-center justify-between border-t border-border px-6 py-4">
          <Link href="/applications" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Open in Applications
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
