/**
 * In-memory rate limiter for Server Actions
 *
 * SECURITY RATIONALE:
 * This prevents brute force attacks on authentication endpoints by limiting
 * the number of attempts per IP address within a time window.
 *
 * Note: This uses in-memory storage which means:
 * - Rate limits reset on server restart
 * - In serverless/multi-instance deployments, each instance has its own limits
 * For production with multiple instances, consider using Redis (e.g., Upstash)
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// Store: Map of identifier -> rate limit entry
const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup old entries periodically to prevent memory leaks
const CLEANUP_INTERVAL = 60 * 1000; // 1 minute
let lastCleanup = Date.now();

function cleanupExpiredEntries(): void {
  const now = Date.now();
  // Only run cleanup every CLEANUP_INTERVAL
  if (now - lastCleanup < CLEANUP_INTERVAL) return;

  lastCleanup = now;
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(key);
    }
  }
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
