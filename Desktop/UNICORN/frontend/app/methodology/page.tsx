"use client"
import type { ReactNode } from "react"
import { PublicFooter, PublicNav } from "@/components/landing/PublicChrome"
import s from "@/components/landing/landing.module.css"
import "@fontsource-variable/schibsted-grotesk"
import "@fontsource-variable/newsreader"

// How VectriOS reads a site and what it shows. Rewritten 26 Nov 2026, when the experimental score
// left the product: every line below describes something the product does today. Restyled 7 Dec
// 2026 to match the landing page; text quoted from websites is set in the serif, as it is there.

/** Words as a website would write them. */
const Q = ({ children }: { children: ReactNode }) => <q className={s.quote}>{children}</q>

const FIELDS: { label: string; how: ReactNode }[] = [
  { label: "Headline, subheadline, buttons", how: <>Read from the homepage as a browser renders it, and kept only if the homepage text also contains them, so a cookie banner or a pop-up is never reported as your headline. Buttons are those in the first screen, up to about 600 pixels below the headline, outside the navigation; a video&apos;s play button and a form&apos;s <Q>Go</Q> are not counted.</> },
  { label: "Who it is for", how: <>A sentence that names a kind of buyer as the one the product is for (<Q>built for…</Q>, <Q>for…</Q>, <Q>helps…</Q>): a role, a team, a company type or size, or an industry. <Q>Your team</Q>, a customer count, or a buyer merely mentioned does not count.</> },
  { label: "What it says it is", how: <>The sentence that states the product&apos;s category.</> },
  { label: "Main promise", how: <>The sentence that states the main result for the customer.</> },
  { label: "Customers or users stated", how: <>A sentence with a count of customers or users (<Q>Trusted by 30,000+ customers</Q>); the largest one is shown as written, with what was counted.</> },
  { label: "Ratings and awards", how: <>A rating or an award from a review or analyst site, such as <Q>4.7 stars on G2</Q> or <Q>a Leader in the G2 Grid</Q>.</> },
  { label: "Customer results", how: <>A named customer with a number, such as a case-study title. Product screenshots and plan limits are not counted.</> },
  { label: "Where claims are read", how: <>Headline, who it is for, what it says it is and the main promise are read on the company&apos;s own pages. Pages about customers (case studies, customer stories) and anything inside quotation marks, such as a testimonial, are read for proof only, never as the company&apos;s claim.</> },
  { label: "Pricing", how: <>Whether a price is found on the pricing page, a free plan or a free trial, and a sales contact. Prices themselves are not copied: a monthly/annual switch can run them together in the page text. A page whose prices are drawn only by a script, or that was read as its cookie banner, shows no price in what was read: it is reported as such, or as not read.</> },
]

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
      <div className={s.doc}>
        <h2 className={s.h2}>{title}</h2>
        <div className={s.docBody}>{children}</div>
      </div>
    </section>
  )
}

export default function MethodologyPage() {
  return (
    <div className={s.page}>
      <PublicNav />
      <main>
        <section className={`${s.wrap} ${s.pageHero}`}>
          <p className={s.category}>Methodology</p>
          <h1 className={s.h1Page}>How VectriOS reads a website</h1>
          <p className={s.pageLede}>
            VectriOS reads the public key pages of your site and of up to five competitors every night, and shows what each one
            says: quoted, with the page it says it on. It reports a change once two consecutive nightly readings confirm it.
            It shows no score.
          </p>
        </section>

        <Part title="Which pages are read">
          <p>
            The homepage and up to four key pages: pricing, product, solutions, customers. Pages are found from the site&apos;s own
            links and checked to exist; the same rules choose the pages for every site, and they are tested against a labelled set
            of pages. Pages in another language than the homepage are left out of what is shown.
          </p>
        </Part>

        <section className={`${s.wrap} ${s.section} ${s.ruled}`}>
          <div className={s.sectionHead}>
            <h2 className={s.h2}>What is shown, and how it is found</h2>
            <p className={s.sectionLede}>
              Every line is either a sentence copied from a page and checked to appear there, or a count of things a reader can
              find on the page, or &ldquo;not found&rdquo;. &ldquo;Not found&rdquo; means no sentence on the pages read says it,
              not that the site never does.
            </p>
          </div>
          <dl className={s.lines}>
            {FIELDS.map((f) => (
              <div key={f.label} className={s.line}>
                <dt>{f.label}</dt>
                <dd>{f.how}</dd>
              </div>
            ))}
          </dl>
          <p className={s.docNote}>
            A language model is used for one task only: pointing at the sentence that says who the product is for, what it is
            and what it promises. What it points at is kept only if it occurs word for word on the page it names, so it can miss
            a sentence but cannot add one. Everything else is found by fixed rules.
          </p>
        </section>

        <Part title="Your site next to your competitors">
          <p>
            The dashboard and the report put your site and each competitor on the same lines. Where you differ is stated with a
            fixed sentence over what was found, for example &ldquo;2 of 4 competitors cite a rating or award such as G2, Capterra
            or Gartner; none was found on the pages of your site that were read&rdquo;. Only competitors that were read are
            counted.
          </p>
        </Part>

        <Part title="What counts as a change">
          <p>
            A new homepage headline, or a new line on who it is for, what it says it is, its promise, customer or user count,
            ratings and awards, prices, free offer or sales contact, yours or a competitor&apos;s, seen again on the next nightly
            reading. Readings are counted once a day; if a night&apos;s reading fails, the next one that succeeds decides.
          </p>
          <p>
            A quoted line counts as changed only when the old quote is gone from the pages. A change that shows for one night and
            goes back, such as an A/B test, is not reported. You see the old and the new text and the dates of both readings, in
            the dashboard and in an email the night the change is confirmed.
          </p>
        </Part>

        <Part title="Your own figures">
          <p>
            Connecting Search Console, GA4 or HubSpot adds their own figures next to the readings, read-only, each source apart and
            as it reports itself. Around a change, the 14 days before it was first read and the 14 days starting the day it was
            confirmed are set side by side, and compared only once the source has reported every day of both periods. They describe
            those weeks; they do not measure the effect of the change.
          </p>
        </Part>

        <Part title="What VectriOS does not do">
          <p>
            It does not grade writing, design or SEO, and it does not turn what a page says into revenue or conversion figures. It
            does not estimate figures for Search Console, GA4 or HubSpot, or combine them into a score.
          </p>
        </Part>

        <Part title="The experimental score">
          <p>
            VectriOS developed an experimental messaging score. Controlled tests on a frozen set of 496 sites showed that parts of
            it did not respond to the changes they were meant to measure, and that rewording or a cookie notice could move it. The
            score was therefore withdrawn from the product and from the public benchmark on 26 November 2026. It returns only if a
            rebuilt version passes predefined tests and a human evaluation.
          </p>
        </Part>
      </main>
      <PublicFooter />
    </div>
  )
}
