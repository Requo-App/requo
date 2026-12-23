import { describe, expect, it } from "vitest";

import { getThemeInitScript } from "@/features/theme/init-script";

describe("getThemeInitScript", () => {
  it("escapes values embedded in the inline script", () => {
    const script = getThemeInitScript({
      cookieKey: 'x&";alert(1);//</script><script>alert(2)</script>',
      storageKey: "line\u2028separator",
    });

    expect(script).not.toContain("</script");
    expect(script).toContain("\\u003c/script");
    expect(script).toContain("\\u0026");
    expect(script).toContain("\\u2028");
  });
});
