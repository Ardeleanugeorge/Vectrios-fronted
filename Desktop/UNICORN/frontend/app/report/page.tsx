"use client"
// Competitive messaging report - laid out for A4 landscape, saved as PDF from the browser.
// Since 29 Nov 2026 it follows the dashboard, section for section, so the two never differ:
// what changed (each change once, with your figures around yours), where you differ, side by
// side, your figures for the last 28 days, and one note on how to read it. No score.
import { useEffect, useState } from "react"
import type { CSSProperties, ReactNode } from "react"
import { apiFetch } from "@/lib/api"
import { SideBySide, type Overview } from "@/components/dashboard/MessagingOverview"
import { ChangeList, type Change } from "@/components/dashboard/WhatChanged"
import YourFigures, { type GoogleEvidence } from "@/components/dashboard/YourFigures"
import HubSpotFigures, { type HubSpotCrm } from "@/components/dashboard/HubSpotFigures"
import HowToRead from "@/components/dashboard/HowToRead"
import { fmtDay } from "@/lib/dates"

function fmtDate(iso: string | null | undefined): string {
  // the dashboard's format, with the year: a report is read later
  const d = fmtDay(iso)
  return d && !/\d{4}/.test(d) ? `${d}, ${new Date().getUTCFullYear()}` : d
}
const C = {
  ink: "#0f172a", sub: "#475569", faint: "#94a3b8", line: "#e2e8f0", card: "#f8fafc",
  brand: "#0891b2", brandDark: "#0e7490", brandSoft: "#ecfeff",
  good: "#059669", goodSoft: "#d1fae5", warn: "#d97706", warnSoft: "#fef3c7", bad: "#dc2626", badSoft: "#fee2e2",
}
function Section({ n, title, lead, children, pageBreak, keep }: { n: string; title: string; lead?: string; children: ReactNode; pageBreak?: boolean; keep?: boolean }) {
  return (
    <section className="mb-8" style={{ ...(pageBreak ? { breakBefore: "page" as const } : {}), ...(keep ? { breakInside: "avoid" as const } : {}) }}>
      <div className="flex items-baseline gap-3 mb-1">
        <span className="text-xs font-bold" style={{ color: C.brand }}>{n}</span>
        <h2 className="text-xl font-bold" style={{ color: C.ink }}>{title}</h2>
      </div>
      {lead ? <p className="text-sm mb-4" style={{ color: C.sub }}>{lead}</p> : <div className="mb-3" />}
      {children}
    </section>
  )
}

function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`rounded-xl border p-4 ${className}`} style={{ borderColor: C.line, background: "#fff", breakInside: "avoid", ...style }}>
      {children}
    </div>
  )
}

export default function ReportPage() {
  const [state, setState] = useState<"loading" | "signin" | "error" | "ready">("loading")
  const [site, setSite] = useState<string | null>(null)
  const [overview, setOverview] = useState<Overview | null>(null)
  const [changes, setChanges] = useState<Change[]>([])
  const [ev, setEv] = useState<GoogleEvidence | null>(null)
  const [crm, setCrm] = useState<HubSpotCrm | null>(null)
  const [cid, setCid] = useState<string | null>(null)
  const [generated] = useState(() => new Date().toISOString())

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const qs = new URLSearchParams(window.location.search)
        let cid: string | null = qs.get("company")
        let name: string | null = null
        const pr = await apiFetch("/account/profile")
        if (pr.status === 401) { if (!cancelled) setState("signin"); return }
        if (pr.ok) {
          const p = await pr.json().catch(() => ({}))
          cid = cid || p?.company_id || p?.company?.id || null
          name = p?.homepage_url || p?.company?.homepage_url || p?.company_name || p?.company?.name || null
        }
        if (!cid) {
          try { cid = JSON.parse(localStorage.getItem("user_data") || "{}")?.company_id || null } catch { /* none */ }
        }
        if (!cid) { if (!cancelled) setState("error"); return }
        const get = (path: string) => apiFetch(path).then((r) => (r.ok ? r.json() : null)).catch(() => null)
        const [m, ch, e, h] = await Promise.all([
          get(`/messaging/${cid}`),
          get(`/changes/${cid}`),
          get(`/evidence/${cid}`),
          get(`/crm-figures/${cid}`),
        ])
        if (cancelled) return
        if (!m || !Array.isArray(m.sites)) { setState("error"); return }
        setOverview(m)
        setChanges(Array.isArray(ch?.changes) ? ch.changes : [])
        setEv(e)
        setCrm(h)
        setCid(cid)
        const siteName = name ? name.replace(/^https?:\/\//, "").replace(/\/$/, "") : null
        setSite(siteName)
        // The browser prints the title in the page header and offers it as the
        // file name, so it names the site and the day rather than the app.
        document.title = `VectriOS report - ${siteName || "your site"} - ${new Date().toISOString().slice(0, 10)}`
        setState("ready")
      } catch {
        if (!cancelled) setState("error")
      }
    })()
    return () => { cancelled = true }
  }, [])

  // A PDF has no click: every folded list (earlier changes, the deals) is printed open.
  useEffect(() => {
    if (state !== "ready") return
    const open = () => document.querySelectorAll("details").forEach((d) => { d.open = true })
    const t = setTimeout(open, 2000)
    window.addEventListener("beforeprint", open)
    return () => { clearTimeout(t); window.removeEventListener("beforeprint", open) }
  }, [state])

  if (state === "loading") return <main className="max-w-3xl mx-auto p-10 text-sm text-gray-500">Preparing the report&hellip;</main>
  if (state === "signin")
    return (
      <main className="max-w-3xl mx-auto p-10 text-sm text-gray-700">
        Your session has expired. <a className="text-blue-600 underline" href="/login">Sign in</a> and open the report again.
      </main>
    )
  if (state === "error" || !overview)
    return <main className="max-w-3xl mx-auto p-10 text-sm text-gray-700">The report could not be prepared: no reading was found for this account yet.</main>

  const you = overview.sites.find((s) => s.you)
  if (!you?.findings)
    return <main className="max-w-3xl mx-auto p-10 text-sm text-gray-700">The report is ready after the first nightly reading of your site.</main>
  const rivals = overview.sites.filter((s) => !s.you)
  const readCount = rivals.filter((s) => s.findings).length
  // competitors with no confirmed change in the readings so far: named once, under the changes
  const quiet = rivals.filter((s) => !changes.some((c) => c.site === s.domain)).map((s) => s.domain)
  const days = overview.sites.filter((s) => s.findings && s.current !== false).map((s) => fmtDay(s.read_at))
  const commonDay = days.length > 1 && days.length === overview.sites.length && days.every((d) => d === days[0]) ? days[0] : undefined
  const googleOn = !!(ev?.google?.connected && !ev.google.needs)
  const hubOn = !!(crm?.hubspot?.connected && !crm.hubspot.needs)

  return (
    <main className="mx-auto bg-white" style={{ maxWidth: 1120, color: C.ink }}>
      <style>{`@page { size: A4 landscape; margin: 10mm; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background: #fff; } }`}</style>

      <div className="flex justify-end px-8 pt-6 print:hidden">
        <button onClick={() => window.print()} className="px-4 py-2 text-sm font-semibold rounded-lg text-white shadow" style={{ background: C.ink }}>
          Save as PDF
        </button>
      </div>

      <header className="mx-8 mt-4 mb-7 rounded-2xl px-7 py-6 text-white" style={{ background: `linear-gradient(135deg, ${C.ink} 0%, #164e63 60%, ${C.brand} 100%)` }}>
        <p className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: "#a5f3fc" }}>VectriOS &middot; Competitive messaging report</p>
        <h1 className="text-3xl font-bold mt-2">{site || you.domain}</h1>
        <p className="text-sm mt-2" style={{ color: "#cffafe" }}>
          Prepared {fmtDate(generated)} &middot; your site read {fmtDate(you.read_at)}
          {rivals.length ? ` · ${readCount} of ${rivals.length} competitor${rivals.length === 1 ? "" : "s"} read` : ""}
        </p>
      </header>

      <div className="px-8">
        <Section n="01" title="What changed" lead="Confirmed changes on your site and on your competitors' sites, newest first.">
          {changes.length ? (
            <ChangeList changes={changes} ev={googleOn ? ev : null} crm={hubOn ? crm : null} print />
          ) : (
            <Card><p className="text-sm" style={{ color: C.sub }}>No confirmed change yet on your site or your competitors&apos; sites.</p></Card>
          )}
          {quiet.length > 0 && (
            <p className="text-xs mt-3" style={{ color: C.sub }}>No confirmed change on {quiet.join(", ")} in the readings so far.</p>
          )}
        </Section>

        <Section n="02" title="Where you differ" keep lead="Where your site does something most of your competitors do not, or the reverse - counted from what each one says on the pages read.">
          <Card>
            {overview.observations.length ? (
              <ul className="list-disc pl-5 space-y-1.5 text-sm">
                {overview.observations.map((o) => <li key={o}>{o}</li>)}
              </ul>
            ) : (
              <p className="text-sm" style={{ color: C.sub }}>
                {readCount
                  ? "On who it is for, ratings and awards, customer results, customer counts, prices and free offers, you do what most of these competitors do. The differences are in the wording below."
                  : "No competitor has been read yet."}
              </p>
            )}
          </Card>
        </Section>

        <Section n="03" title="Side by side" pageBreak
          lead={`What each site says on its key pages, quoted from its latest reading, with the page it says it on.${commonDay ? ` All read ${commonDay}.` : ""}`}>
          <div className="rounded-xl border" style={{ borderColor: C.line }}>
            <SideBySide sites={overview.sites} print commonDay={commonDay} />
          </div>
        </Section>

        {(googleOn || hubOn) && cid && (
          <Section n="04" title="Your figures" lead="The last 28 days on your monitored pages." pageBreak>
            {googleOn && <YourFigures companyId={cid} />}
            {hubOn && <HubSpotFigures companyId={cid} />}
          </Section>
        )}

        <HowToRead className="mb-4" />
        <footer className="pt-2 pb-6 text-[10px]" style={{ color: C.faint }}>vectrios.com</footer>
      </div>
    </main>
  )
}
