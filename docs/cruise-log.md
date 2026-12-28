# Cruise log

Newest last. One line per event: `YYYY-MM-DD HH:MM UTC | lock, done or blocked | item | note`.

## Log
2026-12-28 17:06 UTC | lock | G1
2026-12-28 17:12 UTC | done | G1 | Published (workflow green). Vitest and `npm test`: 41 tests on 14 real games, for scoring, the finish verdict, played and backlog matching, and settings export and import; passes from a clean clone. Writing them turned up three bugs, fixed: the one-line reasons were often untrue (of 722 naming favorites, 461 gave a trait one of them lacks, and some praised a game for what they also warned about), Hades wasn't skipped for the profile that asked, and a damaged settings file could stop the app from starting. No note goes out of date because of this
2026-12-28 17:12 UTC | lock | G2
2026-12-28 17:20 UTC | done | G2 | Published. Throttled phone (1.6 Mbps, 150 ms, slow processor, cold cache), before and after: covers on screen 7.5 to 7.9 s, now 6.1 to 6.8 s, of which the wait after the cards appear fell from about 2.7 to 1.3 s (the rest is the catalog, G3); For you loads 551 KB of covers before scrolling, now 267; Leaving 520, now 161; a cover averages 59 KB, now 29 at the same size; covers still blank 0.7 s after a flick through Browse 10 of 24, now 0; layout shift 0.212, now 0.003. A blocked cover shows the title card, seen at 1440, 1024 and 375 px. Merged branches can't be deleted from the cloud (403). Not tried on a real phone or in Safari
2026-12-28 17:20 UTC | lock | G3
2026-12-28 17:25 UTC | done | G3 | Published (workflow green), live files opened. The build splits the catalog into `data/list.json` and one small file per game, so the nightly job is unchanged; profiles are scored when first shown. Same throttled phone as G2: first cards 5.1 s, now 1.9; covers on screen 6.5 s, now 3.4 (7.7 before G2); data before the first card 517 KB, now 136. The empty page frame itself shows 0.5 s later (1.0, now 1.5), because the list starts loading earlier. Every view opened for all five profiles, and Settings, About, a shared link, the back button, an unknown game, details that fail and recover, and a list that fails; a made-up nightly commit (a game gone, one new, one renamed) builds, and no note became out of date. A test proves the slim list scores exactly as the full catalog
2026-12-28 17:25 UTC | lock | G4

## For the owner
