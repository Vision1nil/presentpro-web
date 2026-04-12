import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/site/Footer";
import { FeaturePage } from "@/components/site/FeaturePage";
import { JsonLd } from "@/components/site/JsonLd";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import {
  featurePageSlugs,
  getFeaturePageBySlug,
} from "@/lib/content/featurePages";
import { createPageMetadata } from "@/lib/seo/metadata";
import { createBreadcrumbSchema, createCollectionPageSchema } from "@/lib/seo/schema";

type FeaturePageRouteProps = {
  params: Promise<{
    slug: string;
  }>;
};

export function generateStaticParams() {
  return featurePageSlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: FeaturePageRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const feature = getFeaturePageBySlug(slug);

  if (!feature) {
    return {};
  }

  return createPageMetadata({
    title: feature.metadataTitle,
    description: feature.metadataDescription,
    path: `/features/${feature.slug}`,
  });
}

export default async function FeatureDetailPage({
  params,
}: FeaturePageRouteProps) {
  const { slug } = await params;
  const feature = getFeaturePageBySlug(slug);

  if (!feature) {
    notFound();
  }

  return (
    <div className="pp-grid-bg">
      <JsonLd
        data={createBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Features", path: "/features" },
          { name: feature.metadataTitle, path: `/features/${feature.slug}` },
        ])}
      />
      <JsonLd
        data={createCollectionPageSchema({
          title: feature.metadataTitle,
          description: feature.metadataDescription,
          path: `/features/${feature.slug}`,
        })}
      />
      <Topbar
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />
      <FeaturePage content={feature} />
      <Footer />
    </div>
  );
}
