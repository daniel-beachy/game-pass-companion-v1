// How many can play on one console, put together from the Xbox store, IGDB, Steam and data/overrides.json.
import { XBOX_PLATFORMS } from "./igdb.ts";
import { attrMax } from "./microsoft.ts";
import { STEAM_CAT, type SteamInfo } from "./steam.ts";
import type { CouchInfo } from "../../src/lib/types.ts";

export interface Override {
  /** For people reading the file; not used */
  title?: string;
  /** Where the correction comes from */
  source?: string;
  couch?: { supported: boolean; max?: number; splitScreen?: boolean; coop?: boolean; note?: string };
  ttb?: { main: number; complete?: number };
  addTags?: string[];
  removeTags?: string[];
}

/**
 * The store's "local co-op" count is often the online one (Rocket League: co-op 2-8, multiplayer 2-4;
 * Rare Replay: 2-32 and 2-4), so the local multiplayer count wins when there are both. An Xbox takes
 * eight controllers, so a bigger number can't be a couch. See docs/couch-check.md.
 */
export function storeMax(coop: number | null, multiplayer: number | null): number | null {
  return [multiplayer, coop].find((n) => n && n <= 8) ?? null;
}

export function buildCouch(attrs: { Name: string; LocalizedName: string }[], igdb: any, steam: SteamInfo | null, ov?: Override): CouchInfo {
  const sources: CouchInfo["sources"] = [];
  const attr = (n: string) => attrs.find((a) => a.Name === n);

  if (ov?.couch) {
    const c = ov.couch;
    sources.push({ name: "Hand-checked", says: c.supported ? `Yes, up to ${c.max ?? "?"} players${c.splitScreen ? ", split-screen" : ""}` : "No local play on one console" });
    return { supported: c.supported, max: c.max ?? null, splitScreen: c.splitScreen ?? null, coop: c.coop ?? c.supported, confidence: "verified", sources, note: c.note };
  }

  // Xbox store
  const msCoop = attr("XblLocalCoop");
  const msMp = attr("XblLocalMultiPlayer");
  const msShared = attr("SharedSplitScreen");
  const msYes = Boolean(msCoop || msMp || msShared);
  const msMax = storeMax(msCoop ? attrMax(msCoop.LocalizedName) : null, msMp ? attrMax(msMp.LocalizedName) : null);
  if (msYes) sources.push({ name: "Xbox store", says: `Local ${msCoop ? "co-op" : "multiplayer"}${msMax ? ` up to ${msMax}` : ""}${msShared ? ", shared/split screen" : ""}` });

  // IGDB: prefer Xbox platform rows
  let igYes: boolean | null = null;
  let igMax: number | null = null;
  let igCoop: boolean | null = null;
  let igSplit: boolean | null = null;
  const modes: any[] = igdb?.multiplayer_modes ?? [];
  const rows = modes.some((m) => XBOX_PLATFORMS.has(m.platform)) ? modes.filter((m) => XBOX_PLATFORMS.has(m.platform)) : modes;
  if (rows.length) {
    igCoop = rows.some((m) => m.offlinecoop);
    const offMax = Math.max(0, ...rows.map((m) => Math.max(m.offlinecoopmax ?? 0, m.offlinemax ?? 0)));
    igSplit = rows.some((m) => m.splitscreen);
    igYes = igCoop || offMax > 1 || igSplit;
    igMax = offMax > 1 ? offMax : null;
    sources.push({ name: "IGDB", says: igYes ? `Local ${igCoop ? "co-op" : "multiplayer"}${igMax ? ` up to ${igMax}` : ""}${igSplit ? ", split-screen" : ""}` : "No local multiplayer listed" });
  } else if ((igdb?.game_modes ?? []).some((m: any) => m.name === "Split screen")) {
    igYes = true;
    igSplit = true;
    sources.push({ name: "IGDB", says: "Split-screen mode" });
  }

  // Steam (PC version)
  let stYes: boolean | null = null;
  let stCoop = false;
  if (steam) {
    const c = steam.categories;
    stCoop = c.includes(STEAM_CAT.sharedSplitCoop);
    stYes = stCoop || c.includes(STEAM_CAT.sharedSplit) || c.includes(STEAM_CAT.sharedSplitPvp);
    if (c.length) sources.push({ name: "Steam", says: stYes ? `Shared/split screen ${stCoop ? "co-op" : c.includes(STEAM_CAT.sharedSplitPvp) ? "versus" : ""}`.trim() : "No shared/split screen listed" });
    else stYes = null;
  }

  const yes = [msYes || null, igYes, stYes].filter((x) => x === true).length;
  // The store's silence isn't a "no", and Steam's "no" is ignored when the Xbox store says yes:
  // PC ports often drop split-screen that the console version has.
  const no = [igYes, msYes ? null : stYes].filter((x) => x === false).length;
  let supported: boolean | null = null;
  let confidence: CouchInfo["confidence"] = "unknown";
  if (yes >= 2 && no === 0) [supported, confidence] = [true, "agree"];
  else if (yes >= 1 && no >= 1) [supported, confidence] = [true, "conflict"];
  else if (yes === 1) [supported, confidence] = [true, "single"];
  else if (no >= 1) [supported, confidence] = [false, no >= 2 ? "agree" : "single"];

  const max = msMax ?? igMax ?? (supported ? 2 : null);
  const coop = supported ? Boolean(msCoop) || Boolean(igCoop) || stCoop || null : supported === false ? false : null;
  return { supported, max, splitScreen: igSplit ?? (msShared ? true : null), coop, confidence, sources };
}
