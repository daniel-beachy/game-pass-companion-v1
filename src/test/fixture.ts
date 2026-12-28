import { split } from "../lib/split";
import raw from "./fixture.json";
import { DEFAULT_PROFILES, type Profile } from "../lib/profiles";
import type { BackloggdFile, CatalogFile, Game } from "../lib/types";

export const { catalog, backloggd } = raw as unknown as { catalog: CatalogFile; backloggd: BackloggdFile };

/** What the site loads, made the way the build makes it. */
export const { list, details } = split({
  catalog,
  blurbs: { [`${catalog.games[0].id}:couch`]: { text: "Why it suits.", caveat: "Why it might not.", generatedAt: "" } },
  backloggd,
  blurbStatus: null,
});

/** The first game whose title starts with this. A copy, so a test can change it. */
export function game(title: string, patch: Partial<Game> = {}): Game {
  const g = catalog.games.find((x) => x.title.startsWith(title));
  if (!g) throw new Error(`${title} isn't in the fixture`);
  return { ...structuredClone(g), ...patch };
}

export function profile(id: string, patch: Partial<Profile> = {}): Profile {
  return { ...structuredClone(DEFAULT_PROFILES.find((p) => p.id === id)!), ...patch };
}
