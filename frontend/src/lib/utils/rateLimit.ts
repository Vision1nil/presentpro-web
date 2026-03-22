/**
 * In-memory rate limiter for Server Actions
 *
 * SECURITY RATIONALE:
 * This prevents brute force attacks on authentication endpoints by limiting
 * the number of attempts per IP address within a time window.
 *
 * Note: This uses in-memory storage which means:
 * - In serverless/multi-instance deployments, each instance has its own limits
 * For production with multiple instances, consider using Redis (e.g., Upstash)
 *
 * OPTIONAL PERSISTENCE (dev-friendly):
 * - When running on the Node.js runtime, this module can persist the rate limit
 *   store to disk so limits survive server restarts on the same machine.
 * - This is enabled by default in non-production. In production, set
 *   RATE_LIMIT_STORE_PATH to enable (or keep it unset to stay in-memory).
 */

import fs from "node:fs";
import path from "node:path";

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// Store: Map of identifier -> rate limit entry
const rateLimitStore = new Map<string, RateLimitEntry>();

function canUseFileStore(): boolean {
  // Next.js Edge runtime cannot use node:fs.
  // Also avoid persistence if Node isn't available for any reason.
  return typeof process !== "undefined" && !!process.versions?.node && process.env.NEXT_RUNTIME !== "edge";
}

const STORE_PATH =
  (typeof process !== "undefined" ? process.env.RATE_LIMIT_STORE_PATH : undefined) ||
  (typeof process !== "undefined" && process.env.NODE_ENV !== "production"
    ? path.join(process.cwd(), ".next", "cache", "presentpro-rate-limit.json")
    : "");

const SHOULD_PERSIST =
  canUseFileStore() &&
  !!STORE_PATH &&
  (typeof process === "undefined" ||
    process.env.NODE_ENV !== "production" ||
    !!process.env.RATE_LIMIT_STORE_PATH);

let storeLoaded = false;
let lastPersistAt = 0;
const PERSIST_DEBOUNCE_MS = 1_000;

function loadStoreFromDisk(): void {
  if (!SHOULD_PERSIST || storeLoaded) return;
  storeLoaded = true;

  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Record<string, RateLimitEntry>;
    if (!parsed || typeof parsed !== "object") return;

    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== "object") continue;
      if (typeof entry.count !== "number" || typeof entry.resetTime !== "number") continue;
      if (!Number.isFinite(entry.count) || !Number.isFinite(entry.resetTime)) continue;
      if (entry.resetTime <= now) continue;
      if (entry.count < 0) continue;
      rateLimitStore.set(key, { count: entry.count, resetTime: entry.resetTime });
    }
  } catch {
    // Best-effort; fall back to in-memory.
  }
}

function persistStoreToDisk(): void {
  if (!SHOULD_PERSIST) return;

  const now = Date.now();
  if (now - lastPersistAt < PERSIST_DEBOUNCE_MS) return;
  lastPersistAt = now;

  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });

    const obj: Record<string, RateLimitEntry> = {};
    for (const [key, entry] of rateLimitStore.entries()) {
      obj[key] = entry;
    }

    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(obj), "utf8");
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // Best-effort; ignore persistence errors.
  }
}

// Cleanup old entries periodically to prevent memory leaks
const CLEANUP_INTERVAL = 60 * 1000; // 1 minute
let lastCleanup = Date.now();

function cleanupExpiredEntries(): void {
  loadStoreFromDisk();

  const now = Date.now();
  // Only run cleanup every CLEANUP_INTERVAL
  if (now - lastCleanup < CLEANUP_INTERVAL) return;

  lastCleanup = now;
  let changed = false;
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(key);
      changed = true;
    }
  }

  if (changed) persistStoreToDisk();
}

export interface RateLimitConfig {
  /** Maximum number of requests allowed in the window */
  maxAttempts: number;
  /** Time window in milliseconds */
  windowMs: number;
}

export interface RateLimitResult {
  /** Whether the request is allowed */
  allowed: boolean;
  /** Number of remaining attempts in the current window */
  remaining: number;
  /** Unix timestamp (ms) when the rate limit resets */
  resetTime: number;
  /** Seconds until rate limit resets (for error messages) */
  retryAfterSeconds: number;
}

/**
 * Check if an identifier (typically IP address) is rate limited
 *
 * @param identifier - Unique identifier for the client (e.g., IP address)
 * @param config - Rate limit configuration
 * @returns Rate limit result indicating if request is allowed
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  loadStoreFromDisk();

  // Run periodic cleanup
  cleanupExpiredEntries();

  const now = Date.now();
  const entry = rateLimitStore.get(identifier);

  // If no entry exists or window has expired, create new entry
  if (!entry || now > entry.resetTime) {
    const newEntry: RateLimitEntry = {
      count: 1,
      resetTime: now + config.windowMs,
    };
    rateLimitStore.set(identifier, newEntry);
    persistStoreToDisk();

    return {
      allowed: true,
      remaining: config.maxAttempts - 1,
      resetTime: newEntry.resetTime,
      retryAfterSeconds: 0,
    };
  }

  // Window is still active, check count
  if (entry.count >= config.maxAttempts) {
    const retryAfterSeconds = Math.ceil((entry.resetTime - now) / 1000);
    return {
      allowed: false,
      remaining: 0,
      resetTime: entry.resetTime,
      retryAfterSeconds,
    };
  }

  // Increment count
  entry.count += 1;
  rateLimitStore.set(identifier, entry);
  persistStoreToDisk();

  return {
    allowed: true,
    remaining: config.maxAttempts - entry.count,
    resetTime: entry.resetTime,
    retryAfterSeconds: 0,
  };
}

/**
 * Default rate limit configurations for common use cases
 */
export const AUTH_RATE_LIMIT: RateLimitConfig = {
  maxAttempts: 7,
  windowMs: 60 * 1000, // 1 minute
};

export const SIGNUP_RATE_LIMIT: RateLimitConfig = {
  maxAttempts: 5,
  windowMs: 60 * 1000, // 1 minute
};

export const RESEND_CONFIRMATION_RATE_LIMIT: RateLimitConfig = {
  maxAttempts: 3,
  windowMs: 60 * 1000, // 1 minute
};

export const FORGOT_PASSWORD_RATE_LIMIT: RateLimitConfig = {
  maxAttempts: 3,
  windowMs: 60 * 1000, // 1 minute
};
