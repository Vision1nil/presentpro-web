import { Suspense } from "react";
import TranscriptPage from "@/app/app/custom-practice/transcript/page";
import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import { noIndexMetadata } from "@/lib/seo/metadata";
import styles from "./resultsPage.module.css";

export const metadata = noIndexMetadata;

export default function DemoResultsPage() {
  return (
    <div className={styles.page}>
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
        right={
          <ButtonLink href="/logout" size="sm" prefetch={false}>
            Sign out
          </ButtonLink>
        }
      />
      <main className={`pp-container ${styles.content}`}>
        <section aria-label="Demo results">
          <Suspense fallback={null}>
            <TranscriptPage />
          </Suspense>
        </section>
      </main>
      <Footer />
    </div>
  );
}
