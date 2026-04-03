"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { featurePageList } from "@/lib/content/featurePages";
import styles from "./Topbar.module.css";

type NavItem = {
  href: string;
  label: string;
};

const defaultLinks: NavItem[] = [
  { href: "/blog", label: "Blog" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

function NavLinkItem({ href, label }: NavItem) {
  if (href.startsWith("#")) {
    return (
      <a className={styles.link} href={href}>
        {label}
      </a>
    );
  }
  return (
    <Link className={styles.link} href={href}>
      {label}
    </Link>
  );
}

export function Topbar({
  right,
  links
}: {
  right?: React.ReactNode;
  links?: NavItem[];
}) {
  const items = links ?? defaultLinks;
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopRef = useRef<HTMLDivElement | null>(null);
  const mobileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDesktopOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;

      if (desktopRef.current && !desktopRef.current.contains(target)) {
        setDesktopOpen(false);
      }

      if (mobileRef.current && !mobileRef.current.contains(target)) {
        setMobileOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDesktopOpen(false);
        setMobileOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <header className={styles.bar}>
      <div className="pp-container">
        <div className={styles.inner}>
          <Link href="/" className={styles.logo} aria-label="PresentPro home">
            <div className={styles.logoWrapper}>
              <Image
                src="/logo.webp"
                alt=""
                fill
                sizes="40px"
                className={styles.logoImage}
                priority
              />
            </div>
            <span>PresentPro</span>
          </Link>
          <nav className={styles.nav} aria-label="Primary">
            <div ref={desktopRef} className={styles.dropdown}>
              <button
                type="button"
                className={`${styles.dropdownButton} ${desktopOpen ? styles.dropdownButtonOpen : ""}`}
                aria-expanded={desktopOpen}
                aria-controls="topbar-features-panel"
                onClick={() => setDesktopOpen((open) => !open)}
              >
                <span>Features</span>
                <ChevronDown className={styles.dropdownChevron} aria-hidden="true" size={16} />
              </button>
              <div
                id="topbar-features-panel"
                className={`${styles.dropdownPanel} ${desktopOpen ? styles.dropdownPanelOpen : ""}`}
              >
                <div className={styles.dropdownGrid}>
                  {featurePageList.map((feature) => (
                    <Link
                      key={feature.slug}
                      href={`/features/${feature.slug}`}
                      className={styles.dropdownLink}
                    >
                      <span className={styles.dropdownStat}>{feature.navStat}</span>
                      <span className={styles.dropdownTitle}>{feature.navLabel}</span>
                      <span className={styles.dropdownBody}>{feature.navSummary}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
            {items.map((item) => (
              <NavLinkItem key={item.href} href={item.href} label={item.label} />
            ))}
            {right}
          </nav>

          <div ref={mobileRef} className={styles.mobile}>
            <button
              type="button"
              className={styles.mobileButton}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              aria-controls="topbar-mobile-panel"
              onClick={() => setMobileOpen((open) => !open)}
            >
              Menu
            </button>
            <div
              id="topbar-mobile-panel"
              className={`${styles.mobilePanel} ${mobileOpen ? styles.mobilePanelOpen : ""}`}
              role="menu"
            >
              <div className={styles.mobileLinks}>
                <div className={styles.mobileGroup}>
                  <div className={styles.mobileLabel}>Features</div>
                  {featurePageList.map((feature) => (
                    <Link
                      key={feature.slug}
                      href={`/features/${feature.slug}`}
                      className={styles.mobileFeatureLink}
                    >
                      <span className={styles.mobileFeatureStat}>{feature.navStat}</span>
                      <span className={styles.mobileFeatureTitle}>{feature.navLabel}</span>
                      <span className={styles.mobileFeatureBody}>{feature.navSummary}</span>
                    </Link>
                  ))}
                </div>
                {items.map((item) => (
                  <NavLinkItem key={item.href} href={item.href} label={item.label} />
                ))}
              </div>
              {right ? <div className={styles.mobileCtas}>{right}</div> : null}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
