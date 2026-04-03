import type { Metadata } from "next";
import { Footer } from "@/components/site/Footer";
import { BlogLanding } from "@/components/site/BlogLanding";
import { JsonLd } from "@/components/site/JsonLd";
import { Topbar } from "@/components/site/Topbar";
import { getAllBlogPosts, getBlogCategories, getFeaturedBlogPost } from "@/lib/content/blog";
import { createPageMetadata } from "@/lib/seo/metadata";
import { createCollectionPageSchema, createItemListSchema } from "@/lib/seo/schema";

export const metadata: Metadata = createPageMetadata({
  title: "PresentPro Blog",
  description:
    "Explore presentation, interview, DECA, public speaking, and slide design guides from PresentPro.",
  path: "/blog",
});

export default function BlogPage() {
  const posts = getAllBlogPosts();
  const categories = getBlogCategories();
  const featuredPost = getFeaturedBlogPost();

  return (
    <div className="pp-grid-bg">
      <JsonLd
        data={createCollectionPageSchema({
          title: "PresentPro Blog",
          description:
            "Presentation, interview, DECA, and communication guides published by PresentPro.",
          path: "/blog",
        })}
      />
      <JsonLd
        data={createItemListSchema(
          posts.map((post, index) => ({
            position: index + 1,
            name: post.title,
            url: `/blog/${post.slug}`,
          })),
        )}
      />
      <Topbar />
      <BlogLanding featuredPost={featuredPost} posts={posts} categories={categories} />
      <Footer />
    </div>
  );
}

