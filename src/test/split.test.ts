import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILES } from "../lib/profiles";
import { buildModel } from "../model";
import { plainTitle, tidy } from "../lib/split";
import { backloggd, catalog, details, game, list } from "./fixture";

describe("the split catalog", () => {
  it("scores every game exactly as the full catalog does", () => {
    const [slim, full] = [list, catalog].map((c) => buildModel(c, DEFAULT_PROFILES, backloggd));
    for (const p of DEFAULT_PROFILES)
      for (const g of catalog.games) {
        const [a, b] = [slim, full].map((m) => m.scored(p.id)!.get(g.id)!);
        expect([a.m, a.fits]).toEqual([b.m, b.fits]);
      }
  });
  it("keeps every game, and has details for each", () => {
    expect(list.games.map((g) => g.id)).toEqual(catalog.games.map((g) => g.id));
    expect([...details.keys()]).toEqual(catalog.games.map((g) => g.id));
  });
  it("puts notes and sources with the game they belong to", () => {
    const g = catalog.games[0];
    expect(details.get(g.id)!.blurbs).toEqual({ couch: { text: "Why it suits.", caveat: "Why it might not." } });
    expect(details.get(g.id)!.couchSources).toEqual(g.couch.sources);
    expect(details.get(catalog.games[1].id)!.blurbs).toEqual({});
    expect(list.blurbCount).toBe(1);
  });
  it("prices only leaving games and describes only coming ones in the list", () => {
    const of = (t: string) => list.games.find((g) => g.id === game(t).id)!;
    expect(of("FINAL FANTASY").price).toEqual(game("FINAL FANTASY").price);
    expect(of("Balatro").price).toBeUndefined();
    expect(of("Fable").description).toBe(game("Fable").description);
    expect(of("Balatro").description).toBeUndefined();
  });
  it("falls back to another picture when there's no cover", () => {
    expect(list.games.every((g) => g.images.poster)).toBe(true);
  });
});

describe("tidying what the sources got wrong", () => {
  const now = Date.parse("2026-12-28T00:00:00Z");
  it("reads Microsoft's year 9998 as no date yet", () => {
    expect(tidy(game("Fable", { entryDate: "9998-12-30T00:00:00Z" }), now).entryDate).toBeNull();
    expect(tidy(game("Fable"), now).entryDate).toBe(game("Fable").entryDate);
  });
  it("drops hours that aren't a story's length", () => {
    expect(game("Fortnite").ttb!.main).toBeGreaterThan(3000);
    expect(tidy(game("Fortnite"), now).ttb).toBeNull();
    expect(tidy(game("Visions of Mana"), now).ttb!.main).toBe(40);
  });
  it("gives a game that isn't out no hours, but trusts one whose date is only a placeholder", () => {
    expect(game("Fable").ttb).not.toBeNull(); // an older Fable's
    expect(tidy(game("Fable"), now).ttb).toBeNull();
    expect(tidy(game("Balatro", { releaseDate: "9998-12-30T00:00:00Z" }), now).ttb).not.toBeNull();
  });
  it("shortens store titles and leaves real ones alone", () => {
    const t = ["It Takes Two - Digital Version", "The Crew Motorfest -", "Halo Wars 2: Standard Edition", "Call of Duty: Modern Warfare - Digital Standard Edition", "Call of Duty: WWII", "Mortal Kombat 1", "DOOM + DOOM II", "Call of Duty: Vanguard - Cross-Gen Bundle", "Bluey: The Videogame"];
    expect(t.map(plainTitle)).toEqual(["It Takes Two", "The Crew Motorfest", "Halo Wars 2", "Call of Duty: Modern Warfare", "Call of Duty: WWII", "Mortal Kombat 1", "DOOM + DOOM II", "Call of Duty: Vanguard", "Bluey: The Videogame"]);
  });
});
