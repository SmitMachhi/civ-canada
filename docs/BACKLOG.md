# Backlog

Use: take the first `todo` item, set it to `doing`, and work only in the files it owns; when its Done lines hold and both gates pass, set it to `done` in the same commit.
No real public Canadian source, or a choice that is the owner's: set the item to `parked` and add one line under Needs user. Never approximate.
The size ratchet (`tests/test_limits.py`) runs with the gates; follow its message and lower the baseline with the change that earned it.
Lanes: one integrator at a time builds `web/data` and ports a layer's builders and browser code.
Source workers, in parallel, add only new `pipeline/sources/<id>.py` modules and their tests, run only `fetch` and `process` for their ids, and never rebuild `web/data`.
One browser-refactor worker at a time.

Port: no commit mixes US and Canadian files in `web/data`; gates are green at every commit; checks and test expectations are never weakened.
C2 removes every US layer it does not replace; each later item brings one layer back from `git show usaciv-baseline:<path>`, split to the size limits as it comes in.
Real data only: every figure in `web/data` traces to a download manifest entry. No hand-typed coordinates, rankings or landmark lists.

Every layer item (L*) is done only when: its sources are in `sources.json` with licence and attribution, its builder has a `check()`, and the layer shows on the map at `uv run python -m pipeline serve`.

## Done

- T1 Import usaciv baseline: done
- T2 Loop tooling: done
- T3 Build staleness ties: done
- C1 Canadian world model: done
- C2 Core slice: done
- C3 A city for Nunavut: done
- C4 Wood Buffalo banner: done
- L1 Resources: done
- L2 Infrastructure: done
- L3 Military: done
- L4 Wonders: done
- L5 Trade routes: done
- L6 County-equivalent lenses: done
- L7 Disasters: done
- L8 Districts and city-type badges: done
- L9 Citizens and City View: done
- A1 Advisor core and Economy: done
- A2-A9 One advisor each: done
- A10 Explorer: done
- U1 User-facing text: done
- U2 Sharing and README: done
- D1 Dev art gallery: done
- P1 Pipeline package: done
- R0 Split art and icon files, pixel-identical: done

## D2 Trailer
Owns: `web/dev/trailer.html`, `web/dev/trailer/`. Done: `/dev/trailer.html` renders a Canadian 30 s MP4. Status: todo

## R1 Ratchet to empty
Goal: every file under the size limits. Owns: whatever `tests/limits_baseline.json` lists. Done: the baseline file is `{}`. Status: todo

## F1 Final parity
Goal: feature by feature against the README at `usaciv-baseline`, zero US leftovers in code, data or text. Done: each README feature checked at serve; a US-term `git grep` over the repo shows only the usaciv credit. Status: todo

## Needs user

- Ports: no licensed public source for port tonnage or locations; map ships without ports
- Site address: where will this be hosted? Needed for social-card tags and the URL printed on share images
