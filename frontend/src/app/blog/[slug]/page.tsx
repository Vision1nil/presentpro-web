import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/site/BlogArticle";
import { Footer } from "@/components/site/Footer";
import { JsonLd } from "@/components/site/JsonLd";
import { Topbar } from "@/components/site/Topbar";
import { getAllBlogPosts, getBlogPostBySlug, getRelatedPosts } from "@/lib/content/blog";
import { createPageMetadata } from "@/lib/seo/metadata";
import { createArticleSchema, createBreadcrumbSchema } from "@/lib/seo/schema";

type BlogArticleRouteProps = {
  params: Promise<{
    slug: string;
  }>;
};

export function generateStaticParams() {
  return getAllBlogPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: BlogArticleRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    return {};
  }

  return createPageMetadata({
    title: post.title,
    description: post.description,
    path: `/blog/${post.slug}`,
  });
}

export default async function BlogArticlePage({ params }: BlogArticleRouteProps) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const relatedPosts = getRelatedPosts(post);

  return (
    <div className="pp-grid-bg">
      <JsonLd
        data={createBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
          { name: post.title, path: `/blog/${post.slug}` },
        ])}
      />
      <JsonLd
        data={createArticleSchema({
          headline: post.title,
          description: post.description,
          path: `/blog/${post.slug}`,
          category: post.category,
          datePublished: post.publishedAt,
          dateModified: post.publishedAt,
        })}
      />
      <Topbar />
      <BlogArticle post={post} relatedPosts={relatedPosts} />
      <Footer />
    </div>
  );
}
