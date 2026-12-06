"use client"

import { useTransition } from "react"
import Link from "next/link"
import { ChevronsUpDown, FileText, LoaderCircle, LogOut, Upload, UserRound } from "lucide-react"
import { toast } from "sonner"

import { signOut } from "@/app/auth/actions"
import { useJobProfile } from "@/components/job-profile-provider"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { avatarTint } from "@/lib/avatar-tint"
import { profileInitials } from "@/lib/job-profile"
import { cn } from "cn"

function ProfileAvatar({ name, url, className }: { name: string; url: string | null; className?: string }) {
  return (
    <Avatar className={cn("size-8 shrink-0 border border-border", className)}>
      {url && <AvatarImage src={url} alt="" />}
      <AvatarFallback style={avatarTint(name)} className="text-[10px] font-medium">
        {profileInitials(name) || "?"}
      </AvatarFallback>
    </Avatar>
  )
}

/**
 * The signed-in user's menu at the foot of the sidebar: who's signed in, their account and
 * resume, and sign out last, set apart (the usual account-menu layout).
 */
export function AccountMenu({ collapsed, active }: { collapsed: boolean; active: boolean }) {
  const { profile, email, avatarUrl, getResumeUrl } = useJobProfile()
  const [signingOut, startSignOut] = useTransition()
  const displayName = profile.fullName.trim() || email
  const hasResume = Boolean(profile.resume?.path)

  async function openResume() {
    // Open the tab now, while it still counts as a click, then point it at the signed link
    const tab = window.open("", "_blank")
    const url = await getResumeUrl()
    if (url && tab) {
      tab.opener = null
      tab.location.href = url
    } else {
      tab?.close()
      toast.error("Couldn't open your resume. Please try again.")
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${displayName}`}
        title={collapsed ? displayName : undefined}
        className={cn(
          "group/account flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:bg-muted",
          collapsed ? "justify-center" : "justify-center md:justify-start",
        )}
      >
        <ProfileAvatar name={displayName} url={avatarUrl} />
        {!collapsed && (
          <>
            <span className="hidden min-w-0 flex-1 md:block">
              <span className={cn("block truncate text-xs font-medium", active && "text-primary")}>{displayName}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{profile.headline || "Add your profile"}</span>
            </span>
            <ChevronsUpDown aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground md:block" />
          </>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent side={collapsed ? "right" : "top"} align={collapsed ? "end" : "start"} sideOffset={8} className="w-64">
        {/* Who's signed in: not an action, so it isn't a menu item */}
        <div className="flex items-center gap-2.5 px-2 py-2">
          <ProfileAvatar name={displayName} url={avatarUrl} className="size-9" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
            {email && email !== displayName && <p className="truncate text-xs text-muted-foreground">{email}</p>}
          </div>
        </div>

        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href="/account" />}>
            <UserRound aria-hidden="true" />
            View account
          </DropdownMenuItem>
          {hasResume ? (
            <DropdownMenuItem onClick={() => void openResume()}>
              <FileText aria-hidden="true" />
              Open my resume
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem render={<Link href="/account" />}>
              <Upload aria-hidden="true" />
              Add your resume
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signingOut}
          closeOnClick={false}
          onClick={() => startSignOut(() => signOut())}
        >
          {signingOut ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <LogOut aria-hidden="true" />}
          {signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
