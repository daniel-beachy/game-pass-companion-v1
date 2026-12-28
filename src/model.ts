import { useMemo } from "react";
import { backlogIndex, eligible, quality, relabel, scoreGame, seedsFor, type Match } from "./lib/engine";
import type { Profile } from "./lib/profiles";
import type { BackloggdFile, ListFile, ListGame } from "./lib/types";
import type { AppData, SettingsApi } from "./state";

export interface Scored {
  g: ListGame;
  m: Match;
  fits: boolean;
}

/** Scores are kept until the data or the settings change. */
export function useModel(data: AppData | null, api: SettingsApi) {
  const bl = api.settings.backloggd ?? data?.catalog.backloggd ?? null;
  return useMemo(() => (data ? buildModel(data.catalog, api.profiles, bl) : null), [data, api.profiles, bl]);
}

export function buildModel(catalog: Pick<ListFile, "games" | "seeds">, profiles: Profile[], bl: BackloggdFile | null) {
  const blIndex = backlogIndex(bl);
  const done = new Map<string, Map<string, Scored>>();
  const score = (p: Profile) => {
    const seeds = seedsFor(p, catalog.seeds, bl);
    const map = new Map<string, Scored>();
    for (const g of catalog.games) map.set(g.id, { g, m: scoreGame(g, p, seeds, p.useBackloggd ? blIndex : undefined), fits: eligible(g, p).ok });
    relabel([...map.values()].filter((s) => s.fits).map((s) => s.m));
    return map;
  };
  /** Every game scored for one profile, worked out the first time someone asks. */
  const scored = (id: string) => {
    const p = profiles.find((x) => x.id === id);
    if (p && !done.has(id)) done.set(id, score(p));
    return done.get(id);
  };
  return { scored, blIndex, bl };
}
export type Model = ReturnType<typeof buildModel>;

export function ranked(model: Model, p: Profile, filter: (s: Scored) => boolean = () => true, hidePlayed = true) {
  const map = model.scored(p.id);
  if (!map) return [];
  return [...map.values()]
    .filter((s) => s.fits && filter(s) && !(hidePlayed && s.m.backlog?.played))
    .sort((a, b) => b.m.score - a.m.score || (quality(b.g) ?? 0) - (quality(a.g) ?? 0));
}

/** Which profiles a game suits (for chips on Leaving / Coming lists). */
export function fitsFor(model: Model, profiles: Profile[], gameId: string) {
  return profiles
    .map((p) => ({ p, s: model.scored(p.id)?.get(gameId) }))
    .filter((x) => x.s && x.s.fits && x.s.m.score >= 60 && x.s.m.label !== "Probably not")
    .map((x) => ({ p: x.p, m: x.s!.m }));
}

/** Couch profiles only: online co-op games two people could play on separate devices. */
export function ownDevice(model: Model, p: Profile, hidePlayed = true) {
  const online = { ...p, kind: "online" as const };
  return [...(model.scored(p.id)?.values() ?? [])]
    .filter(({ g, m, fits }) => !fits && m.score >= 60 && eligible(g, online).ok && g.status !== "coming" && g.platforms.cloud && g.platforms.console && g.online.coop && g.online.crossPlatform && !(hidePlayed && m.backlog?.played))
    .sort((a, b) => b.m.score - a.m.score);
}
