"use client"
/**
 * The navigation and footer shared by the public pages - home, pricing, methodology (7 Dec 2026),
 * so they read as one site. A signed-in reader gets the app's own header instead.
 */
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import Header from "@/components/Header"
import { CATEGORY } from "@/config/messaging"
import s from "./landing.module.css"

const LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/methodology", label: "Methodology" },
]

/** onScan: on the home page, the button brings the reader to the scan form; elsewhere it links there. */
export function PublicNav({ onScan }: { onScan?: () => void }) {
  const path = usePathname()
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    try {
      setSignedIn(!!(sessionStorage.getItem("auth_token") || localStorage.getItem("auth_token")))
    } catch {
      setSignedIn(false)
    }
  }, [])
  if (signedIn) return <Header />
  return (
    <header className={s.wrap}>
      <nav className={s.nav} aria-label="Main">
        <Link href="/" className={s.logo}>Vectri<span>OS</span></Link>
        <div className={s.navLinks}>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={s.navHide} aria-current={path === l.href ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
          <Link href="/login">Log in</Link>
          {onScan ? (
            <button type="button" onClick={onScan} className={`${s.navCta} ${s.navHide}`}>Scan your site</button>
          ) : (
            <Link href="/#scan" className={`${s.navCta} ${s.navHide}`}>Scan your site</Link>
          )}
        </div>
      </nav>
    </header>
  )
}

export function PublicFooter() {
  return (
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
  )
}
