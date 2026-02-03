"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import type { ChatMessage } from "@/lib/types/coach";
import { sendCoachMessage } from "@/lib/services/api";
import { CHAT_LIMITS } from "@/lib/types/coach";
import { SuggestedQuestions } from "./SuggestedQuestions";
import styles from "./ChatInterface.module.css";

interface ChatInterfaceProps {
  sessionId: string;
  initialNotes: string;
  initialMessages?: ChatMessage[];
  initialMessageCount?: number;
  initialLimitReached?: boolean;
  expiresAt?: string;
  onMessageSent?: (messages: ChatMessage[]) => void;
  suggestedQuestions?: string[];
}

// Helper function to trigger "learn more" from external components
export const handleLearnMore = (
  chatRef: { handleSubmit: (text: string) => void },
  topic: string
) => {
  chatRef.handleSubmit(`Tell me more about: ${topic}`);
};

export function ChatInterface({
  sessionId,
  initialNotes,
  initialMessages = [],
  initialMessageCount = 0,
  initialLimitReached = false,
  expiresAt,
  onMessageSent,
  suggestedQuestions,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [messageCount, setMessageCount] = useState(initialMessageCount);
  const [limitReached, setLimitReached] = useState(initialLimitReached);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [persistenceWarning, setPersistenceWarning] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(
    suggestedQuestions && suggestedQuestions.length > 0
  );
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Character count tracking
  const charCount = inputValue.length;
  const isOverLimit = charCount > CHAT_LIMITS.MAX_MESSAGE_CHARS;

  const scrollToBottom = () => {
    // Scroll within the messages container only, not the entire page
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e?: React.FormEvent, messageText?: string) => {
    if (e) e.preventDefault();
    const textToSend = messageText || inputValue.trim();
    if (!textToSend || isLoading || limitReached || isOverLimit) return;

    if (textToSend.length > CHAT_LIMITS.MAX_MESSAGE_CHARS) {
      setError(`Message must be under ${CHAT_LIMITS.MAX_MESSAGE_CHARS} characters`);
      return;
    }

    setInputValue("");
    setError(null);
    setIsLoading(true);
    setShowSuggestions(false);

    // Optimistically add user message
    const tempUserMessage: ChatMessage = {
      role: "user",
      content: textToSend,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMessage]);

    try {
      const response = await sendCoachMessage(sessionId, textToSend);

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setMessageCount(response.messageCount);
      setLimitReached(response.limitReached);

      // Show warning if message wasn't persisted to database
      if (response.persistenceError) {
        setPersistenceWarning(true);
      }

      if (onMessageSent) {
        onMessageSent([...messages, tempUserMessage, assistantMessage]);
      }
    } catch (err) {
      // Remove optimistic message on error
      setMessages((prev) => prev.slice(0, -1));
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectQuestion = (question: string) => {
    handleSubmit(undefined, question);
  };

  const daysUntilExpiry = expiresAt
    ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div className={styles.container}>
      <div className={styles.messagesContainer} ref={messagesContainerRef}>
        {/* Initial coach notes as first message */}
        <div className={styles.message} data-role="assistant">
          <div className={styles.coachLabel}>PresentPro Coach</div>
          <div className={styles.messageContent}>
            <ReactMarkdown>{initialNotes}</ReactMarkdown>
          </div>
        </div>

        {/* Chat messages */}
        {messages.map((message, index) => (
          <div key={index} className={styles.message} data-role={message.role}>
            {message.role === "assistant" && (
              <div className={styles.coachLabel}>
                <span className={styles.coachLabelDot} />
                PresentPro Coach
              </div>
            )}
            <div className={styles.messageContent}>
              {message.role === "assistant" ? (
                <ReactMarkdown>{message.content}</ReactMarkdown>
              ) : (
                <p>{message.content}</p>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className={styles.message} data-role="assistant">
            <div className={styles.coachLabel}>
              <span className={styles.coachLabelDot} />
              PresentPro Coach
            </div>
            <div className={styles.messageContent}>
              <div className={styles.typing}>
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={styles.inputArea}>
        {error && <div className={styles.error}>{error}</div>}
        {persistenceWarning && (
          <div className={styles.warning}>
            Messages may not be saved. Refresh may lose recent messages.
          </div>
        )}

        {showSuggestions && suggestedQuestions && (
          <SuggestedQuestions
            questions={suggestedQuestions}
            onSelectQuestion={handleSelectQuestion}
            disabled={isLoading || limitReached}
          />
        )}

        <form onSubmit={handleSubmit} className={styles.inputForm}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={limitReached ? "Conversation limit reached" : "Type a follow-up question..."}
              disabled={isLoading || limitReached}
              className={`${styles.input} ${isOverLimit ? styles.inputError : ""}`}
            />
            {charCount > 0 && (
              <div className={styles.inputFooter}>
                <span
                  className={`${styles.charCount} ${isOverLimit ? styles.charCountError : ""}`}
                >
                  {charCount}/{CHAT_LIMITS.MAX_MESSAGE_CHARS}
                </span>
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={!inputValue.trim() || isLoading || limitReached || isOverLimit}
            className={styles.sendButton}
          >
            Send
          </button>
        </form>

        <div className={styles.meta}>
          <span className={styles.messageCount}>
            {messageCount}/{CHAT_LIMITS.MAX_MESSAGES} messages
          </span>
          {daysUntilExpiry !== null && (
            <span>Expires in {daysUntilExpiry} days</span>
          )}
        </div>
      </div>
    </div>
  );
}
