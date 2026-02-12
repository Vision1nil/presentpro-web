"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import dynamic from "next/dynamic";
import type { ChatMessage } from "@/lib/types/improvements";
import posthog from "posthog-js";
import styles from "./improvements.module.css";

const MAX_MESSAGE_CHARS = 3000;
const ReactMarkdown = dynamic(() => import("react-markdown"));

export interface ChatInterfaceProps {
  title: string;
  subtitle: string;
  messages: ChatMessage[];
  onSendMessage: (message: string) => Promise<void>;
  loading: boolean;
  sending: boolean;
  error: string | null;
  onBack: () => void;
  placeholder?: string;
  loadingText?: string;
  chatInitialized: boolean;
  headerActionLabel?: string;
  onHeaderAction?: () => void;
  suggestionPrompts?: string[];
}

export function ChatInterface({
  title,
  subtitle,
  messages,
  onSendMessage,
  loading,
  sending,
  error,
  onBack,
  placeholder = "Type your message...",
  loadingText = "Starting conversation...",
  chatInitialized,
  headerActionLabel,
  onHeaderAction,
  suggestionPrompts = [],
}: ChatInterfaceProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [inputValue, setInputValue] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  // Scroll to bottom when messages change
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const sendMessage = useCallback(async (rawMessage: string) => {
    if (sending) return;
    const userMessage = rawMessage.trim();
    if (!userMessage) return;
    if (userMessage.length > MAX_MESSAGE_CHARS) {
      setLocalError(`Message too long. Maximum ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    setInputValue("");
    setLocalError(null);

    // Track improvement chat message - only track if this is the first message (chat started)
    if (messages.length === 0) {
      posthog.capture("improvement_chat_started", {
        improvement_title: title,
      });
    }

    try {
      await onSendMessage(userMessage);
    } catch {
      setInputValue(userMessage); // Restore the message on error
    } finally {
      inputRef.current?.focus();
    }
  }, [onSendMessage, sending, messages.length, title]);

  const handleSendMessage = useCallback(async () => {
    await sendMessage(inputValue);
  }, [inputValue, sendMessage]);

  const handleSuggestionClick = useCallback(async (suggestion: string) => {
    await sendMessage(suggestion);
  }, [sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const displayError = localError || error;

  if (loading) {
    return (
      <div className={styles.chatContainer}>
        <div className={styles.chatHeader}>
          <button onClick={onBack} className={styles.backButton} aria-label="Back">
            <BackIcon />
          </button>
          <div className={styles.chatHeaderTitle}>
            <h1 className={styles.chatTitle}>Loading...</h1>
          </div>
        </div>
        <div className={styles.chatLoadingState}>
          <div className={styles.spinner} />
          <p>{loadingText}</p>
        </div>
      </div>
    );
  }

  if (error && !chatInitialized) {
    return (
      <div className={styles.chatContainer}>
        <div className={styles.chatHeader}>
          <button onClick={onBack} className={styles.backButton} aria-label="Back">
            <BackIcon />
          </button>
          <div className={styles.chatHeaderTitle}>
            <h1 className={styles.chatTitle}>Error</h1>
          </div>
        </div>
        <div className={styles.chatErrorState}>
          <p>{error}</p>
          <button onClick={onBack} className={styles.retryButton}>
            Back to Improvements
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.chatContainer}>
      <div className={styles.chatHeader}>
        <button onClick={onBack} className={styles.backButton} aria-label="Back">
          <BackIcon />
        </button>
        <div className={styles.chatHeaderTitle}>
          <h1 className={styles.chatTitle}>{title}</h1>
          <span className={styles.chatSubtitle}>{subtitle}</span>
        </div>
        {headerActionLabel && onHeaderAction && (
          <button onClick={onHeaderAction} className={styles.chatHeaderActionButton}>
            {headerActionLabel}
          </button>
        )}
      </div>

      <div className={styles.chatMessages} aria-live="polite">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`${styles.chatBubble} ${
              message.role === "user" ? styles.chatBubbleUser : styles.chatBubbleAssistant
            }`}
          >
            <div className={styles.chatBubbleContent}>
              {message.role === "assistant" ? (
                <div className={styles.chatMarkdown}>
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                </div>
              ) : (
                message.content.split("\n").map((line, lineIndex) => (
                  <p key={lineIndex} className={styles.chatBubbleLine}>
                    {line || "\u00A0"}
                  </p>
                ))
              )}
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

      {displayError && chatInitialized && (
        <div className={styles.chatError}>
          <p>{displayError}</p>
        </div>
      )}

      {chatInitialized && suggestionPrompts.length > 0 && (
        <div className={styles.chatSuggestions}>
          {suggestionPrompts.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className={styles.chatSuggestionButton}
              disabled={sending}
              onClick={() => {
                void handleSuggestionClick(suggestion);
              }}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className={styles.chatInputArea}>
        <div className={styles.chatInputWrapper}>
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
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

// Export a fallback loading component for Suspense
export function ChatInterfaceFallback() {
  return (
    <div className={styles.chatContainer}>
      <div className={styles.chatLoadingState}>
        <div className={styles.spinner} />
        <p>Loading...</p>
      </div>
    </div>
  );
}
