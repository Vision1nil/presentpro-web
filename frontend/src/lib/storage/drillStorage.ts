/**
 * Drill Storage
 * Handles localStorage-based state handoff for drill preparation sessions.
 * Implements TTL-based expiration for drill prep configs.
 */

import type { DrillPrepConfig } from '../types/drills';

const STORAGE_KEY = 'pp_drill_prep';
const TTL_MS = 60 * 60 * 1000; // 1 hour

interface StoredDrillPrep {
  config: DrillPrepConfig;
  createdAt: number;
  expiresAt: number;
}

/**
 * Save drill prep config to localStorage
 */
export function saveDrillPrep(config: DrillPrepConfig): void {
  if (typeof window === 'undefined') return;

  const now = Date.now();
  const stored: StoredDrillPrep = {
    config,
    createdAt: now,
    expiresAt: now + TTL_MS,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
}

/**
 * Get drill prep config from localStorage (returns null if expired or not found)
 */
export function getDrillPrep(): DrillPrepConfig | null {
  if (typeof window === 'undefined') return null;

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const stored: StoredDrillPrep = JSON.parse(raw);
    if (Date.now() > stored.expiresAt) {
      clearDrillPrep();
      return null;
    }
    return stored.config;
  } catch {
    clearDrillPrep();
    return null;
  }
}

/**
 * Clear drill prep from localStorage
 */
export function clearDrillPrep(): void {
  if (typeof window === 'undefined') return;

  localStorage.removeItem(STORAGE_KEY);
}
