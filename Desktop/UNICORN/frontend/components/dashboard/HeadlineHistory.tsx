"use client"
/**
 * Headline history (12 Dec 2026): what the homepage headline of your site and of each competitor said
 * in the Internet Archive's copies over the last two years (services/archive_history). There from the
 * first days of an account, before the nightly readings have anything to compare.
 *
 * A date here is the day the archive copied the page, never the day the headline changed: between two
 * copies that read differently, the change happened some time in between. Copies drawn without their
 * styles, or showing no headline, are counted and never shown. Each headline links to the copy it was
 * read on, so anyone can check it.
 */
import { useEffect, useState } from "react"
import { apiFetch } from "@/lib/api"
import { fmtDay } from "@/lib/dates"

type Version = { headline: string; first_seen: string; last_seen: string; first_ts: string; last_ts: string; copies: number }
type Site = {
  domain: string
  own: boolean
  state: "not_started" | "reading" | "done" | "no_copies"
  versions: Version[]
  copies: Record<string, number>
  pending?: number
}

const copyUrl = (ts: string, domain: string) => `https://web.archive.org/web/${ts}/https://${domain}/`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function Seen({ v, domain }: { v: Version; domain: string }) {
  const link = (ts: string, day: string) => (
    <a href={copyUrl(ts, domain)} target="_blank" rel="noopener noreferrer" className="underline decoration-gray-300 hover:text-indigo-700">
      {fmtDay(day)}
    </a>
  )
  if (v.copies === 1) return <>in the copy of {link(v.first_ts, v.first_seen)}</>
  return <>in {v.copies} copies, {link(v.first_ts, v.first_seen)} to {link(v.last_ts, v.last_seen)}</>
}

function SiteHistory({ s }: { s: Site }) {
  const hidden = (s.copies.unstyled || 0) + (s.copies.no_headline || 0) + (s.copies.blocked || 0)
  const newestFirst = [...s.versions].reverse()
  let note: string | null = null
  if (s.state === "not_started") note = "The archive's copies are read after the next nightly reading."
  else if (s.state === "no_copies") note = "The Internet Archive has no copy of this homepage from the last two years."
  else if (s.state === "done" && !s.versions.length) note = "No archived copy showed a headline that could be read reliably."
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <p className="text-sm font-semibold text-gray-900">
        {s.domain}
        {s.own && <span className="ml-2 text-xs font-normal text-gray-500">your site</span>}
        {s.versions.length > 1 && (
          <span className="ml-2 text-xs font-normal text-gray-500">{plural(s.versions.length, "headline", "different headlines")}</span>
        )}
      </p>
      {note && <p className="text-sm text-gray-600 mt-1">{note}</p>}
      {newestFirst.length > 0 && (
        <ol className="mt-2 border-l border-gray-200 pl-4 space-y-2.5">
          {newestFirst.map((v) => (
            <li key={v.first_ts}>
              <p className="text-sm text-gray-900">&ldquo;{v.headline}&rdquo;</p>
              <p className="text-xs text-gray-500 mt-0.5">Seen <Seen v={v} domain={s.domain} /></p>
            </li>
          ))}
        </ol>
      )}
      {(s.state === "reading" || hidden > 0) && (
        <p className="text-xs text-gray-500 mt-2">
          {s.state === "reading" && `${plural(s.pending || 0, "copy", "copies")} still to read; a few are read each night.`}
          {s.state === "reading" && hidden > 0 && " "}
          {hidden > 0 && `${plural(hidden, "copy", "copies")} not shown: drawn without the page's styles, or no headline on it.`}
        </p>
      )}
    </li>
  )
}

export default function HeadlineHistory({ companyId }: { companyId: string | null }) {
  const [sites, setSites] = useState<Site[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (!companyId) return
    let cancelled = false
    apiFetch(`/competitor-history/${companyId}`)
      .then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((d) => { if (!cancelled) setSites(d.sites || []) })
      .catch((e) => { if (!cancelled) setErr(e instanceof Error ? e.message : "Could not load") })
    return () => { cancelled = true }
  }, [companyId])

  if (!companyId) return null
  return (
    <section id="headline-history" className="bg-white border border-gray-200 rounded-xl px-5 py-5 scroll-mt-4">
      <h2 className="text-lg font-semibold text-gray-900">Headline history</h2>
      <p className="text-sm text-gray-600 mt-0.5">
        What each homepage headline said in the Internet Archive&apos;s copies over the last two years, newest first.
        A date is the day of a copy, not the day of a change: each one links to the copy.
      </p>
      {err && <p className="text-sm text-red-600 mt-3">Could not load the history ({err}).</p>}
      {!err && !sites && <p className="text-sm text-gray-500 animate-pulse mt-3">Loading…</p>}
      {sites && sites.length === 0 && <p className="text-sm text-gray-600 mt-3">Add a competitor below to see its history.</p>}
      {sites && sites.length > 0 && (
        <ul className="mt-4 divide-y divide-gray-100">
          {sites.map((s) => <SiteHistory key={s.domain} s={s} />)}
        </ul>
      )}
    </section>
  )
}
