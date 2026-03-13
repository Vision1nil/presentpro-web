import { Suspense } from "react";
import TranscriptPage from "@/app/app/custom-practice/transcript/page";

export default function DemoResultsPage() {
  return (
    <Suspense fallback={null}>
      <TranscriptPage />
    </Suspense>
  );
}
