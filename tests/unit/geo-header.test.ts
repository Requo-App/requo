import { describe, expect, it } from "vitest";

import { resolveGeoCountryHeader } from "../../lib/billing/geo-header.mjs";

describe("resolveGeoCountryHeader", () => {
  it("defaults to cf-ipcountry", () => {
    expect(resolveGeoCountryHeader({})).toBe("cf-ipcountry");
    expect(resolveGeoCountryHeader({ GEO_COUNTRY_HEADER: "" })).toBe("cf-ipcountry");
    expect(resolveGeoCountryHeader({ GEO_COUNTRY_HEADER: "  " })).toBe("cf-ipcountry");
  });

  it("returns the trimmed override when configured", () => {
    expect(
      resolveGeoCountryHeader({ GEO_COUNTRY_HEADER: "  x-trusted-country  " }),
    ).toBe("x-trusted-country");
  });
});
