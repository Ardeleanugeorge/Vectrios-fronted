"use client"
/** The "Stop these emails" link of the alert and the weekly brief: a signed link, no sign-in needed. */
import { useEffect, useState } from "react"
import Link from "next/link"
import { API_URL } from "@/lib/config"

export default function Unsubscribe() {
  const [state, setState] = useState<"working" | "done" | "invalid">("working")
  const [kind, setKind] = useState<string>("")

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const body = { c: q.get("c") || "", k: q.get("k") || "", t: q.get("t") || "" }
    setKind(body.k)
    fetch(`${API_URL}/notifications/unsubscribe`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    })
      .then((r) => setState(r.ok ? "done" : "invalid"))
      .catch(() => setState("invalid"))
  }, [])

  const what = kind === "weekly" ? "the weekly brief" : "change alerts"
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white border border-gray-200 rounded-2xl p-8 text-center">
        <p className="text-xs font-semibold tracking-widest text-indigo-600 uppercase">VectriOS</p>
        {state === "working" && <p className="mt-4 text-gray-600">One moment…</p>}
        {state === "done" && (
          <>
            <h1 className="mt-3 text-xl font-semibold text-gray-900">You will not get {what} any more.</h1>
            <p className="mt-2 text-sm text-gray-600">You can turn them back on under Emails in your dashboard.</p>
          </>
        )}
        {state === "invalid" && (
          <>
            <h1 className="mt-3 text-xl font-semibold text-gray-900">This link is not valid.</h1>
            <p className="mt-2 text-sm text-gray-600">Turn emails off under Emails in your dashboard instead.</p>
          </>
        )}
        <Link href="/dashboard" className="inline-block mt-6 text-sm text-indigo-700 hover:underline">Open the dashboard</Link>
      </div>
    </main>
  )
}
