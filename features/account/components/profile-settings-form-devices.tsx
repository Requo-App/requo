"use client";

/** Active-session list: per-device sign-out, revoke-others, and UA-derived device labels. */

import {
  useEffect,
  useState,
} from "react";
import { useFormStatus } from "react-dom";
import {
  LogOut,
  Monitor,
  Smartphone,
} from "lucide-react";

import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type {
  AccountSessionActionState,
  AccountSessionView,
} from "@/features/account/types";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { cn } from "@/lib/utils";
import { getCachedDateTimeFormat } from "@/lib/intl-format";

import { AccountSection } from "./profile-settings-form-section";
/* -------------------------------------------------------------------------- */
/*  Devices                                                                    */
/* -------------------------------------------------------------------------- */

const initialSessionState: AccountSessionActionState = {};

export function DevicesSection({
  revokeSessionAction,
  revokeOtherSessionsAction,
  sessions,
}: {
  revokeSessionAction: (
    state: AccountSessionActionState,
    formData: FormData,
  ) => Promise<AccountSessionActionState>;
  revokeOtherSessionsAction: (
    state: AccountSessionActionState,
    formData: FormData,
  ) => Promise<AccountSessionActionState>;
  sessions: AccountSessionView[];
}) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [revokedTokens, setRevokedTokens] = useState<string[]>([]);
  const [sessionState, sessionFormAction] = useActionStateWithSonner(
    revokeOtherSessionsAction,
    initialSessionState,
  );
  const [revokeSessionState, revokeSessionFormAction] = useActionStateWithSonner(
    revokeSessionAction,
    initialSessionState,
  );
  const othersRevoked = Boolean(sessionState.success);
  const visibleSessions = sessions.filter(
    (session) =>
      !revokedTokens.includes(session.token ?? "") &&
      (!othersRevoked || session.isCurrent),
  );

  useEffect(() => {
    if (sessionState.success || revokeSessionState.success) {
      scheduleRefresh();
    }
  }, [revokeSessionState.success, scheduleRefresh, sessionState.success]);

  function handleRevokeSubmit(event: React.FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const token = formData.get("token");

    if (typeof token === "string" && token.length > 0) {
      setRevokedTokens((current) =>
        current.includes(token) ? current : [...current, token],
      );
    }
  }

  const hasOtherSessions = visibleSessions.some(
    (session) => !session.isCurrent,
  );

  return (
    <AccountSection
      title="Devices"
      description="Devices with an active session on your account"
    >
      <div className="flex flex-col gap-2">
        {visibleSessions.length > 0 ? (
          visibleSessions.map((session) => (
            <div
              className="flex items-center gap-3 rounded-xl border border-border/70 px-4 py-3"
              key={session.id}
            >
              {getSessionIcon(session.userAgent)}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {formatDeviceTitle(session.userAgent)}{" "}
                  <span className="font-normal text-muted-foreground">
                    {getSessionMeta(session)}
                  </span>
                </p>
              </div>
              {session.isCurrent ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary-ink">
                  <span aria-hidden="true" className="size-1 rounded-full bg-current" />
                  This device
                </span>
              ) : session.token ? (
                <form action={revokeSessionFormAction} onSubmit={handleRevokeSubmit}>
                  <input name="token" type="hidden" value={session.token} />
                  <SessionRowSignOutButton
                    label={`Sign out ${formatDeviceTitle(session.userAgent)}`}
                  />
                </form>
              ) : null}
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-border/70 px-4 py-3 text-sm text-muted-foreground">
            No active sessions were returned for this account.
          </div>
        )}
      </div>

      {revokeSessionState.error ? (
        <p className="text-sm text-destructive-ink">{revokeSessionState.error}</p>
      ) : null}

      {hasOtherSessions ? (
        <div className="flex justify-start">
          <form action={sessionFormAction}>
            <RevokeOtherSessionsSubmitButton />
          </form>
        </div>
      ) : null}
    </AccountSection>
  );
}

function SessionRowSignOutButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <Button
      aria-label={label}
      disabled={pending}
      size="sm"
      type="submit"
      variant="ghost"
    >
      {pending ? (
        <>
          <Spinner data-icon="inline-start" aria-hidden="true" />
          Signing out...
        </>
      ) : (
        "Sign out"
      )}
    </Button>
  );
}

function RevokeOtherSessionsSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button disabled={pending} type="submit" variant="outline" size="sm">
      {pending ? (
        <>
          <Spinner data-icon="inline-start" aria-hidden="true" />
          Signing out other sessions...
        </>
      ) : (
        <>
          <LogOut data-icon="inline-start" />
          Sign out other devices
        </>
      )}
    </Button>
  );
}

function getSessionMeta(session: AccountSessionView) {
  const lastActive = session.updatedAt ?? session.createdAt;
  const relative = lastActive ? formatRelativeTime(lastActive) : null;
  const parts = [
    relative ? `Last active ${relative}` : null,
    session.ipAddress,
  ].filter((part): part is string => Boolean(part));

  return parts.length > 0 ? parts.join(" · ") : "Session details unavailable";
}

function formatRelativeTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const diffMs = Date.now() - date.getTime();

  if (diffMs < 60 * 1000) {
    return "now";
  }

  const diffMinutes = Math.floor(diffMs / (60 * 1000));

  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);

  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  const diffDays = Math.floor(diffHours / 24);

  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }

  return getCachedDateTimeFormat(undefined, {
    dateStyle: "medium",
  }).format(date);
}

function getSessionIcon(userAgent: string | null) {
  const isMobile =
    typeof userAgent === "string" &&
    /(iphone|ipad|ipod|android|mobile)/i.test(userAgent);
  const Icon = isMobile ? Smartphone : Monitor;

  return (
    <Icon
      aria-hidden="true"
      className={cn("size-4 shrink-0 text-muted-foreground")}
    />
  );
}

function formatDeviceTitle(userAgent: string | null) {
  const parsed = parseUserAgent(userAgent);

  if (!parsed.browser && !parsed.os) {
    return "Unknown device";
  }

  if (!parsed.browser) {
    return parsed.os;
  }

  if (!parsed.os) {
    return parsed.browser;
  }

  return `${parsed.browser} on ${parsed.os}`;
}

function parseUserAgent(userAgent: string | null) {
  const ua = typeof userAgent === "string" ? userAgent : "";

  return {
    browser: detectBrowser(ua),
    os: detectOs(ua),
  };
}

function detectBrowser(ua: string) {
  if (!ua) {
    return null;
  }

  if (/edg\//i.test(ua)) {
    return "Edge";
  }

  if (/chrome\//i.test(ua) && !/edg\//i.test(ua) && !/opr\//i.test(ua)) {
    return "Chrome";
  }

  if (/firefox\//i.test(ua)) {
    return "Firefox";
  }

  if (/safari\//i.test(ua) && !/chrome\//i.test(ua) && !/crios\//i.test(ua)) {
    return "Safari";
  }

  return null;
}

function detectOs(ua: string) {
  if (!ua) {
    return null;
  }

  if (/windows nt/i.test(ua)) {
    return "Windows";
  }

  if (/android/i.test(ua)) {
    return "Android";
  }

  if (/(iphone|ipad|ipod)/i.test(ua)) {
    return "iOS";
  }

  if (/mac os x/i.test(ua)) {
    return "macOS";
  }

  if (/linux/i.test(ua)) {
    return "Linux";
  }

  return null;
}

