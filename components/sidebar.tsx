"use client"

import { Button } from "@/components/ui/button"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useState, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { useFeatureAccess } from "@/hooks/use-feature-access"
import type { IanCapability } from "@/lib/ian/capabilities"

interface SidebarProps {
  /** Extra classes to control visibility/positioning (desktop rail vs. mobile drawer). */
  className?: string
  /** Called when a nav link is tapped — used to close the mobile drawer. */
  onNavigate?: () => void
}

export function Sidebar({ className, onNavigate }: SidebarProps) {
  const pathname = usePathname()
  const { user, logout } = useAuth()
  const [debugMode, setDebugMode] = useState(false)

  useEffect(() => {
    const checkDebugMode = () => {
      const isDebug = localStorage.getItem("debug_mode") === "true"
      setDebugMode(isDebug)
    }

    checkDebugMode()
    // Check periodically in case it changes
    const interval = setInterval(checkDebugMode, 1000)
    return () => clearInterval(interval)
  }, [])

  const isAdmin = user?.role === "admin"
  const { can } = useFeatureAccess()

  const menuItems: {
    id: string
    label: string
    href: string
    hidden?: boolean
    isAdmin?: boolean
    capability?: IanCapability
  }[] = [
    { id: "dashboard", label: "Dashboard", href: "/" },
    { id: "core", label: "JSL Tech Core", href: "/core", hidden: true },
    { id: "access", label: "JSL Tech Access", href: "/access", capability: "browse_people_or_opportunities" },
    { id: "deals", label: "Deal Source", href: "/deals", capability: "submit_formal_deals" },
    { id: "capiv-iq", label: "JSL Tech IQ", href: "/capiv-iq", capability: "diligence_and_underwriting" },
    { id: "capiv-eq", label: "JSL Tech EQ", href: "/capiv-eq", hidden: true },
    { id: "account", label: "Account", href: "/account" },
    { id: "ian-profile", label: "My IAN Profile", href: "/ian/profile" },
    // Admin console is only shown to users with the admin role.
    ...(isAdmin ? [{ id: "admin", label: "Admin", href: "/admin", isAdmin: true }] : []),
    ...(isAdmin ? [{ id: "ian-admin", label: "IAN Review", href: "/admin/ian", isAdmin: true }] : []),
  ...(isAdmin
    ? [
        { id: "ci-roadmap", label: "Roadmap", href: "/capital-intelligence/roadmap", isAdmin: true },
        { id: "ci-decisions", label: "Decisions Log", href: "/capital-intelligence/decisions", isAdmin: true },
  { id: "ci-blueprint", label: "CI Blueprint", href: "/capital-intelligence/blueprint", isAdmin: true },
  { id: "ci-workspace", label: "Member Workspace", href: "/capital-intelligence/workspace", isAdmin: true },
  { id: "ci-command-center", label: "Command Center", href: "/capital-intelligence/command-center", isAdmin: true },
  { id: "ci-security-qa", label: "Security & QA", href: "/capital-intelligence/security-qa", isAdmin: true },
  { id: "ci-signalgate", label: "SignalGate", href: "/capital-intelligence/signalgate", isAdmin: true },
        { id: "ian-checklist", label: "Owner Checklist", href: "/admin/ian/checklist", isAdmin: true },
        { id: "readiness", label: "Readiness", href: "/readiness", isAdmin: true },
      ]
    : []),
  ]

  return (
    <div className={cn("w-64 bg-slate-950 text-slate-100 border-r border-slate-800 flex flex-col", className)}>
      <div className="px-6 py-5 border-b border-slate-800">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-semibold tracking-[0.3em] text-blue-200 uppercase">I.A.N - JSL Tech</h1>
          {debugMode && (
            <Badge variant="destructive" className="text-xs bg-red-600/80 text-white border-none">
              DEBUG
            </Badge>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500 uppercase tracking-[0.25em]">Command Suite</p>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1">
        {menuItems.filter((item) => (!item.hidden || isAdmin) && (!item.capability || can(item.capability))).map((item) => {
          const isActive = pathname === item.href

          return (
            <Link key={item.id} href={item.href} onClick={onNavigate}>
              <Button
                variant="ghost"
                className={`w-full justify-start rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white hover:bg-blue-500"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                } ${item.isAdmin ? "border border-blue-500/40" : ""}`}
              >
                {item.label}
                {item.isAdmin && (
                  <Badge className="ml-auto text-[10px] bg-blue-500/20 text-blue-200 border-blue-500/40">ADMIN</Badge>
                )}
              </Button>
            </Link>
          )
        })}
      </nav>

      <div className="px-4 py-5 border-t border-slate-800">
        <div className="flex items-center space-x-3 mb-4">
          <Avatar className="h-9 w-9 border border-slate-700">
            <AvatarFallback className="bg-blue-600/40 text-blue-200 text-sm">
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-100 truncate">{user?.name || "User"}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
        <Button
          onClick={logout}
          size="sm"
          className="w-full justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-blue-600 hover:text-white border border-slate-700"
        >
          Sign Out
        </Button>
      </div>
    </div>
  )
}
