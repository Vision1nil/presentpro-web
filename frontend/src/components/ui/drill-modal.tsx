"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, Clock, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useOnClickOutside } from "usehooks-ts";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Badge } from "./badge";

export interface DrillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (prepTimeMinutes: number, interviewerRole?: string, interviewingFor?: string) => void;
  title: string;
  subtitle?: string;
  badges: { label: string; color?: string }[];
  description: string;
  children?: React.ReactNode;
  showInterviewContext?: boolean; // Only show for interview scenarios
  isRealTimeMode?: boolean; // Hide prep time selector for real-time mode
}

const PREP_TIME_OPTIONS = [5, 10, 15, 20, 'Custom'] as const;

export function DrillModal({
  isOpen,
  onClose,
  onStart,
  title,
  subtitle,
  badges,
  description,
  children,
  showInterviewContext,
  isRealTimeMode,
}: DrillModalProps) {
  const modalRef = useRef<HTMLDivElement>(null) as React.RefObject<HTMLDivElement>;
  const [prepTime, setPrepTime] = useState<number | null>(10);
  const [customTimeInput, setCustomTimeInput] = useState('');
  const [isCustomTime, setIsCustomTime] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [interviewerRole, setInterviewerRole] = useState('');
  const [interviewingFor, setInterviewingFor] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on click outside modal
  useOnClickOutside(modalRef, () => {
    if (isOpen) {
      onClose();
    }
  });

  // Close dropdown on click outside
  useOnClickOutside(dropdownRef as React.RefObject<HTMLDivElement>, () => {
    setDropdownOpen(false);
  });

  // Close on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const handleStart = useCallback(() => {
    const effectivePrepTime = isRealTimeMode ? 0 : (prepTime ?? 0);
    if (effectivePrepTime === null && !isRealTimeMode) return;
    onStart(effectivePrepTime, interviewerRole || undefined, interviewingFor || undefined);
  }, [onStart, prepTime, interviewerRole, interviewingFor, isRealTimeMode]);

  const handlePrepTimeSelect = useCallback((time: number | 'Custom') => {
    if (time === 'Custom') {
      setIsCustomTime(true);
      setPrepTime(null);
      setCustomTimeInput('');
    } else {
      setIsCustomTime(false);
      setPrepTime(time);
    }
    setDropdownOpen(false);
  }, []);

  const handleCustomTimeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setCustomTimeInput(value);
    const num = parseInt(value, 10);
    if (!isNaN(num) && num >= 0 && num <= 20) {
      setPrepTime(num);
    } else {
      setPrepTime(null);
    }
  }, []);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
          />

          {/* Modal Container */}
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4 py-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Modal */}
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="drill-modal-title"
              className={cn(
                "relative mx-auto w-full max-w-lg",
                "rounded-2xl border bg-[var(--pp-surface)] text-[var(--pp-text)]",
                "border-[var(--pp-border)] shadow-[var(--pp-shadow)]",
                "p-6 sm:p-8"
              )}
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{
                scale: 0.95,
                y: 10,
                opacity: 0,
                transition: { duration: 0.15 },
              }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
            >
              {/* Close Button */}
              <motion.button
                className={cn(
                  "absolute right-4 top-4 rounded-full p-2",
                  "text-[var(--pp-text-muted)] transition-colors",
                  "hover:bg-[var(--pp-bg-subtle)] hover:text-[var(--pp-text)]",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pp-accent)]"
                )}
                onClick={onClose}
                whileHover={{ rotate: 90 }}
                transition={{ duration: 0.2 }}
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </motion.button>

              {/* Header */}
              <div className="mb-4">
                {subtitle && (
                  <p className="mb-1 text-sm font-medium text-[var(--pp-text-muted)]">
                    {subtitle}
                  </p>
                )}
                <h2
                  id="drill-modal-title"
                  className="pr-8 text-xl font-semibold tracking-tight sm:text-2xl"
                >
                  {title}
                </h2>
              </div>

              {/* Badges */}
              {badges.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {badges.map((badge, index) => (
                    <Badge
                      key={index}
                      variant="secondary"
                      className={cn(
                        "text-xs",
                        badge.color && `bg-[${badge.color}] text-white`
                      )}
                      style={badge.color ? { backgroundColor: badge.color, color: "white" } : undefined}
                    >
                      {badge.label}
                    </Badge>
                  ))}
                </div>
              )}

              {/* Description */}
              <p className="mb-6 text-sm leading-relaxed text-[var(--pp-text-muted)]">
                {description}
              </p>

              {/* Interview Context (optional) */}
              {showInterviewContext && (
                <div className="mb-6 space-y-3">
                  <label className="text-sm font-medium text-[var(--pp-text)]">
                    Interview Context <span className="text-[var(--pp-text-muted)] font-normal">(optional)</span>
                  </label>
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={interviewerRole}
                      onChange={(e) => setInterviewerRole(e.target.value.split(' ').slice(0, 5).join(' '))}
                      placeholder="Interviewer role (e.g., Senior PM)"
                      maxLength={50}
                      className={cn(
                        "w-full rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)]",
                        "px-4 py-3 text-sm",
                        "transition-colors placeholder:text-[var(--pp-text-muted)]",
                        "focus:border-[var(--pp-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--pp-accent)]/20"
                      )}
                    />
                    <input
                      type="text"
                      value={interviewingFor}
                      onChange={(e) => setInterviewingFor(e.target.value.split(' ').slice(0, 5).join(' '))}
                      placeholder="Interviewing for (e.g., Tech PM role)"
                      maxLength={50}
                      className={cn(
                        "w-full rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)]",
                        "px-4 py-3 text-sm",
                        "transition-colors placeholder:text-[var(--pp-text-muted)]",
                        "focus:border-[var(--pp-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--pp-accent)]/20"
                      )}
                    />
                  </div>
                </div>
              )}

              {/* Additional Content (e.g., questions) */}
              {children && <div className="mb-6">{children}</div>}

              {/* Prep Time Selector - only show for prep-time mode */}
              {!isRealTimeMode && (
                <div className="mb-6">
                  <label className="mb-2 flex items-center gap-2 text-sm font-medium text-[var(--pp-text)]">
                    <Clock className="h-4 w-4 text-[var(--pp-accent)]" />
                    Preparation Time
                  </label>
                  <div className="relative" ref={dropdownRef}>
                    {isCustomTime ? (
                      <div
                        className={cn(
                          "flex w-full items-center justify-between",
                          "rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)]",
                          "px-4 py-3 text-sm font-medium",
                          "transition-colors hover:border-[var(--pp-accent)]",
                          "focus-within:ring-2 focus-within:ring-[var(--pp-accent)]"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            value={customTimeInput}
                            onChange={handleCustomTimeChange}
                            placeholder="0-20"
                            className={cn(
                              "w-16 bg-transparent text-sm",
                              "focus:outline-none",
                              "placeholder:text-[var(--pp-text-muted)]"
                            )}
                            autoFocus
                          />
                          <span className="text-[var(--pp-text-muted)]">minutes</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDropdownOpen(!dropdownOpen)}
                          className="p-1"
                          aria-haspopup="listbox"
                          aria-expanded={dropdownOpen}
                        >
                          <ChevronDown
                            className={cn(
                              "h-4 w-4 text-[var(--pp-text-muted)] transition-transform",
                              dropdownOpen && "rotate-180"
                            )}
                          />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDropdownOpen(!dropdownOpen)}
                        className={cn(
                          "flex w-full items-center justify-between",
                          "rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)]",
                          "px-4 py-3 text-sm font-medium",
                          "transition-colors hover:border-[var(--pp-accent)]",
                          "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pp-accent)]",
                          dropdownOpen && "border-[var(--pp-accent)]"
                        )}
                        aria-haspopup="listbox"
                        aria-expanded={dropdownOpen}
                      >
                        <span>{prepTime} minutes</span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 text-[var(--pp-text-muted)] transition-transform",
                            dropdownOpen && "rotate-180"
                          )}
                        />
                      </button>
                    )}

                    {/* Dropdown Menu */}
                    <AnimatePresence>
                      {dropdownOpen && (
                        <motion.ul
                          role="listbox"
                          className={cn(
                            "absolute z-10 mt-2 w-full",
                            "rounded-xl border border-[var(--pp-border)] bg-[var(--pp-surface)]",
                            "py-1 shadow-[var(--pp-shadow-soft)]"
                          )}
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.15 }}
                        >
                          {PREP_TIME_OPTIONS.map((time) => (
                            <li key={time}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={time === 'Custom' ? isCustomTime : prepTime === time && !isCustomTime}
                                onClick={() => handlePrepTimeSelect(time)}
                                className={cn(
                                  "w-full px-4 py-2 text-left text-sm",
                                  "transition-colors hover:bg-[var(--pp-bg-subtle)]",
                                  (time === 'Custom' ? isCustomTime : prepTime === time && !isCustomTime) &&
                                    "bg-[var(--pp-accent)]/10 font-medium text-[var(--pp-accent)]"
                                )}
                              >
                                {time === 'Custom' ? 'Custom' : `${time} minutes`}
                              </button>
                            </li>
                          ))}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* Real-Time Mode Info */}
              {isRealTimeMode && (
                <div className="mb-6 rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)] p-4">
                  <p className="text-sm text-[var(--pp-text-muted)]">
                    <span className="font-medium text-[var(--pp-text)]">Real-Time Mode:</span>{' '}
                    Questions will appear one at a time during your recording. Each question shows briefly, then you respond before moving to the next.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  onClick={onClose}
                  className="rounded-xl px-6"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleStart}
                  className="rounded-xl px-6 shadow-[0_12px_28px_rgba(84,140,49,0.22)]"
                >
                  Start Practice
                </Button>
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default DrillModal;
