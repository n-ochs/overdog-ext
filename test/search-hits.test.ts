import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseExposureCsv } from "../src/shared/exposure.js";
import { computeSearchHits } from "../src/shared/search-hits.js";
import type { PickRow } from "../src/shared/types.js";

const here = dirname(fileURLToPath(import.meta.url));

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

function expectSortedByPctDesc(hits: { pct: number }[]) {
  for (let i = 0; i < hits.length - 1; i++) {
    expect(hits[i].pct).toBeGreaterThanOrEqual(hits[i + 1].pct - 1e-9);
  }
}

describe("computeSearchHits", () => {
  it("returns empty when there are no picks and no player index", () => {
    expect(computeSearchHits([], {}, null, "")).toEqual([]);
  });

  it("sorts by exposure % descending (higher % first)", () => {
    const picks: PickRow[] = [
      row({
        draftEntry: "e1",
        appearance: "app-rare",
        firstName: "Rare",
        lastName: "Player",
      }),
      row({
        draftEntry: "e1",
        appearance: "app-common",
        firstName: "Common",
        lastName: "Player",
      }),
      row({
        draftEntry: "e2",
        appearance: "app-common",
      }),
      row({
        draftEntry: "e3",
        appearance: "app-common",
      }),
    ];
    const hits = computeSearchHits(picks, {}, null, "");
    expectSortedByPctDesc(hits);
    const common = hits.find((h) => h.id === "app-common");
    const rare = hits.find((h) => h.id === "app-rare");
    expect(common).toBeDefined();
    expect(rare).toBeDefined();
    expect(common!.pct).toBeGreaterThan(rare!.pct);
    expect(hits[0].id).toBe("app-common");
  });
});

/**
 * Regression: the popup used to update `latest` on import but not re-derive the list from the
 * new picks, so % order stayed stale until the popup was closed. The UI must re-call
 * computeSearchHits (via refreshSnapshot) after every successful snapshot load.
 */
describe("computeSearchHits after new snapshot data (regression)", () => {
  it("changes hit list and % ordering when picks go from empty to imported CSV (real fixture)", () => {
    const text = readFileSync(join(here, "fixtures/sample-exposures.csv"), "utf8");
    const { rows: imported } = parseExposureCsv(text);
    expect(imported.length).toBeGreaterThan(0);

    const beforeImport: PickRow[] = [];
    const hitsBefore = computeSearchHits(beforeImport, {}, null, "");
    const hitsAfter = computeSearchHits(imported, {}, null, "");

    expect(hitsBefore).toEqual([]);
    expect(hitsAfter.length).toBeGreaterThan(0);
    expectSortedByPctDesc(hitsAfter);
  });

  it("recomputes order when the same query is run with updated picks (simulates post-import refresh)", () => {
    const v1: PickRow[] = [
      row({ draftEntry: "e1", appearance: "aaa", firstName: "A", lastName: "One" }),
    ];
    const v2: PickRow[] = [
      ...v1,
      row({ draftEntry: "e2", appearance: "aaa" }),
      row({ draftEntry: "e2", appearance: "bbb" }),
    ];
    const first = computeSearchHits(v1, {}, null, "");
    const second = computeSearchHits(v2, {}, null, "");
    expect(first).toHaveLength(1);
    expect(second.length).toBeGreaterThanOrEqual(2);
    expectSortedByPctDesc(second);
    expect(second[0].id).toBe("aaa");
    expect(second[0].pct).toBe(100);
  });
});
