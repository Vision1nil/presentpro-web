/**
 * Transcript Checkpoint Storage
 * Handles IndexedDB-based storage for live transcript checkpoints during streaming.
 * Data is temporary and cleared after successful transcript retrieval.
 */

import type { TranscriptToken, TranscriptUtterance } from '../types/practice';

const DB_NAME = 'presentpro-transcript-checkpoints';
const STORE_NAME = 'checkpoints';
const DB_VERSION = 1;

const OPERATION_TIMEOUT_MS = 5000; // 5 second timeout for IndexedDB operations

export interface LocalTranscriptCheckpoint {
  sessionId: string;
  lastSequence: number;
  fullText: string;
  tokens: TranscriptToken[];
  // Preserves per-segment sequence boundaries to resume delta uploads safely.
  segments?: LocalTranscriptSegment[];
  lastServerAckSequence: number;
  updatedAt: number;
}

export interface LocalTranscriptSegment {
  sequence: number;
  text: string;
  tokens: TranscriptToken[];
  utterances?: TranscriptUtterance[];
}

/**
 * Open the IndexedDB database connection
 * Returns null during SSR or if IndexedDB is unavailable
 */
async function openDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined') {
    return null;
  }

  if (!window.indexedDB) {
    console.warn('[TranscriptCheckpointStorage] IndexedDB not available');
    return null;
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error(`Failed to open IndexedDB: ${request.error?.message}`));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'sessionId' });
      }
    };
  });
}

/**
 * Wraps an IndexedDB request with a timeout
 */
function withTimeout<T>(
  request: IDBRequest<T>,
  operationName: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`IndexedDB operation '${operationName}' timed out after ${OPERATION_TIMEOUT_MS}ms`));
    }, OPERATION_TIMEOUT_MS);

    request.onsuccess = () => {
      clearTimeout(timeoutId);
      resolve(request.result);
    };

    request.onerror = () => {
      clearTimeout(timeoutId);
      reject(new Error(`IndexedDB operation '${operationName}' failed: ${request.error?.message}`));
    };
  });
}

/**
 * Check if an error is a quota exceeded error
 */
function isQuotaExceededError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes('quota') ||
      message.includes('storage') ||
      message.includes('exceeded') ||
      message.includes('full')
    );
  }
  return false;
}

/**
 * Save a transcript checkpoint to IndexedDB
 * Stores partial transcript state for recovery during streaming sessions
 */
export async function saveTranscriptCheckpointLocal(
  input: Omit<LocalTranscriptCheckpoint, 'updatedAt'>
): Promise<void> {
  const db = await openDB();
  if (!db) {
    return;
  }

  try {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    const checkpoint: LocalTranscriptCheckpoint = {
      ...input,
      updatedAt: Date.now(),
    };

    const request = store.put(checkpoint);
    await withTimeout(request, 'saveTranscriptCheckpointLocal');
  } catch (error) {
    if (isQuotaExceededError(error)) {
      console.warn('[TranscriptCheckpointStorage] Storage quota exceeded, checkpoint not saved');
      // Don't throw - graceful degradation for quota issues
      return;
    }
    console.error('[TranscriptCheckpointStorage] Failed to save checkpoint:', error);
    throw error;
  } finally {
    db.close();
  }
}

/**
 * Retrieve a transcript checkpoint from IndexedDB
 * Returns null if not found or during SSR
 */
export async function getTranscriptCheckpointLocal(
  sessionId: string
): Promise<LocalTranscriptCheckpoint | null> {
  const db = await openDB();
  if (!db) {
    return null;
  }

  try {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    const request = store.get(sessionId);
    const result = await withTimeout(request, 'getTranscriptCheckpointLocal');
    return result ?? null;
  } catch (error) {
    console.error('[TranscriptCheckpointStorage] Failed to get checkpoint:', error);
    return null;
  } finally {
    db.close();
  }
}

/**
 * Delete a transcript checkpoint from IndexedDB
 * Called after successful transcript retrieval
 */
export async function deleteTranscriptCheckpointLocal(
  sessionId: string
): Promise<void> {
  const db = await openDB();
  if (!db) {
    return;
  }

  try {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    const request = store.delete(sessionId);
    await withTimeout(request, 'deleteTranscriptCheckpointLocal');
  } catch (error) {
    console.error('[TranscriptCheckpointStorage] Failed to delete checkpoint:', error);
    // Don't throw - cleanup failures shouldn't break the flow
  } finally {
    db.close();
  }
}

/**
 * List all stored transcript checkpoint session IDs
 * Useful for cleanup and debugging
 */
export async function listTranscriptCheckpointsLocal(): Promise<string[]> {
  const db = await openDB();
  if (!db) {
    return [];
  }

  try {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    const request = store.getAllKeys();
    const keys = await withTimeout(request, 'listTranscriptCheckpointsLocal');
    return keys.map((key) => String(key));
  } catch (error) {
    console.error('[TranscriptCheckpointStorage] Failed to list checkpoints:', error);
    return [];
  } finally {
    db.close();
  }
}

/**
 * Clear all transcript checkpoints from IndexedDB
 * Used for complete cleanup (e.g., logout, storage reset)
 */
export async function clearAllTranscriptCheckpointsLocal(): Promise<void> {
  const db = await openDB();
  if (!db) {
    return;
  }

  try {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    const request = store.clear();
    await withTimeout(request, 'clearAllTranscriptCheckpointsLocal');
  } catch (error) {
    console.error('[TranscriptCheckpointStorage] Failed to clear checkpoints:', error);
    // Don't throw - cleanup failures shouldn't break the flow
  } finally {
    db.close();
  }
}
