"use client"
/**
 * The landing page's one moving moment (7 Dec 2026): a line on a competitor's page is read,
 * changes, is read again and is confirmed - the rule the product runs on, shown instead of told.
 *
 * The examples are invented and say so; no real company's page is quoted here. They carry no
 * prices, so a visitor can never mistake an example for VectriOS's own (one plan, $299 a month).
 * It plays only while it is on screen, and a reader who asked for reduced motion sees the confirmed state, still.
 */
import { useEffect, useRef, useState } from "react"
import s from "./landing.module.css"

type Example = { where: string; before: string; after: string }

const EXAMPLES: Example[] = [
  { where: "Homepage headline", before: "Analytics for growing teams.", after: "Revenue analytics for B2B finance teams." },
  { where: "Homepage button", before: "Start a free trial", after: "Book a demo" },
]

// phase 0: night 1, the page as it was; 1: night 2, a new version read; 2: night 3, read again, confirmed
const STEP_MS = [2600, 3600, 3800]

const STATUS = [
  "Reading the page.",
  "New version read. It counts only if the next reading sees it too.",
  "Read again the next night: change confirmed.",
]

export default function ChangeSpecimen() {
  const [ex, setEx] = useState(0)
  const [phase, setPhase] = useState(2)
  const [still, setStill] = useState(true)
  const box = useRef<HTMLDivElement>(null)
  const visible = useRef(true)

  // reduced motion: stay on the confirmed state of the first example
  useEffect(() => {
    let reduce = false
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches } catch {}
    if (!reduce) { setStill(false); setPhase(0) }
  }, [])

  // play only while on screen
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting }, { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // advance through the three nights; off screen or in a hidden tab, wait and look again
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (still) return
    const t = setTimeout(() => {
      if (!visible.current || document.hidden) { setTick((n) => n + 1); return }
      if (phase < 2) setPhase(phase + 1)
      else { setEx((ex + 1) % EXAMPLES.length); setPhase(0) }
    }, STEP_MS[phase])
    return () => clearTimeout(t)
  }, [phase, ex, still, tick])

  const e = EXAMPLES[ex]
  const nights = [
    { name: "Night 1", what: "Read" },
    { name: "Night 2", what: "New version" },
    { name: "Night 3", what: "Confirmed" },
  ]

  return (
    <figure className={s.specimen} ref={box} style={{ margin: 0 }}>
      <figcaption className="sr-only">
        Example: a line on a competitor&apos;s page changes on one night&apos;s reading, and the change is
        confirmed when the next night&apos;s reading sees it again.
      </figcaption>
      <div aria-hidden="true">
        <div className={s.specHead}>
          <span className={s.specSite}>A competitor&apos;s site</span>
          <span className={s.specWhat}>{e.where}</span>
        </div>
        <div className={s.specBody}>
          <p className={s.quote}>
            <span key={`del-${ex}`} className={s.del} data-on={phase >= 1 ? "true" : "false"}>&ldquo;{e.before}&rdquo;</span>
            {" "}
            <span className={phase >= 1 ? s.ins : s.insHidden} data-on={phase >= 1 ? "true" : "false"} key={`${ex}-${phase >= 1}`}>
              &ldquo;{e.after}&rdquo;
            </span>
          </p>
          <div className={s.status}>
            {phase === 2 ? (
              <svg className={s.check} data-on="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <span className={s.dot} data-pulse={phase === 0 ? "true" : "false"} />
            )}
            <span className={phase === 2 ? s.confirmed : undefined}>{STATUS[phase]}</span>
          </div>
        </div>
        <div className={s.nights}>
          {nights.map((n, i) => (
            <div key={n.name} className={s.night} data-state={i === phase ? "now" : i < phase ? "done" : "next"}>
              <strong>{n.name}</strong>
              {i <= phase ? n.what : " "}
            </div>
          ))}
        </div>
      </div>
    </figure>
  )
}
