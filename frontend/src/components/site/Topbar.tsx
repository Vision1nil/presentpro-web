import Link from "next/link";
import Image from "next/image";
import styles from "./Topbar.module.css";

type NavItem = {
  href: string;
  label: string;
};

const defaultLinks: NavItem[] = [
  { href: "/terms", label: "Terms" },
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
