import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { DemoPricingClient } from "./DemoPricingClient";
import { noIndexMetadata } from "@/lib/seo/metadata";
import styles from "./pricing.module.css";

export const metadata = noIndexMetadata;

export default function DemoPricingPage() {
  return (
    <div className={styles.page}>
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
      />
      <main className={`pp-container ${styles.content}`}>
        <section aria-label="Demo pricing">
          <DemoPricingClient />
        </section>
      </main>
      <Footer />
    </div>
  );
}
