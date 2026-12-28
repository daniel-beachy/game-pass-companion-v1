// What the browser remembers, and reading it back safely. A damaged or hand-edited file must never
// leave the app unable to start, so everything read from storage or a file goes through here.
import { DEFAULT_PROFILES, type Profile } from "./profiles";
import type { BackloggdFile, BacklogdEntry } from "./types";

export interface Settings {
  activeProfile: string;
  /** Only the fields changed per profile, so improvements to the defaults still arrive */
  profileEdits: Record<string, Partial<Profile>>;
  pace: Record<string, number>;
  hidePlayed: boolean;
  goal: "main" | "complete";
  /** A Backloggd import done in this browser, overriding the shipped one */
  backloggd: BackloggdFile | null;
  dismissed: string[];
}

export const DEFAULTS: Settings = { activeProfile: "couch", profileEdits: {}, pace: {}, hidePlayed: true, goal: "main", backloggd: null, dismissed: [] };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isBool = (x: unknown): x is boolean => typeof x === "boolean";
const isStrs = (x: unknown): x is string[] => Array.isArray(x) && x.every(isStr);
const isWeights = (x: unknown) => isObj(x) && Object.values(x).every(isNum);

const EDITABLE: { [K in keyof Profile]?: (x: unknown) => boolean } = {
  name: isStr,
  who: isStr,
  description: isStr,
  notes: isStr,
  players: (x) => isNum(x) && x >= 1 && x <= 8,
  pace: (x) => isNum(x) && x >= 1 && x <= 20,
  coopOnly: isBool,
  useBackloggd: isBool,
  wantsEasyModes: isBool,
  showOwnDeviceOption: isBool,
  likes: isWeights,
  avoid: isWeights,
  dealbreakers: isStrs,
  skip: isStrs,
  favorites: (x) => Array.isArray(x) && x.every((f) => isObj(f) && isStr(f.title) && (f.slug === undefined || isStr(f.slug))),
};

/** The parts of `raw` that are usable settings. Unknown or broken fields are left out. */
export function cleanSettings(raw: unknown): Partial<Settings> {
  if (!isObj(raw)) return {};
  const out: Partial<Settings> = {};
  if (DEFAULT_PROFILES.some((p) => p.id === raw.activeProfile)) out.activeProfile = raw.activeProfile as string;
  if (isBool(raw.hidePlayed)) out.hidePlayed = raw.hidePlayed;
  if (raw.goal === "main" || raw.goal === "complete") out.goal = raw.goal;
  if (isStrs(raw.dismissed)) out.dismissed = raw.dismissed;
  if (isObj(raw.pace)) out.pace = Object.fromEntries(Object.entries(raw.pace).filter((e): e is [string, number] => isNum(e[1]) && e[1] >= 1 && e[1] <= 20));
  if (isObj(raw.profileEdits)) {
    out.profileEdits = {};
    for (const [id, edit] of Object.entries(raw.profileEdits)) {
      if (!isObj(edit) || !DEFAULT_PROFILES.some((p) => p.id === id)) continue;
      const kept = Object.entries(edit).filter(([k, v]) => EDITABLE[k as keyof Profile]?.(v));
      if (kept.length) out.profileEdits[id] = Object.fromEntries(kept);
    }
  }
  if (raw.backloggd === null) out.backloggd = null;
  else if (isObj(raw.backloggd)) {
    try {
      out.backloggd = cleanBackloggd(raw.backloggd);
    } catch {
      /* unreadable lists: keep the shipped ones */
    }
  }
  return out;
}

export function loadSettings(text: string | null): Settings {
  try {
    return text ? { ...DEFAULTS, ...cleanSettings(JSON.parse(text)) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export const exportSettings = (s: Settings) => JSON.stringify(s, null, 2);

/** Reads an exported file. Throws with a message for the reader when it isn't one. */
export function importSettings(text: string): Partial<Settings> {
  const s = cleanSettings(JSON.parse(text));
  if (!Object.keys(s).length) throw new Error("that isn't a settings file from this site.");
  return s;
}

/** The default profiles with this browser's edits on top. */
export const mergeProfiles = (edits: Settings["profileEdits"]): Profile[] => DEFAULT_PROFILES.map((d) => ({ ...d, ...edits[d.id] }));

/** Reads what the Backloggd bookmarklet copied. Lists it doesn't have count as empty. */
export const importBackloggd = (text: string): BackloggdFile => cleanBackloggd(JSON.parse(text));

function cleanBackloggd(raw: unknown): BackloggdFile {
  const lists = isObj(raw) ? raw.lists : null;
  if (!isObj(raw) || !isObj(lists) || !Array.isArray(lists.played)) throw new Error("That doesn't look like the bookmarklet's output.");
  const entries = (l: unknown): BacklogdEntry[] =>
    (Array.isArray(l) ? l : []).filter((e) => isObj(e) && isNum(e.igdbId)).map((e) => ({ igdbId: e.igdbId, slug: String(e.slug ?? ""), title: String(e.title ?? ""), rating: isNum(e.rating) ? e.rating : null }));
  return {
    user: isStr(raw.user) && raw.user ? raw.user : "someone",
    importedAt: isStr(raw.importedAt) && !Number.isNaN(Date.parse(raw.importedAt)) ? raw.importedAt : new Date().toISOString(),
    lists: { played: entries(lists.played), playing: entries(lists.playing), backlog: entries(lists.backlog), wishlist: entries(lists.wishlist) },
  };
}
