// Cuts the small catalog the tests use out of the real one: npx tsx scripts/make-fixture.ts
// The tests check exact numbers against it, so running this again usually means updating them.
import { readJson, writeJson } from "./lib/util.ts";
import type { BackloggdFile, CatalogFile } from "../src/lib/types.ts";

const TITLES = [
  "It Takes Two - Digital Version", // couch co-op, two players, hand-checked
  "Overcooked! 2", // couch co-op, four players
  "Gang Beasts", // local, versus and co-op
  "Nickelodeon All-Star Brawl 2", // leaving
  "Visions of Mana", // leaving, 40 h
  "FINAL FANTASY", // leaving, 8 h
  "House Flipper", // leaving, 16 h
  "Hollow Knight: Voidheart Edition", // solo, played
  "Hollow Knight: Silksong", // solo, playing and backlog
  "Balatro",
  "Fortnite", // online
  "Hades", // skipped by a profile
  "RESIDENT EVIL 2", // horror
  "Fable", // coming
];

const catalog = readJson<CatalogFile | null>("public/data/catalog.json", null)!;
const bl = readJson<BackloggdFile | null>("public/data/backloggd.json", null)!;
const games = TITLES.map((t) => {
  const g = catalog.games.find((x) => x.title === t);
  if (!g) throw new Error(`${t} isn't in the catalog any more; pick another game like it.`);
  return { ...g, description: g.description.slice(0, 80), screenshots: [], images: { poster: g.images.poster }, trailerPreview: null };
});
const ids = new Set(games.map((g) => g.igdb?.id));
const seedIds = ["it-takes-two", "overcooked-2", "gang-beasts", "hollow-knight", "balatro", "fortnite", "stardew-valley", "portal-2", "inscryption"];
const seeds = Object.fromEntries(Object.entries(catalog.seeds).filter(([k]) => seedIds.includes(k)));
const only = (l: BackloggdFile["lists"]["played"]) => l.filter((e) => ids.has(e.igdbId) || Object.values(seeds).some((s) => s.igdbId === e.igdbId));
const lists = { played: only(bl.lists.played), playing: only(bl.lists.playing), backlog: only(bl.lists.backlog), wishlist: only(bl.lists.wishlist) };
writeJson("src/test/fixture.json", {
  catalog: { generatedAt: catalog.generatedAt, games, seeds, stats: { games: games.length }, warnings: [] },
  backloggd: { user: "someone", importedAt: bl.importedAt, lists },
});
