# swmm6-lean: OpenSWMM 6 checked in Lean 4

**One sentence:** 172 machine-checked theorems about OpenSWMM 6.0.0-alpha.4 — its dynamic wave options, its cross-section tables and the SWMM5 findings that carry into it — each tied to the C++ line it transcribes, to runs of the compiled engine beside EPA SWMM 5.2.4, and for the two node updates to 128,122 recorded engine calls.

- Engine source: HydroCouple/openswmm.engine, branch `swmm6_rel`, commit `ec9f139f` (2026-12-09), reports itself as 6.0.0-alpha.4
- Comparison engine: USEPA/Stormwater-Management-Model tag v5.2.4
- Prover: Lean 4.24.0, core library only (no Mathlib), the same toolchain as `SwmmXsect`, `SwmmDynwave` and `rdii/`
- Trust base: the Lean kernel. No `sorry`, no `native_decide`. `#print axioms` (`check_axioms.lean`) shows only `propext`, `Classical.choice` and `Quot.sound` for all 172 theorems.
- Build: `lake build` (about 40 s); `lake env lean check_axioms.lean` prints the axioms of every theorem

## Status at OpenSWMM 598b907f (15 December 2026)

The findings were made at `ec9f139f`. They were rechecked at `94c5bb9e` (175 commits later) and again at `598b907f` (14 commits after that).

| Finding | At 598b907f | Measured |
|---|---|---|
| S6-3: conduit started above its crown | Fixed upstream (e686a129; the opening rule was rewritten in 598b907f) | Chain started full: DYNAMIC_SLOT −0.608% to −0.013%, SLOT −0.195% to 0.001% |
| S6-1: EXPLICIT at long steps | Fixed for variable step (PR #245) | SLOT EXPLICIT, 20 s, VARIABLE_STEP 0.75: 4.628% to −0.077%; fixed steps unchanged |
| S6-7: virtual junctions under SEMI_IMPLICIT | Fixed upstream (bd3be254, issue #268, which cites this repo) | VJ chain under a 101 m outfall: +0.637% to −0.011% |
| S6-11: SLOT hot start | Mostly fixed upstream (598b907f) | 49 decks: median restart continuity 0.820% stock, 0.097% with the S6-10 patch; 4 decks still restart with more water than was saved |
| S6-10: MIN_SURFAREA floor under SLOT | Open (DynamicWave.cpp:4662) | Force mains, SLOT EXPLICIT: 45.854 / 59.278 / 49.135%; with `engine/slots/s6_open_v2_on_94c5bb9e.patch` (applies cleanly at 598b907f) 0.305 / 0.447 / 0.000% |
| S6-12/13: dynamic slot end credit | Open (DynamicWave.cpp:361) | outletdividers DYNAMIC_SLOT EXPLICIT: 0.967%, and 0.441% with the patch (SEMI_IMPLICIT 0.451% to 1.735%) |
| S6-9: unwritable SAVE HOTSTART path | Open | Exit 12, report lost |

v2 at 598b907f, on the 258-deck corpus sample:
- **SLOT EXPLICIT:** 28 decks better and 15 worse. 14 go from over 10% to under 1%, and decks over 1% fall from 60 to 47.
- **DYNAMIC_SLOT EXPLICIT:** 41 better and 18 worse. Again 14 go from over 10% to under 1%, and decks over 1% fall from 60 to 42.
- **SEMI_IMPLICIT:** about even.

v2 leaves junctions with an orifice, weir or outlet on the stock update. The first version sent One_Sub_Pump_Model from 1.477% to −11.691% by letting an orifice-fed junction oscillate on the slot's area alone.

New at 598b907f: the ledger now opens with the volume the first step holds. That is right at the first step: EXAM2_WITH_TIDE at 10 minutes goes from −87.934% (EPA 5.2.4 as well) to 1.015%. It also exposes a term that the old opening hid. A tidal outfall's stage sets conduit storage that no flow books, so the same deck reads 12.089% at 8 h, against 0.733% under 5.2.4, where the two errors cancel.

Details, scripts and CSV files: `engine/upstream_598b907f/` and `engine/upstream_94c5bb9e/`.

## Example files (`examples/`)

| File | Shows | Routing continuity error at 94c5bb9e |
|---|---|---|
| `Small_Pump_FM.inp` | S6-10: SLOT junctions above the crown rise on the floor | with `SURCHARGE_METHOD SLOT`: 45.854% (5.2.4: 44.091%); as written (EXTRAN): 0.376% |
| `pump_exam.inp`, `Hazen_Williams_comparison.inp` | S6-10 on two more force mains | with `SURCHARGE_METHOD SLOT`: 59.292%, 49.135% |
| `outletdividers.inp` | S6-13: a lengthened deck, credited over 3.5 to 3.9 times its pipe lengths | with `SURCHARGE_METHOD DYNAMIC_SLOT`: 0.967%; as written (EXTRAN): 0.053% |
| `surcharge_chain_full_start_DYNAMIC_SLOT.inp` | S6-3: a three-pipe chain started full under a high outfall | as written: −0.013% (−0.608% at ec9f139f) |
| `surcharge_chain_20s_SLOT_EXPLICIT.inp` | S6-1: EXPLICIT with a slot at a 20 s step | as written: 9.099%; with `NODE_CONTINUITY SEMI_IMPLICIT`: −0.072% |

The four force-main and divider decks come from Bob's corpus, [SWMMBobSWMM6/1729-SWMM5-Models-2030](https://github.com/SWMMBobSWMM6/1729-SWMM5-Models-2030); the two chain decks are written by `engine/dps/dps_model.py`. The corpus decks run EXTRAN as written; add the `SURCHARGE_METHOD` line to `[OPTIONS]` to see the finding.

## Findings app (`app/`)

`app/index.html` is a single-page reader of the seventeen findings (S6-1 to S6-17): source lines, Lean theorems, measured runs, charts, calculators of the proved formulas, and an essay, also as `app/swmm6-slot-findings.docx`. `app/swmm6-slot-findings.md` is the technical summary. The full write-up is `docs/SWMM6 Lean Findings.docx`.

## Files

| File | Theorems | What it covers |
|---|---|---|
| `Basic.lean` | 9 | Arithmetic helpers over `Rat`; `std::max`/`std::min` as C++ defines them |
| `SemiImplicit.lean` | 11 | `NODE_CONTINUITY SEMI_IMPLICIT` (DynamicWave.cpp 4709-4785) |
| `Anderson.lean` | 12 | `ANDERSON_ACCEL YES` (DynamicWave.cpp 4240-4327) |
| `Dps.lean` | 18 | `SURCHARGE_METHOD DYNAMIC_SLOT` (DynamicWave.cpp 284-370, 580-675) |
| `Vj.lean` | 3 | Virtual junction node update (DynamicWave.cpp 4652-4693) |
| `SiLaws.lean` | 5 | The orifice and weir laws that come with SEMI_IMPLICIT (HydStructures.cpp 80-98, 894-916) |
| `Pumps6.lean` | 4 | Pumps sharing a wet well (HydStructures.cpp 545-586; SWMMEngine.cpp 5789-5883) |
| `Xsect6.lean`, `Tables6.lean` | 67 | `lookup_exact` and all 50 tables of `xsect_tables.hpp` (generated by `tools/gen_tables6.py`) |
| `SlotFloor.lean` | 12 | SLOT depth update and its MIN_SURFAREA floor (dynwave.c 669-698; DynamicWave.cpp 4430, 4817), and the Newton fix candidate |
| `Carry6.lean` | 10 | SWMM5 findings 7, 16, 20, 21, 22, 24 in the SWMM6 source |

## Main results

**SEMI_IMPLICIT.** `semi_fixed_iff`: the update stops exactly where `A·phi·(y − y_old) = dv_eff`. `semi_one_step`: for flows linear in head, one iteration gives the Crank–Nicolson head. `picard_error`: 5.2.4's explicit update multiplies the error by `−dt·S/(2A)`; `picard_factor_dt2`: since `S` grows with the step, the factor grows with its square. `old_fixed`, `old_fixed_ne`: the form replaced on 2026-11-19 (`511cef84`) settled as if the node had `dt·S/2` of extra area. **The structure laws that come with it** (`SiLaws.lean`): a submerged bottom orifice is corrected once (`si_bottom_once`; EXPLICIT corrects it twice, SWMM5 finding 19); submerged flow ramps linearly to zero at equal heads (`si_zero_at_equal_heads`, `si_joins`, `si_ramp_mono`).

**ANDERSON_ACCEL.** `aaMix_between`, `aaMix_nonneg`, `aaMix_fixed`; `aaMix_linear_exact` with `picard_linear_alternates` (exact on an overshooting linear iteration); `aaMix_same_sign_shrinking` (idle when residuals shrink with one sign); `aaMix_same_sign_growing` (steps back to `g_prev` when they grow with one sign).

**DYNAMIC_SLOT.** `dps_area_mono` (area never falls as the head rises), `dps_telescope` (a function of head while `P` is fixed), `dps_residual` and `dps_reset_drops` (slot area left at the crown when `P` decays, then deleted), `dps_start_phantom` (a conduit found above its crown on its first pass books `T·P0²·h` of slot area that no water filled), and for the tested fix `fix_start_no_phantom`, `fix_reset_keeps_datum`, `fix_drained_same`, `phat_bounds`, `phat_mono`, `smooth_ge_one`, `celerity_le`.

**Virtual junctions.** `vj_semi_is_semi`, `vj_semi_fixed`: the semi-implicit branch is the real-node update with `phi = 1`; `vj_newton_fixed`: the zero-storage branch stops only where the links balance.

**Cross-section tables.** `lowEnd_*6` (41 tables) and `*_inc` (15): every lookup table passes the low-end slope test and every inverted table increases. `egg6_fixed`, `egg524_fails`: the rebuilt egg table (2026-11-27, `a19755b3`) removes SWMM5 finding 1. `sMax_*6`: the `s_max` constants against the table peaks.

**SLOT and MIN_SURFAREA (S6-10).** `slot_floor_unbooked`: above the crown a junction's depth moves by `dV / max(As, Amin)` but only the slot books volume, so `(Amin − As)·dy` goes unbooked when the floor binds; `slot_floor_unbooked_pos`, `slot_no_floor_all_booked`. Same code in 5.2.4. On Small_Pump_FM the junctions fill like 12.557 ft² standpipes to the outfall's head: 44.1% (5.2.4) and 45.9% (SWMM6) continuity error; `engine/slots/slot_floor.patch` (no floor above the crown under a slot) gives 0.063%, and 0.283% and −1.455% on the other two force mains, which confirms the cause. It is not a fix: on the corpus sample it breaks 11 runs that were within 1% and 14 diverge (ERROR 14), because the floor also keeps the explicit update stable. The fix candidate, `engine/slots/slot_newton.patch` (SWMM6) and `slot_newton_524.patch` (5.2.4), takes a Newton step on `As·(y − y_old) = dV(y)` for a junction sealed above its crown: `slotNewton_fixed_iff` (its fixed point books exactly what moved the node), `slotNewton_one_step`, `slotNewton_no_slot` (EXTRAN's dQ/dH move when the slot vanishes). Under SLOT on the corpus sample it brings 14 runs from 10% or more to under 1% in SWMM6 (6 in 5.2.4), including the S6-1 OWA decks and the three force mains (0.305%, 0.383%, −1.452%); one EXPLICIT run crosses 1% the other way (air_release_valve, a deck that fails under EXTRAN too), and 3 in 5.2.4 (a step effect and SKIP_STEADY_STATE). Under SEMI_IMPLICIT, the stock books the standpipe water as held at the junction and counts the slot's share twice (`semi_double_count`: Small_Pump_FM −7.571%, 198 ft³ predicted, 218 reported); the candidate gives SEMI_IMPLICIT the same step (`slotNewton_eq_semiNew`) and drops the held water at SLOT junctions: Small_Pump_FM 0.306%, outfall 0.020 MG in both solutions (EXTRAN 0.021, stock 0.009). Applies to SLOT only, needs a positive slot area at the node (a dead-end junction fed only by an orifice, 82308D in the EXTRAN example, otherwise handed back water it never held), and leaves street-inlet and capture nodes alone (with ANDERSON_ACCEL an inlet deck went to −57% otherwise); DYNAMIC_SLOT runs are bit-identical. Tested with and without ANDERSON_ACCEL (`fullset_results.csv`, `fullset_anderson_results.csv`). Details: `engine/slots/newton_summary.txt`, `slot_both_results.csv`.

**Hot start under SLOT (S6-11).** A SLOT conduit books slot area above the crown but stores its depth capped at the crown, and a legacy-format hot start rebuilds the volume from that depth (flowrout.c 495-502; SWMMEngine.cpp 1913), so the restart opens without the slot water (`hotstart_drops_slot`). `engine/slots/hotstart_slot.patch` (SWMM6) and `hotstart_slot_524.patch` (5.2.4) rebuild it from the node heads for conduits full at both ends: across 49 split decks the median restart error goes from 5.74% to 0.19% in SWMM6 (1.46% to 0.22% in 5.2.4, 47 decks). `s6_10_11_all.patch` is the full SWMM6 set.

**DYNAMIC_SLOT credits half its growth (S6-12).** applyDPSGeometry gives each end node `0.25 * Ts * L` of slot surface ("matches SUBCRITICAL: (w+w)·L/4", which is w·L/2), while the conduit books `Ts * L * (dy1 + dy2) / 2` (`dps_half_exact`, `dps_quarter_half`). `engine/slots/dps_halfwidth.patch` uses `0.5 * Ts * L`; with S6-3's seed and S6-10's step extended to DYNAMIC_SLOT (`s6_all_with_dps.patch`), Hazen-Williams goes from 46.353% to −0.067% and pump_exam from 62.951% to 0.039%; corpus `dps_results.csv` (EXPLICIT 43 better / 20 worse, 14 fixed, 2 crossing 1%).

**S6-13: lengthened length, and one crowned end.** The DPS end credit uses `cached_length_` (after LENGTHENING_STEP) while the conduit books `tile_links_length_` (input length); `dps_length_gap`, `dps_length_ratio`. On outletdividers (LENGTHENING_STEP 7, 3.5–3.9× longer) crediting over the input length (`dps_halfwidth_truelength.patch`, full set `s6_all_with_dps_v2.patch`) takes DYNAMIC_SLOT EXPLICIT from 1.340% to 0.441% (stock 0.967%, EXTRAN 0.053%); SEMI_IMPLICIT stays at 1.735% (stock 0.451%). With one end crowned only L·Ts/4 at both ends is exact (`dps_one_end_consistent`), but that rule breaks pump_exam (0.039% → −4.627%) because the conduit's booking jumps when an end crosses the crown; left open, as is S6-10 at divider nodes. `dps_credit_modes.txt` has every rule tried. Follow-up: booking the slot as L·As apart from the end areas and keeping leftover As both fail; with LENGTHENING_STEP 0 every build gives the same result on outletdividers (EXTRAN 0.000%). The rest is lengthened, flow-state-dependent node surface areas (legacy `dwflow.c:136`), shown by a per-node ledger at SPMH_2195W11 (`area_cycle_gap`); building them over the input length breaks EXTRAN (−29.6%), so it is not a fix.

**S6-14: lengthening (note, both engines).** Node surface areas use the lengthened length, conduit volume the input length (5.2.4 `dwflow.c:136`/`:291`; SWMM6 `DynamicWave.cpp` 2409/3182). `Lengthening.lean` proves the gap is (r − 1) times the booked total, which telescopes to (r − 1)·(V_end − V_start) for depth-only areas (`lengthened_gap`, `lengthened_gap_telescopes`, `lengthened_closed_run`). Over 87 lengthened decks, turning lengthening off makes continuity worse about two times in three, with 5–8 blow-ups per method; booking over modLength is neutral. Lengthening stays; see `lengthening_summary.txt`.

**S6-15: closing the slot's books.** Logged per conduit per step on pump_exam, the books balance exactly with both ends crowned (16 million steps); the gap is in transitions, mainly a jump of L·As/2 in the booked volume when an end crosses the crown (`crossing_jump_stock`). Booking the slot as L·As apart from end areas capped at af removes it (`crossing_no_jump_separate`); with exact end credits the slot books close (pump_exam −254.8 → +6.0 ft³), but extran1_control_rules EXPLICIT goes unstable (−28.9%). Not adopted; `dps_exact_credit.txt`.

**S6-16: S6-10 at dividers.** Dynamic wave treats dividers as junctions, but the S6-10 candidate acts only at JUNCTION nodes. Letting it act at dividers (`s610_divider_diag.patch`, `s610_divider_524_diag.patch`) across the 43 divider decks moves six distinct models, both ways (outletdividers SLOT EXPLICIT −1.369% → 7.081%, DYNAMIC_SLOT SEMI_IMPLICIT 1.735% → −0.152%). Not adopted; `divider_summary.txt`. An engine built with `engine/calls/slot_log.patch` logs every candidate step; `engine/calls/run_slot_calls.sh` checks them against the Lean `slotNewton`/`semiNew` (1,124,536 steps on four decks, both solutions, largest difference 6.7e-14 ft).

**Pumps and carry-over.** `pumps6_overdraw`, `storage6_overdraw`, `firstCome_le`; `evap6_negative`, `harg6_in_domain`, `report6_flume`, `clock6_before_midnight_never`, `grate6_negative`, `laterStep6_below`.

## Engine checks (`engine/`)

Set `SWMM524` and `SWMM6` to the two command-line programs and run from the repo root (`dps/` and `vj/` scripts from anywhere).

| Script | What it shows |
|---|---|
| `swmm6/engine/pumps/run.py` | Finding 6: SWMM6 matches 5.2.4 on all 16 decks |
| `swmm6/engine/carry/run.py` | 19 SWMM5 findings on both engines, with SEMI_IMPLICIT for 13 and 19 |
| `swmm6/engine/dps/matrix.py` | Surcharge method × node continuity × Anderson on 4 decks |
| `swmm6/engine/dps/s63_*.py` | The surcharged-chain loss: not convergence (`s63_probe`), made in the first minutes (`s63_time`, `s63_start`), and present when the chain starts full (`s63_prefill`) |
| `swmm6/engine/dps/fix_check.py <stock> <lib> <patched> <lib>` | `dps/dps_start_seed.patch` (the S6-3 fix): a chain started full goes from −0.608% to −0.016%; every EXTRAN, SLOT and free-outfall run gives an identical `.out` |
| `swmm6/engine/corpus/sweep.py`, `analyse.py` | A stratified sample of dynamic wave decks from the 1729 corpus, run five ways (5.2.4; SWMM6 as is; SEMI_IMPLICIT; DYNAMIC_SLOT; DYNAMIC_SLOT patched) |
| `swmm6/engine/slots/trace.py <corpus> <e5> <e6>` | The corpus slot failures traced: the OWA decks are the explicit step effect (SEMI_IMPLICIT or a 1 s step fixes them, both engines); the force mains are S6-10 |
| `swmm6/engine/slots/floor_trace.py <corpus>` | S6-10: Small_Pump_FM under SLOT, both engines, deck and lowered MIN_SURFAREA, against the Lean prediction (1,329 ft³ predicted, 1,350 reported) |
| `swmm6/engine/slots/hotstart_check.py ...` | Splits each deck the candidate moves at its midpoint (SAVE/USE HOTSTART) and compares closing and opening storage; `summarize_hotstart.py` |
| `swmm6/engine/slots/slot_both_check.py ...` | The candidate under SLOT EXPLICIT, SLOT SEMI_IMPLICIT and (control) DYNAMIC_SLOT EXPLICIT on the corpus sample |
| `swmm6/engine/slots/summarize_patch.py <results>` | Better / worse / newly broken / fixed counts for a patch run (`newton_patch_results.txt`, `newton_524_results.txt`) |
| `swmm6/engine/slots/floor_patch_check.py ...` | `slot_floor.patch` (no floor above the crown under a slot) on the three force mains and the corpus sample: 28 runs better, 62 worse, 14 diverge |
| `swmm6/engine/vj/vj_run.py` | The chain with J2, J3 as virtual junctions, BASIC and FULL |
| `swmm6/engine/dps/drop_check.py` | Slot area dropped at depressurisation; needs `dps/dps_log.patch` |
| `sh engine/calls/run_calls.sh <engine> <libdir>` (from `swmm6/`) | Runs `semiNew` and `aaMix` in Lean on every call recorded by an engine built with `calls/semi_log.patch`: 79,524 and 48,598 calls, largest difference 5.3e-15 ft |

## Corpus sample (engine/corpus)

397 dynamic wave decks from the 1729 corpus, run five ways; 259 gave a result every way. Median |routing continuity|: 5.2.4 0.143%, SWMM6 0.130%, SEMI_IMPLICIT 0.152%, DYNAMIC_SLOT 0.179%. Decks above 10%: 16, 14, 16, 31. SWMM6 matches 5.2.4 within 0.05 points on 228. DYNAMIC_SLOT turns 15 decks that run within 1% above 10% (force mains, OWA_ROUTING, extran1_control_rules at −1,241,160%); traced, the OWA ones are the explicit step effect (both slots, both engines; SEMI_IMPLICIT or a 1 s step fixes them) and the force mains are not (44-63% at any step, both engines). Details in `analysis.txt` and the findings document (S6-8, S6-9).

## What this does not show

- Lean checks the transcription, not the C++. `semiNew` and `aaMix` have been run on recorded engine calls; the other transcriptions are tied to the engine by reading and report-level runs.
- Over exact rationals. `exp`, `pow`, `tan`, `acos` are inputs, not formulas.
- TPA, the finite-volume router, 2D and transport are not modelled. Virtual junctions are modelled for the node update only; their momentum coupling is not.
- The new SWMM6 findings come from small decks (a three-pipe chain, the SWMM5 finding decks). They have not been run on a library of real models.

## AI use

Claude (Anthropic, Opus 5.5) read the OpenSWMM 6 and EPA 5.2.4 source, wrote the Lean definitions and proofs, the engine scripts and the instrumented builds, ran them, and wrote this README. The Lean kernel checked every theorem. Bob Dickinson asked for Lean proofs for SWMM6 like those done for SWMM5, and to keep going. Bob is responsible for what is published.

## License and attribution

The Lean files, scripts, decks written here, documents and app: MIT License, Copyright (c) 2026 Robert Dickinson. See [LICENSE](LICENSE). The OpenSWMM patches and quoted OpenSWMM source lines are not covered by it; they stay under Apache-2.0, as below.

OpenSWMM Engine: Copyright 2026 HydroCouple Developers, licensed under the Apache License, Version 2.0. See [LICENSES/Apache-2.0-OpenSWMM.txt](LICENSES/Apache-2.0-OpenSWMM.txt) and [NOTICE](NOTICE). Source: https://github.com/HydroCouple/openswmm.engine, branch `swmm6_rel`, commits `ec9f139f`, `94c5bb9e` and `598b907f`. The `*.patch` files under `engine/` modify OpenSWMM source files and stay under Apache-2.0. Portions of OpenSWMM and all of EPA SWMM 5.2.4 derive from the USEPA Storm Water Management Model, which is in the public domain under 17 USC § 105. Neither the USEPA nor HydroCouple endorses this repository.

Thanks to Caleb Buahin and the OpenSWMM team for the engine, and for fixing S6-3 on 11 December 2026.

