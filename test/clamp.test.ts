import { describe, expect, it } from "vitest";
import { clamp } from "../src/shared/clamp.js";

describe("clamp", () => {
  it("clamps high values down", () => {
    expect(clamp(100, 0, 10)).toBe(10);
  });

  it("clamps low values up", () => {
    expect(clamp(-5, 0, 10)).toBe(0);
  });

  it("leaves values inside the range", () => {
    expect(clamp(3, 0, 10)).toBe(3);
  });

  it("handles equal min and max", () => {
    expect(clamp(99, 7, 7)).toBe(7);
  });
});
