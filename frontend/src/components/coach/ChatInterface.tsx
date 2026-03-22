"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { ChatMessage, ExpandableSentence } from "@/lib/types/coach";
import { sendCoachMessage, getCoachChatStatus, type RouteScope } from "@/lib/services/api";
import { CHAT_LIMITS } from "@/lib/types/coach";
import { normalizeAiMarkdown, normalizeInlineAiText } from "@/lib/ai/formatAiText";
import { AiRichText } from "@/components/content/AiRichText";
import { SuggestedQuestions } from "./SuggestedQuestions";
import posthog from "posthog-js";
import styles from "./ChatInterface.module.css";

const CHAT_STATUS_POLL_INTERVAL_MS = 2000;
const CHAT_STATUS_MAX_BACKOFF_MS = 16000;
const CHAT_STATUS_MAX_POLL_ATTEMPTS = 45;

interface ChatInterfaceProps {
  sessionId: string;
  initialNotes: string;
  initialMessages?: ChatMessage[];
  initialMessageCount?: number;
  initialMessageLimit?: number;
  initialLimitReached?: boolean;
  expiresAt?: string;
  onMessageSent?: (messages: ChatMessage[]) => void;
  suggestedQuestions?: string[];
  expandableSentences?: ExpandableSentence[];
  transcriptContextPending?: boolean;
  /** Render without own border/background to sit flush inside a parent card */
  embedded?: boolean;
  routeScope?: RouteScope;
}

export function ChatInterface({
  sessionId,
  initialNotes,
  initialMessages = [],
  initialMessageCount = 0,
  initialMessageLimit = CHAT_LIMITS.MAX_MESSAGES,
  initialLimitReached = false,
  expiresAt,
  onMessageSent,
  suggestedQuestions,
  expandableSentences = [],
  transcriptContextPending = false,
  embedded = false,
  routeScope = "default",
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [currentSuggestedQuestions, setCurrentSuggestedQuestions] = useState<string[]>(suggestedQuestions || []);
  const [messageCount, setMessageCount] = useState(initialMessageCount);
  const [messageLimit, setMessageLimit] = useState(initialMessageLimit);
  const [limitReached, setLimitReached] = useState(initialLimitReached || initialMessageLimit === 0);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [persistenceWarning, setPersistenceWarning] = useState(false);
  const [activeSentence, setActiveSentence] = useState<ExpandableSentence | null>(null);
  const [contextReady, setContextReady] = useState(!transcriptContextPending);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  /** Synchronous guard so two sends in the same tick (e.g. Send + Learn more) cannot both run. */
  const sendInFlightRef = useRef(false);

  // Character count tracking
  const charCount = inputValue.length;
  const isOverLimit = charCount > CHAT_LIMITS.MAX_MESSAGE_CHARS;

  const scrollToBottom = useCallback(() => {
    // Scroll within the messages container only, not the entire page
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading, scrollToBottom]);

  useEffect(() => {
    setCurrentSuggestedQuestions(suggestedQuestions || []);
  }, [suggestedQuestions]);

  useEffect(() => {
    if (!transcriptContextPending) {
      setContextReady(true);
      return;
    }

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    let pollDelayMs = CHAT_STATUS_POLL_INTERVAL_MS;

    const scheduleNextPoll = () => {
      if (cancelled) return;
      timeoutId = setTimeout(() => {
        void poll();
      }, pollDelayMs);
      pollDelayMs = Math.min(pollDelayMs * 2, CHAT_STATUS_MAX_BACKOFF_MS);
    };

    const poll = async () => {
      if (cancelled) return;
      attempts += 1;

      try {
        const status = await getCoachChatStatus(sessionId, routeScope);
        if (!cancelled && status.ready) {
          setContextReady(true);
          setError(null);
          return;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if (!cancelled && message.toLowerCase().includes("too many")) {
          setError(message || "Too many requests. Please wait before trying again.");
          return;
        }
      }

      if (!cancelled && attempts >= CHAT_STATUS_MAX_POLL_ATTEMPTS) {
        setError("Transcript context is still preparing. Please wait a moment and try again.");
        return;
      }

      scheduleNextPoll();
    };

    void poll();
    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [routeScope, sessionId, transcriptContextPending]);

  // Core message submission logic
  const submitMessage = useCallback(async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || !contextReady || limitReached) return;

    if (sendInFlightRef.current) return;
    sendInFlightRef.current = true;

    if (trimmed.length > CHAT_LIMITS.MAX_MESSAGE_CHARS) {
      sendInFlightRef.current = false;
      setError(`Message must be under ${CHAT_LIMITS.MAX_MESSAGE_CHARS} characters`);
      return;
    }

    setInputValue("");
    setError(null);
    setIsLoading(true);

    // Optimistically add user message
    const tempUserMessage: ChatMessage = {
      role: "user",
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMessage]);

    try {
      const response = await sendCoachMessage(sessionId, trimmed, routeScope);

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      if (response.suggestedQuestions && response.suggestedQuestions.length > 0) {
        setCurrentSuggestedQuestions(response.suggestedQuestions);
      } else {
        setCurrentSuggestedQuestions([]);
      }
      setMessageCount(response.messageCount);
      setMessageLimit(response.messageLimit ?? initialMessageLimit);
      setLimitReached(response.limitReached);

      // Track coach chat message sent event
      posthog.capture("coach_chat_message_sent", {
        session_id: sessionId,
        message_count: response.messageCount,
        limit_reached: response.limitReached,
        has_suggested_questions: response.suggestedQuestions && response.suggestedQuestions.length > 0,
      });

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
      posthog.captureException(err);
    } finally {
      sendInFlightRef.current = false;
      setIsLoading(false);
    }
  }, [contextReady, limitReached, routeScope, sessionId, messages, onMessageSent, initialMessageLimit]);

  // Handle "learn more" by sending a message to the chat
  // Include both the topic AND the full sentence text so the LLM knows exactly what was clicked
  const handleLearnMore = useCallback((sentence: ExpandableSentence) => {
    if (!contextReady || limitReached || sendInFlightRef.current) return;
    setActiveSentence(null);
    const learnMoreMessage = `Explain more about: "${sentence.text}"

(Topic: ${sentence.topic})`;
    void submitMessage(learnMoreMessage);
  }, [contextReady, limitReached, submitMessage]);

  // Simple inline markdown: convert *text* to <em>, **text** to <strong>, and
  // normalized formulas to inline code for the expandable note surface.
  const renderInlineMarkdown = useCallback((text: string): React.ReactNode => {
    const normalizedText = normalizeInlineAiText(text);

    // Process **bold** first, then *italic*
    const parts: React.ReactNode[] = [];
    let key = 0;

    // Regex for **bold**, `inline code`, and *italic*
    const pattern = /(\*\*(.+?)\*\*|`(.+?)`|\*(.+?)\*)/g;
    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(normalizedText)) !== null) {
      // Add text before match
      if (match.index > lastIndex) {
        parts.push(normalizedText.slice(lastIndex, match.index));
      }

      if (match[2]) {
        // **bold**
        parts.push(<strong key={key++}>{match[2]}</strong>);
      } else if (match[3]) {
        // `inline code`
        parts.push(<code key={key++}>{match[3]}</code>);
      } else if (match[4]) {
        // *italic*
        parts.push(<em key={key++}>{match[4]}</em>);
      }

      lastIndex = pattern.lastIndex;
    }

    // Add remaining text
    if (lastIndex < normalizedText.length) {
      parts.push(normalizedText.slice(lastIndex));
    }

    return parts.length > 0 ? parts : normalizedText;
  }, []);

  // Preserve model paragraph breaks and add lightweight fallback spacing
  // when the model returns one dense paragraph.
  const formatInitialFeedbackText = useCallback((text: string): string => {
    const normalized = normalizeAiMarkdown(text);
    if (!normalized) {
      return normalized;
    }

    if (/\n{2,}/.test(normalized)) {
      return normalized;
    }

    let spaced = normalized.replace(
      /\s+(One strength to (?:keep|maintain) is\b|To improve\b|Next,\b|Finally,\b|Quick reframe\b|Try this reframe\b)/gi,
      "\n\n$1"
    );

    if (!/\n{2,}/.test(spaced)) {
      const sentences = spaced
        .split(/(?<=[.!?])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);

      if (sentences.length >= 4) {
        const chunks: string[] = [];
        for (let i = 0; i < sentences.length; i += 2) {
          chunks.push(sentences.slice(i, i + 2).join(" "));
        }
        spaced = chunks.join("\n\n");
      }
    }

    return spaced;
  }, []);

  // Render feedback with clickable expandable sentences
  const renderFeedbackWithExpandables = useCallback(() => {
    const formattedInitialNotes = formatInitialFeedbackText(initialNotes);

    if (expandableSentences.length === 0) {
      return <AiRichText content={formattedInitialNotes} />;
    }

    const normalizedFeedbackText = formattedInitialNotes.toLowerCase();
    let cursor = 0;
    const parts: React.ReactNode[] = [];
    let keyIndex = 0;

    for (const sentence of expandableSentences) {
      const lowerSentence = sentence.text.toLowerCase().trim();
      if (!lowerSentence) {
        continue;
      }
      const index = normalizedFeedbackText.indexOf(lowerSentence, cursor);

      if (index !== -1) {
        // Add text before the sentence (with inline markdown)
        if (index > cursor) {
          parts.push(
            <span key={keyIndex++}>{renderInlineMarkdown(formattedInitialNotes.slice(cursor, index))}</span>
          );
        }

        // Add the expandable sentence (with inline markdown)
        const originalText = formattedInitialNotes.slice(index, index + sentence.text.length);
        parts.push(
          <span
            key={keyIndex++}
            className={styles.expandable}
            onClick={(e) => {
              e.stopPropagation();
              setActiveSentence(activeSentence?.text === sentence.text ? null : sentence);
            }}
          >
            {renderInlineMarkdown(originalText)}
            {activeSentence?.text === sentence.text && (
              <span className={styles.tooltip}>
                <button
                  type="button"
                  className={styles.learnMoreBtn}
                  disabled={isLoading || limitReached || !contextReady}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLearnMore(sentence);
                  }}
                >
                  Learn more →
                </button>
              </span>
            )}
          </span>
        );

        cursor = index + sentence.text.length;
      }
    }

    // Add any remaining text (with inline markdown)
    if (cursor < formattedInitialNotes.length) {
      parts.push(<span key={keyIndex++}>{renderInlineMarkdown(formattedInitialNotes.slice(cursor))}</span>);
    }

    return (
      <div className={styles.initialFeedbackText} onClick={() => setActiveSentence(null)}>
        {parts}
      </div>
    );
  }, [initialNotes, expandableSentences, activeSentence, contextReady, handleLearnMore, isLoading, limitReached, renderInlineMarkdown, formatInitialFeedbackText]);

  const handleSubmit = async (e?: React.FormEvent, messageText?: string) => {
    if (e) e.preventDefault();
    const textToSend = messageText || inputValue.trim();
    if (!textToSend || isLoading || limitReached || isOverLimit || !contextReady) return;
    await submitMessage(textToSend);
  };

  const handleSelectQuestion = (question: string) => {
    handleSubmit(undefined, question);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const daysUntilExpiry = expiresAt
    ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div className={`${styles.container} ${embedded ? styles.embedded : ''}`}>
      <div className={styles.messagesContainer} ref={messagesContainerRef}>
        {/* Initial coach notes as first message with expandable sentences */}
        <div className={styles.message} data-role="assistant">
          <div className={styles.coachLabel}>PresentPro Coach</div>
          <div className={styles.messageContent}>
            {renderFeedbackWithExpandables()}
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
                <AiRichText content={message.content} />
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
        {!contextReady && (
          <div className={styles.warning}>
            Preparing transcript context. Chat unlocks automatically when ready.
          </div>
        )}
        {persistenceWarning && (
          <div className={styles.warning}>
            Messages may not be saved. Refresh may lose recent messages.
          </div>
        )}

        {currentSuggestedQuestions.length > 0 && (
          <SuggestedQuestions
            questions={currentSuggestedQuestions}
            onSelectQuestion={handleSelectQuestion}
            disabled={isLoading || limitReached || !contextReady}
          />
        )}

        <form onSubmit={handleSubmit} className={styles.inputForm}>
          <div className={styles.inputWrapper}>
            <textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={!contextReady ? "Preparing transcript context..." : (limitReached ? "Conversation limit reached" : "Type a follow-up question...")}
              disabled={limitReached || !contextReady}
              className={`${styles.input} ${styles.inputTextarea} ${isOverLimit ? styles.inputError : ""}`}
              rows={2}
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
            disabled={!inputValue.trim() || isLoading || limitReached || isOverLimit || !contextReady}
            className={styles.sendButton}
          >
            Send
          </button>
        </form>

        <div className={styles.meta}>
          <span className={styles.messageCount}>
            {messageCount}/{messageLimit} messages
          </span>
          {daysUntilExpiry !== null && (
            <span>Expires in {daysUntilExpiry} days</span>
          )}
        </div>
      </div>
    </div>
  );
}
