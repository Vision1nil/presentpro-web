"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendImprovementChatMessage, getImprovementChat } from "@/lib/services/api";
import type {
  ImprovementMode,
  ChatMessage,
  ChatResponse,
} from "@/lib/types/improvements";
import { ChatInterface, ChatInterfaceFallback } from "../ChatInterface";

function PlanChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const mode = searchParams.get("mode") as ImprovementMode | null;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize chat on mount
  useEffect(() => {
    if (!mode) {
      setError("Invalid mode parameter");
      setLoading(false);
      return;
    }

    if (mode !== "deca" && mode !== "interview") {
      setError("Invalid mode. Must be 'deca' or 'interview'.");
      setLoading(false);
      return;
    }

    const initChat = async () => {
      try {
        setError(null);
        // Call without message to get/create the plan chat
        const response: ChatResponse = await sendImprovementChatMessage({
          mode,
          chatType: "plan",
        });

        setChatId(response.chatId);

        // If it's an existing chat, fetch the full conversation
        if (!response.isNewChat) {
          const fullChat = await getImprovementChat(response.chatId);
          setMessages(fullChat.messages);
        } else {
          // For new chat, add the initial assistant response
          setMessages([
            {
              role: "assistant",
              content: response.reply,
              created_at: new Date().toISOString(),
            },
          ]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to initialize chat");
      } finally {
        setLoading(false);
      }
    };

    initChat();
  }, [mode]);

  const handleSendMessage = useCallback(async (userMessage: string) => {
    if (!mode) return;

    setError(null);
    setSending(true);

    // Optimistically add user message
    const userMsg: ChatMessage = {
      role: "user",
      content: userMessage,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const response = await sendImprovementChatMessage({
        mode,
        chatType: "plan",
        message: userMessage,
      });

      // Add assistant response
      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setChatId(response.chatId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
      // Remove optimistic user message on error
      setMessages((prev) => prev.slice(0, -1));
      throw err; // Re-throw so ChatInterface can restore the input
    } finally {
      setSending(false);
    }
  }, [mode]);

  const handleBack = useCallback(() => {
    router.push("/app/improvements");
  }, [router]);

  const modeLabel = mode === "deca" ? "DECA" : "Interview";

  return (
    <ChatInterface
      title="Improvement Plan"
      subtitle={`${modeLabel} Practice Strategy`}
      messages={messages}
      onSendMessage={handleSendMessage}
      loading={loading}
      sending={sending}
      error={error}
      onBack={handleBack}
      placeholder="Ask about your improvement plan..."
      loadingText="Creating your improvement plan..."
      chatInitialized={chatId !== null}
    />
  );
}

export default function ImprovementPlanPage() {
  return (
    <Suspense fallback={<ChatInterfaceFallback />}>
      <PlanChatContent />
    </Suspense>
  );
}
