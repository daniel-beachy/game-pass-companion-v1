import { describe, expect, it } from "vitest";
import { backlogIndex } from "../lib/engine";
import { DEFAULT_PROFILES } from "../lib/profiles";
import { buildModel, fitsFor, ranked } from "../model";
import { backloggd, catalog, game, profile } from "./fixture";

const model = buildModel(catalog, DEFAULT_PROFILES, backloggd);
const titles = (id: string, hidePlayed = true) => ranked(model, profile(id), () => true, hidePlayed).map((s) => s.g.title);

describe("played and backlog matching", () => {
  it("matches on the IGDB id, not the title", () => {
    const i = backlogIndex(backloggd);
    expect(i.get(game("Hollow Knight: Voidheart").igdb!.id)).toMatchObject({ played: true, rating: 10 });
    expect(i.get(game("Hollow Knight: Silksong").igdb!.id)).toMatchObject({ played: false, playing: true, backlog: true });
    expect(i.get(game("House Flipper").igdb!.id)).toBeUndefined();
  });
  it("a game on the played and playing lists keeps its rating", () => {
    const e = { igdbId: 5, slug: "x", title: "X", rating: 8 };
    const i = backlogIndex({ user: "a", importedAt: "", lists: { played: [e], playing: [{ ...e, rating: null }], backlog: [], wishlist: [] } });
    expect(i.get(5)).toEqual({ played: true, playing: true, backlog: false, wishlist: false, rating: 8 });
  });
  it("no lists, no matches", () => expect(backlogIndex(null).size).toBe(0));
  it("hides played games only when asked", () => {
    expect(titles("dan")).not.toContain("Balatro");
    expect(titles("dan", false)).toContain("Balatro");
  });
  it("a profile that doesn't use Backloggd keeps every game", () => {
    expect(titles("taylor")).toContain("Balatro");
  });
  it("a game on the backlog scores higher", () => {
    const plain = buildModel(catalog, DEFAULT_PROFILES, null);
    const id = game("Hollow Knight: Silksong").id;
    expect(model.byProfile.get("dan")!.get(id)!.m.score).toBeGreaterThan(plain.byProfile.get("dan")!.get(id)!.m.score);
  });
});

describe("ranking", () => {
  it("is best first and holds only games that fit", () => {
    const list = ranked(model, profile("couch"));
    expect(list[0].g.title).toContain("It Takes Two");
    expect(list.map((s) => s.m.score)).toEqual(list.map((s) => s.m.score).sort((a, b) => b - a));
    expect(list.every((s) => s.g.couch.supported)).toBe(true);
  });
  it("names the profiles a game suits", () => {
    expect(fitsFor(model, DEFAULT_PROFILES, game("Overcooked").id).map((x) => x.p.id)).toContain("party");
    expect(fitsFor(model, DEFAULT_PROFILES, "nope")).toEqual([]);
  });
});
