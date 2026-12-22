import { afterEach, describe, expect, it, vi } from "vitest";

function headers(values: Record<string, string>) {
  return new Headers(values);
}

async function loadClientIp(
  mode: "cloud" | "self-hosted",
  header?: string,
) {
  vi.stubEnv("REQUO_DEPLOYMENT_MODE", mode);
  vi.stubEnv("REQUO_CLIENT_IP_HEADER", header ?? "");
  vi.resetModules();
  return import("@/lib/client-ip");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("client IP resolution", () => {
  it("uses only cf-connecting-ip on cloud", async () => {
    const { getClientIpAddress, getClientIpHeaderName } = await loadClientIp(
      "cloud",
      "x-real-ip",
    );

    expect(getClientIpHeaderName()).toBe("cf-connecting-ip");
    expect(
      getClientIpAddress(
        headers({
          "cf-connecting-ip": "203.0.113.10",
          "x-forwarded-for": "198.51.100.7",
          "x-real-ip": "192.0.2.4",
        }),
      ),
    ).toBe("203.0.113.10");
    expect(
      getClientIpAddress(
        headers({
          "x-forwarded-for": "198.51.100.7",
          "x-real-ip": "192.0.2.4",
        }),
      ),
    ).toBeNull();
  });

  it("reads only the configured header on self-hosted", async () => {
    const { getClientIpAddress, getClientIpHeaderName } = await loadClientIp(
      "self-hosted",
    );

    expect(getClientIpHeaderName()).toBe("x-real-ip");
    expect(
      getClientIpAddress(
        headers({
          "x-real-ip": "203.0.113.10",
          "cf-connecting-ip": "198.51.100.7",
          "x-forwarded-for": "192.0.2.4",
        }),
      ),
    ).toBe("203.0.113.10");
    expect(
      getClientIpAddress(headers({ "x-forwarded-for": "192.0.2.4" })),
    ).toBeNull();
  });

  it("honors REQUO_CLIENT_IP_HEADER on self-hosted", async () => {
    const { getClientIpAddress, getClientIpHeaderName } = await loadClientIp(
      "self-hosted",
      "CF-Connecting-IP",
    );

    expect(getClientIpHeaderName()).toBe("cf-connecting-ip");
    expect(
      getClientIpAddress(
        headers({
          "cf-connecting-ip": "203.0.113.10",
          "x-real-ip": "192.0.2.4",
        }),
      ),
    ).toBe("203.0.113.10");
  });

  it("rejects lists, placeholders, and empty values", async () => {
    const { getClientIpAddress, isUsableClientIp } =
      await loadClientIp("cloud");

    expect(
      getClientIpAddress(
        headers({ "cf-connecting-ip": "203.0.113.10, 198.51.100.7" }),
      ),
    ).toBeNull();
    expect(
      getClientIpAddress(headers({ "cf-connecting-ip": "unknown" })),
    ).toBeNull();
    expect(
      getClientIpAddress(headers({ "cf-connecting-ip": "::" })),
    ).toBeNull();
    expect(
      getClientIpAddress(headers({ "cf-connecting-ip": "   " })),
    ).toBeNull();
    expect(isUsableClientIp("0000:0000:0000:0000:0000:0000:0000:0000")).toBe(
      false,
    );
  });
});
