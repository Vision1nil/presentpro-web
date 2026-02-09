import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import { LandingFeatures } from "@/components/landing/LandingFeatures";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingImprovementPlan } from "@/components/landing/LandingImprovementPlan";
import { LandingPersonas } from "@/components/landing/LandingPersonas";
import { LandingPrivacyInfinity } from "@/components/landing/LandingPrivacyInfinity";
import { LandingSignupCta } from "@/components/landing/LandingSignupCta";

export default function LandingPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar
        links={[
          { href: "#features", label: "Features" },
          { href: "#personas", label: "Built for" },
          { href: "/pricing", label: "Pricing" }
        ]}
        right={
          <ButtonLink href="/pricing" size="sm">
            Sign up
          </ButtonLink>
        }
      />

      <main>
        <LandingHero />
        <LandingFeatures />
        <LandingImprovementPlan />
        <LandingPersonas />
        <LandingPrivacyInfinity />
        <LandingSignupCta />
      </main>

      <Footer />
    </div>
  );
}
