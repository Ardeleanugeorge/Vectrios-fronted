"use client"
import { apiFetch } from "@/lib/api"

import { API_URL } from "@/lib/config"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PLANS, type Plan } from "@/config/plans"
import { readScanResultsRefined } from "@/lib/scanResultsRefine"
import { PublicFooter, PublicNav } from "@/components/landing/PublicChrome"
import s from "@/components/landing/landing.module.css"
import "@fontsource-variable/schibsted-grotesk"
import "@fontsource-variable/newsreader"
import { money, annualTotal, annualSaving, annualSavingPercent } from "@/config/plans"

// The Pricing page (7 Dec 2026): the landing page's style. One plan, billed monthly or annually;
// every price is worked out from config/plans.ts. The activation and checkout logic above the view
// is unchanged.

const FAQ_STATIC: { q: string; a: string }[] = [
  { q: "Do I need HubSpot or Google Analytics?", a: "No. Monitoring works from public websites alone. Connecting Search Console, GA4 or HubSpot adds their own figures next to the readings, read-only." },
  { q: "What do I need to set up?", a: "Scan your domain, confirm your email, add up to 5 competitor websites and start the trial. No call and no code on your site." },
  { q: "What counts as a change?", a: "A new homepage headline, or a new line on who it is for, proof, prices or free offer, on your site or a competitor's, seen again on the next nightly reading. If a night's reading fails, the next one that succeeds decides. A version that shows for one night and goes back, such as an A/B test, is not reported." },
  { q: "Who gets the emails?", a: "The account's email address: one the night a change is confirmed, and a brief every Monday. Each can be turned off in the dashboard, or from the link in any email." },
  { q: "Is there a score?", a: "No. VectriOS shows what each site says, quoted with the page it says it on, and what changed. An experimental messaging score was withdrawn on 26 November 2026; the Methodology page explains why." },
  { q: "Does VectriOS estimate revenue?", a: "No. VectriOS does not turn what a page says into revenue or conversion figures." },
  { q: "Is this a content audit or SEO tool?", a: "Neither. VectriOS reads what your pages and your competitors' pages say, and when it changes. It does not grade writing, design or SEO." },
]

export default function PricingPage() {
  const router = useRouter()
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly")
  const [isProcessing, setIsProcessing] = useState(false)
  const [selectedPlanName, setSelectedPlanName] = useState("")
  const [plans, setPlans] = useState<Plan[]>(PLANS)

  const [contactName, setContactName] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [contactCompany, setContactCompany] = useState("")
  const [contactMessage, setContactMessage] = useState("")
  const [contactLoading, setContactLoading] = useState(false)
  const [contactSuccess, setContactSuccess] = useState<string | null>(null)
  const [contactError, setContactError] = useState<string | null>(null)

  const [resumeTriggered, setResumeTriggered] = useState(false)
  const [isRouteTransitioning, setIsRouteTransitioning] = useState(false)
  const [pendingActivationLabel, setPendingActivationLabel] = useState("")
  const [activePlanFromQuery, setActivePlanFromQuery] = useState<string | null>(null)
  const [showActivatedBanner, setShowActivatedBanner] = useState(false)
  const [preparingAutoResume, setPreparingAutoResume] = useState<boolean>(() => {
    if (typeof window === "undefined") return false
    const params = new URLSearchParams(window.location.search)
    return params.get("return_to") === "pricing" && !!params.get("resume")
  })

  const canSendContact = useMemo(() => {
    return (
      contactName.trim().length > 0 &&
      contactEmail.trim().length > 0 &&
      contactMessage.trim().length > 0
    )
  }, [contactName, contactEmail, contactMessage])

  const resolveCompanyIdFromStorage = (): string | null => {
    // Prefer user_data (updated by login / email-capture) over the orphan `company_id` key,
    // which can stay stale across sessions and cause 403 on subscription/monitoring POST.
    try {
      const userData =
        localStorage.getItem("user_data") || sessionStorage.getItem("user_data")
      if (userData) {
        const parsed = JSON.parse(userData) as { company_id?: string }
        const fromUd = parsed?.company_id != null ? String(parsed.company_id).trim() : ""
        if (fromUd) return fromUd
      }
    } catch {}

    const direct = localStorage.getItem("company_id") || sessionStorage.getItem("company_id")
    if (direct) return String(direct).trim() || null

    try {
      const onboarding = localStorage.getItem("onboarding_response")
      if (onboarding) {
        const parsed = JSON.parse(onboarding)
        if (parsed.company_id) return parsed.company_id
      }
    } catch {}

    return null
  }

  const persistCompanyId = (companyId: string, p?: { user_id?: string; email?: string }) => {
    try {
      const userDataStr = localStorage.getItem("user_data")
      const parsed = userDataStr ? JSON.parse(userDataStr) : {}
      const updated = {
        ...parsed,
        company_id: companyId,
        user_id: p?.user_id ?? parsed.user_id,
        email: p?.email ?? parsed.email,
      }
      localStorage.setItem("user_data", JSON.stringify(updated))
      sessionStorage.setItem("user_data", JSON.stringify(updated))
    } catch {
      /* ignore */
    }
    localStorage.setItem("company_id", companyId)
    sessionStorage.setItem("company_id", companyId)
  }

  /** After email-capture, scan_data.unlock_company_id is the workspace for this scan (before /account/profile). */
  const resolveUnlockCompanyIdFromScanData = (): string | null => {
    try {
      const raw = sessionStorage.getItem("scan_data") || localStorage.getItem("scan_data")
      if (!raw) return null
      const o = JSON.parse(raw) as { scan_token?: string; unlock_company_id?: string }
      const cid = o?.unlock_company_id != null ? String(o.unlock_company_id).trim() : ""
      if (!cid || !o.scan_token) return null
      return cid
    } catch {
      return null
    }
  }

  const resolveCompanyId = async (token: string): Promise<string | null> => {
    const fromUnlock = resolveUnlockCompanyIdFromScanData()
    if (fromUnlock) {
      try {
        const ud = localStorage.getItem("user_data") || sessionStorage.getItem("user_data")
        const parsed = ud ? (JSON.parse(ud) as { user_id?: string; email?: string }) : {}
        persistCompanyId(fromUnlock, {
          user_id: parsed.user_id,
          email: parsed.email,
        })
      } catch {
        persistCompanyId(fromUnlock)
      }
      return fromUnlock
    }

    try {
      const pr = await apiFetch(`/account/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (pr.ok) {
        const p = await pr.json()
        if (p?.company_id) {
          const companyId = String(p.company_id)
          persistCompanyId(companyId, p)
          return companyId
        }
      }
    } catch {
      /* fall through */
    }

    try {
      const userDataStr = localStorage.getItem("user_data")
      if (!userDataStr) return resolveCompanyIdFromStorage()
      const parsed = JSON.parse(userDataStr)
      if (!parsed?.user_id) return resolveCompanyIdFromStorage()

      const res = await apiFetch(`/user/${parsed.user_id}/company`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return resolveCompanyIdFromStorage()
      const data = await res.json()
      if (!data?.company_id) return resolveCompanyIdFromStorage()

      const companyId = String(data.company_id)
      persistCompanyId(companyId, parsed)
      return companyId
    } catch {
      return resolveCompanyIdFromStorage()
    }
  }

  const currentScanTokenFromStorage = (): string | null => {
    try {
      const raw = sessionStorage.getItem("scan_data") || localStorage.getItem("scan_data")
      if (!raw) return null
      const parsed = JSON.parse(raw) as { scan_token?: string }
      return parsed?.scan_token || null
    } catch {
      return null
    }
  }

  const redirectToMonitoringConsole = (opts?: { trialActivated?: boolean; activePlan?: string }) => {
    const scanToken = currentScanTokenFromStorage()
    const qs = new URLSearchParams()
    qs.set("governance", "activated")
    if (opts?.trialActivated) qs.set("trial", "activated")
    if (opts?.activePlan) qs.set("active_plan", opts.activePlan)
    if (scanToken) {
      qs.set("token", scanToken)
      router.replace(`/dashboard?${qs.toString()}`)
      return
    }
    router.replace(`/dashboard?${qs.toString()}`)
  }

  const hasCompletedRequiredOnboarding = (): boolean => {
    try {
      const fromScan =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("from") === "scan"

      // In scan flow we require the scan-specific refined onboarding step.
      if (fromScan) {
        const scanToken = currentScanTokenFromStorage()
        if (!scanToken) return false
        return readScanResultsRefined(scanToken) !== null
      }

      const fullDiagnosticRaw =
        sessionStorage.getItem("diagnostic_result_full") || localStorage.getItem("diagnostic_result_full")
      if (!fullDiagnosticRaw) return false
      const fullDiagnostic = JSON.parse(fullDiagnosticRaw)
      return !!fullDiagnostic && fullDiagnostic.is_partial === false
    } catch {
      return false
    }
  }

  const redirectToRequiredOnboarding = (intent: { type: "trial" } | { type: "plan"; planName: string; billingCycle: "monthly" | "annual" }) => {
    setIsRouteTransitioning(true)
    const params = new URLSearchParams()
    const from =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("from")
        : null
    if (from === "scan") {
      params.set("from", "scan")
    }
    if (intent.type === "trial") {
      params.set("return_to", "pricing")
      params.set("resume", "trial")
    } else {
      params.set("return_to", "pricing")
      params.set("resume", "plan")
      params.set("plan", intent.planName)
      params.set("billing", intent.billingCycle)
    }
    const qs = params.toString()
    try {
      const token = sessionStorage.getItem("auth_token") || localStorage.getItem("auth_token")
      if (token) {
        apiFetch(`/progress/upsert`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            last_route: qs ? `/pricing?${qs}` : "/pricing",
            pending_intent:
              intent.type === "trial"
                ? { type: "trial" }
                : { type: "plan", planName: intent.planName, billingCycle: intent.billingCycle },
          }),
        }).catch(() => {})
      }
    } catch {
      // ignore
    }
    router.replace("/dashboard")
  }

  const ensurePlanIds = async (token: string) => {
    try {
      const res = await apiFetch(`/plans`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const apiPlans = await res.json()
      setPlans((prev) =>
        prev.map((p) => {
          const m = apiPlans.find((x: any) => String(x?.name || "").toLowerCase() === p.name.toLowerCase())
          return m?.id ? { ...p, id: m.id } : p
        })
      )
    } catch {}
  }

  const loadPlanId = async (planName: string, token: string): Promise<string | undefined> => {
    try {
      const res = await apiFetch(`/plans`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return undefined
      const apiPlans = await res.json()
      const plan = apiPlans.find((p: any) => String(p?.name || "").toLowerCase() === planName.toLowerCase())
      return plan?.id
    } catch {
      return undefined
    }
  }

  /** Legacy sessions: scan_data without unlock_company_id — copy from user_data before profile overwrites. */
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      if (new URLSearchParams(window.location.search).get("from") !== "scan") return
      const raw = sessionStorage.getItem("scan_data") || localStorage.getItem("scan_data")
      if (!raw) return
      const o = JSON.parse(raw) as { scan_token?: string; unlock_company_id?: string }
      if (o.unlock_company_id) return
      const ud = localStorage.getItem("user_data") || sessionStorage.getItem("user_data")
      if (!ud) return
      const p = JSON.parse(ud) as { company_id?: string }
      const cid = p?.company_id != null ? String(p.company_id).trim() : ""
      if (!cid) return
      o.unlock_company_id = cid
      const s = JSON.stringify(o)
      sessionStorage.setItem("scan_data", s)
      localStorage.setItem("scan_data", s)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    const governance = params.get("governance")
    const activePlan = params.get("active_plan")
    const billing = params.get("billing")
    if (billing === "monthly" || billing === "annual") {
      setBillingCycle(billing)
    }
    if (governance === "activated") {
      setShowActivatedBanner(true)
      if (activePlan) setActivePlanFromQuery(activePlan.toLowerCase())
    }
  }, [])

  useEffect(() => {
    const token = sessionStorage.getItem("auth_token") || localStorage.getItem("auth_token")
    if (token) ensurePlanIds(token)
  }, [])

  // After Stripe Checkout redirect: sync subscription if webhook is slow
  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    if (params.get("checkout_success") !== "1") return
    const sessionId = params.get("session_id")
    if (!sessionId) return
    const token = sessionStorage.getItem("auth_token") || localStorage.getItem("auth_token")
    if (!token) return

    let cancelled = false
    void (async () => {
      try {
        const res = await apiFetch(`/billing/confirm-checkout`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ session_id: sessionId }),
        })
        if (!res.ok || cancelled) return
        setShowActivatedBanner(true)
        setActivePlanFromQuery("scale")
        router.replace("/dashboard")
      } catch {
        /* webhook may still finalize; user can refresh */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [router])

  const handleTrial = () => { void handleSelectPlan("Scale") }

  const handleSelectPlan = async (planName: string) => {
    const token = sessionStorage.getItem("auth_token") || localStorage.getItem("auth_token")
    if (!token) {
      setIsRouteTransitioning(true)
      router.replace("/login")
      return
    }
    let companyId = await resolveCompanyId(token)
    if (!companyId) {
      alert("Could not resolve your workspace. Please refresh the page and try again, or sign out and back in.")
      return
    }
    try {
      const ud = localStorage.getItem("user_data")
      if (ud) {
        const p = JSON.parse(ud) as { company_id?: string }
        if (p.company_id !== companyId) {
          localStorage.setItem("user_data", JSON.stringify({ ...p, company_id: companyId }))
        }
      }
      localStorage.setItem("company_id", companyId)
      sessionStorage.setItem("company_id", companyId)
    } catch {
      /* ignore */
    }

    setIsProcessing(true)
    setSelectedPlanName(planName)
    try {
      const planId = await loadPlanId(planName, token)
      if (!planId) {
        throw new Error("Plan ID missing. Please refresh and try again.")
      }

      const subRes = await fetch(
        `${API_URL}/subscription/${companyId}?plan_id=${encodeURIComponent(planId)}&billing_cycle=${billingCycle}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      if (!subRes.ok) {
        const err = await subRes.json().catch(() => ({}))
        throw new Error(err.detail || "Failed to activate plan")
      }

      const subData = await subRes.json().catch(() => ({}))
      if (subData?.checkout_url) {
        setIsRouteTransitioning(true)
        window.location.href = subData.checkout_url
        return
      }
      // Test fallback: if checkout is not configured yet, still activate monitoring
      // and keep the user in pricing experience with selected plan context.
      const scanTokPlan = currentScanTokenFromStorage()
      const activatePlanUrl =
        scanTokPlan != null && scanTokPlan !== ""
          ? `${API_URL}/monitoring/activate/${companyId}?scan_token=${encodeURIComponent(scanTokPlan)}`
          : `${API_URL}/monitoring/activate/${companyId}`
      await fetch(activatePlanUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {})

      setIsRouteTransitioning(true)
      redirectToMonitoringConsole({ activePlan: planName.toLowerCase() })
      return
    } catch (e: any) {
      alert(e?.message || "Failed to activate plan")
    } finally {
      setIsProcessing(false)
    }
  }

  const handleContactQuestion = async () => {
    if (!canSendContact || contactLoading) return
    setContactLoading(true)
    setContactError(null)
    setContactSuccess(null)
    try {
      const res = await apiFetch(`/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          company: contactCompany.trim() || null,
          message: contactMessage.trim(),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setContactSuccess(data.message || "Message sent — we'll get back to you soon.")
        setContactName("")
        setContactEmail("")
        setContactCompany("")
        setContactMessage("")
      } else {
        setContactError(data.detail || "Something went wrong. Please try again.")
      }
    } catch {
      setContactError("Network error. Please check your connection and try again.")
    } finally {
      setContactLoading(false)
    }
  }

  useEffect(() => {
    if (resumeTriggered) return
    if (typeof window === "undefined") return
    const resumeArmed = sessionStorage.getItem("pricing_resume_armed") === "1"
    const params = new URLSearchParams(window.location.search)
    const returnTo = params.get("return_to")
    const resume = params.get("resume")
    if (returnTo !== "pricing" || !resume) return
    if (!resumeArmed) {
      setPreparingAutoResume(false)
      return
    }

    setResumeTriggered(true)
    // Prevent a visible flash of the pricing page while auto-resume activation runs.
    setIsRouteTransitioning(true)
    sessionStorage.removeItem("pricing_resume_armed")
    const billing = params.get("billing")
    if (billing === "monthly" || billing === "annual") {
      setBillingCycle(billing)
    }

    if (resume === "trial") {
      setSelectedPlanName("Trial (Scale)")
      setPendingActivationLabel("Trial (Scale)")
      void handleTrial()
      return
    }
    if (resume === "plan") {
      const plan = params.get("plan")
      if (plan) {
        setSelectedPlanName(plan)
        setPendingActivationLabel(plan)
        void handleSelectPlan(plan)
        return
      }
    }
    setPreparingAutoResume(false)
  }, [resumeTriggered])

  const plan = plans[0]
  const isActivePlan = activePlanFromQuery === plan.name.toLowerCase()
  const annual = billingCycle === "annual"
  const faq = [
    {
      q: "What happens after the 14-day trial?",
      a: `The plan continues at the billing you chose: ${money(plan.priceMonthly)} a month, or ${money(annualTotal(plan))} a year (${money(plan.priceAnnual)} a month). Cancel before the 14 days end and nothing is charged.`,
    },
    ...FAQ_STATIC,
  ]

  return (
    <div className={s.page}>
      <PublicNav />
      <main>
        <section className={`${s.wrap} ${s.pageHero}`}>
          {showActivatedBanner && <p className={s.notice} role="status">Plan activated.</p>}
          {isProcessing && (
            <p className={s.notice} role="status">Starting {selectedPlanName || plan.name}&hellip;</p>
          )}
          <p className={s.category}>Pricing</p>
          <h1 className={s.h1Page}>One plan for B2B SaaS teams.</h1>
          <p className={s.pageLede}>
            Your site and up to five competitors, read every night, with everything VectriOS does. Start with a 14-day free trial.
          </p>
        </section>

        <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
          <div className={s.priceGrid}>
            <div>
              <div className={s.billing} role="radiogroup" aria-label="Billing">
                <button type="button" role="radio" aria-checked={!annual} onClick={() => setBillingCycle("monthly")}>
                  Monthly
                </button>
                <button type="button" role="radio" aria-checked={annual} onClick={() => setBillingCycle("annual")}>
                  Annual <span>save {annualSavingPercent(plan)}%</span>
                </button>
              </div>
              <p className={s.price}>
                {money(annual ? plan.priceAnnual : plan.priceMonthly)}<small>a month</small>
              </p>
              <p className={s.priceNote}>
                {annual
                  ? <>Billed annually: {money(annualTotal(plan))} a year, {money(annualSaving(plan))} less than monthly.</>
                  : <>Billed monthly. Annual billing is {money(plan.priceAnnual)} a month, {money(annualSaving(plan))} a year less.</>}
              </p>
              <button
                type="button"
                onClick={() => handleSelectPlan(plan.name)}
                disabled={isProcessing || isActivePlan}
                className={s.linkButton}
              >
                {isActivePlan ? "Activated" : isProcessing ? "Starting\u2026" : "Start 14-day free trial"}
              </button>
              <p className={s.fine}>
                No charge today. Your card is charged when the 14 days end, unless you cancel before.
              </p>
            </div>
            <div>
              <h2 className={s.h3}>Everything is included</h2>
              <ul className={s.includes}>
                {plan.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <section className={`${s.wrap} ${s.section} ${s.ruled}`} id="faq">
          <div className={s.sectionHead}>
            <h2 className={s.h2}>Questions before you start</h2>
            <p className={s.sectionLede}>
              Anything else: <a href="mailto:support@vectrios.com" className={s.inlineLink}>support@vectrios.com</a>.
            </p>
          </div>
          <dl className={s.lines}>
            {faq.map(({ q, a }) => (
              <div key={q} className={s.line}>
                <dt>{q}</dt>
                <dd>{a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <PublicFooter />
      {(isRouteTransitioning || (preparingAutoResume && !resumeTriggered)) && (
        <div className={s.overlay} role="status" aria-live="polite">
          <p>Continuing&hellip;</p>
          {(selectedPlanName || pendingActivationLabel) && (
            <p className={s.overlayDetail}>Starting {selectedPlanName || pendingActivationLabel}&hellip;</p>
          )}
        </div>
      )}
    </div>
  )
}
