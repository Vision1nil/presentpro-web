"use client";

import { Briefcase, GraduationCap, Presentation, Trophy, Video } from "lucide-react";
import RadialOrbitalTimeline from "@/components/ui/radial-orbital-timeline";
import type { CSSProperties } from "react";

const timelineData = [
  {
    id: 1,
    title: "Interviews",
    date: "High Stakes",
    content:
      "Practice sharper answers for behavioral rounds, case interviews, and recorded prompts so you stop circling and get to the point faster.",
    category: "Career",
    icon: Briefcase,
    relatedIds: [2, 5],
    status: "completed" as const,
    energy: 95
  },
  {
    id: 2,
    title: "Pitches",
    date: "Client Facing",
    content:
      "Tighten pitches, demo days, and investor updates so your ideas land clearly instead of getting buried in extra words.",
    category: "Business",
    icon: Presentation,
    relatedIds: [1, 3],
    status: "in-progress" as const,
    energy: 88
  },
  {
    id: 3,
    title: "Presentations",
    date: "Academic",
    content:
      "Rehearse presentations until your structure is clearer, your transitions are tighter, and you sound deliberate instead of rambling.",
    category: "Education",
    icon: GraduationCap,
    relatedIds: [2, 4],
    status: "completed" as const,
    energy: 72
  },
  {
    id: 4,
    title: "Competitions",
    date: "Performance",
    content:
      "Train for DECA and judged rounds with cleaner talking points, tighter timing, and answers that stay focused under pressure.",
    category: "Competition",
    icon: Trophy,
    relatedIds: [3, 5],
    status: "completed" as const,
    energy: 65
  },
  {
    id: 5,
    title: "Recordings",
    date: "Async",
    content:
      "Fix recorded intros, async interviews, and scholarship videos by hearing where your thoughts drift and where your message needs structure.",
    category: "Media",
    icon: Video,
    relatedIds: [1, 4],
    status: "in-progress" as const,
    energy: 50
  }
];

export function LandingPersonas() {
  return (
    <section
      id="personas"
      className="py-8 bg-black text-white"
      aria-label="Who it's for"
      style={
        {
          "--background": "0 0% 5%",
          "--foreground": "0 0% 95%",
          "--card": "0 0% 7%",
          "--card-foreground": "0 0% 95%",
          "--muted": "0 0% 10%",
          "--muted-foreground": "0 0% 75%",
          "--border": "0 0% 16%",
          "--input": "0 0% 16%",
          "--ring": "96 49% 50%",
          "--secondary": "0 0% 10%",
          "--secondary-foreground": "0 0% 95%",
          "--accent": "0 0% 10%",
          "--accent-foreground": "0 0% 95%",
          "--destructive": "4 80% 45%",
          "--destructive-foreground": "0 0% 100%",
          "--primary": "96 49% 50%",
          "--primary-foreground": "0 0% 100%"
        } as CSSProperties
      }
    >
      <div className="pp-container">
        <div className="text-center mb-4">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#9ECA83]">
            Who it&apos;s for
          </p>
          <h2 className="mt-4 text-3xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white">
            Built for the moments
            <br className="hidden sm:block" />
            <span className="sm:hidden"> </span>
            you can’t afford to waste
          </h2>
          <p className="mt-4 text-sm sm:text-base text-white/70 max-w-2xl mx-auto">
            PresentPro helps you organize your thoughts, articulate the point faster, and stop rambling when the pressure is on.
          </p>
        </div>
      </div>

      <RadialOrbitalTimeline timelineData={timelineData} />
    </section>
  );
}
