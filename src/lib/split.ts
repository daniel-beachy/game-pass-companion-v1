// Splits the nightly catalog into what every page needs (list.json) and what only an open game
// needs (games/<id>.json). Runs inside the build and the dev server; see vite.config.ts.
import type { BackloggdFile, BlurbFile, BlurbStatus, CatalogFile, Game, GameDetails, ListFile, ListGame } from "./types.ts";

export interface Source {
  catalog: CatalogFile;
  blurbs: BlurbFile;
  backloggd: BackloggdFile | null;
  blurbStatus: BlurbStatus | null;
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
  const seedIds = new Set(Object.values(catalog.seeds).map((s) => s.igdbId));
  const notes = new Map<string, GameDetails["blurbs"]>();
  for (const [key, b] of Object.entries(blurbs)) {
    const [id, profile] = key.split(":");
    notes.set(id, { ...notes.get(id), [profile]: { text: b.text, caveat: b.caveat } });
  }
  return {
    list: {
      generatedAt: catalog.generatedAt,
      games: catalog.games.map((g) => toListGame(g, seedIds)),
      seeds: catalog.seeds,
      stats: catalog.stats,
      warnings: catalog.warnings,
      backloggd,
      blurbStatus,
      blurbCount: Object.keys(blurbs).length,
    },
    details: new Map(
      catalog.games.map((g) => [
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
