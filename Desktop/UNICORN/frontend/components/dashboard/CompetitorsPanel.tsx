"use client"
import { apiFetch } from "@/lib/api"

import { useEffect, useState } from "react"
import { fmtDay } from "@/lib/dates"

// The competitors a customer watches. Each one's homepage is read every night
// by the monitoring job, alongside the customer's own site, and that reading is
// shared: a competitor already in the public index arrives with its history.
//
// What is shown is what is held - how many readings, since when, when last.
// A competitor read once cannot show a change yet, and the panel says so
// instead of implying there is nothing to report.

interface Competitor {
  domain: string
  label: string | null
  tracked_since: string | null
  readings: number
  history_from: string | null
  last_read: string | null
  scans: number
  scored_since: string | null
  headline?: string | null
  headline_read_at?: string | null
  headline_changes?: { detected_at: string | null; page_type: string | null; url: string; before: string | null; after: string | null }[]
  headline_comparisons?: number
  changes?: { detected_at: string | null; first_read_at?: string | null; confirmed_at?: string | null; page_type: string | null; url: string; change_type: string; label: string; before: string | null; after: string | null }[]
  current?: { subhead?: string | null; main_cta?: string | null }
}

interface Props {
  companyId: string | null
  /** Called after a competitor is added or removed, so the side-by-side can reload. */
  onChange?: () => void
}

const fmtDate = (iso: string | null) => fmtDay(iso)

// Quotes are shown whole up to 120 characters, then cut at a word.
function clip(s: string | null | undefined): string {
  const t = (s || "").trim()
  if (t.length <= 120) return t
  return t.slice(0, Math.max(t.lastIndexOf(" ", 120), 80)) + "\u2026"
}

function readingStatus(c: Competitor): string {
  if (!c.readings) return "First reading in progress"
  if (c.readings === 1) return "1 reading - changes show from the next one"
  return `${c.readings} readings since ${fmtDate(c.history_from)}`
}

export default function CompetitorsPanel({ companyId, onChange }: Props) {
  const [items, setItems] = useState<Competitor[]>([])
  const [limit, setLimit] = useState(5)
  const [loading, setLoading] = useState(true)
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  async function load() {
    if (!companyId) return
    try {
      const r = await apiFetch(`/competitors/${companyId}`)
      if (r.ok) {
        const d = await r.json()
        setItems(Array.isArray(d.competitors) ? d.competitors : [])
        if (typeof d.limit === "number") setLimit(d.limit)
        setLoadError(null)
      } else {
        // A failed read is not an empty list. Shown as one, a signed-out
        // customer was told they had no competitors.
        setLoadError(
          r.status === 401
            ? "Your session has expired. Sign in again to see your competitors."
            : `Could not load your competitors (HTTP ${r.status}).`
        )
      }
    } catch {
      setLoadError("Could not reach the server to load your competitors.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId])

  async function add() {
    const domain = input.trim()
    if (!domain || !companyId) return
    setBusy(true)
    setError(null)
    try {
      const r = await apiFetch(`/competitors/${companyId}`, {
        method: "POST",
        body: JSON.stringify({ domain }),
      })
      if (!r.ok) {
        const d = await r.json().catch(() => ({}))
        setError(typeof d.detail === "string" ? d.detail : "Could not add that competitor.")
      } else {
        setInput("")
        await load()
        onChange?.()
      }
    } catch {
      setError("Could not reach the server.")
    } finally {
      setBusy(false)
    }
  }

  async function remove(domain: string) {
    if (!companyId) return
    setBusy(true)
    setError(null)
    try {
      const r = await apiFetch(`/competitors/${companyId}/${encodeURIComponent(domain)}`, {
        method: "DELETE",
      })
      if (!r.ok) setError("Could not remove that competitor.")
      await load()
      onChange?.()
    } catch {
      setError("Could not reach the server.")
    } finally {
      setBusy(false)
    }
  }

  if (!companyId) return null
  const full = items.length >= limit

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="text-sm font-semibold text-gray-900">Competitors monitored</h3>
        {!loadError && <span className="text-xs text-gray-500">{items.length} of {limit}</span>}
      </div>
      <p className="text-xs text-gray-500 mb-4">
        Each competitor&apos;s homepage is read every night, alongside yours.
      </p>

      {loading ? (
        <p className="text-xs text-gray-400 mb-4">Loading…</p>
      ) : loadError ? (
        <p className="text-sm text-red-600 mb-4">{loadError}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-600 mb-4">No competitors yet. Add up to {limit}.</p>
      ) : (
        <ul className="divide-y divide-gray-100 mb-4">
          {items.map((c) => (
            <li key={c.domain} className="flex items-start justify-between py-2">
              <div className="min-w-0">
                <p className="text-sm text-gray-900 truncate">{c.label || c.domain}</p>
                <p className="text-xs text-gray-500">
                  {c.label ? `${c.domain} · ` : ""}
                  {readingStatus(c)}
                  {c.last_read ? ` · last read ${fmtDate(c.last_read)}` : ""}
                </p>
                {c.headline ? (
                  <p className="text-xs text-gray-700 mt-1">
                    Headline: <span className="italic">&ldquo;{clip(c.headline)}&rdquo;</span>
                  </p>
                ) : null}
                {c.current?.main_cta ? (
                  <p className="text-xs text-gray-600 mt-0.5">
                    Main button: <span className="italic">&ldquo;{clip(c.current.main_cta)}&rdquo;</span>
                  </p>
                ) : null}
                {(c.changes || []).slice(0, 5).map((ch, i) => (
                  <p key={i} className="text-xs text-amber-700 mt-1">
                    {ch.label.charAt(0).toUpperCase() + ch.label.slice(1)} changed · first read {fmtDate(ch.first_read_at || ch.detected_at)}{ch.confirmed_at ? `, confirmed ${fmtDate(ch.confirmed_at)}` : ""}:{" "}
                    <span className="italic">&ldquo;{clip(ch.before)}&rdquo;</span> {"\u2192"}{" "}
                    <span className="italic">&ldquo;{clip(ch.after)}&rdquo;</span>
                  </p>
                ))}
                {!(c.changes || []).length && (c.headline_comparisons || 0) > 0 ? (
                  <p className="text-xs text-gray-500 mt-1">
                    No change found across {c.headline_comparisons} comparison{c.headline_comparisons === 1 ? "" : "s"}.
                  </p>
                ) : null}
                {c.readings >= 2 && (c.headline_comparisons || 0) === 0 ? (
                  <p className="text-xs text-gray-500 mt-1">
                    No comparable pair of readings yet: a change shows once two readings of this site are made the same way.
                  </p>
                ) : null}
              </div>
              <button
                onClick={() => remove(c.domain)}
                disabled={busy}
                className="ml-3 text-xs text-gray-500 hover:text-red-600 disabled:opacity-50"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {loadError ? null : full ? (
        <p className="text-xs text-gray-500">All {limit} places are in use. Remove one to add another.</p>
      ) : (
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add()
            }}
            placeholder="competitor.com"
            className="input flex-1 text-sm"
            disabled={busy}
          />
          <button
            onClick={add}
            disabled={busy || !input.trim()}
            className="px-3 py-2 text-sm rounded-lg bg-gray-900 text-white disabled:opacity-50"
          >
            Add
          </button>
        </div>
      )}
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  )
}
