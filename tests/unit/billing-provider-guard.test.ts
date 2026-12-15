import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/lib/env", () => ({
  env: {
    REQUO_BILLING_DRIVER: "polar",
    REQUO_DEPLOYMENT_MODE: "cloud",
  },
}));

import { getBillingDriver, isBillingProviderEnabled } from "@/lib/deployment";

describe("billing provider selection", () => {
  it("only enables the provider selected by the billing driver", () => {
    expect(getBillingDriver()).toBe("polar");
    expect(isBillingProviderEnabled("polar")).toBe(true);
  });
});
