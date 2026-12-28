// Splits the nightly catalog into what every page needs (list.json) and what only an open game
// needs (games/<id>.json). Runs inside the build and the dev server; see vite.config.ts.
import type { BackloggdFile, BlurbFile, BlurbStatus, CatalogFile, Game, GameDetails, ListFile, ListGame } from "./types.ts";

export interface Source {
  catalog: CatalogFile;
  blurbs: BlurbFile;
  backloggd: BackloggdFile | null;
  blurbStatus: BlurbStatus | null;
}

const TEN_YEARS = 10 * 365 * 864e5;
/** Microsoft writes 9998-12-30 for "no date yet". */
const realDate = (iso: string | null, now: number) => (iso && Date.parse(iso) - now < TEN_YEARS ? iso : null);

/** "It Takes Two - Digital Version" is It Takes Two to everyone but the store. */
export const plainTitle = (t: string) => t.replace(/\s*[-–:]?\s*\b(digital version|(digital )?standard edition|cross-gen (bundle|edition))\s*$/i, "").replace(/\s+[-–:]\s*$/, "").trim() || t;

/**
 * Tidies what the sources got wrong before anything is shown or scored. Hours past 150 are people
 * logging years of play (Fortnite: 3,839 h), not a story's length; a game that isn't out has no hours
 * yet, so any it has belong to an older game with the same name.
 */
export function tidy(g: Game, now: number): Game {
  const unreleased = g.releaseDate && realDate(g.releaseDate, now) && Date.parse(g.releaseDate) > now;
  return {
    ...g,
    title: plainTitle(g.title),
    entryDate: realDate(g.entryDate, now),
    releaseDate: realDate(g.releaseDate, now),
    description: g.description.replace(/^[^\p{L}\p{N}"“'‘(¡¿]+/u, ""),
    ttb: unreleased || (g.ttb?.main ?? 0) > 150 ? null : g.ttb,
  };
}

export function toListGame(g: Game, seedIds: Set<number>): ListGame {
  const { supported, max, splitScreen, coop, confidence } = g.couch;
  return {
    id: g.id,
    title: g.title,
    developer: g.developer,
    images: { poster: g.images.poster ?? g.images.tile ?? g.images.hero },
    platforms: g.platforms,
    entryDate: g.entryDate,
    exitDate: g.exitDate,
    status: g.status,
    gamePreview: g.gamePreview,
    announced: g.announced ?? undefined,
    couch: { supported, max, splitScreen, coop, confidence },
    online: g.online,
    singlePlayer: g.singlePlayer,
    adjustableDifficulty: g.adjustableDifficulty,
    igdb: g.igdb && { id: g.igdb.id, slug: g.igdb.slug, criticScore: g.igdb.criticScore, criticCount: g.igdb.criticCount },
    ttb: g.ttb,
    steam: g.steam,
    tags: g.tags,
    franchises: g.franchises,
    // Only compared with the favorites, so the rest would be dead weight.
    similarIgdb: g.similarIgdb.filter((id) => seedIds.has(id)),
    // Shown in the Leaving and Coming lists only.
    price: g.status === "leaving" ? g.price : undefined,
    description: g.status === "coming" ? g.description : undefined,
  };
}

export function split({ catalog, blurbs, backloggd, blurbStatus }: Source): { list: ListFile; details: Map<string, GameDetails> } {
  const games = catalog.games.map((g) => tidy(g, Date.parse(catalog.generatedAt)));
  const seedIds = new Set(Object.values(catalog.seeds).map((s) => s.igdbId));
  const notes = new Map<string, GameDetails["blurbs"]>();
  for (const [key, b] of Object.entries(blurbs)) {
    const [id, profile] = key.split(":");
    notes.set(id, { ...notes.get(id), [profile]: { text: b.text, caveat: b.caveat } });
  }
  return {
    list: {
      generatedAt: catalog.generatedAt,
      games: games.map((g) => toListGame(g, seedIds)),
      seeds: catalog.seeds,
      stats: catalog.stats,
      warnings: catalog.warnings,
      backloggd,
      blurbStatus,
      blurbCount: Object.keys(blurbs).length,
    },
    details: new Map(
      games.map((g) => [
        g.id,
        {
          publisher: g.publisher,
          releaseDate: g.releaseDate,
          description: g.description,
          hero: g.images.hero ?? g.images.titledHero ?? g.images.tile ?? g.images.poster ?? null,
          catalogs: g.catalogs,
          price: g.price,
          couchNote: g.couch.note ?? null,
          couchSources: g.couch.sources,
          accessibility: g.accessibility,
          blurbs: notes.get(g.id) ?? {},
        },
      ]),
    ),
  };
}
