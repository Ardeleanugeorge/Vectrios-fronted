"use client"
/**
 * The dashboard while nightly monitoring is active: what your site and your
 * competitors say, on the same lines, and what changed.
 *
 * Decision of 26 Nov 2026: the experimental score (RII), its sub-scores, the
 * trend chart built on it, the benchmark position and the playbook ranked by
 * the weakest sub-score left every customer surface until the score passes
 * validation (contract 8). What remains is what VectriOS can show to be true:
 * quotes from the pages, checked to be there, and changes confirmed on two
 * consecutive nightly readings.
 */
import { useState } from "react"
import WhatChanged from "./WhatChanged"
import { fmtDay } from "@/lib/dates"
import CompetitorsPanel from "./CompetitorsPanel"
import MessagingOverview from "./MessagingOverview"
import YourFigures from "./YourFigures"
import HubSpotFigures from "./HubSpotFigures"

interface MonitoringStatus {
  monitoring_active: boolean
  last_evaluated_at?: string
  source?: string
}

interface MonitoringLayerProps {
  monitoringStatus: MonitoringStatus
  // Kept for the dashboard's call; nothing here reads a score from them.
  diagnostic?: unknown
  alerts?: unknown[]
  onMarkAlertRead?: (alertId: string) => void
  trialDays?: number | null
  companyId: string | null
  currentPlan?: string | null
  companyDomain?: string | null
}

export default function MonitoringLayer({ monitoringStatus, trialDays, companyId, currentPlan }: MonitoringLayerProps) {
  // Adding or removing a competitor reloads the side-by-side.
  const [reloadKey, setReloadKey] = useState(0)

  return (
    <div className="space-y-6">
      {/* One status line (29 Nov 2026): it said "live", "last reading", "next", "every night" and
          "on schedule" in five boxes, and the plan a second time. The plan is in the top bar. */}
      {!!currentPlan && (() => {
        const lastEval = monitoringStatus.last_evaluated_at ? new Date(monitoringStatus.last_evaluated_at) : null
        const nowMs = Date.now()
        const ago = (d: Date) => {
          const h = Math.floor((nowMs - d.getTime()) / 3_600_000), m = Math.floor((nowMs - d.getTime()) / 60_000)
          return h >= 24 ? `${Math.floor(h / 24)}d ago` : h >= 1 ? `${h}h ago` : m >= 1 ? `${m}m ago` : "just now"
        }
        const late = lastEval ? (nowMs - lastEval.getTime()) / 60_000 > 26 * 60 : false
        const nextIn = (() => {
          if (!lastEval) return "tonight"
          const ms = lastEval.getTime() + 24 * 3_600_000 - nowMs
          if (ms <= 0) return "soon"
          const h = Math.floor(ms / 3_600_000)
          return h >= 1 ? `in ~${h}h` : `in ~${Math.floor((ms % 3_600_000) / 60_000)}m`
        })()
        return (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-600">
            <span className="flex items-center gap-1.5">
              <span className={`inline-flex rounded-full h-2 w-2 ${late ? "bg-amber-500" : "bg-emerald-500"}`} />
              <span className={`font-semibold ${late ? "text-amber-700" : "text-emerald-700"}`}>{late ? "Reading late" : "Monitoring"}</span>
            </span>
            <span>Read every night</span>
            <span className="text-gray-300">·</span>
            <span>Last reading <span className="font-medium text-gray-900">{lastEval ? `${fmtDay(lastEval.toISOString())}, ${ago(lastEval)}` : "not yet"}</span></span>
            <span className="text-gray-300">·</span>
            <span>Next <span className="font-medium text-gray-900">{nextIn}</span></span>
            {!!trialDays && (<><span className="text-gray-300">·</span><span>Trial: {trialDays} day{trialDays === 1 ? "" : "s"} left</span></>)}
          </div>
        )
      })()}

      {/* Every confirmed change, yours and your competitors', once - with your figures around yours */}
      <WhatChanged companyId={companyId} />

      <MessagingOverview companyId={companyId} reloadKey={reloadKey} />

      {/* The last 28 days of your own figures, in one place */}
      <section id="your-figures" className="bg-white border border-gray-200 rounded-xl px-5 py-5 scroll-mt-4">
        <h2 className="text-lg font-semibold text-gray-900">Your figures</h2>
        <p className="text-sm text-gray-600 mt-0.5 mb-3">The last 28 days on your monitored pages.</p>
        <YourFigures companyId={companyId} />
        <HubSpotFigures companyId={companyId} />
      </section>

      {/* The competitors you watch: add, remove */}
      <CompetitorsPanel companyId={companyId} onChange={() => setReloadKey((k) => k + 1)} />

      {/* How to read this page: said once */}
      <section className="rounded-xl border border-gray-200 bg-gray-50 px-5 py-4 text-xs text-gray-600 space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">How to read this page</p>
        <p>Quotes are copied from the page linked under them and checked to appear there. &ldquo;Not found&rdquo; means VectriOS found no sentence that says it on the pages read.</p>
        <p>A change is shown once the new version is read again on another day&apos;s reading. A version read once (an A/B test, a one-day banner) is not shown.</p>
        <p>Your figures are shown as Google and HubSpot report them: each source apart, never combined, nothing estimated. Around a change, the 14 days before its first reading and the 14 days from its confirmation describe those weeks; they do not measure the effect of the change. No score is computed.</p>
      </section>
    </div>
  )
}
