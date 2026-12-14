import { describe, expect, it } from "vite-plus/test";

import {
  buildContentSecurityPolicy,
  getContentSecurityPolicyHeader,
  type CspOptions,
} from "@/lib/security/csp";

const production: CspOptions = {
  analyticsEnabled: true,
  isProduction: true,
  turnstileSiteKey: "site-key",
};
const development: CspOptions = {
  analyticsEnabled: true,
  isProduction: false,
};

function directive(policy: string, name: string): string {
  const value = policy
    .split("; ")
    .find((entry) => entry === name || entry.startsWith(`${name} `));

  if (!value) {
    throw new Error(`Missing CSP directive: ${name}`);
  }

  return value;
}

describe("content security policy", () => {
  it("maps the CSP mode to the matching response header", () => {
    expect(getContentSecurityPolicyHeader("report-only", production).key).toBe(
      "Content-Security-Policy-Report-Only",
    );
    expect(getContentSecurityPolicyHeader("enforce", production).key).toBe(
      "Content-Security-Policy",
    );
  });

  it("keeps a static production policy with no nonce or eval", () => {
    const policy = buildContentSecurityPolicy(production);

    expect(policy).not.toContain("nonce-");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(directive(policy, "script-src")).toBe(
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    );
    expect(directive(policy, "script-src-attr")).toBe("script-src-attr 'none'");
    expect(directive(policy, "style-src")).toBe(
      "style-src 'self' 'unsafe-inline'",
    );
    expect(directive(policy, "img-src")).toBe(
      "img-src 'self' data: blob: https:",
    );
    expect(directive(policy, "connect-src")).toBe("connect-src 'self'");
    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(policy, "object-src")).toBe("object-src 'none'");
    expect(directive(policy, "base-uri")).toBe("base-uri 'self'");
    expect(directive(policy, "form-action")).toBe("form-action 'self'");
    expect(directive(policy, "worker-src")).toBe("worker-src 'self'");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("allows React eval and the Vercel debug scripts only in development", () => {
    const policy = buildContentSecurityPolicy(development);

    expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
    expect(directive(policy, "script-src")).toContain(
      "https://va.vercel-scripts.com",
    );
    expect(directive(policy, "connect-src")).toContain(
      "https://va.vercel-scripts.com",
    );
    expect(directive(policy, "connect-src")).toContain("ws://127.0.0.1:*");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });

  it("derives Supabase REST and Realtime origins from the project URL", () => {
    const policy = buildContentSecurityPolicy({
      ...production,
      supabaseUrl: "https://project-ref.supabase.co/",
    });

    expect(directive(policy, "connect-src")).toBe(
      "connect-src 'self' https://project-ref.supabase.co wss://project-ref.supabase.co",
    );
  });

  it("allows browser uploads to the configured storage origins", () => {
    const policy = buildContentSecurityPolicy({
      ...production,
      storageUploadUrls: [
        "https://bucket.s3.us-east-1.amazonaws.com",
        "https://bucket.account.r2.cloudflarestorage.com/",
        undefined,
      ],
    });

    expect(directive(policy, "connect-src")).toBe(
      "connect-src 'self' https://bucket.s3.us-east-1.amazonaws.com https://bucket.account.r2.cloudflarestorage.com",
    );
  });

  it("derives the Sentry ingest origin from the DSN", () => {
    const policy = buildContentSecurityPolicy({
      ...production,
      sentryDsn: "https://public-key@o123.ingest.sentry.io/456",
    });

    expect(directive(policy, "connect-src")).toBe(
      "connect-src 'self' https://o123.ingest.sentry.io",
    );
  });

  it("never allows third-party chat widget origins", () => {
    const policy = buildContentSecurityPolicy(production);

    expect(policy).not.toContain("crisp.chat");
    expect(directive(policy, "worker-src")).toBe("worker-src 'self'");
    expect(directive(policy, "script-src")).not.toContain("crisp.chat");
    expect(directive(policy, "connect-src")).not.toContain("crisp.chat");
    expect(directive(policy, "frame-src")).not.toContain("crisp.chat");
  });

  it("allows Turnstile scripts and frames only when it is configured", () => {
    const enabled = buildContentSecurityPolicy(production);
    const disabled = buildContentSecurityPolicy({
      ...production,
      turnstileSiteKey: null,
    });

    expect(directive(enabled, "script-src")).toContain(
      "https://challenges.cloudflare.com",
    );
    expect(directive(enabled, "frame-src")).toContain(
      "https://challenges.cloudflare.com",
    );
    expect(directive(enabled, "connect-src")).toBe("connect-src 'self'");
    expect(disabled).not.toContain("challenges.cloudflare.com");
  });

  it("omits Vercel script origins when analytics is disabled", () => {
    const policy = buildContentSecurityPolicy({
      ...development,
      analyticsEnabled: false,
    });
    expect(policy).not.toContain("va.vercel-scripts.com");
  });

  it("accepts validated extra origins from configuration", () => {
    const policy = buildContentSecurityPolicy({
      ...production,
      extra: {
        connectSrc: ["https://api.example.com"],
        frameSrc: ["https://embed.example.com"],
        scriptSrc: ["https://cdn.example.com"],
        styleSrc: ["https://styles.example.com"],
      },
    });
    expect(directive(policy, "script-src")).toContain("https://cdn.example.com");
    expect(directive(policy, "connect-src")).toContain("https://api.example.com");
    expect(directive(policy, "frame-src")).toContain("https://embed.example.com");
    expect(directive(policy, "style-src")).toContain("https://styles.example.com");
  });

  it("ignores malformed optional origins instead of failing the build", () => {
    const policy = buildContentSecurityPolicy({
      ...production,
      sentryDsn: "not a url",
      supabaseUrl: "also not a url",
    });

    expect(policy).not.toContain("not a url");
    expect(policy).not.toContain("also not a url");
    expect(directive(policy, "connect-src")).toBe("connect-src 'self'");
  });

  it.each(["localhost:54321", "data:text/plain,hello", "ftp://example.com"])(
    "ignores non-HTTP optional origins (%s) without failing configuration loading",
    (origin) => {
      const policy = buildContentSecurityPolicy({
        ...production,
        supabaseUrl: origin,
        sentryDsn: origin,
      });

      expect(directive(policy, "connect-src")).toBe("connect-src 'self'");
    },
  );

  it("deduplicates repeated origins", () => {
    const policy = buildContentSecurityPolicy({
      ...production,
      sentryDsn: "https://project-ref.supabase.co/sentry",
      supabaseUrl: "https://project-ref.supabase.co",
    });

    expect(
      directive(policy, "connect-src").match(
        /https:\/\/project-ref\.supabase\.co/g,
      ),
    ).toHaveLength(1);
  });

  it("serializes one line so the header cannot be split", () => {
    expect(buildContentSecurityPolicy(production)).not.toMatch(/[\r\n]/);
  });
});
