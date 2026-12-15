# Recheck at OpenSWMM 598b907f (15 December 2026)

This folder rechecks the findings at OpenSWMM `swmm6_rel` commit `598b907f`, "Open the continuity ledger with the volume the first dynamic-wave step books". That is 14 commits after `94c5bb9e` (see `../upstream_94c5bb9e/`).

Builds: the stock engine at `598b907f`, and the same commit with `../slots/s6_open_v2_on_94c5bb9e.patch`, which applies without changes. Both are cmake Release builds with 2D, tests, Python, GeoPackage, HDF5, LTO and benchmarks turned off. EPA SWMM 5.2.4 is built from tag v5.2.4.

## Status

| Finding | At 598b907f | Measured |
|---|---|---|
| S6-7: virtual junctions under SEMI_IMPLICIT | Fixed upstream (bd3be254, issue #268; the commit cites this repo) | VJ chain under a 101 m outfall, EXTRAN SEMI_IMPLICIT: +0.637% to −0.011% |
| S6-11: SLOT hot start | Mostly fixed upstream (598b907f; HotStartManager derives conduit volume by the cold-start rule) | 49 decks: stock has 4 restarting with more water than was saved, median restart continuity 0.820%; with the v2 patch 0 and 0.097% |
| S6-10: MIN_SURFAREA floor under SLOT | Open (DynamicWave.cpp:4662) | SLOT EXPLICIT: Small_Pump_FM 45.854%, pump_exam 59.278%, Hazen-Williams 49.135%; with v2 0.305%, 0.447%, 0.000% |
| S6-12/13: dynamic slot end credit | Open (DynamicWave.cpp:361, `0.25 * Ts * L`) | outletdividers DYNAMIC_SLOT EXPLICIT: 0.967%, and 0.441% with v2 |
| S6-9: unwritable SAVE HOTSTART path | Open | exit 12, 1,112-byte report |
| S6-3: conduit started above its crown | Still fixed; the opening rule was rewritten | Chain started full: 0.000% to −0.026%. Empty-start chain under SEMI_IMPLICIT: SLOT −0.236% to −0.622%, DYNAMIC_SLOT −0.217% to −0.640% |

## Corpus sample (`sweep_s598_f598.csv`, `sweep598_summary.txt`)

The sample is 258 decks × {SLOT, DYNAMIC_SLOT} × {EXPLICIT, SEMI_IMPLICIT}, with each deck's own step and 20 s per run.

Decks with a routing continuity error over 1%:

| Option | Stock 94c5bb9e | Stock 598b907f | 598b907f + v2 |
|---|---|---|---|
| SLOT EXPLICIT | 60 | 60 | 47 |
| SLOT SEMI_IMPLICIT | 49 | 47 | 44 |
| DYNAMIC_SLOT EXPLICIT | 60 | 60 | 42 |
| DYNAMIC_SLOT SEMI_IMPLICIT | 43 | 43 | 40 |

Effect of v2 at 598b907f:
- **SLOT EXPLICIT:** 28 decks better, 15 worse, 14 go from over 10% to under 1%.
- **DYNAMIC_SLOT EXPLICIT:** 41 better, 18 worse, 14 go from over 10% to under 1%.
- **SEMI_IMPLICIT:** about even (15/18 and 22/21).

## The opening volume and three decks that look worse (`exam2_tide_runs.txt`, `short_run_continuity.py`)

Caleb's commits make three decks look worse at the full run length:
- OWA_EXTRAN/EXAM2_WITH_TIDE_SW5: 0.69% to 12.05% under every surcharge method, including EXTRAN as written.
- NCIMM_ROUTING/Existing System 2008, DYNAMIC_SLOT EXPLICIT: −1.06% to −6.98%.
- Hydraulics/5000_Links_linear_links, SLOT SEMI_IMPLICIT: −3.04% to −6.24%.

In all three the hydraulics are identical; only the Initial Stored Volume changes.

The short runs show that the new opening is the right one:

| Deck | Run | Old opening (and EPA 5.2.4) | 598b907f opening |
|---|---|---|---|
| EXAM2_WITH_TIDE | 10 min | −87.934% | 1.015% |
| EXAM2_WITH_TIDE | 2 h | −8.241% | 9.219% |
| EXAM2_WITH_TIDE | 8 h | 0.733% | 12.089% |
| Existing System 2008 | 1 min | 49.882% | 0.000% |
| 5000_Links_linear_links | 1 min | 48.437% | −0.548% |

EXAM2_WITH_TIDE:
- At t = 0, tidal outfall 10208 stands 8 ft deep at the end of triangular conduit 1030, and junction 10309 at its upstream end is dry. The first step holds (A(0) + A(8))/2 × 4500 = 431,700 ft³ in 1030 (the .out file shows 431,700). EPA and the old 6.0 opened the ledger at A(4) × 4500 = 216,000 ft³.
- Over the 8 h the conduit volume falls to 217,182 ft³ as the tide drops from −2 to −4.33 ft. No link flow carries that water out: Q1030 is 0.00 at 30 minutes while the volume falls 17,800 ft³. SWMM's conduit volume follows its end depths, not its flow.
- The old opening happened to sit near where the conduit ends, so the 8 h error cancelled to 0.73%. Removing the flap gate changes nothing.

Running `598b907f` exposes this boundary-storage term; it does not cause it. It is a candidate for a new finding: a stage boundary creates and removes conduit storage that no flow books.
