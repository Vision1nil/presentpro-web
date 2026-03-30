import Link from "next/link";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { featurePageList } from "@/lib/content/featurePages";
import styles from "./Topbar.module.css";

type NavItem = {
  href: string;
  label: string;
};

const defaultLinks: NavItem[] = [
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
            <details className={styles.dropdown}>
              <summary className={styles.dropdownButton}>
                <span>Features</span>
                <ChevronDown className={styles.dropdownChevron} aria-hidden="true" size={16} />
              </summary>
              <div className={styles.dropdownPanel}>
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
            </details>
            {items.map((item) => (
              <NavLinkItem key={item.href} href={item.href} label={item.label} />
            ))}
            {right}
          </nav>

          <details className={styles.mobile}>
            <summary className={styles.mobileButton} aria-label="Open menu">
              Menu
            </summary>
            <div className={styles.mobilePanel} role="menu">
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
          </details>
        </div>
      </div>
    </header>
  );
}
