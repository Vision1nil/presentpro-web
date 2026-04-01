import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LandingFaq, landingFaqItems } from "@/components/landing/LandingFaq";
import { Footer } from "@/components/site/Footer";
import { JsonLd } from "@/components/site/JsonLd";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import { createPageMetadata } from "@/lib/seo/metadata";
import { createFaqSchema, createOrganizationSchema, createWebsiteSchema } from "@/lib/seo/schema";
import { LandingFeatures } from "@/components/landing/LandingFeatures";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingPrivacyInfinity } from "@/components/landing/LandingPrivacyInfinity";
import { LandingSignupCta } from "@/components/landing/LandingSignupCta";
import { LandingTestimonials } from "@/components/landing/LandingTestimonials";
import { LandingWhyPresentPro } from "@/components/landing/LandingWhyPresentPro";

const homepageMetadata = createPageMetadata({
  title: "AI Presentation Coach for Interviews, DECA Roleplays, and Presentations",
  description:
    "PresentPro helps you practice for interviews, DECA roleplays, and presentations with AI coaching, 300+ drills, custom practice, and follow-up improvement guidance.",
  path: "/",
});

export const metadata: Metadata = {
  ...homepageMetadata,
  title: {
    absolute: "PresentPro",
  },
};

function firstSearchParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function getCanonicalLocalOrigin(hostHeader: string | null, protoHeader: string | null): string | null {
  if (!hostHeader) return null;
  const protocol = protoHeader === "https" ? "https" : "http";

  if (hostHeader === "127.0.0.1" || hostHeader.startsWith("127.0.0.1:")) {
    const [, port = ""] = hostHeader.split(":");
    return `${protocol}://localhost${port ? `:${port}` : ""}`;
  }

  return null;
}

export default async function LandingPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const code = firstSearchParam(resolvedSearchParams.code);
  const error = firstSearchParam(resolvedSearchParams.error);
  const flow = firstSearchParam(resolvedSearchParams.flow);
  const returnTo = firstSearchParam(resolvedSearchParams.returnTo);
  const next = firstSearchParam(resolvedSearchParams.next);
  const state = firstSearchParam(resolvedSearchParams.state);
  const looksLikeOAuthCallback = Boolean(flow || returnTo || next || state);

  if (code && !looksLikeOAuthCallback) {
    redirect("/reset-password");
  }

  if (error || (code && looksLikeOAuthCallback)) {
    const headerStore = await headers();
    const hostHeader = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
    const protoHeader = headerStore.get("x-forwarded-proto");
    const targetOrigin = getCanonicalLocalOrigin(hostHeader, protoHeader);
    const target = new URL("/auth/callback", targetOrigin ?? "http://localhost");

    for (const [key, value] of Object.entries(resolvedSearchParams)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          target.searchParams.append(key, item);
        }
      } else if (typeof value === "string") {
        target.searchParams.set(key, value);
      }
    }

    redirect(target.toString());
  }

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
        <LandingWhyPresentPro />
        <LandingTestimonials />
        <LandingPrivacyInfinity />
        <LandingFaq />
        <LandingSignupCta />
      </main>

      <Footer />
    </div>
  );
}
