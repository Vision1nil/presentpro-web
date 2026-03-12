"use client";

import { Suspense, useEffect, useState, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AiRichText } from "@/components/content/AiRichText";
import { sendImprovementChatMessage } from "@/lib/services/api";
import type {
  ImprovementMode,
  ChatMessage,
  ChatResponse,
} from "@/lib/types/improvements";
import styles from "./plan.module.css";

const MAX_MESSAGE_CHARS = 3000;

function PlanChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const mode = searchParams.get("mode") as ImprovementMode | null;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [creatingNewPlan, setCreatingNewPlan] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestionPrompts, setSuggestionPrompts] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const getDefaultSuggestionPrompts = useCallback((currentMode: ImprovementMode): string[] => {
    return currentMode === "deca"
      ? [
          "What should I practice first before my next DECA round?",
          "Turn this plan into a 7-day DECA practice schedule.",
        ]
      : [
          "What should I practice first before my next interview?",
          "Turn this plan into a 7-day interview practice schedule.",
        ];
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const applyChatResponse = useCallback(
    (response: ChatResponse, currentMode: ImprovementMode) => {
      setChatId(response.chatId);
      setSuggestionPrompts(response.suggestions ?? getDefaultSuggestionPrompts(currentMode));

      if (!response.isNewChat && response.messages) {
        setMessages(response.messages);
        return;
      }

      setMessages([
        {
          role: "assistant",
          content: response.reply,
          created_at: new Date().toISOString(),
        },
      ]);
    },
    [getDefaultSuggestionPrompts],
  );

  // Initialize chat on mount
  useEffect(() => {
    if (!mode) {
      setError("Invalid mode parameter");
      setInitializing(false);
      return;
    }

    if (mode !== "deca" && mode !== "interview") {
      setError("Invalid mode. Must be 'deca' or 'interview'.");
      setInitializing(false);
      return;
    }

    const initChat = async () => {
      try {
        setInitializing(true);
        setError(null);
        setLocalError(null);
        setMessages([]);
        setChatId(null);
        setSuggestionPrompts([]);
        const response: ChatResponse = await sendImprovementChatMessage({
          mode,
          chatType: "plan",
        });
        applyChatResponse(response, mode);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to initialize chat");
      } finally {
        setInitializing(false);
      }
    };

    initChat();
  }, [applyChatResponse, mode]);

  const handleSendMessage = useCallback(async (userMessage: string) => {
    if (!mode || sending || creatingNewPlan) return;
    const trimmed = userMessage.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      setLocalError(`Message too long. Maximum ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    setError(null);
    setLocalError(null);
    setSending(true);
    setInputValue("");

    const userMsg: ChatMessage = {
      role: "user",
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const response = await sendImprovementChatMessage({
        mode,
        chatType: "plan",
        message: trimmed,
      });
      setSuggestionPrompts(response.suggestions ?? getDefaultSuggestionPrompts(mode));

      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setChatId(response.chatId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
      setMessages((prev) => prev.slice(0, -1));
      setInputValue(trimmed);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }, [creatingNewPlan, getDefaultSuggestionPrompts, mode, sending]);

  const handleBack = useCallback(() => {
    router.push("/app/improvements");
  }, [router]);

  const handleCreateNewPlan = useCallback(async () => {
    if (!mode || creatingNewPlan || sending) return;
    setCreatingNewPlan(true);
    setError(null);
    setLocalError(null);

    try {
      const response: ChatResponse = await sendImprovementChatMessage({
        mode,
        chatType: "plan",
        createNew: true,
      });
      applyChatResponse(response, mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create a new plan");
    } finally {
      setCreatingNewPlan(false);
    }
  }, [applyChatResponse, creatingNewPlan, mode, sending]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage(inputValue);
    }
  };

  const modeLabel = mode === "deca" ? "DECA" : "Interview";
  const displayError = localError || error;
  const chatInitialized = chatId !== null;

  if (initializing) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingState}>
          <div className={styles.spinner} />
          <p>Loading your improvement plan...</p>
        </div>
      </div>
    );
  }

  if (error && !chatInitialized) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={handleBack} className={styles.backLink}>
            Back to Improvements
          </button>
        </div>
      </div>
    );
  }

  // Separate the first assistant message (the plan) from follow-up conversation
  const planMessage = messages.length > 0 && messages[0].role === "assistant" ? messages[0] : null;
  const conversationMessages = planMessage ? messages.slice(1) : messages;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={handleBack} className={styles.backButton} aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M15.833 10H4.167M10 4.167L4.167 10 10 15.833" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className={styles.headerText}>
          <h1 className={styles.title}>{modeLabel} Improvement Plan</h1>
          <span className={styles.subtitle}>Personalized practice strategy based on your sessions</span>
        </div>
        <button
          onClick={handleCreateNewPlan}
          className={styles.newPlanButton}
          disabled={creatingNewPlan || sending}
        >
          {creatingNewPlan && <span className={styles.buttonSpinner} aria-hidden="true" />}
          <span>{creatingNewPlan ? "Writing New Plan..." : "Create New Plan"}</span>
        </button>
      </div>

      {creatingNewPlan && (
        <div className={styles.topLoadingState} aria-live="polite">
          <div className={styles.topLoadingBar} />
          <div className={styles.topLoadingContent}>
            <span className={styles.topLoadingLabel}>Generating a new plan</span>
            <span className={styles.topLoadingText}>
              Reworking the structure and recommendations now.
            </span>
          </div>
        </div>
      )}

      {/* Plan Content */}
      <div className={styles.content}>
        {(planMessage || creatingNewPlan) && (
          <div
            className={`${styles.planDocument} ${
              creatingNewPlan ? styles.planDocumentGenerating : ""
            }`}
          >
            {creatingNewPlan && (
              <div className={styles.planGenerationStatus}>
                <div className={styles.planGenerationAvatar}>AI</div>
                <div className={styles.planGenerationCopy}>
                  <p className={styles.planGenerationTitle}>Writing a fresh version of your plan</p>
                  <span className={styles.planGenerationSubtitle}>
                    Keeping this page in place while the next draft is generated.
                  </span>
                </div>
                <span className={styles.typingIndicator} aria-hidden="true">
                  <span className={styles.typingDot} />
                  <span className={styles.typingDot} />
                  <span className={styles.typingDot} />
                </span>
              </div>
            )}
            {planMessage ? (
              <div className={styles.planMarkdown}>
                <AiRichText content={planMessage.content} />
              </div>
            ) : (
              <div className={styles.planGenerationPlaceholder} />
            )}
          </div>
        )}

        {creatingNewPlan && (
          <div className={styles.inlineStatusCard}>
            <div className={`${styles.message} ${styles.messageAssistant}`}>
              <div className={styles.messageContent}>
                <div className={styles.statusMessage}>
                  <span className={styles.statusLabel}>Assistant</span>
                  <span className={styles.statusText}>
                    Drafting a new plan based on the same session insights.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Follow-up conversation */}
        {conversationMessages.length > 0 && (
          <div className={styles.conversation}>
            <div className={styles.conversationDivider}>
              <span>Follow-up conversation</span>
            </div>
            {conversationMessages.map((message, index) => (
              <div
                key={index}
                className={`${styles.message} ${
                  message.role === "user" ? styles.messageUser : styles.messageAssistant
                }`}
              >
                <div className={styles.messageContent}>
                  {message.role === "assistant" ? (
                    <div className={styles.messageMarkdown}>
                      <AiRichText content={message.content} />
                    </div>
                  ) : (
                    message.content.split("\n").map((line, lineIndex) => (
                      <p key={lineIndex} className={styles.messageLine}>
                        {line || "\u00A0"}
                      </p>
                    ))
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className={`${styles.message} ${styles.messageAssistant}`}>
                <div className={styles.messageContent}>
                  <span className={styles.typingIndicator}>
                    <span className={styles.typingDot} />
                    <span className={styles.typingDot} />
                    <span className={styles.typingDot} />
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Typing indicator when no conversation yet */}
        {sending && conversationMessages.length === 0 && (
          <div className={styles.conversation}>
            <div className={styles.conversationDivider}>
              <span>Follow-up conversation</span>
            </div>
            <div className={`${styles.message} ${styles.messageUser}`}>
              <div className={styles.messageContent}>
                <p className={styles.messageLine}>{messages[messages.length - 1]?.content}</p>
              </div>
            </div>
            <div className={`${styles.message} ${styles.messageAssistant}`}>
              <div className={styles.messageContent}>
                <span className={styles.typingIndicator}>
                  <span className={styles.typingDot} />
                  <span className={styles.typingDot} />
                  <span className={styles.typingDot} />
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Bottom input area */}
      {displayError && chatInitialized && (
        <div className={styles.errorBanner}>
          <p>{displayError}</p>
        </div>
      )}

      {chatInitialized && suggestionPrompts.length > 0 && (
        <div className={styles.suggestions}>
          {suggestionPrompts.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className={styles.suggestionButton}
              disabled={sending || creatingNewPlan}
              onClick={() => {
                void handleSendMessage(suggestion);
              }}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className={styles.inputArea}>
        <div className={styles.inputWrapper}>
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your improvement plan..."
            className={styles.input}
            rows={1}
            disabled={sending || creatingNewPlan}
            maxLength={MAX_MESSAGE_CHARS}
          />
          <button
            onClick={() => void handleSendMessage(inputValue)}
            disabled={!inputValue.trim() || sending || creatingNewPlan}
            className={styles.sendButton}
            aria-label="Send message"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M18.333 1.667L9.167 10.833M18.333 1.667l-6.25 16.666-2.916-7.5-7.5-2.916 16.666-6.25z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <div className={styles.inputMeta}>
          <span className={styles.characterCount}>
            {inputValue.length}/{MAX_MESSAGE_CHARS}
          </span>
        </div>
      </div>
    </div>
  );
}

function PlanFallback() {
  return (
    <div className={styles.container}>
      <div className={styles.loadingState}>
        <div className={styles.spinner} />
        <p>Loading...</p>
      </div>
    </div>
  );
}

export default function ImprovementPlanPage() {
  return (
    <Suspense fallback={<PlanFallback />}>
      <PlanChatContent />
    </Suspense>
  );
}
