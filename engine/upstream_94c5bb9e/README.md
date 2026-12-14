# Recheck at OpenSWMM swmm6_rel 94c5bb9e (14 December 2026)

Built the same way as ec9f139f (Release; 2D, GPU, HDF5, GeoPackage off) and run on the same decks.

| Finding | At 94c5bb9e | Measured |
|---|---|---|
| S6-3 | Fixed (e686a129) | chain started full: DYNAMIC_SLOT -0.608% to -0.013%; SLOT -0.195% to 0.001% |
| S6-1 | Fixed for variable step (PR #245) | SLOT EXPLICIT 20 s, VARIABLE_STEP 0.75: 4.628% to -0.077%; fixed steps unchanged |
| S6-10 | Open | SLOT EXPLICIT force mains 45.854 / 59.292 / 49.135%; with s6_open_on_94c5bb9e.patch 0.305 / 0.518 / 0.000% |
| S6-12/13 | Open | outletdividers DYNAMIC_SLOT EXPLICIT 0.967% to 0.441%; SEMI_IMPLICIT 0.451% to 1.735% |
| S6-11 | Changed, open | 49 decks below / above / equal: ec9f139f 31 / 6 / 12; 94c5bb9e 6 / 27 / 16; both-ends seed rule median gap 1.52% (not adopted) |
| S6-9 | Open | unwritable SAVE HOTSTART path: exit 12, report lost |
| S6-7 | Open | 0.637% |

Files: s6_open_on_94c5bb9e.patch (S6-10 under SLOT and DYNAMIC_SLOT, S6-12/13; applies cleanly);
s6_11_seed_both_ends.patch (tested, not adopted); fm.py (force mains and dividers); s63_empty.py;
hotstart_newhead.csv (old = ec9f139f, new = 94c5bb9e), hotstart_fix.csv (new vs open patch + seed rule), hotstart_seed.csv (seed rule alone).
