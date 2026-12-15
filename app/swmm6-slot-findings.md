---
name: SWMM6 Slot Findings
file: swmm6-slot-findings.html
version: 1.4.0
date: 2026-12-15
author: Robert Dickinson
links: {netlify: none yet, artifact: see the About tab, repo: https://github.com/SWMMBobSWMM6/swmm6-lean}
engines:
  - {name: OpenSWMM, version: 6.0.0-alpha.4, branch: swmm6_rel, commit: ec9f139f, license: Apache-2.0}
  - {name: OpenSWMM recheck, version: 6.0.0-alpha.4, branch: swmm6_rel, commit: 94c5bb9e, date: 2026-12-14, license: Apache-2.0}
  - {name: OpenSWMM recheck, version: 6.0.0-alpha.4, branch: swmm6_rel, commit: 598b907f, date: 2026-12-15, license: Apache-2.0}
  - {name: EPA SWMM, version: 5.2.4, source: tag v5.2.4, license: public domain}
proofs: {tool: Lean 4.24.0, library: core only, theorems: 172, sorry: 0, native_decide: 0}
units: SI, with US customary in brackets; the Lab switches both ways
ai_use: built with Claude (Anthropic); see AI use
---

# SWMM6 Slot Findings: seventeen findings on how OpenSWMM 6 surcharges pipes

In one sentence: Seventeen findings on OpenSWMM 6's surcharge methods, traced to source lines, proved in Lean and run on both engines; the largest, a surface-area floor, leaves 45.854% of a force main's inflow unaccounted, and a one-step fix cuts it to 0.305%.

In one paragraph: OpenSWMM 6 adds new ways to handle pipes that run full: a static slot, a dynamic slot, semi-implicit node updates and Anderson acceleration. Each piece of that code was copied into Lean, a proof checker, and proved to do what it does, then the compiled engine was run beside EPA SWMM 5.2.4 on 43 to 259 models from Bob's corpus. Most SWMM5 behavior carries over unchanged. The new findings cluster on the slots: junctions above their crown rising on a minimum surface area nobody books, a dynamic slot that credits its nodes with half its growth, and hot starts that restore the wrong slot water. At Caleb's 15 December head the floor and half credit remain; three others are fixed.

## What it does

A single-page reader for the SWMM6 half of Bob's Lean findings. It runs no hydraulic engine. Tabs: Overview (finding cards by status), Findings (claim, source lines, Lean theorems, runs, patch), Charts (seven charts of measured runs, each with CSV), Lab (four calculators of the proved formulas, SI or US), SWMM5 in SWMM6 (the 31 SWMM5 findings rechecked), Evidence, About, Doc (essay, also as .docx).

## How it computes

The Lab evaluates the proved formulas directly (labmath.js, embedded):

- Floor: `dy = dV / max(A_s, A_min)`; unbooked `= (max(A_s, A_min) - A_s) * dy`. Lean: slot_floor_unbooked, slot_no_floor_all_booked.
- Newton candidate: `y_new = y_last + (dV - A_s*(y_last - y_old)) / (A_s + J)`; for outflow `C*y`, the settled depth is `(A*y_old + dt*Q_in) / (A + dt*C)`. Lean: slotNewton_fixed_iff, slotNewton_one_step.
- Dynamic slot credit: booked `= L*Ts*(dy1 + dy2)/2` (both ends crowned) or `/4` (one end); credit by rule: stock `0.25*Ts*L_mod` at crowned ends, `0.5*Ts*L_mod`, `0.5*Ts*L`, or `L*Ts*n/4` at both ends. Lean: dps_half_exact, dps_quarter_half, dps_length_gap, dps_one_end_consistent.
- Crown crossing jump `= L*As/2` (crossing_jump_stock); lengthening gap `= (r - 1)*(V_end - V_start)` (lengthened_gap_telescopes).

Default MIN_SURFAREA 1.167 m2 (12.566 ft2). The page's formulas were checked in Node against the theorem statements (tools/labmath.js test, 12 of 12).

## Inputs and outputs

Reads nothing. Writes CSV: findings, the SWMM5 table, each chart's data, the Lab results. Makes a GIF (or WebM) walkthrough.

## Checked again at 598b907f (15 December 2026)

Caleb Buahin's 14 commits after 94c5bb9e (189 after ec9f139f), built stock and with s6_open_v2_on_94c5bb9e.patch, which applies cleanly, and run on the same decks.

| Finding | At 598b907f | Measured |
|---|---|---|
| S6-7 | Fixed (bd3be254, issue #268, which cites the swmm6-lean repo) | VJ chain under a 101 m outfall, EXTRAN SEMI_IMPLICIT: +0.637% to -0.011% |
| S6-11 | Mostly fixed (598b907f: HotStartManager derives conduit volume by the cold-start rule) | 49 decks restart below / above / equal: stock 16 / 4 / 29, median restart continuity 0.820%; v2 11 / 0 / 38, 0.097% |
| S6-10 | Open; DynamicWave.cpp 4662 | SLOT EXPLICIT 45.854 / 59.278 / 49.135%; v2 0.305 / 0.447 / 0.000% |
| S6-10 corpus | 258 decks, stock / v2, better / worse / 10%+ to under 1% | SLOT EXPLICIT 28 / 15 / 14; SLOT SEMI_IMPLICIT 15 / 18 / 0; DYNAMIC_SLOT EXPLICIT 41 / 18 / 14; DYNAMIC_SLOT SEMI_IMPLICIT 22 / 21 / 0 |
| Decks over 1% | stock 94c5bb9e / stock 598b907f / v2 598b907f | SLOT EXPLICIT 60 / 60 / 47; SLOT SEMI 49 / 47 / 44; DYNAMIC_SLOT EXPLICIT 60 / 60 / 42; DYNAMIC_SLOT SEMI 43 / 43 / 40 |
| S6-12/13 | Open; DynamicWave.cpp 361 | outletdividers DYNAMIC_SLOT EXPLICIT 0.967 to 0.441% |
| S6-9 | Open | exit 12, 1,112-byte report |
| S6-3 | Opening rewritten (seedOpeningVolumes) | chain started full 0.000 to -0.026%; empty-start chain SEMI_IMPLICIT: SLOT -0.236 to -0.622%, DYNAMIC_SLOT -0.217 to -0.640% |
| S6-17 (new) | Stage boundary moves conduit water no flow books | EXAM2_WITH_TIDE as written: 5.2.4 / 598b907f at 10 min -87.934 / 1.015%, 2 h -8.241 / 9.219%, 8 h 0.733 / 12.089%; Initial Stored Volume 4.959 / 9.917 acre-ft |

S6-17 mechanism: conduit 1030 (TRIANGULAR 9 x 54 ft, 4500 ft, A = 3y^2) has a dry upstream junction and a tidal outfall 8 ft deep at t = 0. The first step holds (A(0) + A(8))/2 x 4500 = 431,700 ft3 (in the .out); 5.2.4 opened at A(4) x 4500 = 216,000 ft3. As the tide falls the volume follows the end depth with no flow (17,800 ft3 lost in 0.5 h at Q = 0.00), ending at 217,182 ft3, so the old opening cancelled the boundary loss. Existing System 2008 (DYNAMIC_SLOT EXPLICIT) and 5000_Links_linear_links (SLOT SEMI_IMPLICIT) show the same signature: 0.000% and -0.548% at 1 min with the new opening, about 49% with the old.

Scripts and CSV: engine/upstream_598b907f/ in the swmm6-lean repo (sweep.py, analyse598.py, recheck598.py, s63_empty.py, short_run_continuity.py, exam2_tide_runs.txt).

## Checked again at 94c5bb9e (14 December 2026)

Caleb Buahin's 175 commits after ec9f139f, built the same way (Release; 2D, GPU, HDF5, GeoPackage off) and run on the same decks. "Patch" is s6_open_v2_on_94c5bb9e.patch (S6-10 under SLOT and DYNAMIC_SLOT, S6-12/13), which applies cleanly.

| Finding | At 94c5bb9e | Measured |
|---|---|---|
| S6-3 | Fixed (e686a129, seedSurchargedStart) | chain started full: DYNAMIC_SLOT -0.608% to -0.013%; SLOT -0.195% to 0.001% |
| S6-1 | Fixed for variable step only (PR #245 limiter) | SLOT EXPLICIT 20 s, VARIABLE_STEP 0.75: 4.628% to -0.077%; fixed 20 s unchanged at 9.099% |
| S6-10 | Open; DynamicWave.cpp 4576-4578, 4967-4968 | SLOT EXPLICIT Small_Pump_FM / pump_exam / Hazen-Williams 45.854 / 59.292 / 49.135%; patch 0.305 / 0.518 / 0.000% |
| S6-10 | Open, DYNAMIC_SLOT | 49.742 / 63.127 / 51.408%; patch 0.943 / 0.163 / 0.566% |
| S6-12/13 | Open; DynamicWave.cpp 361 | outletdividers DYNAMIC_SLOT EXPLICIT 0.967 to 0.441%; SEMI_IMPLICIT 0.451 to 1.735% |
| S6-11 | Follows S6-10; seed from the mean of end-node depths (DynamicWave.cpp 1041) runs after a hot start | 49 decks restart below / above / equal to saved: ec9f139f 31 / 6 / 12, 94c5bb9e 6 / 27 / 16 (median gap 1.08%), with the S6-10 patch 6 / 18 / 25 (0.00%, restart continuity 0.248%) |
| S6-10 corpus | 258 decks, stock / patch v2, better / worse / 10%+ to under 1% | SLOT EXPLICIT 27 / 15 / 14; SLOT SEMI_IMPLICIT 16 / 17 / 0; DYNAMIC_SLOT EXPLICIT 39 / 19 / 14; DYNAMIC_SLOT SEMI_IMPLICIT 21 / 21 / 0 |
| S6-10 v1 vs v2 | One_Sub_Pump_Model SLOT EXPLICIT, stock / v1 / v2 | 1.477 / -11.691 / 1.477%; v2 keeps junctions with an orifice, weir or outlet on the stock update; 39 of 1,032 runs differ from v1 |
| S6-9 | Open | unwritable SAVE HOTSTART path: exit 12, report lost |
| S6-7 | Open at 94c5bb9e (fixed at 598b907f) | VJ with SEMI_IMPLICIT, surcharged chain: 0.637% |

Scripts: engine/slots/hotstart_check.py, engine/dps/s63_start.py, engine/vj/vj_run.py, and upstream_94c5bb9e/fm.py, s63_empty.py; results in upstream_94c5bb9e/.

## Checks

All numbers come from runs recorded in swmm6-lean.zip (engine/slots/*.csv, *.tsv, *.txt) and the Lean build:

| Finding | Check | Result |
|---|---|---|
| S6-10 | Small_Pump_FM, pump_exam, Hazen-Williams, SWMM6 SLOT EXPLICIT, stock / candidate | 45.854 / 0.305%; 59.273 / 0.383%; 48.627 / -1.452% |
| S6-10 | 259 decks, SWMM6 EXPLICIT: better / worse / 10%+ to under 1% | 37 / 12 / 14 |
| S6-10 | 259 decks, SWMM6 SEMI_IMPLICIT; EPA 5.2.4 | 16 / 17 / 0; 39 / 12 / 6 |
| S6-10 | Lean function on logged engine updates | 1,124,536 updates, largest difference 6.7e-14 ft |
| S6-11 | Median restart continuity, stock / rebuild, SWMM6; 5.2.4 | 5.743 / 0.191%; 1.458 / 0.220% |
| S6-12 | DYNAMIC_SLOT EXPLICIT, stock / set: Small_Pump_FM, pump_exam, Hazen-Williams | 49.742 / 0.943%; 62.951 / 0.039%; 46.353 / -0.067% |
| S6-13 | outletdividers EXPLICIT, half width lengthened / input length | 1.340 / 0.441% (stock 0.967, EXTRAN 0.053) |
| S6-14 | 87 lengthened decks, 5.2.4 EXTRAN median with / without lengthening | 0.627 / 1.183% |
| S6-15 | pump_exam slot books, credit minus booked, S6-13 / exact | -7.22 / +0.17 m3; extran1_control_rules exact: -28.939% |
| S6-16 | Candidate at dividers, 43 decks | 6 distinct models moved, both directions |
| S6-17 | EXAM2_WITH_TIDE, 5.2.4 / 598b907f, 10 min and 8 h | -87.934 / 1.015%; 0.733 / 12.089% |
| Lean | lake build; check_axioms.lean | 172 theorems; axioms propext, Classical.choice, Quot.sound only |
| Complexity | SWMM App Complexity Meter (HydroCouple = 100) | not measured in this build; raw counts in the Doc tab |

Human review: none of the patches has been reviewed line by line by a person or by the OpenSWMM team; Caleb fixed S6-7 from the public repo.

## What this does not show

1. Proofs are about transcriptions at one commit (ec9f139f); later commits can change them. The 94c5bb9e and 598b907f rechecks reran the 258-deck sample for S6-10 only.
2. Corpus studies are samples (43 to 259 decks) with 20 to 40 s run limits; runs that hit the limit count as no result.
3. The yardstick is the routing continuity error, which is necessary, not sufficient.
4. No measured flows or depths were used.
5. TPA, the finite-volume router, 2D and multispecies transport are not covered.
6. Known regressions with the S6-10 candidate: Exercise1_small_pump_fm_model EXPLICIT -25,744% to -130,596%; a virtual-junction chain at 20 s EXPLICIT -35.9% to -689%.
7. S6-15's exact credit and S6-16's divider extension were tested and not adopted.
8. S6-17 is measured on three decks and explained on one; no patch for it has been written.

## How to reproduce

Unpack swmm6-lean.zip. Lean: `cd swmm6 && lake build`. Engines: OpenSWMM 6 at swmm6_rel ec9f139f (Release; 2D, GPU, HDF5, GeoPackage off); EPA SWMM 5.2.4 from tag v5.2.4 with -D_FORTIFY_SOURCE=0. Apply the patches in engine/slots/ and run the scripts named in the findings document's reproduce table.

## Credits and licenses

Caleb Buahin and the OpenSWMM team (HydroCouple) wrote OpenSWMM 6 (Apache-2.0); quoted source lines are theirs. Lewis Rossman and the US EPA wrote SWMM 5.2.4. Preissmann slot (Preissmann 1961); dynamic slot after Sharior et al. (2023). Decks from SWMMBobSWMM6/1729-SWMM5-Models-2030. No license has been set for this page.

## AI use

This app and its findings were made with Claude, Anthropic's AI model, in December 2026, at the direction of Robert (Bob) Dickinson, who chose the problem, supplied the corpus and asked for each round of work. Claude read the OpenSWMM 6 and EPA SWMM 5.2.4 source, wrote the Lean proofs, the patches and the scripts, compiled and ran the engines at both commits, chose most of the individual tests, wrote this page, its essay, the .md and the .docx. The checks are mechanical: Lean's kernel for the proofs, logged engine calls for the tie, reported continuity errors for the runs. No person has reviewed the patches line by line. Responsibility for the work is Bob's.

## Changes

- `1.4.0 (2026-12-15)`: rechecked at 598b907f: S6-7 fixed upstream (bd3be254), S6-11 mostly fixed, S6-9/10/12/13 open, v2 applies cleanly; corpus sample rerun; new S6-17 (stage boundary storage) exposed by the corrected opening volume; fifth opening question.
- `1.3.0 (2026-12-14)`: S6-10 patch v2 (regulator junctions keep the stock update) after tracing One_Sub_Pump_Model; corpus sample rerun.
- `1.2.0 (2026-12-14)`: 258-deck sample at 94c5bb9e; S6-11 follows S6-10; One_Sub_Pump_Model named as the worst new case; repo SWMMBobSWMM6/swmm6-lean.
- `1.1.0 (2026-12-14)`: rechecked at Caleb's 94c5bb9e: S6-3 fixed upstream, S6-1 fixed for variable step, S6-11 changed direction, S6-9/10/12/13 open; new patch s6_open_on_94c5bb9e.patch.
- `1.0.0 (2026-12-14)`: first version, findings S6-1 to S6-16.
