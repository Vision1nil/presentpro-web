import test from "node:test";
import assert from "node:assert/strict";
import { getAllBlogPosts, getBlogCategories } from "@/lib/content/blog";

test("blog content generator exposes 100 unique static posts", () => {
  const posts = getAllBlogPosts();
  const uniqueSlugs = new Set(posts.map((post) => post.slug));

  assert.equal(posts.length, 100);
  assert.equal(uniqueSlugs.size, 100);
});

test("blog categories aggregate post counts correctly", () => {
  const posts = getAllBlogPosts();
  const categories = getBlogCategories();
  const totalFromCategories = categories.reduce((sum, category) => sum + category.count, 0);

  assert.equal(totalFromCategories, posts.length);
  assert.ok(categories.length >= 10);
});
