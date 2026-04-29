import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  computeExposure,
  exposurePercent,
  formatPlayerLabel,
  parseExposureCsv,
  uniqueTournaments,
} from "../src/shared/exposure.js";

const here = dirname(fileURLToPath(import.meta.url));

describe("parseExposureCsv", () => {
  it("records Papa Parse errors in warnings (real parser)", () => {
    const broken = `Appearance,Draft Entry,Tournament,First Name,Last Name,Team,Position,Draft,Pick Number
"unclosed-quote,row,unquoted
`;
    const { warnings, rows } = parseExposureCsv(broken);
    expect(warnings.some((w) => w.includes("Quotes") || w.includes("Delimiter"))).toBe(true);
    expect(Array.isArray(rows)).toBe(true);
  });

  it("parses real on-disk CSV fixture with Papa Parse (no mocks)", () => {
    const text = readFileSync(join(here, "fixtures/sample-exposures.csv"), "utf8");
    const { rows, warnings } = parseExposureCsv(text);
    expect(warnings.length).toBe(0);
    expect(rows).toHaveLength(3);
    expect(rows[0]?.appearance).toBe("9a699b6c-b060-4d9c-b8d0-b5c0b3f054c6");
    expect(rows[0]?.draftEntry).toBe("e1");
    expect(rows[1]?.draftEntry).toBe("e1");
    expect(rows[2]?.draftEntry).toBe("e2");
  });
});

describe("computeExposure", () => {
  it("counts distinct entries per appearance (real parsed rows)", () => {
    const text = readFileSync(join(here, "fixtures/sample-exposures.csv"), "utf8");
    const { rows } = parseExposureCsv(text);
    const all = computeExposure(rows, null);
    expect(all.denominator).toBe(2);
    expect(all.exposureByAppearance["9a699b6c-b060-4d9c-b8d0-b5c0b3f054c6"]).toBe(1);
    expect(all.exposureByAppearance["1e0284ba-b164-417e-88d9-0aa35f400ed6"]).toBe(1);
    expect(all.exposureByAppearance["e266ed22-3721-426c-8e56-05fcc34a2ee4"]).toBe(1);

    const little = computeExposure(rows, "tourney-little");
    expect(little.denominator).toBe(1);
    expect(little.exposureByAppearance["9a699b6c-b060-4d9c-b8d0-b5c0b3f054c6"]).toBe(1);
    expect(little.exposureByAppearance["1e0284ba-b164-417e-88d9-0aa35f400ed6"]).toBe(1);
    expect(little.exposureByAppearance["e266ed22-3721-426c-8e56-05fcc34a2ee4"]).toBeUndefined();
  });
});

describe("exposurePercent", () => {
  it("returns 0 when denominator is 0", () => {
    expect(exposurePercent(3, 0)).toBe(0);
  });

  it("matches percentage math", () => {
    expect(exposurePercent(1, 4)).toBe(25);
  });
});

describe("uniqueTournaments", () => {
  it("returns sorted unique names", () => {
    const text = readFileSync(join(here, "fixtures/sample-exposures.csv"), "utf8");
    const { rows } = parseExposureCsv(text);
    expect(uniqueTournaments(rows)).toEqual(["tourney-little", "tourney-other"]);
  });
});

describe("formatPlayerLabel", () => {
  it("formats from real row fields", () => {
    const text = readFileSync(join(here, "fixtures/sample-exposures.csv"), "utf8");
    const { rows } = parseExposureCsv(text);
    const r = rows[0];
    expect(r).toBeDefined();
    expect(formatPlayerLabel(r!)).toContain("Emeka");
    expect(formatPlayerLabel(r!)).toContain("|");
  });
});
