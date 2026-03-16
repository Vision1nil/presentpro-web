import { Suspense } from "react";
import { createPageMetadata } from "@/lib/seo/metadata";
import PricingPageClient from "./PricingPageClient";

export const metadata = createPageMetadata({
  title: "Pricing for Presentation and Interview Practice",
  description:
    "Compare PresentPro pricing for speaking practice, structured drills, custom scenarios, and coach-guided improvement.",
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <Suspense fallback={null}>
      <PricingPageClient />
    </Suspense>
  );
}
