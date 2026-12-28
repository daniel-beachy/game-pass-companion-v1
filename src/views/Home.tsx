import { useState } from "react";
import { fmtH, verdict } from "../lib/engine";
import { firstRow } from "../lib/images";
import type { Profile } from "../lib/profiles";
import type { AppData, SettingsApi } from "../state";
import { go } from "../state";
import { ownDevice, ranked, type Model, type Scored } from "../model";
import { CouchBadge, Empty, GameCard, MatchPill, Platforms, Poster, Section, VerdictPill, fmtDate, opens, relDays } from "../components/bits";

export function Home({ data, model, api }: { data: AppData; model: Model; api: SettingsApi }) {
  const p = api.active;
  const pace = api.paceFor(p);
  const hide = api.settings.hidePlayed;
  const all = ranked(model, p, () => true, hide);
  const good = (s: Scored) => s.m.score >= 55 && s.m.label !== "Probably not";

  // At most two from any one series, so a big franchise doesn't fill the list.
  const perSeries = new Map<string, number>();
  const available = all.filter((s) => s.g.status !== "coming" && s.m.label !== "Probably not");
  const picks = available
    .filter((s) => !s.m.backlog?.backlog && !s.m.backlog?.wishlist && !s.m.backlog?.playing)
    .filter((s) => {
      const f = s.g.franchises[0];
      if (!f) return true;
      perSeries.set(f, (perSeries.get(f) ?? 0) + 1);
      return perSeries.get(f)! <= 2;
    })
    .slice(0, 18);
  // Don't open with a game that may not have couch play at all.
  const sure = picks.filter((s) => (p.kind !== "couch" && p.kind !== "party") || s.g.couch.confidence !== "conflict");
  const start = (sure.length ? sure : picks).slice(0, 6);
  // Each game shows up once: what's among the picks isn't repeated further down, unless it's leaving.
  const shown = new Set(picks);
  const byDate = (k: "exitDate" | "entryDate") => (a: Scored, b: Scored) => (a.g[k] ?? "9").localeCompare(b.g[k] ?? "9");
  const leaving = all.filter((s) => s.g.status === "leaving" && good(s)).sort(byDate("exitDate"));
  const coming = all.filter((s) => s.g.status === "coming" && good(s)).sort(byDate("entryDate"));
  const [now] = useState(Date.now);
  const fresh = all.filter((s) => s.g.status !== "coming" && s.g.entryDate && now - Date.parse(s.g.entryDate) < 30 * 864e5 && good(s) && !shown.has(s)).slice(0, 12);
  const listed = all.filter((s) => s.m.backlog && (s.m.backlog.backlog || s.m.backlog.wishlist || s.m.backlog.playing) && s.g.status !== "coming");
  const apart = p.showOwnDeviceOption ? ownDevice(model, p, hide).slice(0, 6) : [];

  return (
    <div className="home">
      {picks.length ? (
        <>
          <StartHere key={p.id} picks={start} p={p} />
          <Section title="More top picks" sub={pickSub(p)} action={<button className="link-btn" onClick={() => go("browse")}>Browse with filters</button>}>
            <div className="grid short">
              {picks.filter((s) => s !== start[0]).slice(0, 12).map((s, i) => (
                <GameCard key={s.g.id} g={s.g} match={s.m} first={i < firstRow()} />
              ))}
            </div>
          </Section>
        </>
      ) : (
        <Section title="Top picks">
          <Empty>No games fit this profile yet. {p.kind === "party" ? "Try fewer players above." : "Try fewer dealbreakers in Settings."}</Empty>
        </Section>
      )}

      <Section
        title="Leaving soon"
        sub={leaving.length ? `Last chance on Game Pass, checked against a pace of ${pace} h/week.` : undefined}
        action={<button className="link-btn" onClick={() => go("leaving")}>All leaving games</button>}
      >
        {leaving.length ? (
          <div className="leave-strip">
            {leaving.map((s) => (
              <GameCard
                key={s.g.id}
                g={s.g}
                match={s.m}
                extra={
                  <div className="leave-foot">
                    <span className="mono">Leaves {fmtDate(s.g.exitDate)} · {relDays(s.g.exitDate)}</span>
                    <VerdictPill v={verdict(s.g, pace, api.settings.goal)} />
                  </div>
                }
              />
            ))}
          </div>
        ) : (
          <Empty>No good fit for {p.name} is leaving. Microsoft usually announces departures about two weeks ahead.</Empty>
        )}
      </Section>

      {listed.length ? (
        <Section title="From your Backloggd" sub="On your backlog, wishlist or currently playing, and included with Game Pass right now.">
          <div className="grid">
            {listed.slice(0, 12).map((s) => (
              <GameCard key={s.g.id} g={s.g} match={s.m} extra={s.g.status === "leaving" ? <span className="mono date-chip warn">Leaves {fmtDate(s.g.exitDate)}</span> : null} />
            ))}
          </div>
        </Section>
      ) : null}

      {fresh.length ? (
        <Section title="New in the last month" sub="Recently added and a decent fit, beyond the picks above.">
          <div className="grid">
            {fresh.map((s) => (
              <GameCard key={s.g.id} g={s.g} match={s.m} extra={<span className="mono date-chip">Added {fmtDate(s.g.entryDate)}</span>} />
            ))}
          </div>
        </Section>
      ) : null}

      {coming.length ? (
        <Section title="Coming soon" sub="Joining Game Pass and likely to suit this profile." action={<button className="link-btn" onClick={() => go("coming")}>Everything coming</button>}>
          <div className="grid">
            {coming.map((s) => (
              <GameCard key={s.g.id} g={s.g} match={s.m} extra={<span className="mono date-chip">{s.g.entryDate ? `${fmtDate(s.g.entryDate)} · ${relDays(s.g.entryDate)}` : "Date not announced"}</span>} />
            ))}
          </div>
        </Section>
      ) : null}

      {apart.length ? (
        <Section
          title="Each on your own device"
          sub="A secondary option: one of you on the Xbox, the other streaming on a Mac through xbox.com/play, playing together online. The second player needs their own Game Pass plan that includes cloud gaming."
        >
          <div className="grid">
            {apart.map((s) => (
              <GameCard key={s.g.id} g={s.g} match={s.m} />
            ))}
          </div>
        </Section>
      ) : null}

      <p className="fineprint">
        Catalog updated {fmtDate(data.catalog.generatedAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.{" "}
        <button className="link-btn inline" onClick={() => go("about")}>Where the data comes from</button>
      </p>
    </div>
  );
}

/** One game to start with, and the reason in a line. "Show another" steps through the best few. */
function StartHere({ picks, p }: { picks: Scored[]; p: Profile }) {
  const [i, setI] = useState(0);
  const { g, m } = picks[i % picks.length];
  return (
    <section className="start" aria-labelledby="start-title">
      <div className="start-head">
        <p className="start-kicker">{i % picks.length === 0 ? "Start here" : `Or this: ${(i % picks.length) + 1} of ${picks.length}`}</p>
        {picks.length > 1 ? (
          <button className="btn ghost" onClick={() => setI(i + 1)}>
            Show another
          </button>
        ) : null}
      </div>
      <Poster g={g} first wide />
      <div className="start-body" aria-live="polite">
        <h2 id="start-title">{g.title}</h2>
        <div className="card-meta">
          <MatchPill m={m} />
          <CouchBadge g={g} />
          {g.ttb?.main ? <span className="badge mono">{fmtH(g.ttb.main)}</span> : null}
          <Platforms g={g} />
        </div>
        <p className="start-why">{m.reason}</p>
        <button className="btn" {...opens(g.id)}>
          {p.kind === "solo" ? "Should I play it?" : "Should we play it?"}
        </button>
      </div>
    </section>
  );
}

function pickSub(p: Profile) {
  switch (p.kind) {
    case "couch":
      return `Local co-op for ${p.players} on one Xbox, ranked by how well they match your favorites.`;
    case "party":
      return `Supports at least ${p.players} players on one console. Change the player count above.`;
    case "online":
      return "Online play with friends, leaning cooperative and low-pressure.";
    default:
      return "Ranked by your favorites and stated tastes.";
  }
}
