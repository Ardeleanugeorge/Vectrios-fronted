/**
 * Plans configuration — single commercial plan: Scale ($299/mo, $239/mo billed annually) + 14-day trial (full Scale access).
 * Every feature listed here must exist in the product today. Check before adding a line.
 */
import { BENCHMARK_SIZE } from "./benchmark"

export interface Plan {
  id?: string
  name: string
  /** Outcome headline on pricing (sells the result, not the SKU). */
  headline: string
  /** Primary button label on the pricing card. */
  ctaLabel: string
  priceMonthly: number
  priceAnnual: number
  maxUsers: number
  features: string[]
  featureFlags?: {
    signals: boolean
    alerts: boolean
    incidents: boolean
    forecast: boolean
    trajectory: boolean
    team_monitoring: boolean
  }
}

export const PLANS: Plan[] = [
  {
    name: "Scale",
    headline: "Your site and up to 5 competitors, read every night.",
    ctaLabel: "Start 14-day free trial",
    priceMonthly: 299,
    priceAnnual: 239, // per month when billed annually: $2,868 a year. Backend: services/plan_service.py, and checkout refuses a Stripe price that differs
    maxUsers: 20,
    // One list for every page that says what the plan includes: home, Pricing, Upgrade, Account.
    features: [
      "Your site read every night: homepage and up to 4 key pages",
      "Up to 5 competitors read every night with the same method",
      "Changes to the headline, who it is for, proof, prices or free offer, confirmed on two readings, for your site and each competitor",
      "Your site and each competitor side by side, each line quoted with its page",
      "An email the night a change is confirmed, and a weekly brief",
      "A report to save as PDF",
      "Google Search Console, GA4 and HubSpot connections, read-only",
    ],
    featureFlags: {
      signals: true,
      alerts: true,
      incidents: true,
      forecast: true,
      trajectory: true,
      team_monitoring: true
    }
  }
]

/** Every price a page shows is worked out here from the plan, never typed into a page. */
export const money = (n: number) => `$${n.toLocaleString("en-US")}`
export const annualTotal = (p: Plan) => p.priceAnnual * 12
export const annualSaving = (p: Plan) => (p.priceMonthly - p.priceAnnual) * 12
export const annualSavingPercent = (p: Plan) => Math.round((1 - p.priceAnnual / p.priceMonthly) * 100)
