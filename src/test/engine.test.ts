import { describe, expect, it } from "vitest";
import { daysUntil, eligible, fmtH, quality, relabel, scoreGame, seedsFor, steamScore, verdict, whyNot, type Match } from "../lib/engine";
import { TAG_LABELS } from "../lib/tags";
import { backloggd, catalog, game, profile } from "./fixture";

const score = (title: string, p = profile("couch"), patch = {}) => scoreGame(game(title, patch), p, seedsFor(p, catalog.seeds, backloggd));

describe("which games fit a profile", () => {
  it("couch: needs the console, local play, enough seats and co-op", () => {
    const p = profile("couch");
    const g = game("It Takes Two");
    expect(eligible(g, p)).toEqual({ ok: true });
    expect(eligible({ ...g, platforms: { ...g.platforms, console: false } }, p).why).toBe("not on console");
    expect(eligible({ ...g, couch: { ...g.couch, supported: null } }, p).why).toBe("no local play");
    expect(eligible(g, p, 3).why).toBe("max 2 players");
    expect(eligible({ ...g, couch: { ...g.couch, coop: false } }, p).why).toBe("no co-op");
    // Local play with no mention of co-op anywhere: a brawler, so not for the co-op profile.
    expect(game("Nickelodeon").couch.coop).toBeNull();
    expect(eligible(game("Nickelodeon"), p).why).toBe("no co-op");
    expect(eligible(game("Nickelodeon"), profile("party")).ok).toBe(true);
  });
  it("party: a player count nobody listed counts as two", () => {
    const g = game("Gang Beasts");
    expect(eligible(g, profile("party")).ok).toBe(true);
    expect(eligible(g, profile("party", { players: 5 })).ok).toBe(false);
    expect(eligible({ ...g, couch: { ...g.couch, max: null } }, profile("party", { players: 3 })).ok).toBe(false);
  });
  it("solo: leaves out multiplayer-only games", () => {
    expect(eligible(game("Balatro"), profile("dan")).ok).toBe(true);
    expect(eligible(game("Fortnite"), profile("dan")).why).toBe("multiplayer only");
  });
  it("online: needs online play", () => {
    expect(eligible(game("Fortnite"), profile("online")).ok).toBe(true);
    expect(eligible(game("Balatro"), profile("online")).why).toBe("no online play");
  });
  it("dealbreakers win over everything", () => {
    expect(eligible(game("RESIDENT EVIL 2"), profile("taylor")).why).toBe("dealbreaker");
  });
  it("a skipped game stays out when IGDB numbers its slug", () => {
    expect(game("Hades").igdb!.slug).toBe("hades--1");
    expect(eligible(game("Hades"), profile("taylor")).why).toBe("skipped");
    expect(eligible(game("Hades"), profile("taylor", { skip: ["had"] })).ok).toBe(true);
  });
});

describe("scoring", () => {
  it("ranks a favorite-like game over one that isn't", () => {
    expect(score("Hollow Knight: Silksong", profile("dan")).score).toBeGreaterThan(score("House Flipper", profile("dan")).score);
    expect(score("It Takes Two").score).toBeGreaterThan(score("Nickelodeon").score);
  });
  it("keeps these scores (a change here changes everyone's ranking)", () => {
    expect(["It Takes Two", "Overcooked", "Gang Beasts", "Nickelodeon"].map((t) => score(t).score)).toEqual([79, 69, 69, 64]);
  });
  it("never calls a strongly disliked game more than worth a look", () => {
    const p = profile("couch", { avoid: { cute: 3 } });
    expect(score("It Takes Two", p).score).toBeLessThanOrEqual(59);
    expect(score("It Takes Two", profile("couch", { avoid: { cute: 2 } })).score).toBeLessThanOrEqual(71);
  });
  it("doesn't count a favorite as similar to itself", () => {
    expect(score("It Takes Two").likeFavorites).not.toContain("It Takes Two");
  });
  it("own ratings of 9 and up sharpen a solo profile, but only with Backloggd on", () => {
    const titles = (p = profile("dan")) => seedsFor(p, catalog.seeds, backloggd).map((s) => s.seed.title);
    expect(titles()).toContain("Portal 2"); // rated 10, not a listed favorite
    expect(titles()).not.toContain("Inscryption"); // rated 8
    expect(titles(profile("dan", { useBackloggd: false }))).not.toContain("Portal 2");
  });
  it("labels are relative, with fixed floors", () => {
    const ms = Array.from({ length: 100 }, (_, i) => ({ score: i }) as Match);
    relabel(ms);
    const n = (l: string) => ms.filter((m) => m.label === l).length;
    expect([n("Great match"), n("Good match"), n("Worth a look")]).toEqual([9, 17, 25]);
    const low = [{ score: 40 }, { score: 30 }] as Match[];
    relabel(low);
    expect(low.map((m) => m.label)).toEqual(["Probably not", "Probably not"]);
  });
});

describe("the reason line", () => {
  const key = Object.fromEntries(Object.entries(TAG_LABELS).map(([k, v]) => [v.toLowerCase(), k]));
  const tagsIn = (s: string) => s.split(/, | and /).map((x) => key[x.toLowerCase()]);

  it("only names traits that are really shared, or really liked", () => {
    for (const id of ["couch", "party", "dan", "online", "taylor"]) {
      const p = profile(id);
      const seeds = seedsFor(p, catalog.seeds, backloggd);
      for (const g of catalog.games) {
        const m = scoreGame(g, p, seeds);
        const shares = m.likeFavorites.length ? m.reason.match(/^(.*?), like /) : null;
        for (const t of shares ? tagsIn(shares[1]) : []) {
          expect(g.tags).toContain(t);
          for (const f of m.likeFavorites) expect(seeds.find((s) => s.seed.title === f)!.seed.tags).toContain(t);
        }
        const hits = m.reason.match(/^(.*?), which you like/);
        for (const t of hits ? tagsIn(hits[1]) : []) expect(Object.keys(p.likes)).toContain(t);
      }
    }
  });
  it("doesn't praise a game for something it also warns about", () => {
    const p = profile("couch", { likes: { cute: 3, difficult: 1 }, favorites: [] });
    const r = score("Overcooked", p).reason;
    expect(r).toMatch(/^Cute, which you like\./);
    expect(r).toContain("Heads up: difficult.");
  });
  it("mentions seats for couch profiles and keeps RPG in capitals", () => {
    expect(score("It Takes Two").reason).toContain("Up to 2 on one console (split-screen).");
    expect(score("FINAL FANTASY", profile("party")).reason).toContain("RPG");
  });
});

describe("why a game doesn't fit", () => {
  it("says it in words, and says nothing when it does fit", () => {
    expect(whyNot(game("It Takes Two"), profile("couch"))).toBe("");
    expect(whyNot(game("It Takes Two"), profile("party"))).toBe("Only 2 can play on one console.");
    expect(whyNot(game("RESIDENT EVIL 2"), profile("taylor"))).toBe("Horror is a dealbreaker here.");
    expect(whyNot(game("Balatro"), profile("couch"))).toBe("No local multiplayer.");
    expect(whyNot(game("Balatro"), profile("online"))).toBe("No online play.");
  });
});

describe("review scores", () => {
  it("averages critics and players, and wants enough of both", () => {
    expect(quality(game("Balatro"))).toBe((91 + 98) / 2);
    const g = game("Balatro");
    expect(quality({ ...g, steam: { appId: 1, positive: 100, negative: 0 } })).toBe(91);
    expect(quality({ ...g, steam: null, igdb: { ...g.igdb!, criticCount: 2 } })).toBeNull();
  });
  it("uses Steam's words", () => {
    const st = (positive: number, negative: number) => steamScore(game("Balatro", { steam: { appId: 1, positive, negative } }))?.label;
    expect([st(970, 30), st(90, 10), st(18, 2), st(75, 25), st(50, 50), st(10, 90), st(5, 5)]).toEqual(["Overwhelmingly Positive", "Very Positive", "Positive", "Mostly Positive", "Mixed", "Negative", undefined]);
  });
});

describe("can you finish it", () => {
  const now = Date.parse("2026-12-18T10:00:00Z"); // exactly two weeks before these leave
  const at = (title: string, pace: number, goal: "main" | "complete" = "main") => verdict(game(title), pace, goal, now);

  it("compares the hours you'll have with the hours it takes", () => {
    const v = at("FINAL FANTASY", 6); // 8 h main story, 12 h available
    expect(v).toMatchObject({ kind: "comfortable", daysLeft: 14, hoursAvailable: 12, hoursNeeded: 8, perWeekNeeded: 4 });
    expect(at("FINAL FANTASY", 4).kind).toBe("tight");
    expect(at("FINAL FANTASY", 3).kind).toBe("dont");
  });
  it("switches at 1.4 times and 0.9 times the hours needed", () => {
    const v = (main: number) => verdict(game("FINAL FANTASY", { ttb: { main, extra: null, complete: null, count: 1, source: "IGDB" } }), 7, "main", now).kind; // 14 h available
    expect([v(10), v(10.1), v(15.5), v(15.6)]).toEqual(["comfortable", "tight", "tight", "dont"]);
  });
  it("uses the completionist time when asked, or the main story when there is none", () => {
    expect(at("House Flipper", 10, "complete").hoursNeeded).toBe(60);
    expect(at("Visions of Mana", 10, "complete").hoursNeeded).toBe(40);
  });
  it("says so when there's no deadline, no end or no data", () => {
    expect(at("Balatro", 5)).toMatchObject({ kind: "nodeadline" });
    expect(at("Balatro", 5).detail).toContain("roughly 1 week at your pace");
    expect(at("Nickelodeon", 5).kind).toBe("endless");
    expect(verdict(game("FINAL FANTASY", { ttb: null }), 5, "main", now).kind).toBe("unknown");
    // A story game with a versus mode still has an ending.
    expect(verdict(game("FINAL FANTASY", { ttb: null, tags: ["rpg", "pvp"] }), 5, "main", now).kind).toBe("unknown");
    expect(verdict(game("FINAL FANTASY", { ttb: null, tags: ["rpg", "mmo"] }), 5, "main", now).kind).toBe("endless");
  });
  it("on the last day there's no time left", () => {
    const v = verdict(game("FINAL FANTASY"), 20, "main", Date.parse("2027-01-02T00:00:00Z"));
    expect(v).toMatchObject({ kind: "dont", daysLeft: 0, hoursAvailable: 0 });
  });
  it("counts days up, never below zero", () => {
    expect(daysUntil("2026-12-19T09:00:00Z", now)).toBe(1);
    expect(daysUntil("2026-12-01T00:00:00Z", now)).toBe(0);
    expect(daysUntil(null, now)).toBeNull();
  });
  it("writes hours plainly", () => {
    expect([0.5, 8, 8.24, Infinity].map(fmtH)).toEqual(["30 min", "8 h", "8.2 h", "∞"]);
  });
});
