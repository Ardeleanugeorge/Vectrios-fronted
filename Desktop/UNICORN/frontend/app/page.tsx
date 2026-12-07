"use client"
import { apiFetch } from "@/lib/api"

import { API_URL } from '@/lib/config'
import { buildScanPrefillPayload, persistScanDataForPrefill } from '@/lib/scanPrefill'

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Header from "@/components/Header"
import ChangeSpecimen from "@/components/landing/ChangeSpecimen"
import s from "@/components/landing/landing.module.css"
import "@fontsource-variable/schibsted-grotesk"
import "@fontsource-variable/newsreader"
import { AUDIENCE, CATEGORY, HEADLINE, SUBHEADLINE } from "@/config/messaging"
// Prices come from the one place the Pricing and Upgrade pages read them, so the pages cannot disagree.
import { PLANS } from "@/config/plans"

const PLAN = PLANS[0]
const money = (n: number) => `$${n.toLocaleString("en-US")}`

type CookieConsent = {
  necessary: true
  functional: boolean
  performance: boolean
  targeting: boolean
  consentGiven: boolean
}

const COOKIE_CONSENT_KEY = "vectrios_cookie_consent_v1"

function defaultCookieConsent(): CookieConsent {
  return {
    necessary: true,
    functional: false,
    performance: false,
    targeting: false,
    consentGiven: false,
  }
}

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [scanUrl, setScanUrl] = useState("")
  const [scanning, setScanning] = useState(false)
  const scanInFlightRef = useRef(false)
  const scanInputRef = useRef<HTMLInputElement>(null)

  // "Scan your site" outside the hero: bring the reader to the one form and put the cursor in it
  const goToScan = () => {
    const el = scanInputRef.current
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "center" })
    window.setTimeout(() => el.focus({ preventScroll: true }), 350)
  }
  const [scanError, setScanError] = useState("")
  const router = useRouter()

  // While a scan runs the page says what is happening and how long it has
  // taken - nothing more. The four timed "phases" it showed before advanced
  // every 3 seconds whatever the scan was doing, so for most of a scan the
  // page claimed a step it had not reached.
  const [scanSeconds, setScanSeconds] = useState(0)
  const [showCookieBanner, setShowCookieBanner] = useState(false)
  const [showCookiePreferences, setShowCookiePreferences] = useState(false)
  const [cookieConsent, setCookieConsent] = useState<CookieConsent>(defaultCookieConsent())

  useEffect(() => {
    const token = sessionStorage.getItem("auth_token") || localStorage.getItem("auth_token")
    setIsLoggedIn(!!token)

    // Pre-fill URL from query param (e.g. "Run Full Diagnostic ?" from dashboard)
    try {
      const params = new URLSearchParams(window.location.search)
      const urlParam = params.get("url")
      if (urlParam) setScanUrl(urlParam)
    } catch {}

  }, [])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(COOKIE_CONSENT_KEY)
      if (!raw) {
        setShowCookieBanner(true)
        return
      }
      const parsed = JSON.parse(raw) as CookieConsent
      if (!parsed?.consentGiven) {
        setShowCookieBanner(true)
        return
      }
      setCookieConsent({
        necessary: true,
        functional: !!parsed.functional,
        performance: !!parsed.performance,
        targeting: !!parsed.targeting,
        consentGiven: true,
      })
      setShowCookieBanner(false)
    } catch {
      setShowCookieBanner(true)
    }
  }, [])

  useEffect(() => {
    if (!scanning) {
      setScanSeconds(0)
      return
    }
    const started = Date.now()
    const interval = setInterval(() => setScanSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(interval)
  }, [scanning])

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!scanUrl.trim()) return
    // Guard against double-submit before React state updates.
    if (scanInFlightRef.current) return
    setScanError("")
    setScanning(true)
    scanInFlightRef.current = true

    // Create AbortController for timeout
    const controller = new AbortController()
    const timeoutMs = 180000 // 180s timeout (Playwright-heavy sites can be slow)
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const res = await apiFetch(`/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: scanUrl.trim() }),
        signal: controller.signal,
      })
      clearTimeout(timeoutId)

      if (res.status === 429) {
        // The limit lives in one place, the API; its message states it.
        const body = await res.json().catch(() => null)
        setScanError(typeof body?.detail === "string" ? body.detail : "Scan limit reached for today. Please try again tomorrow.")
        setScanning(false)
        return
      }
      if (!res.ok) {
        const errorText = await res.text().catch(() => "Unknown error")
        setScanError(`Scan failed: ${errorText}. Please try again.`)
        setScanning(false)
        return
      }
      const data = await res.json()
      setScanning(false) // Reset before navigation
      // Bind prefill to this scan immediately (avoid stale company from older localStorage).
      try {
        if (data.scan_token && data.domain) {
          persistScanDataForPrefill(
            buildScanPrefillPayload({
              domain: data.domain,
              inferred_icp: data.inferred_icp,
              pages_scanned: data.pages_scanned,
              scan_token: data.scan_token,
            })
          )
        }
      } catch {
        /* ignore */
      }
      router.push(`/scan-results?token=${data.scan_token}`)
    } catch (err: any) {
      clearTimeout(timeoutId)
      if (err.name === 'AbortError') {
        setScanError(`Scan timed out (${Math.round(timeoutMs/1000)}s). This site may be JS-heavy or rate-limited. Try again, or scan fewer pages via a deeper account scan.`)
      } else {
        const msg = (err && (err.message || err.toString())) ? String(err.message || err.toString()) : "Unknown network error"
        setScanError(`Unable to connect to the scan service. (${msg})`)
      }
      setScanning(false)
      scanInFlightRef.current = false
    }
    // Ensure ref always resets even if we successfully navigated.
    scanInFlightRef.current = false
  }

  const saveCookieConsent = (next: CookieConsent) => {
    setCookieConsent(next)
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
    setShowCookieBanner(false)
    setShowCookiePreferences(false)
  }

  const acceptAllCookies = () => {
    saveCookieConsent({
      necessary: true,
      functional: true,
      performance: true,
      targeting: true,
      consentGiven: true,
    })
  }

  const rejectAllCookies = () => {
    saveCookieConsent({
      necessary: true,
      functional: false,
      performance: false,
      targeting: false,
      consentGiven: true,
    })
  }

  const confirmCookieChoices = () => {
    saveCookieConsent({
      ...cookieConsent,
      necessary: true,
      consentGiven: true,
    })
  }

  return (
    <div className={s.page}>
      {isLoggedIn ? <Header /> : (
        <header className={s.wrap}>
          <nav className={s.nav} aria-label="Main">
            <Link href="/" className={s.logo}>Vectri<span>OS</span></Link>
            <div className={s.navLinks}>
              <Link href="/pricing" className={s.navHide}>Pricing</Link>
              <Link href="/methodology" className={s.navHide}>Methodology</Link>
              <Link href="/login">Log in</Link>
              <button type="button" onClick={goToScan} className={`${s.navCta} ${s.navHide}`} style={{ background: "transparent", font: "inherit", cursor: "pointer" }}>
                Scan your site
              </button>
            </div>
          </nav>
        </header>
      )}
      <main>

      {/* -- hero: what VectriOS does, the scan, and one reading played out -- */}
      <section className={`${s.wrap} ${s.hero}`}>
        <p className={s.category}>{CATEGORY}</p>
        <h1 className={s.h1}>{HEADLINE}</h1>
        <div className={s.heroGrid}>
          <div>
            <p className={s.lede}>{SUBHEADLINE}</p>
            <p className={s.audience}>{AUDIENCE}</p>
            <form onSubmit={handleScan} className={s.form}>
              <label htmlFor="scan-url" className="sr-only">Your website address</label>
              <div className={s.field}>
                <span className={s.prefix} aria-hidden="true">https://</span>
                <input
                  id="scan-url"
                  ref={scanInputRef}
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  value={scanUrl}
                  onChange={e => setScanUrl(e.target.value)}
                  placeholder="yourcompany.com"
                  className={s.input}
                  disabled={scanning}
                />
                <button type="submit" disabled={scanning} className={s.button}>
                  {scanning ? "Scanning…" : "Scan your site free"}
                </button>
              </div>
              {scanError && <p className={s.formError} role="alert">{scanError}</p>}
              {scanning ? (
                <p className={s.formProgress} aria-live="polite">
                  Reading your homepage and up to 4 key pages: {scanSeconds}s. Usually under a minute, up to 3 minutes for slow sites.
                </p>
              ) : (
                <p className={s.formNote}>Free scan. No signup, no credit card.</p>
              )}
            </form>
          </div>
          <ChangeSpecimen />
        </div>
      </section>

      {/* -- what a scan reads -- */}
      <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
        <div className={s.sectionHead}>
          <h2 className={s.h2}>Websites change, often without anyone on the team noticing.</h2>
          <p className={s.sectionLede}>
            Headlines, offers and proof change on your site and on your competitors&apos; sites. Unless someone reads
            them every day, the change is found late, or not at all. A scan quotes your own pages on four lines:
          </p>
        </div>
        <dl className={s.lines}>
          <div className={s.line}>
            <dt>Who it is for</dt>
            <dd>The sentence that names your buyer, or that none does.</dd>
          </div>
          <div className={s.line}>
            <dt>What it is and what it promises</dt>
            <dd>What the page says the product is, and the main promise it makes.</dd>
          </div>
          <div className={s.line}>
            <dt>Proof</dt>
            <dd>Customer or user counts, ratings and awards, named customer results.</dd>
          </div>
          <div className={s.line}>
            <dt>Pricing</dt>
            <dd>Whether prices are shown, a free plan or trial, a sales contact.</dd>
          </div>
        </dl>
        <p className={s.pull}>Analytics show what visitors did. VectriOS shows what the page said, and when it changed.</p>
      </section>

      {/* -- how monitoring works: a sequence -- */}
      <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
        <div className={s.sectionHead}>
          <h2 className={s.h2}>How monitoring works</h2>
          <p className={s.sectionLede}>The same four steps every night, for your site and up to five competitors.</p>
        </div>
        <ol className={s.steps}>
          <li className={s.step}>
            <h3>Read</h3>
            <p>Every night: your homepage and up to 4 key pages, and the same for up to 5 competitors.</p>
          </li>
          <li className={s.step}>
            <h3>Compare</h3>
            <p>Your site and each competitor on the same lines: headline, who it is for, proof, pricing, each quoted with its page.</p>
          </li>
          <li className={s.step}>
            <h3>Confirm</h3>
            <p>A change counts only when the next nightly reading sees the new version again. If a night&apos;s reading fails, the next one that succeeds decides.</p>
          </li>
          <li className={s.step}>
            <h3>Review</h3>
            <p>The old and the new wording side by side, with the dates of both readings, in the dashboard and by email.</p>
          </li>
        </ol>
      </section>

      {/* -- a real reading, not a mock-up: VectriOS's own homepage change, cropped from the dashboard, not edited -- */}
      <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
        <div className={s.sectionHead}>
          <h2 className={s.h2}>What a confirmed change looks like</h2>
          <p className={s.sectionLede}>
            A real change on VectriOS&apos;s own homepage, as the dashboard showed it on 7 December 2026. Figures from
            Google and HubSpot are compared only once each has reported every day of both periods.
          </p>
        </div>
        <figure className={s.shot}>
          <div className={s.shotFrame}>
            <img
              src="/landing/dashboard-change.png"
              width={1360}
              height={450}
              loading="lazy"
              decoding="async"
              alt={
                "VectriOS dashboard. Your site: headline changed on homepage. First read Nov 27, confirmed Nov 28. " +
                "Before: \u201cFor B2B SaaS marketing teams: know when your website, or a competitor's, changes its message.\u201d " +
                "After: \u201cSee how your positioning compares with your competitors, and when either one changes.\u201d " +
                "Your figures around this change: Google Analytics, Search Console and HubSpot have not yet reported every day of the period after, so nothing is compared yet."
              }
            />
          </div>
          <figcaption className={s.fine}>Screenshot of the VectriOS dashboard, 7 Dec 2026. Our own site, cropped, not edited.<span className={s.narrowOnly}> Scroll sideways to see all of it.</span></figcaption>
        </figure>
      </section>

      {/* -- sources -- */}
      <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
        <div className={s.sectionHead}>
          <h2 className={s.h2}>Start with what the pages say. Add your own figures when you connect them.</h2>
          <p className={s.sectionLede}>Each source is shown as it reports itself, next to the readings, never combined into a score.</p>
        </div>
        <table className={s.sources}>
          <tbody>
            <tr>
              <th scope="row">Website messaging</th>
              <td>Who each site is for, what it promises, its proof and its pricing, quoted, and when any of it changes.</td>
              <td>Included</td>
            </tr>
            <tr>
              <th scope="row">Google Analytics and Search Console</th>
              <td>Search performance and visits to your monitored pages, next to the readings.</td>
              <td>Connect in the dashboard</td>
            </tr>
            <tr>
              <th scope="row">HubSpot</th>
              <td>Form submissions, deals created and deals won, as HubSpot reports them.</td>
              <td>Connect in the dashboard</td>
            </tr>
          </tbody>
        </table>
        <p className={s.fine}>VectriOS does not estimate revenue or conversions from what a page says.</p>
      </section>

      {/* -- pricing -- */}
      <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
        <div className={s.priceGrid}>
          <div>
            <h2 className={s.h2}>One plan for B2B SaaS teams</h2>
            <p className={s.price} style={{ marginTop: "1.5rem" }}>{money(PLAN.priceMonthly)}<small>a month</small></p>
            <p className={s.priceNote}>
              Or {money(PLAN.priceAnnual)} a month billed annually ({money(PLAN.priceAnnual * 12)} a year).
              <br />14-day free trial, cancel anytime.
            </p>
            <button type="button" onClick={goToScan} className={s.linkButton}>Start with a free scan</button>
          </div>
          <ul className={s.includes}>
            <li>Your site read every night: homepage and up to 4 key pages</li>
            <li>Up to 5 competitors read every night with the same method</li>
            <li>Changes to the headline, who it is for, proof, prices or free offer, confirmed on two readings, for your site and each competitor</li>
            <li>Your site and each competitor side by side, each line quoted with its page</li>
            <li>An email the night a change is confirmed, and a weekly brief</li>
          </ul>
        </div>
      </section>

      {/* -- closing -- */}
      <section className={`${s.wrap} ${s.closing} ${s.ruled}`}>
        <h2 className={s.closingTitle}>Start with a free scan of your site.</h2>
        <p className={s.sectionLede} style={{ marginBottom: "2rem" }}>
          See how your site describes who it serves and why to choose it, quoted from your own pages. Nightly
          monitoring of your site and up to 5 competitors starts with the 14-day trial.
        </p>
        <button type="button" onClick={goToScan} className={s.linkButton}>Scan your site free</button>
      </section>

      <footer className={`${s.wrap} ${s.footer} ${s.ruled}`}>
        <span>&copy; 2026 VectriOS. {CATEGORY}.</span>
        <nav aria-label="Footer">
          <Link href="/pricing">Pricing</Link>
          <Link href="/methodology">Methodology</Link>
          <Link href="/security">Security</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/data-retention">Data retention</Link>
        </nav>
      </footer>

      {showCookieBanner && (
        <div className="fixed inset-x-0 bottom-0 z-[70] px-3 sm:px-6 pb-3 sm:pb-5">
          <div className="max-w-6xl mx-auto rounded-xl border border-gray-200 bg-white shadow-2xl shadow-black/20">
            <div className="p-4 sm:p-5">
              <p className="text-sm text-gray-700 leading-relaxed">
                <span className="font-semibold text-gray-900">Our site uses cookies.</span>{" "}
                Like most websites, Vectri<span className="text-indigo-700">OS</span> uses cookies to make the site work, improve experience, analyze usage,
                and support marketing. Choose &ldquo;Allow All&rdquo; to accept all categories, or use &ldquo;Manage Consent
                Preferences&rdquo; to customize.
              </p>
              <p className="text-xs text-gray-500 mt-2">
                Cookie categories: Strictly Necessary (always active), Functional, Performance, and Targeting.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setShowCookiePreferences((v) => !v)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:border-indigo-600/50 hover:text-gray-900 text-sm"
                >
                  Manage Consent Preferences
                </button>
                <button
                  type="button"
                  onClick={rejectAllCookies}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:border-gray-400 text-sm"
                >
                  Reject All
                </button>
                <button
                  type="button"
                  onClick={acceptAllCookies}
                  className="px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-sm"
                >
                  Allow All
                </button>
              </div>

              {showCookiePreferences && (
                <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-gray-900 font-medium">Strictly Necessary Cookies</p>
                        <p className="text-gray-500 text-xs">Always Active</p>
                      </div>
                      <span className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-600">Always Active</span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <p className="text-gray-700">Functional Cookies</p>
                      <input
                        type="checkbox"
                        checked={cookieConsent.functional}
                        onChange={(e) => setCookieConsent((prev) => ({ ...prev, functional: e.target.checked }))}
                        className="h-4 w-4 accent-cyan-500"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-gray-700">Performance Cookies</p>
                      <input
                        type="checkbox"
                        checked={cookieConsent.performance}
                        onChange={(e) => setCookieConsent((prev) => ({ ...prev, performance: e.target.checked }))}
                        className="h-4 w-4 accent-cyan-500"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-gray-700">Targeting Cookies</p>
                      <input
                        type="checkbox"
                        checked={cookieConsent.targeting}
                        onChange={(e) => setCookieConsent((prev) => ({ ...prev, targeting: e.target.checked }))}
                        className="h-4 w-4 accent-cyan-500"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={rejectAllCookies}
                      className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm"
                    >
                      Reject All
                    </button>
                    <button
                      type="button"
                      onClick={confirmCookieChoices}
                      className="px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-semibold text-sm"
                    >
                      Confirm My Choices
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      </main>
    </div>
  )
}
