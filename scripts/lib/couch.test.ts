import { describe, expect, it } from "vitest";
import { buildCouch, storeMax, type Override } from "./couch.ts";
import overrides from "../../data/overrides.json";

const store = (coop: string | null, multiplayer: string | null) => [
  ...(coop ? [{ Name: "XblLocalCoop", LocalizedName: `Xbox local co-op (${coop})` }] : []),
  ...(multiplayer ? [{ Name: "XblLocalMultiPlayer", LocalizedName: `Xbox local multiplayer (${multiplayer})` }] : []),
];

describe("how many fit on one couch", () => {
  it("takes the store's multiplayer count over its co-op count", () => {
    expect(storeMax(8, 4)).toBe(4); // Rocket League
    expect(storeMax(4, 2)).toBe(2); // Garden Warfare 2
    expect(storeMax(2, 4)).toBe(4); // Trackmania Turbo
    expect(storeMax(4, null)).toBe(4);
    expect(storeMax(null, null)).toBeNull();
  });
  it("never believes more than eight, the most an Xbox can take", () => {
    expect(storeMax(4, 20)).toBe(4); // Black Ops Cold War
    expect(storeMax(32, null)).toBeNull();
  });
  it("uses it when putting the sources together", () => {
    expect(buildCouch(store("2-8", "2-4"), null, null)).toMatchObject({ supported: true, max: 4, coop: true, confidence: "single" });
    expect(buildCouch(store("2-32", null), null, null).max).toBe(2);
    expect(buildCouch([], null, null)).toMatchObject({ supported: null, confidence: "unknown" });
  });
  it("lets a hand-checked answer win, with its note", () => {
    const c = buildCouch(store("2-8", null), null, null, (overrides as Record<string, Override>)["9P8XKV2D5DZ5"]);
    expect(c).toMatchObject({ supported: true, max: 4, splitScreen: true, coop: true, confidence: "verified" });
    expect(c.note).toContain("Split-screen for up to 4");
  });
});

describe("data/overrides.json", () => {
  it.each(Object.entries(overrides as Record<string, Override>))("%s is something the refresh can use", (_key, o) => {
    expect(Object.keys(o).filter((k) => !["title", "source", "couch", "ttb", "addTags", "removeTags"].includes(k))).toEqual([]);
    if (o.couch) {
      expect(Object.keys(o.couch).filter((k) => !["supported", "max", "splitScreen", "coop", "note"].includes(k))).toEqual([]);
      expect(typeof o.couch.supported).toBe("boolean");
      if (o.couch.supported) expect(o.couch.max).toSatisfy((n: number) => n >= 2 && n <= 8);
    }
    if (o.source) expect(o.source).toMatch(/^https:\/\//);
  });
});
