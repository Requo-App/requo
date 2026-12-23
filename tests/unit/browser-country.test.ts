import { describe, expect, it } from "vitest";

import { detectBrowserCountryCode } from "@/features/businesses/locale";

describe("detectBrowserCountryCode", () => {
  it("returns the region from the first supported language tag", () => {
    expect(detectBrowserCountryCode(["en-PH"])).toBe("PH");
    expect(detectBrowserCountryCode(["fil-PH", "en-US"])).toBe("PH");
    expect(detectBrowserCountryCode(["xx-YY", "en-US"])).toBe("US");
  });

  it("returns null when no tag carries a supported region", () => {
    expect(detectBrowserCountryCode([])).toBeNull();
    expect(detectBrowserCountryCode(["en"])).toBeNull();
    expect(detectBrowserCountryCode(["xx-YY"])).toBeNull();
  });
});
