"use client";

import { Suspense, useEffect, useState, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendImprovementChatMessage, getImprovementChat } from "@/lib/services/api";
import type {
  ImprovementMode,
  ChatMessage,
  ChatResponse,
} from "@/lib/types/improvements";
import styles from "../improvements.module.css";

const MAX_MESSAGE_CHARS = 1500;

function ChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const mode = searchParams.get("mode") as ImprovementMode | null;
  const topicId = searchParams.get("topic");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Scroll to bottom when messages change
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Initialize chat on mount
  useEffect(() => {
    if (!mode || !topicId) {
      setError("Invalid chat parameters");
      setLoading(false);
      return;
    }

    // Validate mode is a valid value
    if (mode !== "deca" && mode !== "interview") {
      setError("Invalid mode. Must be 'deca' or 'interview'.");
      setLoading(false);
      return;
    }

    const initChat = async () => {
      try {
        setError(null);
        // Call without message to get/create the chat
        const response: ChatResponse = await sendImprovementChatMessage({
          mode,
          chatType: "topic",
          topicId,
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
  }, [mode, topicId]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || sending || !mode || !topicId) return;

    const userMessage = inputValue.trim();
    if (userMessage.length > MAX_MESSAGE_CHARS) {
      setError(`Message too long. Maximum ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    setInputValue("");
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
        chatType: "topic",
        topicId,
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
      setInputValue(userMessage); // Restore the message
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleBack = () => {
    router.push("/app/improvements");
  };

  if (loading) {
    return (
      <div className={styles.chatContainer}>
        <div className={styles.chatHeader}>
          <button onClick={handleBack} className={styles.backButton} aria-label="Back">
            <BackIcon />
          </button>
          <div className={styles.chatHeaderTitle}>
            <h1 className={styles.chatTitle}>Loading...</h1>
          </div>
        </div>
        <div className={styles.chatLoadingState}>
          <div className={styles.spinner} />
          <p>Starting conversation...</p>
        </div>
      </div>
    );
  }

  if (error && !chatId) {
    return (
      <div className={styles.chatContainer}>
        <div className={styles.chatHeader}>
          <button onClick={handleBack} className={styles.backButton} aria-label="Back">
            <BackIcon />
          </button>
          <div className={styles.chatHeaderTitle}>
            <h1 className={styles.chatTitle}>Error</h1>
          </div>
        </div>
        <div className={styles.chatErrorState}>
          <p>{error}</p>
          <button onClick={handleBack} className={styles.retryButton}>
            Back to Improvements
          </button>
        </div>
      </div>
    );
  }

  const modeLabel = mode === "deca" ? "DECA" : "Interview";

  return (
    <div className={styles.chatContainer}>
      <div className={styles.chatHeader}>
        <button onClick={handleBack} className={styles.backButton} aria-label="Back">
          <BackIcon />
        </button>
        <div className={styles.chatHeaderTitle}>
          <h1 className={styles.chatTitle}>Improvement Coach</h1>
          <span className={styles.chatSubtitle}>{modeLabel} Topic Discussion</span>
        </div>
      </div>

      <div className={styles.chatMessages}>
        {messages.map((message, index) => (
          <div
            key={index}
            className={`${styles.chatBubble} ${
              message.role === "user" ? styles.chatBubbleUser : styles.chatBubbleAssistant
            }`}
          >
            <div className={styles.chatBubbleContent}>
              {message.content.split("\n").map((line, lineIndex) => (
                <p key={lineIndex} className={styles.chatBubbleLine}>
                  {line || "\u00A0"}
                </p>
              ))}
            </div>
          </div>
        ))}
        {sending && (
          <div className={`${styles.chatBubble} ${styles.chatBubbleAssistant}`}>
            <div className={styles.chatBubbleContent}>
              <span className={styles.typingIndicator}>
                <span className={styles.typingDot} />
                <span className={styles.typingDot} />
                <span className={styles.typingDot} />
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {error && chatId && (
        <div className={styles.chatError}>
          <p>{error}</p>
        </div>
      )}

      <div className={styles.chatInputArea}>
        <div className={styles.chatInputWrapper}>
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            className={styles.chatInput}
            rows={1}
            disabled={sending}
            maxLength={MAX_MESSAGE_CHARS}
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || sending}
            className={styles.sendButton}
            aria-label="Send message"
          >
            <SendIcon />
          </button>
        </div>
        <div className={styles.chatInputMeta}>
          <span className={styles.characterCount}>
            {inputValue.length}/{MAX_MESSAGE_CHARS}
          </span>
        </div>
      </div>
    </div>
  );
}

function BackIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M15.833 10H4.167M10 4.167L4.167 10 10 15.833"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M18.333 1.667L9.167 10.833M18.333 1.667l-6.25 16.666-2.916-7.5-7.5-2.916 16.666-6.25z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ImprovementChatPage() {
  return (
    <Suspense
      fallback={
        <div className={styles.chatContainer}>
          <div className={styles.chatLoadingState}>
            <div className={styles.spinner} />
            <p>Loading...</p>
          </div>
        </div>
      }
    >
      <ChatContent />
    </Suspense>
  );
}
