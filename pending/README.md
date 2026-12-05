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
