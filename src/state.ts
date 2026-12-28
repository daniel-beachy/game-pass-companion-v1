import { useCallback, useEffect, useMemo, useState } from "react";
import type { Profile } from "./lib/profiles";
import { DEFAULTS, loadSettings, mergeProfiles, type Settings } from "./lib/settings";
import type { GameDetails, ListFile } from "./lib/types";

const KEY = "gpc-settings-v1";

function load(): Settings {
  try {
    return loadSettings(localStorage.getItem(KEY));
  } catch {
    return DEFAULTS; // storage blocked
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* private mode: settings last for this visit */
    }
  }, [settings]);
  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);
  const profiles = useMemo(() => mergeProfiles(settings.profileEdits), [settings.profileEdits]);
  const setProfile = useCallback(
    (id: string, patch: Partial<Profile> | null) =>
      setSettings((s) => {
        const edits = { ...s.profileEdits };
        if (patch === null) delete edits[id];
        else edits[id] = { ...edits[id], ...patch };
        return { ...s, profileEdits: edits };
      }),
    [],
  );
  const active = profiles.find((p) => p.id === settings.activeProfile) ?? profiles[0];
  const paceFor = (p: Profile) => settings.pace[p.id] ?? p.pace;
  return { settings, update, profiles, active, paceFor, setProfile, reset: () => setSettings(DEFAULTS) };
}
export type SettingsApi = ReturnType<typeof useSettings>;

export interface AppData {
  catalog: ListFile;
}

async function getJson<T>(file: string): Promise<T> {
  const r = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!r.ok) throw new Error(`The server answered ${r.status}.`);
  return r.json();
}

export function useData() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getJson<ListFile>("list.json")
      .then((catalog) => setData({ catalog }))
      .catch((e) => setError(String(e.message ?? e)));
  }, []);
  return { data, error };
}

const details = new Map<string, Promise<GameDetails>>();

/** One game's details, fetched once. A failed load is forgotten, so the next try starts over. */
export function loadDetails(id: string): Promise<GameDetails> {
  let p = details.get(id);
  if (!p) {
    p = getJson<GameDetails>(`games/${encodeURIComponent(id)}.json`);
    details.set(id, p);
    p.catch(() => details.delete(id));
  }
  return p;
}

/** The details, or null while they load; `failed` with a way to try again when they don't. */
export function useDetails(id: string) {
  const [state, setState] = useState<{ id: string; d: GameDetails | null; failed: boolean }>({ id, d: null, failed: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadDetails(id).then(
      (d) => live && setState({ id, d, failed: false }),
      () => live && setState({ id, d: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [id, attempt]);
  const mine = state.id === id;
  return { d: mine ? state.d : null, failed: mine && state.failed, retry: () => { setState({ id, d: null, failed: false }); setAttempt((n) => n + 1); } };
}

export function useHashRoute() {
  const parse = () => {
    const h = location.hash.replace(/^#\/?/, "");
    const [path, query = ""] = h.split("?");
    return { view: path || "home", params: new URLSearchParams(query) };
  };
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return useMemo(() => route, [route]);
}

export function go(view: string, params?: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) if (v) q.set(k, v);
  const s = q.toString();
  location.hash = `/${view}${s ? "?" + s : ""}`;
}

export function openGame(id: string) {
  const h = location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = h.split("?");
  const q = new URLSearchParams(query);
  q.set("game", id);
  location.hash = `/${path || "home"}?${q}`;
}

export function closeGame() {
  const h = location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = h.split("?");
  const q = new URLSearchParams(query);
  q.delete("game");
  const s = q.toString();
  location.hash = `/${path || "home"}${s ? "?" + s : ""}`;
}
