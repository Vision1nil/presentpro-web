import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import styles from "../legal.module.css";

export default function TermsPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />
      <main className="pp-container">
        <div className={styles.wrap}>
          <h1 className={styles.title}>Terms and Privacy Policy</h1>
          <p className={styles.subtitle}>
            By creating an account or using PresentPro, you agree to these terms and privacy practices.
          </p>

          <div className={styles.card}>
            <h2 className={styles.h3}>Subscriptions and billing</h2>
            <p className={styles.p}>
              Paid plans renew automatically based on the billing period you select.
              You can manage or cancel your subscription from billing settings at any
              time. Lifetime access is a one-time purchase and does not auto-renew.
            </p>
          </div>

          <div className={styles.card}>
            <h2 className={styles.h3}>Usage limits and access</h2>
            <p className={styles.p}>
              Plans include monthly limits on usage (for example minutes, sessions, and
              coach interactions). Feature access and limits depend on your current
              plan. Some features may be restricted to premium plans.
            </p>
          </div>

          <div className={styles.card}>
            <h2 className={styles.h3}>Accounts and acceptable use</h2>
            <p className={styles.p}>
              You are responsible for activity on your account and for keeping your
              login credentials secure. You may not abuse, reverse engineer, or attempt
              to disrupt the platform. We may suspend accounts involved in abuse or
              fraud.
            </p>
          </div>

          <div className={styles.card}>
            <h2 className={styles.h3}>Service changes and liability</h2>
            <p className={styles.p}>
              We may update features, pricing, and limits over time. The service is
              provided as-is to the extent permitted by law. PresentPro is not liable
              for indirect, incidental, or consequential damages.
            </p>
          </div>

          <div className={styles.card}>
            <h2 className={styles.h3}>Privacy, recordings, and analytics</h2>
            <p className={styles.p}>
              PresentPro is designed to be privacy-first. Real-time coaching signals are processed on-device.
              If you enable session recording, uploaded practice videos are retained for up to 7 days and then
              deleted. By signing up, you consent to product analytics via PostHog so we can understand product
              usage, reliability, and feature performance. PostHog analytics is enabled by default and can be
              disabled anytime from the profile page. We do not use PostHog analytics to store your full session
              video files.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
