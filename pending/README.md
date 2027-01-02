# pending/ — files waiting for Project knowledge

Project knowledge was over its 2.0 MB cap on 5 Dec 2026, so the W49 PHASE 3 run could not save its outputs there.
These files keep their intended Project paths under pending/. Copy them into Project knowledge (and append
archive/calibration-log-append-2026-W49-phase3.md to archive/calibration-log.md) once space is freed.
They are not part of engine/ (the frozen byte-for-byte archive).

## 2026-W50 — PHASE 1 (research cutoff 2026-12-05 11:00 Europe/Bucharest = 09:00 UTC; automatic scheduled run)
- Project knowledge still over its 2.0 MB cap (2.05 MB); the Project save of archive/vintage-2026-W50-phase1.json was refused. Files kept here at their intended Project paths:
  archive/vintage-2026-W50-phase1.json, archive/dobs-2026-W50-phase1.json (= imports/2026-W50-phase1.json, SHA-256 ffdfd323…), archive/calibration-log-append-2026-W50-phase1.md (append to archive/calibration-log.md),
  claude/Forex_Fundamental_Bias_Engine_2026-12-05_Week50_PHASE1.html + _EASY.html, claude/discord/discord-bias.json (= exports/discord-bias.json).
- The Phase 2 delta check needs archive/vintage-2026-W50-phase1.json: read it from pending/archive/ until it is moved into Project knowledge.

## 2026-W50 — PHASE 2 delta check / FINAL (Sun 6 Dec 2026 10:53 Europe/Bucharest = 08:53 UTC; automatic scheduled run)
- Project knowledge still over its cap (2.05 MB of 2.0 MB); the Project save of archive/vintage-2026-W50-final.json was refused. Files kept here at their intended Project paths:
  archive/vintage-2026-W50-final.json, archive/dobs-2026-W50-final.json (= imports/2026-W50-final.json, SHA-256 1c87c3dd…), archive/calibration-log-append-2026-W50-final.md (append to archive/calibration-log.md),
  claude/Forex_Fundamental_Bias_Engine_2026-12-06_Week50_FINAL_DELTA.html + _EASY.html, claude/discord/discord-bias.json (= exports/discord-bias.json), claude/tradingview/tv-2026-W50.md, claude/tradingview/vol-2026-W50.json.
- Result: no correction, PHASE 1 promoted to FINAL.
- TradingView Ideas Week 50: artifact https://claude.ai/artifact/EwpaL5ngrE7jNdNAgUMzhg (created by the W50 PHASE 2 run, 6 Dec 2026) — add this line to claude/prompts/TV_POSTS.md §7 if the Project save was refused.

## 2026-W51 — PHASE 3 weekly review (Sat 19 Dec 2026, ~08:15 Europe/Bucharest; automatic scheduled run)
- Project knowledge over its cap (2.14 MB of 2.0 MB); the Project save was refused. Files kept here at their intended Project paths:
  archive/prices-2026-W51.json, archive/calibration-log-append-2026-W51-phase3.md (append to archive/calibration-log.md, after the W50 entries),
  claude/Forex_Fundamental_Bias_Engine_2026-12-19_Week51_PHASE3_WEEKLY_REVIEW.html + _EASY.html, claude/tradingview/tv-2026-W51-wrapup.md.
- W51 had no forecast (no PHASE 1/FINAL vintage): the W50 export lacks Tue 8 Dec, so the W50 PHASE 3 never ran. For W52 PHASE 1, the hysteresis base is archive/vintage-2026-W50-final.json (in pending/archive/) and the handoff is section 17 of the W51 report above. The W50 PHASE 3 is still open.

## 2026-W52 — PHASE 1 (research cutoff 2026-12-19 10:15 Europe/Bucharest = 08:15 UTC; automatic scheduled run)
- Project knowledge over its cap; the Project save of archive/vintage-2026-W52-phase1.json was refused. Files kept here at their intended Project paths:
  archive/vintage-2026-W52-phase1.json, archive/dobs-2026-W52-phase1.json (= imports/2026-W52-phase1.json, SHA-256 b7dc23c0…), archive/calibration-log-append-2026-W52-phase1.md (append to archive/calibration-log.md, after the W51 entry),
  claude/Forex_Fundamental_Bias_Engine_2026-12-19_Week52_PHASE1.html + _EASY.html, claude/discord/discord-bias.json (= exports/discord-bias.json).
- Hysteresis base: archive/vintage-2026-W50-final.json (no W51 vintage exists). The W52 PHASE 2 delta check must read the W52 PHASE 1 vintage and archive/prices-2026-W51.json from pending/archive/.

## 2026-W53 — PHASE 3 weekly review (Sat 2 Jan 2027, ~08:10 Europe/Bucharest; automatic scheduled run)
- Project knowledge over its cap (2.20 MB of 2.0 MB); files of this run kept here at their intended Project paths:
  archive/prices-2026-W53.json, archive/calibration-log-append-2026-W53-phase3.md (append to archive/calibration-log.md after the W52 entries),
  claude/Forex_Fundamental_Bias_Engine_2027-01-02_Week53_PHASE3_WEEKLY_REVIEW.html + _EASY.html, claude/tradingview/tv-2026-W53-wrapup.md.
- W53 had no forecast (no PHASE 1/FINAL vintage): the W52 export lacks Mon 21 Dec, so the W52 PHASE 3 never ran. Fri 1 Jan (New Year's Day) was read as a non-session, not an unlogged day (needs the user's confirmation).
- For W01 PHASE 1: hysteresis base = W52 FINAL (imports/2026-W52-final.json + archive/vintage-2026-W52-phase1.json here; vintage-2026-W52-final.json still missing); baseline = Thu 31 Dec close; handoff = section 16 of the W53 report above. The W50 and W52 PHASE 3 reviews are still open.

## 2027-W01 — PHASE 1 (research cutoff 2027-01-02 10:23 Europe/Bucharest = 08:23 UTC; automatic scheduled run)
- Project knowledge over its cap (2.20 MB of 2.0 MB); the Project save of archive/vintage-2027-W01-phase1.json was refused. Files kept here at their intended Project paths:
  archive/vintage-2027-W01-phase1.json, archive/dobs-2027-W01-phase1.json (= imports/2027-W01-phase1.json, SHA-256 d5e06a28…), archive/calibration-log-append-2027-W01-phase1.md (append to archive/calibration-log.md after the W53 entry),
  claude/Forex_Fundamental_Bias_Engine_2027-01-02_Week01_PHASE1.html + _EASY.html, claude/discord/discord-bias.json (= exports/discord-bias.json).
- Hysteresis base: W52 FINAL (no W53 vintage). The W01 PHASE 2 delta check must read archive/vintage-2027-W01-phase1.json here and archive/prices-2026-W53.json (pending/archive/).
