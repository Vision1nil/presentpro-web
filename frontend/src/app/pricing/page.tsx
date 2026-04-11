import { Suspense } from "react";
import { JsonLd } from "@/components/site/JsonLd";
import { createPageMetadata } from "@/lib/seo/metadata";
import { createBreadcrumbSchema, createCollectionPageSchema } from "@/lib/seo/schema";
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
      <JsonLd
        data={createBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Pricing", path: "/pricing" },
        ])}
      />
      <JsonLd
        data={createCollectionPageSchema({
          title: "Pricing for Presentation and Interview Practice",
          description:
            "Compare PresentPro pricing for speaking practice, structured drills, custom scenarios, and coach-guided improvement.",
          path: "/pricing",
        })}
      />
      <PricingPageClient />
    </Suspense>
  );
}
