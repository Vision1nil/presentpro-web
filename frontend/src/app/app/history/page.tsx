"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search, Trash2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { getCoachHistory, deleteCoachSession } from "@/lib/services/api";
import type { ConversationListItem } from "@/lib/types/coach";
import { CHAT_LIMITS } from "@/lib/types/coach";
import { HistorySkeleton } from "./HistorySkeleton";
import styles from "./history.module.css";

const MODE_FILTERS = [
  { key: "all", label: "All" },
  { key: "deca", label: "DECA" },
  { key: "jobInterviewPrep", label: "Interview" },
  { key: "generalPresentation", label: "General" },
] as const;

type ModeFilterKey = (typeof MODE_FILTERS)[number]["key"];

export default function HistoryPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<ModeFilterKey>("all");
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const handleDeleteClick = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    setConfirmDeleteId(sessionId);
  };

  const handleCancelDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
  };

  const handleConfirmDelete = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    setDeletingSessionId(sessionId);
    setConfirmDeleteId(null);
    try {
      await deleteCoachSession(sessionId);
      setConversations((prev) => prev.filter((c) => c.sessionId !== sessionId));
      setTotal((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete session");
    } finally {
      setDeletingSessionId(null);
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
      deca: "DECA",
      generalPresentation: "General Presentation",
    };
    return modeLabels[mode] || mode;
  };

  const daysUntilExpiry = (expiresAt: string) => {
    return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  if (isLoading) {
    return <HistorySkeleton />;
  }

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

      {error && (
        <div className={styles.placeholder}>
          <p className={styles.error}>{error}</p>
        </div>
      )}

      {!error && conversations.length === 0 && (
        <div className={styles.placeholder}>
          <div className={styles.emptyIcon}>Notes</div>
          <h2>No coaching conversations yet</h2>
          <p>Complete a practice session with AI coaching to see your history here.</p>
        </div>
      )}

      {!error && conversations.length > 0 && filteredConversations.length === 0 && (
        <div className={styles.placeholder}>
          <div className={styles.emptyIcon}>Search</div>
          <h2>No matches found</h2>
          <p>Try adjusting your search or filter to find what you&apos;re looking for.</p>
        </div>
      )}

      {!error && filteredConversations.length > 0 && (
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
              <div
                key={conv.sessionId}
                className={styles.card}
                onClick={() => router.push(`/app/session/${conv.sessionId}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    router.push(`/app/session/${conv.sessionId}`);
                  }
                }}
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
                  <div className={styles.footerActions}>
                    {conv.messageCount >= CHAT_LIMITS.MAX_MESSAGES && (
                      <span className={styles.limitBadge}>Limit reached</span>
                    )}
                    {confirmDeleteId === conv.sessionId ? (
                      <div className={styles.confirmDelete}>
                        <span className={styles.confirmText}>Delete?</span>
                        <button
                          className={styles.confirmYes}
                          onClick={(e) => handleConfirmDelete(e, conv.sessionId)}
                          disabled={deletingSessionId === conv.sessionId}
                        >
                          {deletingSessionId === conv.sessionId ? "..." : "Yes"}
                        </button>
                        <button
                          className={styles.confirmNo}
                          onClick={handleCancelDelete}
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        className={styles.deleteBtn}
                        onClick={(e) => handleDeleteClick(e, conv.sessionId)}
                        title="Delete session"
                        disabled={deletingSessionId === conv.sessionId}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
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

    </div>
  );
}
