import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { DemoSessionClient } from "./DemoSessionClient";
import { noIndexMetadata } from "@/lib/seo/metadata";
import styles from "./session.module.css";

export const metadata = noIndexMetadata;

export default function DemoSessionPage() {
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
        <section aria-label="Demo session">
          <DemoSessionClient />
        </section>
      </main>
      <Footer />
    </div>
  );
}
