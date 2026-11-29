/**
 * How to read the dashboard and the report: said once, in one place (29 Nov 2026). The same words
 * close the dashboard and the PDF report, so the two never describe the method differently.
 */
export default function HowToRead({ className = "" }: { className?: string }) {
  return (
    <section className={`rounded-xl border border-gray-200 bg-gray-50 px-5 py-4 text-xs text-gray-600 space-y-1.5 ${className}`} style={{ breakInside: "avoid" }}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">How to read this page</p>
      <p>Quotes are copied from the page linked under them and checked to appear there. &ldquo;Not found&rdquo; means VectriOS found no sentence that says it on the pages read.</p>
      <p>A change is shown once the new version is read again on another day&apos;s reading. A version read once (an A/B test, a one-day banner) is not shown.</p>
      <p>Your figures are shown as Google and HubSpot report them: each source apart, never combined, nothing estimated. Around a change, the 14 days before its first reading and the 14 days from its confirmation describe those weeks; they do not measure the effect of the change. No score is computed.</p>
    </section>
  )
}
