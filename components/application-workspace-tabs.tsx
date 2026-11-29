"use client"

import { type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import { FileText, MessageSquareText, Sparkles, SquareChartGantt, Users } from "lucide-react"

import { ApplicationInterviewPrep } from "@/components/application-interview-prep"
import { ApplicationNetworking } from "@/components/application-networking"
import { ApplicationOverview } from "@/components/application-overview"
import { CoverLetterCard } from "@/components/cover-letter-card"
import { TailoredResumeCard } from "@/components/tailored-resume-card"
import { useApplicationMaterials } from "@/components/use-application-materials"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Application } from "@/lib/applications"

const linkableTabs = new Set(["overview", "resources", "networking", "interview"])

export function ApplicationWorkspaceTabs({
  application,
  header,
}: {
  application: Application
  header: ReactNode
}) {
  const { materials, status: materialsStatus, rememberMaterial } = useApplicationMaterials(application.id)
  // Links like a networking next step can open a specific tab: /applications/:id?tab=networking
  const requestedTab = useSearchParams().get("tab")
  const defaultTab = requestedTab && linkableTabs.has(requestedTab) ? requestedTab : "overview"

  return (
    <>
      <Tabs defaultValue={defaultTab} className="flex flex-col gap-5">
        <div className="w-full">
          <div className="mx-auto w-full max-w-[1480px] px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pt-9">
            <div className="mx-auto max-w-[1180px]">
              {header}
              <TabsList variant="line" className="h-auto w-full justify-start gap-2 p-0 group-data-horizontal/tabs:h-auto">
                <TabsTrigger value="overview" className="h-11 flex-none gap-2 rounded-none px-3">
                  <SquareChartGantt aria-hidden="true" />
                  Overview
                </TabsTrigger>
                <TabsTrigger value="resources" className="h-11 flex-none gap-2 rounded-none px-3">
                  <FileText aria-hidden="true" />
                  Resources
                </TabsTrigger>
                <TabsTrigger value="networking" className="h-11 flex-none gap-2 rounded-none px-3">
                  <Users aria-hidden="true" />
                  Networking
                </TabsTrigger>
                <TabsTrigger value="interview" className="h-11 flex-none gap-2 rounded-none px-3">
                  <MessageSquareText aria-hidden="true" />
                  Interview prep
                </TabsTrigger>
              </TabsList>
            </div>
          </div>
        </div>

        <div className="w-full px-4 sm:px-6 lg:px-8">
          <TabsContent value="overview" className="mx-auto w-full max-w-[1180px]">
            <ApplicationOverview application={application} />
          </TabsContent>
          <TabsContent value="resources" className="mx-auto flex w-full max-w-[1180px] flex-col gap-5">
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
            <div className="flex min-w-0 flex-col gap-5">
              <div className="grid items-start gap-4 md:grid-cols-2">
                <CoverLetterCard
                  application={application}
                  saved={materials["cover-letter"]?.content}
                  isLoading={materialsStatus === "loading"}
                  onGenerated={(letter) => rememberMaterial("cover-letter", letter, letter.generatedAt)}
                />
                <TailoredResumeCard
                  application={application}
                  saved={materials.resume?.content}
                  isLoading={materialsStatus === "loading"}
                  onTailored={(resume) => rememberMaterial("resume", resume, resume.generatedAt)}
                />
              </div>
            </div>

            <Card className="border-primary/15 bg-primary/[0.035] shadow-none">
              <CardHeader>
                <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Sparkles aria-hidden="true" className="size-4" />
                </div>
                <CardTitle className="text-base">Your next step</CardTitle>
                <CardDescription>One clear move keeps the momentum going.</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm font-medium leading-relaxed">{application.nextStep || "Choose a next step for this application."}</p>
                {application.due && application.due !== "—" && (
                  <p className="mt-3 text-xs text-muted-foreground">Due {application.due}</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

          <TabsContent value="interview" className="mx-auto w-full max-w-[1180px]">
            <ApplicationInterviewPrep application={application} />
          </TabsContent>
          <TabsContent value="networking" className="mx-auto w-full max-w-[1180px]">
            <ApplicationNetworking application={application} />
          </TabsContent>
        </div>
      </Tabs>

    </>
  )
}
