import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { DemoPricingClient } from "./DemoPricingClient";
import styles from "./pricing.module.css";

export default function DemoPricingPage() {
  return (
    <div className={`pp-grid-bg ${styles.page}`}>
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
      />
      <main className="pp-container">
        <section className={styles.shell} aria-label="Demo pricing">
          <DemoPricingClient />
        </section>
      </main>
      <Footer />
    </div>
  );
}

