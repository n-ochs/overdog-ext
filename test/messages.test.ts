import { describe, expect, it } from "vitest";
import { INJECT_MSG_SOURCE } from "../src/shared/messages.js";

describe("messages", () => {
  it("uses a stable bridge id for page ↔ content postMessage", () => {
    expect(INJECT_MSG_SOURCE).toBe("overdog-exposure-inject");
  });
});
