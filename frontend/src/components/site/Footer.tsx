import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import styles from "./Footer.module.css";

interface FooterProps {
  className?: string;
}

export function Footer({ className }: FooterProps) {
  const year = new Date().getFullYear();
  return (
    <footer className={cn(styles.footer, className)}>
      <div className="pp-container">
        <div className={styles.inner}>
          <div className={styles.brand} aria-label="PresentPro">
            <Image
              src="/logo.webp"
              alt=""
              width={40}
              height={40}
              className={styles.logoImage}
            />
            <span className={styles.brandName}>PresentPro</span>
          </div>

          <p className={styles.description}>
            Practice that helps you build confident speaking habits on your terms.
          </p>

          <div className={styles.links} aria-label="Footer links">
            <Link className={styles.link} href="/blog">
              Blog
            </Link>
            <Link className={styles.link} href="/terms">
              Terms
            </Link>
            <Link className={styles.link} href="/privacy">
              Privacy
            </Link>
            <Link className={styles.link} href="/pricing">
              Pricing
            </Link>
            <Link className={styles.link} href="/contact">
              Contact
            </Link>
            <Link className={styles.link} href="/login" prefetch={false}>
              Sign in
            </Link>
          </div>

          <div className={styles.small}>© {year} PresentPro.</div>
        </div>

        <div className={styles.bgWord} aria-hidden>
          PRESENTPRO
        </div>
        <div className={styles.bottomLine} aria-hidden />
        <div className={styles.bottomGlow} aria-hidden />
      </div>
    </footer>
  );
}
