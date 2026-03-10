import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const landingPageSource = readSource("src/app/page.tsx");
const testimonialsSource = readSource("src/components/landing/LandingTestimonials.tsx");

test("landing page includes the testimonials section before the privacy section", () => {
  assert.match(
    landingPageSource,
    /import \{ LandingTestimonials \} from "@\/components\/landing\/LandingTestimonials";/
  );
  assert.match(
    landingPageSource,
    /<LandingWhyPresentPro \/>\s*<LandingTestimonials \/>\s*<LandingPrivacyInfinity \/>/
  );
});

test("landing testimonials use the requested header, subheader, and the three-card centered quote layout", () => {
  assert.match(testimonialsSource, /Trusted by students, professionals, and organizations/);
  assert.match(testimonialsSource, /Used for roleplays, interviews, and competition prep\./);
  assert.match(testimonialsSource, /type: "quote"/);
  assert.match(testimonialsSource, /Eastlake DECA/);
  assert.match(testimonialsSource, /470\+ member chapter/);
  assert.match(testimonialsSource, /Pranav Tripathi/);
  assert.match(testimonialsSource, /Niha Dinesh/);
  assert.doesNotMatch(testimonialsSource, /Bharat Dwivedi/);
  assert.match(testimonialsSource, /className="grid grid-cols-1 gap-8 lg:grid-cols-3"/);
  assert.match(testimonialsSource, /lg:order-2/);
  assert.match(testimonialsSource, /QuoteIcon/);
  assert.match(testimonialsSource, /cva\(/);
  assert.match(testimonialsSource, /CardContent/);
  assert.match(
    testimonialsSource,
    /absolute bottom-0 left-0 right-0 h-px bg-\[var\(--pp-border\)\]/
  );
});

test("landing testimonials keep the centered eastlake quote without in-text quotation marks", () => {
  assert.match(
    testimonialsSource,
    /min-h-\[440px\] items-center justify-center gap-8 px-6 py-4 text-center/
  );
  assert.match(
    testimonialsSource,
    /max-w-\[26ch\] text-xl font-semibold leading-\[1\.6\] text-\[var\(--pp-text\)\] md:text-\[1\.65rem\]/
  );
  assert.match(
    testimonialsSource,
    /mt-auto flex w-full justify-end text-right/
  );
  assert.match(
    testimonialsSource,
    /border-none bg-transparent text-\[var\(--pp-text\)\] shadow-none/
  );
  assert.match(
    testimonialsSource,
    /<p className="max-w-\[26ch\] text-xl font-semibold leading-\[1\.6\] text-\[var\(--pp-text\)\] md:text-\[1\.65rem\]">\s*\{testimonial\.quote\}\s*<\/p>/
  );
  assert.doesNotMatch(testimonialsSource, /AvatarImage/);
  assert.doesNotMatch(testimonialsSource, /nike\.svg/);
});

test("landing testimonial side cards center against the middle quote and render with quotation marks", () => {
  assert.match(
    testimonialsSource,
    /items-start justify-center gap-5 px-6 py-8 md:px-8/
  );
  assert.match(
    testimonialsSource,
    /max-w-\[31ch\][\s\S]*text-left[\s\S]*text-\[17px\][\s\S]*leading-\[1\.58\][\s\S]*text-\[var\(--pp-text\)\][\s\S]*md:text-\[1\.05rem\]/
  );
  assert.match(
    testimonialsSource,
    /flex w-full justify-end text-right pt-1/
  );
  assert.match(
    testimonialsSource,
    /&ldquo;\{testimonial\.quote\}&rdquo;/
  );
  assert.match(
    testimonialsSource,
    /className=\{cn\(isQuoteType \? "h-full" : "self-center"\)\}/
  );
});

test("landing testimonials render without scroll fade animations", () => {
  assert.doesNotMatch(testimonialsSource, /whileInView=/);
  assert.doesNotMatch(testimonialsSource, /initial="hidden"/);
  assert.doesNotMatch(testimonialsSource, /staggerChildren:/);
  assert.doesNotMatch(testimonialsSource, /opacity:\s*0,\s*y:\s*20/);
  assert.doesNotMatch(testimonialsSource, /from "framer-motion"/);
});
