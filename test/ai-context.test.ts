import { describe, expect, it } from "vitest";
import { buildExposureSummaryForAi } from "../src/shared/ai-context.js";
import type { PickRow } from "../src/shared/types.js";

function row(r: Partial<PickRow> & Pick<PickRow, "draftEntry" | "appearance">): PickRow {
  return {
    tournament: "",
    firstName: "",
    lastName: "",
    position: "",
    team: "",
    pickNumber: "",
    ...r,
  };
}

describe("buildExposureSummaryForAi", () => {
  it("includes entry count and top lines", () => {
    const picks: PickRow[] = [
      row({
        draftEntry: "e1",
        appearance: "a1",
        firstName: "A",
        lastName: "One",
        position: "WR",
        team: "TB",
      }),
      row({ draftEntry: "e2", appearance: "a1" }),
    ];
    const text = buildExposureSummaryForAi(picks, {}, null, {}, 10);
    expect(text).toContain("Distinct entries in scope: 2");
    expect(text).toContain("A One");
    expect(text).toContain("WR");
    expect(text).toContain("TB");
    expect(text).toMatch(/%\s*\(/);
  });
});
