import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { DemoSessionClient } from "./DemoSessionClient";
import styles from "./session.module.css";

export default function DemoSessionPage() {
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
        <section className={styles.shell} aria-label="Demo session">
          <DemoSessionClient />
        </section>
      </main>
      <Footer />
    </div>
  );
}

