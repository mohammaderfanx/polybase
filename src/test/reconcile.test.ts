import { describe, expect, it } from "vitest";
import { diffHoldings } from "@/lib/reconcile";
import { throttle } from "@/lib/rate-limit";

describe("diffHoldings", () => {
  it("flags missing, extra and size mismatches, ignoring tiny noise", () => {
    const d = diffHoldings(
      [{ market_key: "A", outcome: "Yes", shares: 100 }, { market_key: "B", outcome: "No", shares: 50 }, { market_key: "C", outcome: "Yes", shares: 10.004 }],
      [{ market_key: "A", outcome: "Yes", shares: 80 }, { market_key: "C", outcome: "yes", shares: 10 }, { market_key: "D", outcome: "Yes", shares: 5 }],
    );
    const by = Object.fromEntries(d.map((x) => [x.market_key, x.kind]));
    expect(by).toEqual({ A: "size_mismatch", B: "missing_on_venue", D: "missing_locally" });
  });
});

describe("throttle", () => {
  it("spaces calls in the same bucket", async () => {
    const t = Date.now();
    await Promise.all([throttle("t", 40), throttle("t", 40), throttle("t", 40)]);
    expect(Date.now() - t).toBeGreaterThanOrEqual(75);
  });
});
