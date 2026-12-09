/** Upstash Redis client provisioning and operation timeouts for the cache layer. */
import "server-only";

import { Redis } from "@upstash/redis";

import { env } from "@/lib/env";

// ---------------------------------------------------------------------------
// Redis client initialization
// ---------------------------------------------------------------------------

export const OPERATION_TIMEOUT_MS = 2_000;

function createRedisClient(): Redis | null {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    console.warn(
      "[cache-layer] Redis unavailable: missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN. Using in-memory fallback.",
    );
    return null;
  }

  try {
    const client = new Redis({
      url,
      token,
      automaticDeserialization: true,
      retry: {
        retries: 0,
      },
    });
    return client;
  } catch (error) {
    console.warn(
      "[cache-layer] Redis client creation failed, using in-memory fallback:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

let redisClient: Redis | null = null;
let redisInitialized = false;

export function getRedis(): Redis | null {
  if (!redisInitialized) {
    redisClient = createRedisClient();
    redisInitialized = true;
  }
  return redisClient;
}

// ---------------------------------------------------------------------------
// Timeout helper
// ---------------------------------------------------------------------------

/**
 * The client gave up before Redis answered. The command may still have
 * executed, so callers that have a fallback path must decide whether an
 * unconfirmed write is acceptable instead of silently retrying it locally.
 */
export class CacheOperationTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Operation timed out after ${timeoutMs}ms`);
    this.name = "CacheOperationTimeoutError";
  }
}

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new CacheOperationTimeoutError(timeoutMs));
    }, timeoutMs);

    promise
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

// ---------------------------------------------------------------------------
// In-memory helpers
