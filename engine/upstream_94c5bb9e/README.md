# Recheck at OpenSWMM swmm6_rel 94c5bb9e (14 December 2026)

Built the same way as ec9f139f (Release; 2D, GPU, HDF5, GeoPackage off) and run on the same decks.

| Finding | At 94c5bb9e | Measured |
|---|---|---|
| S6-3 | Fixed (e686a129) | chain started full: DYNAMIC_SLOT -0.608% to -0.013%; SLOT -0.195% to 0.001% |
| S6-1 | Fixed for variable step (PR #245) | SLOT EXPLICIT 20 s, VARIABLE_STEP 0.75: 4.628% to -0.077%; fixed steps unchanged |
| S6-10 | Open | SLOT EXPLICIT force mains 45.854 / 59.292 / 49.135%; with s6_open_on_94c5bb9e.patch 0.305 / 0.518 / 0.000% |
| S6-12/13 | Open | outletdividers DYNAMIC_SLOT EXPLICIT 0.967% to 0.441%; SEMI_IMPLICIT 0.451% to 1.735% |
| S6-11 | Changed; follows S6-10 | 49 decks below / above / equal: ec9f139f 31 / 6 / 12; 94c5bb9e 6 / 27 / 16 (median gap 1.08%); with s6_open_on_94c5bb9e.patch 6 / 18 / 25 (median gap 0.00%, restart continuity 0.248%); both-ends seed rule 1.52% and our rebuild after a hot start 0.54% (neither adopted) |
| S6-9 | Open | unwritable SAVE HOTSTART path: exit 12, report lost |
| S6-7 | Open | 0.637% |

Files: s6_open_on_94c5bb9e.patch (S6-10 under SLOT and DYNAMIC_SLOT, S6-12/13; applies cleanly);
s6_11_seed_both_ends.patch (tested, not adopted); fm.py (force mains and dividers); s63_empty.py;
hotstart_newhead.csv (old = ec9f139f, new = 94c5bb9e), hotstart_fix.csv (new vs open patch + seed rule), hotstart_seed.csv (seed rule alone).

## Corpus sample at 94c5bb9e (sweep.py, analyse.py)

258 decks, stock against s6_open_on_94c5bb9e.patch, each deck's own step, 20 s per run; moved = more than 0.05 points.

| Method | Better | Worse | 10%+ to under 1% | Under 1% to over 1% |
|---|---|---|---|---|
| SLOT EXPLICIT | 27 | 17 | 14 | 3 |
| SLOT SEMI_IMPLICIT | 16 | 17 | 0 | 2 |
| DYNAMIC_SLOT EXPLICIT | 39 | 22 | 14 | 1 |
| DYNAMIC_SLOT SEMI_IMPLICIT | 21 | 21 | 0 | 6 |

Worst new case: One_Sub_Pump_Model (two orifice-fed junctions), SLOT EXPLICIT 1.477% to -11.691% (at ec9f139f the stock run was 13.622%). Not traced. Full list in sweep_summary.txt; raw runs in sweep_stock_fix.csv.

More files: hotstart_openonly.csv (patch alone), hotstart_all.csv and s6_open_plus_hotstart_on_94c5bb9e.patch (patch plus our hot-start rebuild in place of the seed), hotstart_hs.csv (rebuild alone), hs_summary.py.
