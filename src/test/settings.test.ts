import { describe, expect, it } from "vitest";
import { cleanSettings, DEFAULTS, exportSettings, importBackloggd, importSettings, loadSettings, mergeProfiles, type Settings } from "../lib/settings";
import { backloggd } from "./fixture";

const mine: Settings = {
  activeProfile: "party",
  profileEdits: { party: { players: 5, likes: { party: 3 } }, dan: { favorites: [{ title: "Celeste", slug: "celeste" }], skip: ["hades"], wantsEasyModes: true } },
  pace: { party: 7 },
  hidePlayed: false,
  goal: "complete",
  backloggd,
  dismissed: ["x"],
};

describe("settings export and import", () => {
  it("comes back exactly as it left", () => {
    expect(importSettings(exportSettings(mine))).toEqual(mine);
    expect(importSettings(exportSettings(DEFAULTS))).toEqual(DEFAULTS);
    expect(loadSettings(JSON.stringify(mine))).toEqual(mine);
  });
  it("a file with only some settings changes only those", () => {
    expect(importSettings('{"goal":"complete"}')).toEqual({ goal: "complete" });
  });
  it("refuses a file that isn't one", () => {
    for (const t of ["[]", "{}", "null", "3", '{"lists":{}}', '{"goal":"win"}']) expect(() => importSettings(t)).toThrow("isn't a settings file");
    expect(() => importSettings("not json")).toThrow();
  });
  it("leaves out broken parts that would stop the app from starting", () => {
    const s = cleanSettings({ pace: null, profileEdits: { couch: { likes: null, players: 99, name: "Us" }, ghost: { name: "?" }, dan: 4 }, backloggd: { lists: {} }, activeProfile: "ghost", hidePlayed: "yes", goal: "main" });
    expect(s).toEqual({ profileEdits: { couch: { name: "Us" } }, goal: "main" });
  });
  it("starts with the defaults when storage is empty or damaged", () => {
    expect(loadSettings(null)).toEqual(DEFAULTS);
    expect(loadSettings("{oops")).toEqual(DEFAULTS);
    expect(loadSettings('{"pace":null}')).toEqual(DEFAULTS);
  });
  it("edits sit on top of the defaults", () => {
    const ps = mergeProfiles(mine.profileEdits);
    expect(ps.find((p) => p.id === "party")).toMatchObject({ players: 5, name: "Party night", likes: { party: 3 } });
    expect(ps.find((p) => p.id === "couch")!.players).toBe(2);
  });
});

describe("Backloggd paste", () => {
  it("takes the bookmarklet's output", () => expect(importBackloggd(JSON.stringify(backloggd))).toEqual(backloggd));
  it("treats a missing list as empty and drops entries without an id", () => {
    const f = importBackloggd('{"user":"a","importedAt":"2026-01-01T00:00:00Z","lists":{"played":[{"igdbId":1,"title":"A"},{"title":"B"},null]}}');
    expect(f.lists).toEqual({ played: [{ igdbId: 1, slug: "", title: "A", rating: null }], playing: [], backlog: [], wishlist: [] });
  });
  it("refuses anything else", () => {
    for (const t of ["{}", "[]", '{"lists":{}}']) expect(() => importBackloggd(t)).toThrow("bookmarklet");
  });
});
