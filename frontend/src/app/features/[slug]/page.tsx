import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/site/Footer";
import { FeaturePage } from "@/components/site/FeaturePage";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import {
  featurePageList,
  featurePageSlugs,
  getFeaturePageBySlug,
} from "@/lib/content/featurePages";
import { createPageMetadata } from "@/lib/seo/metadata";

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

  const siblingPages = featurePageList
    .filter((page) => page.slug !== feature.slug)
    .map((page) => ({
      slug: page.slug,
      navLabel: page.navLabel,
      description: page.description,
    }));

  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />
      <FeaturePage content={feature} siblingPages={siblingPages} />
      <Footer />
    </div>
  );
}
