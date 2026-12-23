import "server-only";

import postgres from "postgres";

import { getDatabaseConnectionOptions } from "@/lib/db/connection-options";
import { isSelfHostedDeployment } from "@/lib/deployment";
import { env } from "@/lib/env";

// Arbitrary application-wide key for the session advisory lock that serializes
// user creation while the self-hosted first-admin bootstrap is evaluated.
const signupBootstrapLockKey = "7091623504912384";

const userCreatingAuthPaths = new Set([
  "/api/auth/sign-up/email",
  "/api/auth/magic-link/verify",
]);

export function isUserCreatingAuthRequest(request: { url: string }) {
  let pathname: string;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return false;
  }

  return (
    userCreatingAuthPaths.has(pathname) ||
    pathname.startsWith("/api/auth/callback/")
  );
}

let lockSql: postgres.Sql | undefined;

function getLockSql() {
  lockSql ??= postgres(env.DATABASE_URL, {
    ...getDatabaseConnectionOptions(env.DATABASE_URL),
    max: 1,
  });
  return lockSql;
}

async function withSignupAdvisoryLock<T>(run: () => Promise<T>): Promise<T> {
  const reserved = await getLockSql().reserve();
  try {
    await reserved`SELECT pg_advisory_lock(${signupBootstrapLockKey}::bigint)`;
    try {
      return await run();
    } finally {
      await reserved`SELECT pg_advisory_unlock(${signupBootstrapLockKey}::bigint)`;
    }
  } finally {
    reserved.release();
  }
}

export function withSignupBootstrapLock<
  T extends (request: Request, ...args: never[]) => Promise<Response>,
>(handler: T): T {
  const wrapped = async (request: Request) => {
    if (!isSelfHostedDeployment() || !isUserCreatingAuthRequest(request)) {
      return handler(request);
    }

    return withSignupAdvisoryLock(() => handler(request));
  };

  return wrapped as unknown as T;
}
