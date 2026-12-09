/** In-memory fallback store for the distributed cache layer (bounded, TTL'd). */
import "server-only";
export type InMemoryEntry = {
  value: unknown;
  expiresAt: number;
};

const inMemoryStore = new Map<string, InMemoryEntry>();

/**
 * The in-memory fallback is a hard cap on memory: keys such as
 * `embed:<sha256>` and `dedup:<sha256>` are one per distinct input, so a
 * long-lived process would otherwise accumulate every value it ever wrote.
 */
const IN_MEMORY_MAX_ENTRIES = 2_000;

/** Drop expired entries, then the oldest ones, when the store is over cap. */
function evictInMemory(): void {
  if (inMemoryStore.size <= IN_MEMORY_MAX_ENTRIES) return;

  const now = Date.now();
  for (const [key, entry] of inMemoryStore) {
    if (now > entry.expiresAt) {
      inMemoryStore.delete(key);
    }
  }

  // Still over cap: drop the oldest entries (Map preserves insertion order).
  while (inMemoryStore.size > IN_MEMORY_MAX_ENTRIES) {
    const oldest = inMemoryStore.keys().next();
    if (oldest.done) break;
    inMemoryStore.delete(oldest.value);
  }
}

export function getFromMemory<T>(key: string): T | null {
  const entry = inMemoryStore.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    inMemoryStore.delete(key);
    return null;
  }

  return entry.value as T;
}

/** Raw in-knowledge entry, including its expiry, for window-aware settlement. */
export function getMemoryEntry(key: string): InMemoryEntry | null {
  const entry = inMemoryStore.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    inMemoryStore.delete(key);
    return null;
  }

  return entry;
}

export function setInMemory(key: string, value: unknown, ttlSeconds: number): void {
  const expiresAt = Date.now() + ttlSeconds * 1000;
  inMemoryStore.set(key, { value, expiresAt });
  evictInMemory();
}

/** Write without restarting the window's clock. */
export function setInMemoryUntil(key: string, value: unknown, expiresAt: number): void {
  inMemoryStore.set(key, { value, expiresAt });
  evictInMemory();
}

export function deleteFromMemory(key: string): void {
  inMemoryStore.delete(key);
}
