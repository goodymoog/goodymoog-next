
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import styles from "./Header.module.css";

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const fullBleed = pathname === "/" || pathname === "/contact" || pathname === "/contact/";

  return (
    <header className={`${styles.header}${fullBleed ? ` ${styles.fullBleed}` : ""}`}>
      <div className={styles.inner}>
        <Link
          href="/"
          className={styles.logo}
          aria-label="Goodymoog homepage"
          onClick={() => setMenuOpen(false)}
        >
          <Image
            src="/images/logo.webp"
            alt="Goodymoog"
            width={320}
            height={120}
            priority
            className={styles.logoImg}
          />
          <span className={styles.mobileLogo}>G</span>
        </Link>

        <button
          type="button"
          className={styles.menuButton}
          aria-expanded={menuOpen}
          aria-controls="goodymoog-nav"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? "Close ×" : "Menu ☰"}
        </button>

        <nav
          id="goodymoog-nav"
          className={`${styles.nav} ${menuOpen ? styles.navOpen : ""}`}
        >
          <Link href="/music" onClick={() => setMenuOpen(false)}>Music</Link>
          <Link href="/goods" onClick={() => setMenuOpen(false)}>Goods</Link>
          <Link href="/art" onClick={() => setMenuOpen(false)}>Art</Link>
          <Link href="/newsletter" onClick={() => setMenuOpen(false)}>News</Link>
          <Link href="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
        </nav>
      </div>
    </header>
  );
}
