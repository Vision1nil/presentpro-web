"use client";

import ReactMarkdown from "react-markdown";
import { normalizeAiMarkdown } from "@/lib/ai/formatAiText";

interface AiRichTextProps {
  content: string;
  className?: string;
}

export function AiRichText({ content, className }: AiRichTextProps) {
  return (
    <div className={className}>
      <ReactMarkdown>{normalizeAiMarkdown(content)}</ReactMarkdown>
    </div>
  );
}
