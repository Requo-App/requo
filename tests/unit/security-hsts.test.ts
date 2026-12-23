import { describe, expect, it } from "vitest";

import {
  getStrictTransportSecurityHeader,
  resolveStrictTransportSecurityHeader,
} from "@/lib/security/hsts";

const strict = "max-age=63072000; includeSubDomains; preload";
const minimal = "max-age=63072000";

describe("strict transport security", () => {
  it("omits HSTS outside production", () => {
    expect(
      resolveStrictTransportSecurityHeader({
        isProduction: false,
        selfHosted: false,
      }),
    ).toBeNull();
    expect(
      resolveStrictTransportSecurityHeader({
        isProduction: false,
        selfHosted: true,
        includeSubdomains: true,
      }),
    ).toBeNull();
  });

  it("keeps the strict cloud policy", () => {
    expect(
      resolveStrictTransportSecurityHeader({
        isProduction: true,
        selfHosted: false,
      }),
    ).toBe(strict);
    expect(
      resolveStrictTransportSecurityHeader({
        isProduction: true,
        selfHosted: false,
        includeSubdomains: false,
      }),
    ).toBe(strict);
  });

  it("uses max-age only on self-hosted until the operator opts in", () => {
    expect(
      resolveStrictTransportSecurityHeader({
        isProduction: true,
        selfHosted: true,
      }),
    ).toBe(minimal);
    expect(
      resolveStrictTransportSecurityHeader({
        isProduction: true,
        selfHosted: true,
        includeSubdomains: true,
      }),
    ).toBe(strict);
  });

  it("reads deployment mode and opt-in from the runtime environment", () => {
    expect(
      getStrictTransportSecurityHeader({
        NODE_ENV: "production",
      } as NodeJS.ProcessEnv),
    ).toBe(strict);
    expect(
      getStrictTransportSecurityHeader({
        NODE_ENV: "production",
        REQUO_DEPLOYMENT_MODE: "self-hosted",
      } as NodeJS.ProcessEnv),
    ).toBe(minimal);
    expect(
      getStrictTransportSecurityHeader({
        NODE_ENV: "production",
        REQUO_DEPLOYMENT_MODE: "self-hosted",
        REQUO_HSTS_INCLUDE_SUBDOMAINS: "true",
      } as NodeJS.ProcessEnv),
    ).toBe(strict);
    expect(
      getStrictTransportSecurityHeader({
        NODE_ENV: "development",
        REQUO_DEPLOYMENT_MODE: "cloud",
      } as NodeJS.ProcessEnv),
    ).toBeNull();
  });
});
