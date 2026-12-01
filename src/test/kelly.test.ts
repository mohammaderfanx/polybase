import { describe, expect, it } from "vitest";
import { kellySize } from "@/lib/kelly";
describe("binary contract Kelly calculator", () => {
  it("sizes half Kelly at a 60% estimate and 50¢ all-in price", () => {
    const result = kellySize(0.6, 0.5, 1000, 0.5);
    expect(result?.allocation).toBeCloseTo(0.1); expect(result?.budget).toBeCloseTo(100);
    expect(result?.shares).toBe(199);
  });
  it("does not buy when the all-in price exceeds estimated probability", () => {
    expect(kellySize(0.4, 0.5, 1000, 1)?.shares).toBe(0);
  });
  it("rejects impossible probabilities and prices", () => {
    expect(kellySize(1.1, 0.5, 1000, 1)).toBeNull();
    expect(kellySize(0.6, 1, 1000, 1)).toBeNull();
  });
});