"use client"
import { useState, useEffect } from "react"
import { apiFetch } from "@/lib/api"
import { fmtDay } from "@/lib/dates"

interface Incident {
  id: string
  url: string
  page_type: string
  change_type: string
  severity: string
  before_claim: string | null
  after_claim: string | null
  before_icp: string | null
  after_icp: string | null
  why_it_matters: string | null
  recommended_action: string | null
  confidence: number | null
  status: string
  created_at: string | null
  first_read_at?: string | null
  confirmed_at?: string | null
}

/** Changes read from the rendered page (services/page_elements); these have a before/after in Your figures. */
const ELEMENT_TYPES = new Set(["headline_change", "subhead_change", "cta_change", "ctas_change", "logos_change"])

interface Props {
  incident: Incident
  onStatusChange?: (id: string, status: string) => void
}

const changeTypeLabel: Record<string, string> = {
  icp_drift: "ICP messaging signal changed",
  headline_change: "Headline changed",
  subhead_change: "Subheadline changed",
  cta_change: "Main call to action changed",
  ctas_change: "Calls to action changed",
  logos_change: "Customer logos changed",
  positioning_drift: "Positioning changed",
  proof_drift: "Proof signal changed",
  cta_drift: "CTA changed",
  general_drift: "Page content changed",
  copy_variation: "Minor wording change",
  unknown: "Change detected",
}

const commercialMeaning: Record<string, string> = {
  icp_drift: "The broader wording makes the intended outcome less explicit, which weakens the structural ICP signal.",
  headline_change: "The main headline of the page changed - the first claim a visitor reads. Compare the two versions to see whether the offer, the audience or the promise moved.",
  subhead_change: "The line under the main headline changed - usually where the offer is explained. Compare the two versions to see what is now promised, and to whom.",
  cta_change: "The first button below the navigation changed - the action the page asks a visitor to take. Compare the two to see whether the next step moved, for example from a trial to a demo.",
  ctas_change: "Buttons on the page were added, removed or renamed. Compare the two sets to see which next steps the page now offers.",
  logos_change: "The customer logos shown as proof changed. Compare the two sets to see which names were added or removed.",
  positioning_drift: "The positioning signal changed. Structural differentiation may be less explicit in the revised copy.",
  proof_drift: "Removing or reducing proof elements may reduce structural credibility signals.",
  cta_drift: "The CTA wording changed. Structural alignment between the CTA and the value proposition may be affected.",
  general_drift: "Content changes may affect structural messaging signals relevant to the revenue stage.",
}

export default function IncidentDetail({ incident, onStatusChange }: Props) {
  const [marking, setMarking] = useState(false)
  const [status, setStatus] = useState(incident.status)
  const [verification, setVerification] = useState<any>(null)

  useEffect(() => {
    if (status === "fixed_pending_verification" || status === "resolved") {
      apiFetch(`/incident-verification/${incident.id}`)
        .then(r => r.ok ? r.json() : null)
        .then(d => { if (d?.has_verification) setVerification(d) })
        .catch(() => {})
    }
  }, [incident.id, status])

  async function markFixed() {
    setMarking(true)
    try {
      const r = await apiFetch(`/page-incidents/${incident.id}/resolve`, { method: "POST" })
      if (r.ok) {
        setStatus("resolved")
        onStatusChange?.(incident.id, "resolved")
      }
    } catch {}
    setMarking(false)
  }

  // No severity label (29 Nov 2026): it came from the retired score and read "moderate" on every
  // change. A change is shown with its dates; what it means is for the reader to judge.
  // Two moments: the first nightly reading that showed the new version, and the next one that confirmed it.
  const firstRead = fmtDay(incident.first_read_at)
  const confirmedText = fmtDay(incident.confirmed_at || incident.created_at)

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/60">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{changeTypeLabel[incident.change_type] || "Page changed"}</p>
            <p className="text-sm font-semibold text-gray-900">{incident.url}</p>
            {(firstRead || confirmedText) && (
              <p className="text-xs text-gray-500 mt-0.5">
                {firstRead && <>First read {firstRead}</>}{firstRead && confirmedText ? " · " : ""}{confirmedText && <>Confirmed {confirmedText}</>}
              </p>
            )}
          </div>
          {status === "resolved" && (
            <span className="px-2 py-0.5 text-xs font-semibold rounded-full border shrink-0 bg-emerald-50 border-emerald-200 text-emerald-700">Resolved</span>
          )}
        </div>
      </div>

      <div className="p-5 space-y-5 bg-white">
        {/* 1. What changed */}
        {(incident.before_claim || incident.after_claim) && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">01 — What changed</p>
            <div className="grid grid-cols-2 gap-3">
              {incident.before_claim && (
                <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <p className="text-xs text-gray-400 mb-1">Before</p>
                  <p className="text-sm text-gray-700 italic">"{incident.before_claim}"</p>
                </div>
              )}
              {incident.after_claim && (
                <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-xs text-blue-400 mb-1">After</p>
                  <p className="text-sm text-gray-700 italic">"{incident.after_claim}"</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. Commercial meaning */}
        <div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">02 — What this part of the page is</p>
          <p className="text-sm text-gray-700">{commercialMeaning[incident.change_type] || "This is a minor wording change with no material structural signal detected."}</p>
        </div>

        {/* 3. Why it matters */}
        {incident.why_it_matters && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">03 — Why VectriOS flagged it</p>
            <p className="text-sm text-gray-700">{incident.why_it_matters}</p>
          </div>
        )}

        {/* 4. Figures around the change. The old "Behavioral / Revenue evidence"
            lines said "no GA4 measurement" even with Google connected; the
            before/after of every element change is in Your figures. */}
        {ELEMENT_TYPES.has(incident.change_type) && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">04 — Your figures around this change</p>
            <p className="text-sm text-gray-700">
              Google Analytics and Search Console for the 14 days before this change and the 14 days from its confirmation are
              under “Before and after your changes” in <a href="#your-figures" className="text-blue-600 hover:underline">Your figures</a>.
              They describe the two periods; they do not measure the effect of the change.
            </p>
          </div>
        )}

        {/* 5. Recommended action */}
        {incident.recommended_action && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{ELEMENT_TYPES.has(incident.change_type) ? "05" : "04"} — Recommended action</p>
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
              <p className="text-sm text-gray-800">{incident.recommended_action}</p>
            </div>
          </div>
        )}

        {/* 06 "Recovery monitoring" removed (26 Nov 2026): it graded a fix by the
            experimental score (RII and ICP clarity before and after), which left
            every customer surface. A later change to the same line is reported
            as a change, confirmed on two readings, like any other. */}
      </div>
    </div>
  )
}
