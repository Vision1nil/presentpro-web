import type { Metadata } from "next";
import { LandingFaq, landingFaqItems } from "@/components/landing/LandingFaq";
import { Footer } from "@/components/site/Footer";
import { JsonLd } from "@/components/site/JsonLd";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import { createPageMetadata } from "@/lib/seo/metadata";
import { createFaqSchema, createOrganizationSchema, createWebsiteSchema } from "@/lib/seo/schema";
import { LandingFeatures } from "@/components/landing/LandingFeatures";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingImprovementPlan } from "@/components/landing/LandingImprovementPlan";
import { LandingPersonas } from "@/components/landing/LandingPersonas";
import { LandingPrivacyInfinity } from "@/components/landing/LandingPrivacyInfinity";
import { LandingSignupCta } from "@/components/landing/LandingSignupCta";

const homepageMetadata = createPageMetadata({
  title: "AI Presentation Coach for Interviews, Presentations, and Demos",
  description:
    "PresentPro helps you practice interviews, presentations, and demos with AI coaching, 200+ drills, custom practice, and follow-up improvement guidance.",
  path: "/",
});

export const metadata: Metadata = {
  ...homepageMetadata,
  title: {
    absolute: "PresentPro",
  },
};

export default function LandingPage() {
  return (
    <div className="pp-grid-bg">
      <JsonLd data={createOrganizationSchema()} />
      <JsonLd data={createWebsiteSchema()} />
      <JsonLd data={createFaqSchema(landingFaqItems)} />

      <Topbar
        right={
          <ButtonLink href="/login" size="sm">
            Sign in
          </ButtonLink>
        }
      />

      <main>
        <LandingHero />
        <LandingFeatures />
        <LandingImprovementPlan />
        <LandingPersonas />
        <LandingPrivacyInfinity />
        <LandingFaq />
        <LandingSignupCta />
      </main>

      <Footer />
    </div>
  );
}
