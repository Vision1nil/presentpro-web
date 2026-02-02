"use client";

import { useState, useEffect, useMemo } from "react";
import { Search } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { getCoachHistory } from "@/lib/services/api";
import { ConversationModal } from "@/components/history/ConversationModal";
import type { ConversationListItem } from "@/lib/types/coach";
import { CHAT_LIMITS } from "@/lib/types/coach";
import styles from "./history.module.css";

const MODE_FILTERS = [
  { key: "all", label: "All" },
  { key: "deca", label: "DECA" },
  { key: "jobInterviewPrep", label: "Interview" },
  { key: "classPresentation", label: "Presentation" },
  { key: "publicSpeaking", label: "Public Speaking" },
] as const;

type ModeFilterKey = (typeof MODE_FILTERS)[number]["key"];

export default function HistoryPage() {
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<ModeFilterKey>("all");

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const data = await getCoachHistory(20, 0);
        setConversations(data.conversations);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load history");
      } finally {
        setIsLoading(false);
      }
    };

    fetchHistory();
  }, []);

  // Filter conversations based on search and mode filter
  const filteredConversations = useMemo(() => {
    return conversations.filter((conv) => {
      // Mode filter
      if (activeFilter !== "all" && conv.mode !== activeFilter) {
        return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        return (
          conv.title.toLowerCase().includes(query) ||
          conv.coachSnippet.toLowerCase().includes(query) ||
          (conv.cluster && conv.cluster.toLowerCase().includes(query))
        );
      }
      return true;
    });
  }, [conversations, searchQuery, activeFilter]);

  const loadMore = async () => {
    setIsLoadingMore(true);
    try {
      const data = await getCoachHistory(20, conversations.length);
      setConversations((prev) => [...prev, ...data.conversations]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load more");
    } finally {
      setIsLoadingMore(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return mins > 0 ? `${mins} min` : `${seconds}s`;
  };

  const formatMode = (mode: string) => {
    const modeLabels: Record<string, string> = {
      jobInterviewPrep: "Interview Prep",
      classPresentation: "Class Presentation",
      publicSpeaking: "Public Speaking",
      deca: "DECA",
    };
    return modeLabels[mode] || mode;
  };

  const daysUntilExpiry = (expiresAt: string) => {
    return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Practice History</h1>
        <p className={styles.subtitle}>
          Review and continue your coaching conversations. Conversations expire after 30 days.
        </p>
      </header>

      {/* Search and Filter Bar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrapper}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search by title, topic, or notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
          />
        </div>
        <div className={styles.filterTabs}>
          {MODE_FILTERS.map((filter) => (
            <button
              key={filter.key}
              onClick={() => setActiveFilter(filter.key)}
              className={`${styles.filterTab} ${activeFilter === filter.key ? styles.filterTabActive : ""}`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className={styles.placeholder}>
          <div className={styles.spinner} />
          <p>Loading history...</p>
        </div>
      )}

      {error && (
        <div className={styles.placeholder}>
          <p className={styles.error}>{error}</p>
        </div>
      )}

      {!isLoading && !error && conversations.length === 0 && (
        <div className={styles.placeholder}>
          <div className={styles.emptyIcon}>📝</div>
          <h2>No coaching conversations yet</h2>
          <p>Complete a practice session with AI coaching to see your history here.</p>
        </div>
      )}

      {!isLoading && !error && conversations.length > 0 && filteredConversations.length === 0 && (
        <div className={styles.placeholder}>
          <div className={styles.emptyIcon}>🔍</div>
          <h2>No matches found</h2>
          <p>Try adjusting your search or filter to find what you&apos;re looking for.</p>
        </div>
      )}

      {!isLoading && !error && filteredConversations.length > 0 && (
        <>
          <div className={styles.resultsInfo}>
            <span className={styles.resultsCount}>
              {filteredConversations.length === conversations.length
                ? `${conversations.length} conversation${conversations.length !== 1 ? "s" : ""}`
                : `${filteredConversations.length} of ${conversations.length} conversations`}
            </span>
          </div>
          <div className={styles.list}>
            {filteredConversations.map((conv) => (
              <button
                key={conv.sessionId}
                className={styles.card}
                onClick={() => setSelectedSessionId(conv.sessionId)}
              >
                <div className={styles.cardHeader}>
                  <h3 className={styles.cardTitle}>{conv.title}</h3>
                  <span className={styles.badge}>{formatMode(conv.mode)}</span>
                </div>

                <div className={styles.cardMeta}>
                  {conv.cluster && <span>{conv.cluster}</span>}
                  <span>{formatDuration(conv.durationSeconds)}</span>
                  <span>{formatDate(conv.date)}</span>
                  <span>{conv.messageCount} messages</span>
                </div>

                <div className={styles.cardSnippet}>
                  <ReactMarkdown>{conv.coachSnippet}</ReactMarkdown>
                </div>

                <div className={styles.cardFooter}>
                  <span className={styles.expiry}>
                    Expires in {daysUntilExpiry(conv.expiresAt)} days
                  </span>
                  {conv.messageCount >= CHAT_LIMITS.MAX_MESSAGES && (
                    <span className={styles.limitBadge}>Limit reached</span>
                  )}
                </div>
              </button>
            ))}
          </div>

          {total > conversations.length && activeFilter === "all" && !searchQuery.trim() && (
            <div className={styles.loadMore}>
              <p className={styles.muted}>
                Showing {conversations.length} of {total} conversations
              </p>
              <button
                className={styles.loadMoreBtn}
                onClick={loadMore}
                disabled={isLoadingMore}
              >
                {isLoadingMore ? "Loading..." : "Load More"}
              </button>
            </div>
          )}
        </>
      )}

      {selectedSessionId && (
        <ConversationModal
          sessionId={selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
        />
      )}
    </div>
  );
}
