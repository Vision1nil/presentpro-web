"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export interface Testimonial {
  type: "user" | "quote";
  quote: string;
  name?: string;
  role?: string;
}

interface TestimonialSectionProps extends React.HTMLAttributes<HTMLElement> {
  title: string;
  subheader: string;
  testimonials: Testimonial[];
}

const cardVariants = cva(
  "w-full transform-gpu border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl",
  {
    variants: {
      kind: {
        user:
          "border-[color:rgba(13,61,13,0.18)] bg-[rgba(255,255,255,0.84)] shadow-[0_12px_30px_rgba(6,17,35,0.06)]",
        quote:
          "border-none bg-transparent text-[var(--pp-text)] shadow-none hover:translate-y-0 hover:shadow-none"
      }
    },
    defaultVariants: {
      kind: "user"
    }
  }
);

const QuoteIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="48"
    height="36"
    viewBox="0 0 48 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path
      d="M14.9951 36C12.4951 36 10.2285 35.0167 8.19513 33.05C6.1618 31.0833 5.14513 28.8333 5.14513 26.3C5.14513 22.8 6.2118 19.4833 8.34513 16.35C10.4785 13.2167 13.2285 10.1 16.5951 7L21.4951 11.25C19.3618 13.1333 17.6785 14.8833 16.4451 16.5C15.2118 18.1167 14.5951 19.9833 14.5951 22.1H19.9951V36H14.9951ZM37.9951 36C35.4951 36 33.2285 35.0167 31.1951 33.05C29.1618 31.0833 28.1451 28.8333 28.1451 26.3C28.1451 22.8 29.2118 19.4833 31.3451 16.35C33.4785 13.2167 36.2285 10.1 39.5951 7L44.4951 11.25C42.3618 13.1333 40.6785 14.8833 39.4451 16.5C38.2118 18.1167 37.5951 19.9833 37.5951 22.1H42.9951V36H37.9951Z"
      fill="currentColor"
    />
  </svg>
);

type TestimonialCardProps = {
  testimonial: Testimonial;
} & VariantProps<typeof cardVariants>;

function TestimonialCard({ testimonial, kind }: TestimonialCardProps) {
  const isQuoteType = testimonial.type === "quote";

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 }
      }}
      className={cn(isQuoteType ? "h-full" : "self-center")}
    >
      <Card className={cn(cardVariants({ kind }), isQuoteType && "h-full rounded-[4px]")}>
        <CardContent
          className={cn(
            "flex h-full flex-col p-6",
            isQuoteType
              ? "min-h-[440px] items-center justify-center gap-8 px-6 py-4 text-center md:min-h-[480px]"
              : "items-start justify-center gap-5 px-6 py-8 md:px-8"
          )}
        >
          {isQuoteType ? (
            <>
              <QuoteIcon className="h-10 w-12 text-[var(--pp-text-muted)]/55" />
              <p className="max-w-[26ch] text-xl font-semibold leading-[1.6] text-[var(--pp-text)] md:text-[1.65rem]">
                {testimonial.quote}
              </p>
              <div className="mt-auto flex w-full justify-end text-right">
                <div className="grid gap-1">
                  <p className="text-base font-black text-[var(--pp-text)]">{testimonial.name}</p>
                  <p className="text-sm text-[var(--pp-text-muted)]">{testimonial.role}</p>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="max-w-[31ch] text-left text-[17px] leading-[1.58] text-[var(--pp-text)] md:text-[1.05rem]">
                &ldquo;{testimonial.quote}&rdquo;
              </p>
              <div className="flex w-full justify-end text-right pt-1">
                <div className="grid gap-1">
                  <p className="font-semibold text-[var(--pp-text)]">{testimonial.name}</p>
                  <p className="text-sm text-[var(--pp-text-muted)]">{testimonial.role}</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

const testimonials: Testimonial[] = [
  {
    type: "user",
    quote:
      "I used PresentPro for competition prep, and what stood out to me was how specific the feedback felt. It pointed out actionable steps I could take to fix weaknesses in my presentation, and the grading helped me accurately track the areas in which I was improving as I practiced.",
    name: "Pranav Tripathi",
    role: "7th at ICDC"
  },
  {
    type: "quote",
    quote:
      "PresentPro helped Eastlake DECA achieve greater than 40% qualification rate to ICDC by making competition prep more specific, practical, and accessible.",
    name: "Eastlake DECA",
    role: "470+ member chapter"
  },
  {
    type: "user",
    quote:
      "I liked that PresentPro gave specific, actionable feedback beyond delivery. It helped me notice when my ideas needed stronger support or when my response was not fully developed or even just how it could be expanded to demonstrate a higher level of understanding, which made my practice much more useful before competition.",
    name: "Niha Dinesh",
    role: "5th at ICDC"
  }
];

export const LandingTestimonials = React.forwardRef<HTMLElement, Partial<TestimonialSectionProps>>(
  ({ title, subheader, testimonials: overrideTestimonials, className, ...props }, ref) => {
    const items = overrideTestimonials ?? testimonials;
    const containerVariants = {
      hidden: { opacity: 0 },
      visible: {
        opacity: 1,
        transition: {
          staggerChildren: 0.18,
          delayChildren: 0.08
        }
      }
    };

    return (
      <section
        ref={ref}
        className={cn("relative py-20 md:py-24", className)}
        aria-label="Testimonials"
        {...props}
      >
        <div className="absolute left-0 right-0 top-0 h-px bg-[var(--pp-border)]" aria-hidden />
        <div className="pp-container">
          <div className="mx-auto mb-12 flex max-w-3xl flex-col items-center gap-4 text-center">
            <h2 className="text-3xl font-black tracking-[-0.05em] text-[var(--pp-text)] md:text-5xl">
              {title ?? "Trusted by students, professionals, and organizations"}
            </h2>
            <p className="max-w-2xl text-base leading-7 text-[var(--pp-text-muted)] md:text-lg">
              {subheader ?? "Used for roleplays, interviews, and competition prep."}
            </p>
          </div>

          <motion.div
            className="grid grid-cols-1 gap-8 lg:grid-cols-3"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            variants={containerVariants}
          >
            {items.map((testimonial, index) => (
              <div
                key={`${testimonial.name ?? "quote"}-${index}`}
                className={cn(
                  testimonial.type === "quote" ? "h-full" : "self-center",
                  testimonial.type === "quote" && "lg:order-2",
                  testimonial.type === "user" && index === 0 && "lg:order-1",
                  testimonial.type === "user" && index === 2 && "lg:order-3"
                )}
              >
                <TestimonialCard
                  testimonial={testimonial}
                  kind={testimonial.type === "quote" ? "quote" : "user"}
                />
              </div>
            ))}
          </motion.div>
        </div>
      </section>
    );
  }
);

LandingTestimonials.displayName = "LandingTestimonials";
