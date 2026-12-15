// Builds "SWMM6 Lean Findings.docx".   node make_findings6.js
// Same layout as docs/findings/make_findings.js (the SWMM5 document).
const fs = require("fs");
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
        HeadingLevel, AlignmentType, BorderStyle, LevelFormat, ExternalHyperlink, Footer, PageNumber } = require("docx");

const FONT = "Arial", MONO = "Courier New";
const W = 9360;
const border = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const borders = { top: border, bottom: border, left: border, right: border };
const p = (text, opts = {}) => new Paragraph({ spacing: { after: 120 }, ...opts,
  children: [new TextRun({ text, font: FONT, size: 22, ...(opts.run || {}) })] });
const h = (text, level) => new Paragraph({ heading: level, children: [new TextRun({ text })] });
const bullet = (text) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, spacing: { after: 60 },
  children: [new TextRun({ text, font: FONT, size: 22 })] });
const code = (src) => src.split("\n").map((line, i, a) => new Paragraph({
  spacing: { after: i === a.length - 1 ? 160 : 0 }, shading: { fill: "F2F2F2", type: ShadingType.CLEAR },
  children: [new TextRun({ text: line.length ? line : " ", font: MONO, size: 17 })] }));
function table(head, rows, widths) {
  const cell = (t, w, hdr) => new TableCell({ borders, width: { size: w, type: WidthType.DXA },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: hdr ? { fill: "DCE6F0", type: ShadingType.CLEAR } : undefined,
    children: [new Paragraph({ children: [new TextRun({ text: t, font: FONT, size: 19, bold: !!hdr })] })] });
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: head.map((t, i) => cell(t, widths[i], true)) }),
           ...rows.map(r => new TableRow({ children: r.map((t, i) => cell(t, widths[i], false)) }))] });
}
const gap = () => new Paragraph({ spacing: { after: 120 }, children: [] });

const TITLE = "OpenSWMM 6 in Lean: findings";
const body = [];
body.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(TITLE)] }));
body.push(p("Updated 15 December 2026, with rechecks against OpenSWMM swmm6_rel 94c5bb9e and 598b907f. 172 theorems in swmm6/ (67 table certificates, 9 arithmetic helpers), beside the SWMM6 work already in rdii/. Companion to “SWMM5 Lean Findings”.", { run: { italics: true, color: "595959" } }));

body.push(h("Summary", HeadingLevel.HEADING_1));
body.push(p("The SWMM5 method was turned on OpenSWMM 6.0.0-alpha.4: transcribe a piece of the C++ into Lean over exact rationals, prove what it does, then run the compiled engine, here beside EPA SWMM 5.2.4 on the same decks. For the two new node updates the Lean functions were also run on 128,122 calls recorded from the engine and agree to 5.3e-15 ft."));
body.push(p("Most SWMM5 findings are still in SWMM6, often to the last printed digit, because SWMM6 keeps parity with 5.2.4 on purpose. Of the 30 that apply, 24 carry over unchanged (three checked by reading the code only): two pumps on one junction still pump out twice the inflow (−99.951% in both), an on-sag grate still captures water that is not there (−37.183%), any imbalance under 1 ft³ still prints as 0.000%, and the PID, RDII, treatment, groundwater, rooftop and culvert findings give the same numbers. Three are fixed: the egg-shaped section factor (the tables were rebuilt on 27 November), the Hargreaves NaN and the slot area that fell as the head rose. The first variable step is fixed but later ones are not, and the sMax constants changed with the tables. One is fixed only when SEMI_IMPLICIT is chosen: that option also switches orifices and weirs to new laws, which correct a submerged bottom orifice once, and its flow chatter (470 reversals in 6 h) disappears."));
body.push(p("The new options were proved to do what their comments say, with two exceptions. SEMI_IMPLICIT stops exactly where continuity holds and, for flows linear in head, gets there in one iteration; at a 20 s step it routes a deck that EXPLICIT with either slot turns into a 2.13 m³/s peak from a 0.9 m³/s inflow. Anderson acceleration never leaves the interval between its inputs; it is exact when Picard overshoots and idle when residuals keep their sign. The dynamic Preissmann slot's area never falls as the head rises, but it is path-dependent. A conduit that is already above its crown when the slot first looks at it books T·P0²·h of slot area that no water filled: on a chain started full under a high outfall, stored volume jumps from 85 to 109 m³ in one step with no flow, and the run ends 0.61% out (the static slot does the same at a smaller scale, 7 m³, and 5.2.4's at 2 m³). Slot area left at the crown when the pipe drains is deleted, which is small (≤ 0.009% of inflow)."));
body.push(p("A two-line fix for that start-up booking was built and tested: a chain started full goes from −0.608% to −0.016%, and every EXTRAN, SLOT and free-outfall run gives an identical output file. On 259 decks from Bob's corpus, run five ways, SWMM6 matches 5.2.4 to 0.05 points on 228. SEMI_IMPLICIT helps on 40 and hurts on 53. DYNAMIC_SLOT turns 15 clean decks above 10% continuity error and repairs 3. Traced, the failures have two causes. On the released OWA test decks it is S6-1 again: the explicit node update with a slot's narrow surface at the deck's own step (60 s on extran1_control_rules, 5 s on the OWA_ROUTING decks); both slots fail in both engines there (5.2.4 SLOT −157,295,509% and −814%), and SEMI_IMPLICIT or a 1 s step brings every one back under 1.2%. On three pumped force-main decks it is not the step but the MIN_SURFAREA floor (S6-10): above the crown a slot junction's depth moves as if it had the floor's 12.6 ft² of surface, while the books count only the slot's 1 to 2 ft², so each junction fills like a standpipe whose water is reported nowhere. Dropping the floor above the crown brings SLOT back to 0.06%, 0.28% and −1.5% on the three decks, which confirms the cause; but across the corpus it breaks 11 runs that were within 1% and makes 14 diverge, because the floor is also what keeps the explicit update stable (S6-1). It is a diagnosis, not a fix. A Newton step for the sealed junction is a fix candidate: it books exactly what moves the node (proved), stays bounded as the slot vanishes, and on the corpus brings 14 SLOT runs from 10% or more to under 1% in SWMM6, the S6-1 OWA decks included, with only one run crossing 1% the other way, a deck that fails under EXTRAN too. The same lines work in 5.2.4. Under SEMI_IMPLICIT the slot water was counted twice (held at the junction and in the conduits); with the same step there, both SWMM6 solutions give Small_Pump_FM 0.31% and deliver the outfall the 0.020 million gallons EXTRAN does. It does not fix DYNAMIC_SLOT. Eleven corpus decks that name interface files on another computer run silently in 5.2.4 and are refused or lose their report in SWMM6."));
body.push(h("What the proofs cover, and what they do not", HeadingLevel.HEADING_1));
body.push(p("What is proved. Each theorem is about a Lean transcription of OpenSWMM 6 code at branch swmm6_rel, commit ec9f139f (9 December 2026), over exact rationals. The file and line of each transcribed passage are given in the Lean file's header, and the passages are shown below as they are in the source."));
body.push(p("What ties the Lean to the engine. Reading the source line by line, and report-level runs of the compiled engine (built natively, Release, 2D, GPU, HDF5 and GeoPackage off) beside EPA SWMM 5.2.4 built from tag v5.2.4. Two instrumented SWMM6 builds logged the dynamic slot's state and every SEMI_IMPLICIT and Anderson call; the Lean functions semiNew and aaMix were run on all 128,122 recorded calls (engine/calls)."));
body.push(p("What is not covered. The TPA surcharge method, the finite-volume router, 2D, multispecies transport, and the momentum coupling of virtual junctions (their node update is covered). SWMM5 finding 18 was checked by reading only, and finding 4 (a 5.2.4 build flag) does not apply. exp, pow, tan and acos are inputs to the model, not formulas in it."));

body.push(h("Lean files", HeadingLevel.HEADING_1));
body.push(table(["File", "Theorems", "Covers (OpenSWMM 6 source)"], [
  ["SemiImplicit.lean", "11", "NODE_CONTINUITY SEMI_IMPLICIT, DynamicWave.cpp 4709-4785"],
  ["SiLaws.lean", "5", "Orifice and weir laws that come with SEMI_IMPLICIT, HydStructures.cpp 80-98, 894-916"],
  ["Anderson.lean", "12", "ANDERSON_ACCEL YES, DynamicWave.cpp 4240-4327"],
  ["Dps.lean", "21", "SURCHARGE_METHOD DYNAMIC_SLOT, DynamicWave.cpp 284-370 and 580-675"],
  ["Vj.lean", "3", "Virtual junction node update, DynamicWave.cpp 4652-4693"],
  ["Pumps6.lean", "4", "Pumps sharing a wet well, HydStructures.cpp 545-586, SWMMEngine.cpp 5789-5883"],
  ["Xsect6.lean, Tables6.lean", "67", "lookup_exact (XSectLookup.hpp 76-94) and all 50 tables of xsect_tables.hpp"],
  ["Carry6.lean", "10", "SWMM5 findings 7, 16, 20, 21, 22, 24: DynamicWave.cpp, Inlet.cpp, Climate.cpp, SimulationContext.hpp, Controls.cpp"],
  ["SlotFloor.lean", "12", "SLOT depth update and its floor (dynwave.c 669-698, DynamicWave.cpp 4430, 4817), SEMI_IMPLICIT's held volume (5037-5085), and the Newton candidate for both solutions (slot_newton.patch)"],
  ["Basic.lean", "9", "Rational arithmetic helpers; std::max and std::min as C++ defines them"],
], [2300, 1300, 5760]));
body.push(gap());
body.push(p("Lean 4.24.0, core library only, the same toolchain as the SWMM5 work. No sorry and no native_decide; #print axioms (check_axioms.lean) lists only propext, Classical.choice and Quot.sound for all 172."));

body.push(h("The SWMM5 findings in SWMM6", HeadingLevel.HEADING_1));
body.push(p("Each deck is the SWMM5 finding's own SI deck, built by its generator in engine/, run on both engines (swmm6/engine/carry/run.py and pumps/run.py). Numbers are what the reports or the binary output files give."));
body.push(table(["#", "Finding", "In SWMM6", "Evidence (5.2.4 / SWMM6)"], [
  ["6", "Two pumps on one wet well pump twice the inflow", "Carries over (kept for parity)", "Lean pumps6_overdraw, storage6_overdraw. 16 decks: junction, two pumps −99.951 / −99.951%; three −199.895 / −199.895%; storage, two −55.690 / −55.691%"],
  ["31", "On-sag inlet captures water that is not there", "Carries over", "Grate on sag −37.185 / −37.183%; combination −40.91 / −40.912%; on-grade control −0.163 / −0.163%"],
  ["28", "KW conduit above full flow double counts", "Carries over", "Peak 0.8: −2.033 / −2.024%; control peak 0.5: 0.226 / 0.295%"],
  ["22", "Imbalance under 1 ft³ prints 0.000%", "Carries over", "Lean report6_flume. Lab flume 0.000 / 0.000%. SWMM6 keeps an exact ledger too, but prints the other"],
  ["17", "PID runs on the routing step when rules run every RULE_STEP", "Carries over", "Pond depth at 3 h / 12 h, target 2 m: RULE_STEP 0: 2.102 / 2.021 both; 5 min: 0.842 / 1.534 both; 15 min: 0.579 / 1.131 both"],
  ["15", "TIME = premise between rule evaluations never fires", "Carries over", "RULE_STEP 5 min, TIME = 0.1 h: 0 actions in both; 0.25 h: 1 in both"],
  ["24", "CLOCKTIME at midnight does not wrap", "Carries over", "Lean clock6_before_midnight_never; same expression in Controls.cpp. Not run"],
  ["10, 23", "RDII resampling grid and month tag", "Carries over", "RDII routed, m³ (hand): month edge 550 / 550 (600); three triangles 513 / 513 (427.5); 5-minute control 500 / 500 (500)"],
  ["25, 26, 27", "RTK ordinate sum, tBase truncation, K ≤ 0", "Carries over", "Earlier work (rdii/): uhOrd6_eq; byte-identical RDII files on 13 decks"],
  ["30", "Concentration treatment reapplied each step", "Carries over", "Outfall TSS, CONCEN 25 mg/L asked: 0.073 / 0.073 at 5 s, 0.431 / 0.431 at 30 s; REMOVAL control 40.000 both"],
  ["11", "Groundwater books end-of-step fluxes", "Carries over", "Groundwater continuity, 1 h dry step: 6.463 / 6.463%; 1 min: 0.218 / 0.218%"],
  ["12", "Rooftop disconnection with roughness 0 never drains", "Carries over", "Surface runoff and drain 0.00 mm in both; roughness 0.1 control 1553.84 / 1553.81 mm"],
  ["9", "Green-Ampt seepage drops the suction term", "Carries over", "Pond seepage at 10 s: 1.237 / 1.237 ×10⁶ L (reference 1.626)"],
  ["8", "Evaporation and infiltration both charged for the last ponded water", "Carries over", "Runoff continuity: Horton −0.153 / −0.152%; Green-Ampt −0.150 / −0.150%; curve number −0.125 / −0.125%"],
  ["29", "Plowed snow scales with the area ratio", "Carries over", "S3 at 20 ha: −1.331 / −1.331%; equal areas −0.005 / −0.005%"],
  ["14", "Mitered culvert slope term ten times HDS-5", "Carries over", "Code 5 at 2%: peak headwater 3.03 / 3.03 m; code 1 control 2.52 / 2.52 m"],
  ["13", "Orifice and weir chatter as the level passes the crown", "Carries over, also under SEMI_IMPLICIT", "Flow reversals > 1 L/s in 12 h: side orifice 765 / 765 (SEMI_IMPLICIT 747); weir 642 / 642 (628)"],
  ["20", "Negative monthly evaporation adjustment adds water", "Carries over", "Lean evap6_negative. Evaporation −0.108 / −0.108 ha-m"],
  ["16", "Grate inlet can capture negative flow on steep streets", "Carries over", "Lean grate6_negative; same lines in Inlet.cpp. Not run"],
  ["18", "Partly open V-notch uses the triangle's exponent for its centre", "Carries over", "Same exponents in HydStructures.cpp 1329-1335, in both structure-law modes. Read only"],
  ["2", "Rect-triangular: a triangle taller than the section is accepted", "Carries over", "1.0 m deep, 2.0 m wide, triangle 1.5 m: accepted, full area 0.50 / 0.50 m²"],
  ["19", "Submerged bottom orifice counts the tailwater twice", "Fixed only under SEMI_IMPLICIT", "Lean si_bottom_once, ex_bottom_twice. Flow reversals > 1 L/s in 6 h: EXPLICIT 470 / 470; SEMI_IMPLICIT 0"],
  ["7", "A variable step below MINIMUM_STEP", "First step fixed; later steps carry over", "Lean laterStep6_below: MINIMUM_STEP 0.0015 s, Courant step 0.0012 s → 0.001 s. Not run"],
  ["3", "sMax constants differ from their tables", "Changed", "Tables rebuilt; seven constants now at or above their table peaks (by ≤ 0.0017), the circle's 1.08 below its 1.08208 (Lean sMax_*6)"],
  ["1", "Egg-shaped section factor jumps near empty", "Fixed (tables rebuilt, a19755b3, 27 November)", "Lean egg6_fixed, egg524_fails; all 41 lookup tables pass the low-end test (lowEnd_*6)"],
  ["21", "Hargreaves NaN above the Arctic Circle", "Fixed", "Lean harg6_in_domain. 70°N: NaN / 0.058 ha-m"],
  ["5", "Preissmann slot area falls as head rises", "Fixed (CON-18, b4febca8, October)", "Changes results: chain deck, 0.9 m³/s, J1 peak 5.00 / 5.53 m"],
  ["4", "Linux Release build aborts", "Does not apply", "SWMM6 is a separate C++ build; it runs"],
], [500, 2900, 1900, 4060]));
body.push(gap());

body.push(h("Findings at a glance (SWMM6 only)", HeadingLevel.HEADING_1));
body.push(table(["#", "Finding", "Severity", "Where"], [
  ["S6-1", "EXPLICIT node continuity with a slot breaks down at a 20 s step; SEMI_IMPLICIT does not", "High (SLOT or DYNAMIC_SLOT with EXPLICIT and long steps)", "DynamicWave.cpp setNodeDepth"],
  ["S6-3", "A conduit that starts above its crown books slot storage no water filled", "Fixed upstream at 94c5bb9e (e686a129, 11 December 2026), by booking that water as initial storage", "DynamicWave.cpp 310-345, 600-607 (DYNAMIC_SLOT); initial link volume (SLOT)"],
  ["S6-8", "DYNAMIC_SLOT turns 15 of 259 clean corpus decks above 10% continuity error: OWA test decks (the S6-1 step effect, both slots, both engines) and pumped force mains (not a step effect)", "High for slot users", "OWA decks: setNodeDepth explicit branch; force mains: S6-10"],
  ["S6-9", "A SAVE line in [FILES] that cannot be written stops SWMM6, or throws away its report after the run; 5.2.4 says nothing and reports", "Medium (moved or archived models); unchanged at 94c5bb9e and 598b907f", "SWMMEngine.cpp 9992-9993 (end of run); cli/main.cpp 261 (report)"],
  ["S6-10", "Under SLOT, MIN_SURFAREA raises a surcharged junction for water the books never count; force mains lose 46% to 59% (SWMM6) and 44% to 74% (5.2.4)", "High for force mains and any slot model with small pipes", "setNodeDepth floor (and SEMI_IMPLICIT held volume); same in 5.2.4; still open at 94c5bb9e; candidate v2 there (regulator junctions excluded)"],
  ["S6-11", "A hot start under SLOT opens without the slot water the saving run closed with; both engines", "Medium: any SLOT run restarted while surcharged. Mostly fixed upstream at 598b907f; with S6-10's patch no deck restarts high", "flowrout.c initLinks; SWMMEngine.cpp hot-start rebuild; at 94c5bb9e, seedSurchargedStart"],
  ["S6-17", "A stage boundary adds and removes conduit water that no flow books; exposed when 598b907f opened the ledger with the volume the first step holds", "Medium (tidal and stage outfalls); EXAM2_WITH_TIDE 0.733% to 12.089%", "Conduit volume from end depths; stage outfalls. Not traced to a patch"],
  ["S6-16", "S6-10's candidate skips DIVIDER nodes, which dynamic wave treats as junctions", "Low", "Tested on 43 divider decks; mixed, not adopted"],
  ["S6-15", "DYNAMIC_SLOT's booking jumps L·As/2 when an end crosses the crown; exact end credits close the books but destabilize", "Medium", "Traced event by event; exact rule tested, not adopted"],
  ["S6-14", "Lengthening books conduit volume over the input length and node storage over the lengthened length (5.2.4 and SWMM6)", "Low; lengthening still lowers error on most decks", "Note; Lean gap proved, 87-deck measurement"],
  ["S6-13", "DYNAMIC_SLOT credits the ends over the lengthened length, and a partly crowned conduit as if fully crowned", "Medium on lengthened or partly surcharged conduits", "applyDPSGeometry; input-length fix tested, one-end case open"],
  ["S6-12", "DYNAMIC_SLOT credits each end node with a quarter of the slot's plan area, half of what the conduit books", "High under DYNAMIC_SLOT once the floor no longer hides it", "applyDPSGeometry slot_surf_per_end; still open at 598b907f; fix in the v2 patch with S6-10"],
  ["S6-6", "SEMI_IMPLICIT also changes the orifice, weir and outlet laws", "Observation (removes finding 19's chatter)", "HydStructures.cpp 80-98"],
  ["S6-2", "The dynamic slot keeps slot area at the crown and drops it at the end of the step", "Low (≤ 0.009% of inflow on five decks)", "DynamicWave.cpp 310-345, 600-607"],
  ["S6-7", "Virtual junctions with SEMI_IMPLICIT on a surcharged chain gain 0.64%", "Fixed upstream at 598b907f (bd3be254, issue #268, which cites the swmm6-lean repo): −0.011%", "VJ branch of the SEMI_IMPLICIT node update"],
  ["S6-4", "The SEMI_IMPLICIT form used before 19 November converged to the wrong head", "Fixed upstream (511cef84); now proved", "DynamicWave.cpp 4776"],
  ["S6-5", "Anderson acceleration does nothing when residuals shrink with one sign, and steps back when they grow", "Observation", "DynamicWave.cpp 4265-4315"],
], [700, 4300, 2300, 2060]));
body.push(gap());

body.push(h("Rechecked at OpenSWMM 598b907f (15 December 2026)", HeadingLevel.HEADING_1));
body.push(p("Caleb Buahin made 14 more commits after 94c5bb9e; the newest, 598b907f (\u201cOpen the continuity ledger with the volume the first dynamic-wave step books\u201d), was built stock and with s6_open_v2_on_94c5bb9e.patch, which applies without change, and the key decks, the 49 hot starts and the 258-deck sample were run again. Scripts and CSV files: engine/upstream_598b907f/ in SWMMBobSWMM6/swmm6-lean."));
body.push(table(["Finding", "At 598b907f", "Measured"], [
  ["S6-7", "Fixed (bd3be254; issue #268 cites the swmm6-lean repo)", "VJ chain under a 101 m outfall, EXTRAN SEMI_IMPLICIT: +0.637% to −0.011%. Cause: a surcharged virtual junction kept phi = 1, its full surface area; it now fades above the crown as a real junction does"],
  ["S6-11", "Mostly fixed (598b907f: HotStartManager derives conduit volume by the cold-start rule)", "49 decks below / above / equal to saved: stock 16 / 4 / 29, median restart continuity 0.820%; with v2 11 / 0 / 38, 0.097%"],
  ["S6-10", "Open (DynamicWave.cpp 4662)", "SLOT EXPLICIT Small_Pump_FM / pump_exam / Hazen-Williams 45.854 / 59.278 / 49.135%; with v2 0.305 / 0.447 / 0.000%"],
  ["S6-12/13", "Open (DynamicWave.cpp 361)", "outletdividers DYNAMIC_SLOT EXPLICIT 0.967%; with v2 0.441%"],
  ["S6-9", "Open", "Exit 12, 1,112-byte report; the save call is now SWMMEngine.cpp 9999"],
  ["S6-3", "Fixed; opening rewritten (seedOpeningVolumes)", "Chain started full 0.000 to −0.026%; empty-start chain under SEMI_IMPLICIT: SLOT −0.236% to −0.622%, DYNAMIC_SLOT −0.217% to −0.640%"],
  ["S6-17", "New", "EXAM2_WITH_TIDE as written, 5.2.4 / 598b907f: 10 min −87.934 / 1.015%, 2 h −8.241 / 9.219%, 8 h 0.733 / 12.089%"],
], [1300, 3000, 5060]));
body.push(gap());
body.push(...code(`/* DynamicWave.cpp 4661-4662 at 598b907f (S6-10) */
        !(tpa_sealed && node_continuity == NodeContinuity::SEMI_IMPLICIT))
        surf_area = std::max(surf_area, min_surf_area_);

/* DynamicWave.cpp 361 at 598b907f (S6-12) */
        const double slot_surf_per_end = 0.25 * Ts * L; // matches SUBCRITICAL: (w+w)·L/4`));
body.push(p("Corpus sample at 598b907f, 258 decks, the same rules as below. Decks over 1%, stock 94c5bb9e / stock 598b907f / v2 598b907f: SLOT EXPLICIT 60 / 60 / 47, SLOT SEMI_IMPLICIT 49 / 47 / 44, DYNAMIC_SLOT EXPLICIT 60 / 60 / 42, DYNAMIC_SLOT SEMI_IMPLICIT 43 / 43 / 40. Stock against v2, better / worse / 10%+ to under 1%: SLOT EXPLICIT 28 / 15 / 14, SLOT SEMI_IMPLICIT 15 / 18 / 0, DYNAMIC_SLOT EXPLICIT 41 / 18 / 14, DYNAMIC_SLOT SEMI_IMPLICIT 22 / 21 / 0."));
body.push(p("Caleb's commits alone moved three decks the wrong way at full length, with identical hydraulics: EXAM2_WITH_TIDE 0.689% to 12.05% under all four slot settings (0.733% to 12.089% as written, EXTRAN), Existing System 2008 under DYNAMIC_SLOT EXPLICIT −1.064% to −6.980%, and 5000_Links_linear_links under SLOT SEMI_IMPLICIT −3.043% to −6.235%. In each only Initial Stored Volume changed, and at one minute the new opening is the right one (0.000% and −0.548% against about 49% with the old). The full-run errors are S6-17, which the old opening hid."));
body.push(gap());

body.push(h("Rechecked at OpenSWMM 94c5bb9e (14 December 2026)", HeadingLevel.HEADING_1));
body.push(p("The findings were made at swmm6_rel ec9f139f (9 December). Caleb Buahin then made 175 commits; the newest, 94c5bb9e (merged the morning of 14 December), was built the same way (Release; 2D, GPU, HDF5 and GeoPackage off) and run on the same decks beside the old build, which reproduced the recorded numbers exactly. Two findings are fixed upstream, S6-11 now follows S6-10, and S6-9, S6-10 and S6-12/13 are open."));
body.push(table(["Finding", "At 94c5bb9e", "Measured"], [
  ["S6-3", "Fixed (e686a129)", "Chain started full: DYNAMIC_SLOT −0.608% to −0.013%, SLOT −0.195% to 0.001%. Caleb books the slot water as initial storage instead of not creating it; a chain that starts empty under a high outfall goes from −0.225% to +0.196% (SLOT EXPLICIT)"],
  ["S6-1", "Fixed for variable step (PR #245, William Katzenmeyer's limiter)", "SLOT EXPLICIT at 20 s with VARIABLE_STEP 0.75: 4.628% to −0.077%; at a fixed 20 s step unchanged (9.099%)"],
  ["S6-10", "Open", "SLOT EXPLICIT force mains 45.854 / 59.292 / 49.135%; with the v2 patch 0.305 / 0.518 / 0.000%. DYNAMIC_SLOT 49.742 / 63.127 / 51.408% to 0.943 / 0.163 / 0.566%"],
  ["S6-12/13", "Open", "DynamicWave.cpp 361 unchanged (0.25 * Ts * cached_length_); outletdividers DYNAMIC_SLOT EXPLICIT 0.967% to 0.441%, SEMI_IMPLICIT 0.451% to 1.735%"],
  ["S6-11", "Changed; follows S6-10", "49 SLOT decks restarting below / above / equal to the saved volume: ec9f139f 31 / 6 / 12 (median gap 2.41%), 94c5bb9e 6 / 27 / 16 (1.08%), with the S6-10 patch 6 / 18 / 25 (0.00%, restart continuity 0.248%)"],
  ["S6-9", "Open", "Unwritable SAVE HOTSTART path: the run finishes, then the report is lost (1,112 bytes, exit 12)"],
  ["S6-7", "Open", "0.637% on the virtual-junction chain, unchanged"],
], [1300, 2300, 5760]));
body.push(gap());
body.push(h("S6-11 follows S6-10", HeadingLevel.HEADING_2));
body.push(p("Caleb's seedSurchargedStart runs in Router::init, after a hot start has set the node depths, and rebuilds each surcharged conduit's slot water from the mean of its end-node depths. With the MIN_SURFAREA floor in place those heads overstate the slot water, so 27 of 49 decks restart high. With the S6-10 patch the heads match the slot again and the seed rebuilds it correctly. Two other variants were tried and not adopted: seeding only conduits full at both ends (median gap 1.52%) and our own rebuild used in place of the seed after a hot start (0.54%)."));
body.push(...code(`/* DynamicWave.cpp 1041-1043 at 94c5bb9e (seedSurchargedStart) */
        const double y = 0.5 * (y1 + y2);
        if (y <= yf)
            continue;`));
body.push(h("The S6-10 patch, version 2", HeadingLevel.HEADING_2));
body.push(p("Version 1 of the patch for 94c5bb9e sent One_Sub_Pump_Model from 1.477% to −11.691% under SLOT EXPLICIT. There, storage DAM2 feeds junction JCT-14 through side orifice ORI-13, and JCT-14 drains through CDT-15 to an outfall on a tide series. Sealed above its crown, JCT-14 got only the slot's area; the orifice flow swung with every change of head and the iterations did not settle. From hour 56 JCT-14 jumped between 422.8 and 425.3 m within the hour, reached 5.32 m deep against 3.34 m stock, and DAM2 flooded 148.1 instead of 123.6 million litres. Version 2 marks every node of an orifice, weir or outlet and leaves those junctions on the stock update. It restores One_Sub_Pump_Model (1.477%), leaves the three force mains and the hot starts unchanged, and changes 39 of 1,032 corpus runs from version 1, none of the others by more than 2 points."));
body.push(...code(`/* version 1's step: any junction sealed above its crown */
                const double as = std::max(xnode_.new_surf_area[ui], 0.0);
                const double jac = as + 0.5 * dt * xnode_.sumdqdh[ui];
                if (as > 0.0 && jac > 0.0) {
                    y_new = y_last + (dV - as * (y_last - y_old)) / jac;

/* version 2 adds to the condition, EXPLICIT and SEMI_IMPLICIT */
                !(ui < s610_regulator_node_.size() && s610_regulator_node_[ui] != 0)`));
body.push(p("Corpus sample at 94c5bb9e, 258 decks, stock against version 2, each deck's own step, 20 s per run; a deck counts as moved if its continuity error changes by more than 0.05 points:"));
body.push(table(["Method", "Better", "Worse", "10%+ to under 1%", "Under 1% to over 1%"], [
  ["SLOT EXPLICIT", "27", "15", "14", "3"],
  ["SLOT SEMI_IMPLICIT", "16", "17", "0", "2"],
  ["DYNAMIC_SLOT EXPLICIT", "39", "19", "14", "1"],
  ["DYNAMIC_SLOT SEMI_IMPLICIT", "21", "21", "0", "6"],
], [3360, 1300, 1300, 1700, 1700]));
body.push(gap());
body.push(p("The patch earns its place under EXPLICIT; under SEMI_IMPLICIT it is a wash. Worse runs still to trace: air_release_valve −0.499% to −5.244% and routing_skip_steady 1.421% to 4.408% (SLOT EXPLICIT); FM_OFFSET_ISSUE under SEMI_IMPLICIT, −2.675% to 6.452% (SLOT) and 1.188% to 9.944% (DYNAMIC_SLOT). Files: engine/upstream_94c5bb9e/ and engine/slots/s6_open_v2_on_94c5bb9e.patch."));

body.push(h("Findings in detail", HeadingLevel.HEADING_1));

body.push(h("S6-1. EXPLICIT node continuity with a slot breaks down at a 20 s step; SEMI_IMPLICIT does not", HeadingLevel.HEADING_2));
body.push(p("Severity: High for SLOT or DYNAMIC_SLOT with EXPLICIT node continuity and long routing steps. Status: proved for a node whose flows are linear in head; seen in both engines.", { run: { italics: true } }));
body.push(p("EPA's explicit update puts the head change from the latest iterate's flows over the node's surface area. With a slot, that area is the slot's: a few millimetres wide. Lean (picard_error) shows that for a node whose net inflow falls by S per metre of head, each explicit iteration multiplies the error by −dt·S/(2A). Once dt·S exceeds 2A the iteration overshoots further each time. SWMM6's SEMI_IMPLICIT update puts dt·S/2 into the denominator, and Lean (semi_one_step) shows it reaches the Crank–Nicolson head in one iteration from any start, for any A, S and dt with A + dt·S/2 > 0."));
body.push(...code(`/* EPA SWMM 5.2.4 dynwave.c 696-697 (setNodeDepth, free surface) */
        dy = dV / surfArea;
        yNew = yOld + dy;

/* OpenSWMM 6 DynamicWave.cpp 4817-4818 (EXPLICIT) */
            double dy = dV / surf_area;
            y_new = y_old + dy;

/* OpenSWMM 6 DynamicWave.cpp 4770-4776 (SEMI_IMPLICIT) */
        double denom = a_node + (0.5 * phi + (1.0 - phi)) * dt * xnode_.sumdqdh[ui];
        if (nodes.storage_area[ui] == 0.0)
            denom = std::max(denom, min_surf_area_);
        y_new = y_last + (a_node * (y_old - y_last) + dv_eff) / denom;`));
body.push(table(["Chain of three 0.6 m pipes, 0.9 m³/s peak, 20 s step", "Routing continuity", "C3 peak flow, m³/s"], [
  ["EXTRAN, EXPLICIT (SWMM6; 5.2.4 the same)", "−0.078%", "0.900"],
  ["SLOT, EXPLICIT, SWMM6", "+9.099%", "2.132"],
  ["SLOT, EXPLICIT, 5.2.4", "−2.159%", "2.475"],
  ["DYNAMIC_SLOT, EXPLICIT, SWMM6", "+0.528%", "2.191"],
  ["SLOT, SEMI_IMPLICIT, SWMM6", "−0.072%", "0.900"],
  ["DYNAMIC_SLOT, SEMI_IMPLICIT, SWMM6", "−0.098%", "0.900"],
], [4800, 2280, 2280]));
body.push(gap());
body.push(p("At 5 s every combination routes the 0.9 m³/s peak cleanly. Upstream junction J1 reaches 10.5 m (SWMM6 SLOT), 12.0 m (5.2.4 SLOT) and 16 m, its rim plus surcharge depth (DYNAMIC_SLOT), in the broken runs and 5.45-5.53 m in the others. The Lean result is about one node with linear flows; that the engine breakdown has this cause is consistent with it, not proved. The same mechanism breaks four released OWA test decks at their own steps (S6-8). Making J2 and J3 virtual junctions also cures it (DYNAMIC_SLOT, EXPLICIT, 20 s: −0.117%, peak 0.900 m³/s): their update switches to a zero-storage Newton step when the surface area is small (Vj.lean). Engine: swmm6/engine/dps/matrix.py and vj/vj_run.py."));

body.push(h("S6-2. The dynamic slot keeps slot area at the crown and drops it at the end of the step", HeadingLevel.HEADING_2));
body.push(p("Severity: Low. Status: proved in Lean; seen in an instrumented engine.", { run: { italics: true } }));
body.push(p("The dynamic slot adds T·P²·Δhs to the slot area at each iteration, where P, the Preissmann number, starts at P_hat_0 = c_pT/(α·c_g) (3.9 for the 0.6 m pipes of these decks at the default 25 m/s target celerity and α = 3) and decays to 1 within about r = 0.5 s of surcharge. Lean proves the area never falls as the head rises (dps_area_mono), the guarantee the static slot of 5.2.4 lacked, and that with P fixed it is a function of the head alone (dps_telescope). But P is not fixed. A head that rises h while P = P0 and falls back after P reached 1 leaves T·(P0² − 1)·h of slot area at the crown, still active, so area_mid is A_full plus that (dps_residual). At the end of the step the conduit is not surcharged and updateDPSState sets the area to zero (dps_reset_drops). With P fixed, the left-over area would be exactly zero, so any slot area found with the mid-point at or below the crown comes from P changing."));
body.push(...code(`/* OpenSWMM 6 DynamicWave.cpp 316-324 (applyDPSGeometry) */
        const double P = dps_.P[uci];
        const double Ts = dps_.T_s_target[uci] * P * P;
        double As_new = dps_.As[uci] + Ts * dhs;
        if (As_new < 0.0)
            As_new = 0.0;

/* DynamicWave.cpp 586, 600-607 (updateDPSState) */
        bool now_surcharged = (depth_mid_[uj] > yf && dps_.As[uci] > 0.0);
        ...
        } else {
            dps_.P_hat[uci] = dps_.P_hat_0[uci];
            dps_.As[uci] = 0.0;
            dps_.hs[uci] = 0.0;
            dps_.hs_prev_iter[uci] = 0.0;
        }`));
body.push(table(["DYNAMIC_SLOT chain deck", "Drops", "Largest As / A_full", "Volume dropped"], [
  ["0.9 m³/s, 5 s, free outfall", "3", "1.30%", "0.346 m³ of 3,780 (0.009%)"],
  ["1.5 m³/s, 5 s", "3", "2.00%", "0.343 m³ of 5,940 (0.006%)"],
  ["1.5 m³/s, 1 s", "3", "0.89%", "0.118 m³ of 5,940 (0.002%)"],
  ["0.9 m³/s, outfall fixed at 101 m", "0", "—", "0"],
  ["1.5 m³/s, 10 s, outfall at 101 m", "1", "0.00%", "0"],
], [3300, 900, 1900, 3260]));
body.push(gap());
body.push(p("In all ten logged drops the mid-point was at or below the crown, the state dps_residual describes. In seven the upstream end was still above it, so the conduit's volume had included A_full + As at that end; the volume counted is As·L/2 for each such end. In the other three no end was above the crown and the drop changes no volume. The effect is real and small here. The build that logs it is swmm6/engine/dps/dps_log.patch; the run is drop_check.py."));

body.push(h("S6-3. A conduit that starts above its crown books slot storage no water filled", HeadingLevel.HEADING_2));
body.push(p("Severity: Medium for models that start or restart surcharged (initial depths above the crown, a high fixed outfall, hot starts not tested). Status: proved in Lean for the dynamic slot; seen in both engines for the static slot.", { run: { italics: true } }));
body.push(p("A chain whose outfall is held at 101 m stays surcharged for the whole run, and routing continuity is −0.046% under EXTRAN but −0.274% under SLOT and −0.620% under DYNAMIC_SLOT (−0.655% and −0.890% with SEMI_IMPLICIT). It is not convergence: with 40 trials and a 0.00001 head tolerance almost every step converges and the error stays (DYNAMIC_SLOT −0.580%). It is made at the start: the whole imbalance is there after 5 minutes and does not grow over the next 3 h 55 min. Started full, with the junctions at the outfall level so that no water moves, the stored volume jumps in the first step:"));
body.push(table(["Chain started full (85 m³ of pipe)", "Stored after one step, m³", "Routing continuity, 4 h"], [
  ["EXTRAN, 5.2.4 and SWMM6", "85", "0.000%"],
  ["SLOT, 5.2.4", "87", "−0.055%"],
  ["SLOT, SWMM6", "92", "−0.195%"],
  ["DYNAMIC_SLOT, SWMM6", "109", "−0.608%"],
], [4200, 2580, 2580]));
body.push(gap());
body.push(p("For the dynamic slot Lean shows where it comes from (dps_start_phantom). The slot state starts at As = 0 and hs_prev = 0. A conduit whose mid-point is already h above its crown on the first pass gets As = T·P0²·h, with P0 the initial Preissmann number, although no node depth moved and no water came in, and keeps it while it stays surcharged. For these 0.6 m pipes T ≈ 0.00444 m and P0 ≈ 3.88, with mid-point heads of about 0.65, 1.15 and 1.65 m above the crowns: 23 m³, against the 24 m³ the engine books. For the static slot the initial stored volume counts the closed section only (85 m³) and the first step adds the slot area above the crown; SWMM6's slot area is the integral of its width (the finding 5 fix), so it is larger than 5.2.4's."));
body.push(...code(`/* OpenSWMM 6 DynamicWave.cpp 310-324 (applyDPSGeometry) */
        const double hs_iter = (yMid > yf) ? (yMid - yf) : 0.0;
        const double hs_prev = dps_.hs_prev_iter[uci];
        const double dhs = hs_iter - hs_prev;
        ...
        const double Ts = dps_.T_s_target[uci] * P * P;
        double As_new = dps_.As[uci] + Ts * dhs;`));
body.push(p("When the chain fills from empty through the outfall, SEMI_IMPLICIT adds to it (SLOT −25 against −8 m³ in the first 5 minutes at 1 s steps). Engine: swmm6/engine/dps/s63_probe.py, s63_time.py, s63_start.py, s63_prefill.py."));
body.push(p("A fix for the dynamic slot was built and tested (engine/dps/dps_start_seed.patch, two lines). The slot's head datum starts unset, and the first pass takes the head the conduit has as its datum, so slot area grows only with head changes that node continuity moved water for. The end-of-step reset keeps that datum for a conduit still above its crown with no slot area, where it used to reset to the crown; without that second change the phantom came back a minute later. Lean: fix_start_no_phantom, fix_reset_keeps_datum, and fix_drained_same (a conduit that has drained is treated as before)."));
body.push(...code(`/* dps_start_seed.patch, DynamicWave.cpp */
-        const double hs_prev = dps_.hs_prev_iter[uci];
+        const double hs_prev = (dps_.hs_prev_iter[uci] < 0.0) ? hs_iter : dps_.hs_prev_iter[uci];
 (init)
-            dps_.hs_prev_iter[uci] = 0.0;
+            dps_.hs_prev_iter[uci] = -1.0;
 (updateDPSState, not surcharged)
-            dps_.hs_prev_iter[uci] = 0.0;
+            dps_.hs_prev_iter[uci] = std::max(depth_mid_[uj] - yf, 0.0);`));
body.push(table(["DYNAMIC_SLOT chain deck", "Stock", "Patched"], [
  ["Started full, 5 s, EXPLICIT", "−0.608%, stored 85 → 109 m³", "−0.016%, 85 → 86 m³"],
  ["Started full, 5 s, SEMI_IMPLICIT", "−0.621%, 85 → 109 m³", "−0.032%, 85 → 86 m³"],
  ["Started full, 1 s, EXPLICIT", "−0.597%, 85 → 108 m³", "−0.015%, 85 → 85 m³"],
  ["Filled from empty, 5 s, EXPLICIT", "−0.620%", "−0.508%"],
  ["Filled from empty, 5 s, SEMI_IMPLICIT", "−0.890%", "−0.777%"],
  ["Free outfall (four decks), EXTRAN and SLOT (all decks)", "—", "identical .out files"],
], [4200, 2580, 2580]));
body.push(gap());
body.push(p("The fix removes the start-up booking. Filling from empty still loses about 0.5%: water did move there, while the slot's width was changing as P decayed, the residual mechanism of dps_residual. That part is not fixed. Engine: engine/dps/fix_check.py."));

body.push(h("S6-4. The SEMI_IMPLICIT form used before 19 November converged to the wrong head", HeadingLevel.HEADING_2));
body.push(p("Severity: fixed upstream. Status: proved in Lean.", { run: { italics: true } }));
body.push(p("Commit 511cef84 (Caleb Buahin, 19 November 2026) changed the update and said the old one counted the head response twice, so nodes converged as if they had extra surface area. Lean proves both halves. The old line's fixed point is the Crank–Nicolson head for a node of area A + dt·S/2 (old_fixed), which differs from the true one whenever water moves (old_fixed_ne). For a 1 m² node with S = 2 m²/s, dt = 5 s and 0.1 m³/s of net inflow, Crank–Nicolson rises 1/12 m; the old form settled at 1/22 m, 55% of it. The new line stops exactly where continuity holds (semi_fixed_iff), and under-relaxation and the area floor change the path but not the answer (relax_fixed_iff)."));
body.push(...code(`/* before 511cef84 */
        double dy = dV / denom;
        y_new = y_old + dy;
/* after */
        y_new = y_last + (surf_area * (y_old - y_last) + dV) / denom;`));

body.push(h("S6-5. Anderson acceleration does nothing when residuals shrink with one sign, and steps back when they grow", HeadingLevel.HEADING_2));
body.push(p("Severity: observation. Status: proved in Lean; engine consistent.", { run: { italics: true } }));
body.push(p("SWMM6 blends the last two Picard values with a weight α = r_k/(r_k − r_k−1) clamped to [0, 1]. Lean proves the blend always lies between the two values (aaMix_between), so the depth guard never fires (aaMix_nonneg), and a converged node stays put (aaMix_fixed). If the node's Picard map is linear and its residuals alternate in sign, as they do whenever Picard overshoots (picard_linear_alternates), one blend is the exact fixed point (aaMix_linear_exact). If they keep their sign and shrink, α clamps to 0 and the blend is plain Picard (aaMix_same_sign_shrinking); if they keep their sign and grow, α clamps to 1 and the node steps back to the previous mapped value (aaMix_same_sign_growing). Of 48,598 recorded engine calls, 9,915 blended strictly, 9,331 stepped back and the rest kept Picard. In the engine, average iterations per step moved by at most 0.11 with Anderson on, in all 24 pairs of runs; continuity moved by at most 0.03 points except in the broken 20 s slot runs of S6-1. Anderson is also switched off at nodes next to an active dynamic slot, the case where Picard overshoots most."));
body.push(...code(`/* OpenSWMM 6 DynamicWave.cpp 4265-4294 */
            double r_k = g_k - y_last; // residual at current iterate
            ...
                    double alpha = std::max(0.0, std::min(1.0, r_k * dr / dr2));
                    double y_anderson = (1.0 - alpha) * g_k + alpha * aa_g_prev_[ui];`));

body.push(h("S6-6. SEMI_IMPLICIT also changes the orifice, weir and outlet laws", HeadingLevel.HEADING_2));
body.push(p("Severity: observation. Status: proved in Lean; seen in the engine.", { run: { italics: true } }));
body.push(p("The option reads as a choice of node update, but HydStructures.cpp switches the structure laws with it. Under SEMI_IMPLICIT a submerged bottom orifice, whose head is already h1 − h2, is no longer multiplied by Villemonte's factor as well (si_bottom_once; EXPLICIT does both, ex_bottom_twice), and other submerged flows run linearly to zero below a head difference of 0.05 ft (si_zero_at_equal_heads, si_joins, si_ramp_mono). On finding 19's deck the orifice flow reverses direction 470 times in 6 h under EXPLICIT in both engines and not at all under SEMI_IMPLICIT. The crown transition of finding 13 is not changed (747 and 628 reversals against 765 and 642). A model switched to SEMI_IMPLICIT for its node update gets these laws too."));
body.push(...code(`/* OpenSWMM 6 HydStructures.cpp 95-98 */
static inline bool siStructureLaws(const SimulationContext& ctx) {
    return ctx.options.routing_model == RoutingModel::DYNWAVE &&
           ctx.options.node_continuity == NodeContinuity::SEMI_IMPLICIT;
}
/* HydStructures.cpp 900 */
        } else if (f < 1.0 && h2 > hcrest && !(head_is_difference && !is_side)) {`));

body.push(h("S6-7. Virtual junctions with SEMI_IMPLICIT on a surcharged chain gain 0.64%", HeadingLevel.HEADING_2));
body.push(p("Severity: low to medium; one deck. Status: engine only; not traced.", { run: { italics: true } }));
body.push(p("J2 and J3 of the chain pass all four eligibility rules. Made virtual, they change little on the free-outfall decks (continuity within 0.03 points, peaks within 0.05 m) and cure the 20 s breakdown of S6-1. With the outfall held at 101 m and SEMI_IMPLICIT, continuity goes from −0.113% to +0.637% under EXTRAN. BASIC and FULL momentum gave identical results on every run, so the FULL coupling did nothing on two identical pipes. Lean proves the virtual junction's semi-implicit branch is the real-node update (vj_semi_is_semi) and that its zero-storage branch stops only where the links balance (vj_newton_fixed). Engine: swmm6/engine/vj/vj_run.py."));

body.push(h("S6-8. DYNAMIC_SLOT on real models: 15 clean decks go above 10%", HeadingLevel.HEADING_2));
body.push(p("Severity: High for anyone switching existing models to a slot. Status: traced. The OWA decks are the S6-1 mechanism, proved for one node in Lean; the force mains are S6-10.", { run: { italics: true } }));
body.push(p("Of 259 corpus decks that ran to a result five ways (see the corpus section), 15 that run within 1% as they are go above 10% with SURCHARGE_METHOD DYNAMIC_SLOT; 3 go the other way. The failures group:"));
body.push(table(["Deck (corpus folder)", "As is", "DYNAMIC_SLOT"], [
  ["OWA_EXTRAN/extran1_control_rules", "−0.684%", "−1,241,160%"],
  ["OWA_ROUTING/routing_allow_ponding", "−0.009%", "−673.8%"],
  ["Hydraulics/pump_exam", "0.584%", "63.0%"],
  ["EPA/Small_Pump_FM (also in SWMM5_NCIMM)", "0.376%", "49.7%"],
  ["Simon_EPA/Session67 EPANET-SWMM Hazen-Williams comparison", "0.034%", "46.4%"],
  ["OWA_ROUTING: inertial full, inertial partial, CMS units, gated outfall, test1, surcharge extran", "≈ −0.01%", "21.6% to 23.4%"],
  ["Repaired: EPA/air_release_valve; LEW_update_v5113/739300withStorage; Jutras2_v12", "−84.2%, 25.3%, 23.6%", "0.401%, −0.644%, 0.196%"],
], [5000, 2180, 2180]));
body.push(gap());
body.push(p("Traced deck by deck (engine/slots/trace.py, results.txt), the failures have two causes."));
body.push(p("The OWA decks are S6-1 on real models. extran1_control_rules routes at a fixed 60 s step; the rule that closes conduit 1030 surcharges the upstream system, the slot takes over the node surface, and the explicit update diverges. The OWA_ROUTING decks fail the same way at their 5 s step. Both slots fail, in both engines, and both fixes work everywhere: SEMI_IMPLICIT, or a 1 s step.", ));
body.push(table(["Deck, SURCHARGE_METHOD SLOT", "Deck step", "5.2.4", "SWMM6", "SWMM6, SEMI_IMPLICIT", "SWMM6, 1 s step"], [
  ["extran1_control_rules", "60 s", "−157,295,509%", "−67.4%", "−0.93%", "−0.86%"],
  ["routing_allow_ponding", "5 s", "−814.3%", "−465.6%", "−0.01%", "−0.001%"],
  ["test1", "5 s", "−2.59%", "22.4%", "−0.01%", "−0.001%"],
  ["routing_cms_units", "5 s", "−1.81%", "22.3%", "−0.02%", "−0.003%"],
], [2700, 1000, 1500, 1300, 1460, 1400]));
body.push(gap());
body.push(p("The explicit error factor of S6-1 is dt·S/(2A), and a conduit's head response S grows with the step, so the factor grows with its square (picard_factor_dt2, picard_factor_half). At node 80608 of extran1_control_rules, between two 4 ft pipes of 1,800 and 2,075 ft with a 0.04 ft slot, it is about 8.4 at the deck's 60 s and 0.058 at 5 s; the engine goes from −157,295,509% to −0.88% (5.2.4). Under EXTRAN the surcharged node takes its own update and none of these decks has a problem. The static slot's 5.2.4 and SWMM6 numbers differ because SWMM6 integrates the slot width (the finding 5 fix), so its slot areas, and the failures, are not the same size."));
body.push(p("The force mains are a different failure, traced in S6-10. Small_Pump_FM (two 4-inch force mains lifting 60 ft), pump_exam (32 force mains, an outfall held 104 ft above its invert) and the Hazen-Williams comparison lose 46% to 63% under either slot in SWMM6 and 44% to 74% in 5.2.4, at any step. The cause is the MIN_SURFAREA floor, not the step. SEMI_IMPLICIT shows −3% to −12% instead because it books the standpipe water as held at the junction, and counts the slot's share of it twice (S6-10)."));

body.push(h("S6-9. A SAVE file that cannot be written stops SWMM6 or discards its report", HeadingLevel.HEADING_2));
body.push(p("Severity: Medium for models moved from the computer they were built on. Status: engine only.", { run: { italics: true } }));
body.push(p("Eleven corpus decks name interface files on another computer (D:\\..., C:\\TEMP\\...). EPA 5.2.4 runs them and reports, without a warning. SWMM6 stops before routing with ERROR 351 on nine that SAVE an outflows file, and on two that SAVE HOTSTART it runs every step (2,882 on future2050) and then writes “Report interrupted — simulation did not complete normally” in place of the results (future2050 exits with code 12). Neither engine is right to say nothing at the start; SWMM6 at least says, but loses a finished run to a file that is only written at the end. This sits beside F13 in the OpenSWMM benchmark register (missing input interface files)."));

body.push(h("S6-10. Under SLOT the surface-area floor raises junctions for water nobody books", HeadingLevel.HEADING_2));
body.push(p("Severity: High for force mains, and for any slot model whose pipes are small beside MIN_SURFAREA. Status: traced in both engines and proved for one node in Lean (SlotFloor.lean). A diagnostic patch confirms the cause; a Newton step is a fix candidate for SLOT in both engines, not for DYNAMIC_SLOT. Same in EPA 5.2.4, so it belongs in the SWMM5 findings too.", { run: { italics: true } }));
body.push(p("Under SURCHARGE_METHOD SLOT a junction above its crown never takes EXTRAN's surcharge branch. Its depth moves by the free-surface rule, with the node's surface area floored at MIN_SURFAREA. These are the lines as they stand:"));
body.push(...code(`/* EPA SWMM 5.2.4 dynwave.c 669-670, 677, 695-698, 755 */
    surfArea = Xnode[i].newSurfArea;
    surfArea = MAX(surfArea, MinSurfArea);
    ...
    if (SurchargeMethod == EXTRAN)
    ...
    if (!isSurcharged)
    {
        dy = dV / surfArea;
        yNew = yOld + dy;
    ...
    else Node[i].newVolume = node_getVolume(i, yNew);

/* OpenSWMM 6 DynamicWave.cpp 4428-4430, 4815-4818 */
    if (t.is_virtual == 0 && nodes.storage_area[ui] == 0.0 &&
        !(tpa_sealed && node_continuity == NodeContinuity::SEMI_IMPLICIT))
        surf_area = std::max(surf_area, min_surf_area_);
    ...
        if (!use_surcharge_dqdh || (is_storage && xnode_.sumdqdh[ui] == 0.0)) {
            double dy = dV / surf_area;
            y_new = y_old + dy;`));
body.push(p("The junction itself books no water. In 5.2.4 a plain junction's fullVolume is computed from itself and is 0 (node.c 251, 373-377), so node_getVolume returns 0 at any depth. SWMM6 keeps that convention on purpose:"));
body.push(...code(`/* EPA SWMM 5.2.4 node.c 251, 375-376 */
    Node[j].fullVolume = node_getVolume(j, Node[j].fullDepth);
        if ( Node[j].fullDepth > 0.0 )
            return Node[j].fullVolume * (d / Node[j].fullDepth);

/* OpenSWMM 6 SWMMEngine.cpp 1471-1474: the volume the dynamic wave books */
        ctx_.nodes.rpt_full_volume[ui] =
            (ctx_.nodes.type[ui] == NodeType::STORAGE || ctx_.nodes.storage_area[ui] > 0.0)
                ? ctx_.nodes.full_volume[ui]
                : 0.0;`));
body.push(p("So above the crown the only storage the ledger sees grow is the slot: its surface at the junction, half of each attached slot's width times length. On Small_Pump_FM that is 1.09 ft² at Junction1 (one 4-inch force main, 656 ft, slot 1% of 0.333 ft wide) and 2.19 ft² at Junction2, against a MIN_SURFAREA of 12.557 ft². The depth rises as if each junction were a 12.557 ft² standpipe; the books count 1.09 or 2.19. Lean: with slot area As below the floor Amin, a step's net inflow dV raises the node by dV/Amin and books As·dV/Amin, so (Amin − As)·dV/Amin goes unbooked (slot_floor_unbooked), that is positive for any inflow (slot_floor_unbooked_pos), and nothing goes unbooked when the floor does not bind (slot_no_floor_all_booked). At Junction1 more than 91% of every cubic foot that enters a surcharged step is unbooked (a decide +kernel check)."));
body.push(p("A force main is the worst case, because its junctions must stand at the outfall's head before anything is delivered. Under EXTRAN both junctions of Small_Pump_FM reach 56 ft in the first quarter of the run; under SLOT they climb like filling standpipes, 24-27 ft at a quarter, 53 ft at half, 61 ft at the end, and stay there. The water that filled them never reaches the outfall and is reported nowhere: the pump moves the same 0.021 million gallons either way, the outfall receives 0.021 under EXTRAN and 0.009 under SLOT, and the 0.012 missing is the continuity error. The Lean figure (Amin − As) × (final depth − crown), summed over the two junctions, is 1,329 ft³; the report's unbooked volume is 1,350 ft³ (the report prints acre-feet to three places, 44 ft³)."));
body.push(table(["Run, SURCHARGE_METHOD SLOT, EXPLICIT", "Small_Pump_FM", "pump_exam", "Hazen-Williams"], [
  ["EPA 5.2.4, deck MIN_SURFAREA", "44.091%", "55.621%", "74.151%"],
  ["EPA 5.2.4, MIN_SURFAREA lowered (1.0 at 0.25 s; 0.01)", "0.631%", "−1,350% (floor 0.01 at the deck step)", "−1.201%"],
  ["SWMM6, deck MIN_SURFAREA", "45.854%", "59.273%", "48.627%"],
  ["SWMM6, MIN_SURFAREA lowered (1.0 at 0.25 s; 0.01 at 0.1 s)", "0.513%", "−0.207%", "—"],
  ["SWMM6 with slot_floor.patch, deck step", "0.063%", "0.283%", "−1.455%"],
], [3160, 2100, 2300, 1800]));
body.push(gap());
body.push(p("Lowering MIN_SURFAREA below the slot area cures it in both engines, but the floor also steadies the explicit update in shallow pipes, and pump_exam at the deck step with a floor of 0.01 ft² blows up in 5.2.4. A diagnostic patch keeps the floor below the crown and drops it above, where under a slot a junction is a sealed manhole. SWMM6 already does exactly this for virtual junctions and for TPA under SEMI_IMPLICIT, and its comment on the floor calls it artificial storage smearing; and for street-inlet capture nodes it already books the floor's water above the rim (parity fix #32, which measured 2.8% of a run's inflow left out of the balance). The diagnostic patch:"));
body.push(...code(`/* engine/slots/slot_floor.patch, OpenSWMM 6 DynamicWave.cpp after line 4427 */
    const bool slot_sealed = (surcharge_method == SurchargeMethod::SLOT ||
                              surcharge_method == SurchargeMethod::DYNAMIC_SLOT) &&
                             !is_ponded && yCrown > 0.0 && y_last > yCrown;
    if (t.is_virtual == 0 && nodes.storage_area[ui] == 0.0 &&
        !(tpa_sealed && node_continuity == NodeContinuity::SEMI_IMPLICIT) && !slot_sealed)
        surf_area = std::max(surf_area, min_surf_area_);`));
body.push(p("For DYNAMIC_SLOT the patch is not enough. It cures Small_Pump_FM (49.742% to 0.271%), but on pump_exam and the Hazen-Williams deck the dynamic slot without the floor is too narrow for the explicit update: −178% and −27% at the deck step, −378% and −27% at 1 s, and −15% and −19% under SEMI_IMPLICIT. So the floor hides the S6-1 breakdown there, and the dynamic slot needs a fix of its own. SEMI_IMPLICIT's −7.6% on Small_Pump_FM does not move with the floor (−7.8% at 0.5 ft²); it has a cause of its own, traced below. Engine: swmm6/engine/slots/floor_trace.py, floor_results.txt, slot_floor.patch, floor_patch_check.py, floor_patch_results.txt."));
body.push(p("On the corpus sample (the 259 decks, SLOT and DYNAMIC_SLOT, EXPLICIT, deck step, 20 s limit) the patch leaves 402 of 518 runs within 0.05 points. Of the 107 it moves and that still finish, 28 improve and 62 get worse; 17 do not finish: 14 stop with ERROR 14, the routing solution diverged (NaN head), all of them copies of the EXTRAN example network, and 3 hit the time limit. Four runs go from above 10% to below 1%, all Small_Pump_FM (two copies); others improve without coming clean (bottom_vs_side_orifice_test SLOT −168% to −3.7%, 10000FootSurchargeDepth DYNAMIC_SLOT 89.6% to −5.6%, FM_OFFSET_ISSUE 24% to 6%, the USGS Miami training model 19.0% to −3.8%). Eleven runs that were within 1% go above it (air_release_valve SLOT −0.48% to −3,777%; looped_example_1 SLOT 0.25% to 38%; One_Sub_Pump_Model DYNAMIC_SLOT −0.23% to 18%), and the OWA decks already broken by S6-1 get worse (test1 SLOT 22% to 36%). So the floor does two jobs at once: it parks water in a standpipe nobody books, and it keeps the explicit update from blowing up where the slot is narrow. A fix has to keep the second without the first: EXTRAN's dQ/dH branch does that for EXTRAN, and a slot needs either an update that is stable without the floor or the floor's water booked and drained. The first is built next."));

body.push(p("The fix candidate. A junction sealed above its crown has no storage of its own; what it does have is a head response, the same Σdq/dh EXTRAN's surcharge branch divides by. So instead of moving the node by dV over a floored area, take a Newton step on the books themselves: find y with As·(y − yOld) = dV(y). The slope of that residual is As + ½·dt·Σdq/dh, which stays positive as the slot vanishes, so the floor's other job, keeping the step bounded, is done by the head response instead of by fictitious storage. The step is taken only under SURCHARGE_METHOD SLOT, only when the node is above the crown at both the old and the current iterate, and stops at the crown as EXTRAN does. In SWMM6 (EXPLICIT) and 5.2.4:"));
body.push(...code(`/* engine/slots/slot_newton.patch, OpenSWMM 6 DynamicWave.cpp after line 4818 (EXPLICIT) */
            if (surcharge_method == SurchargeMethod::SLOT && !is_storage && t.is_virtual == 0 &&
                nodes.storage_area[ui] == 0.0 && nodes.type[ui] == NodeType::JUNCTION &&
                !is_ponded && yCrown > 0.0 && y_old > yCrown && y_last > yCrown) {
                const double as = std::max(xnode_.new_surf_area[ui], 0.0);
                const double jac = as + 0.5 * dt * xnode_.sumdqdh[ui];
                if (jac > 0.0) {
                    y_new = y_last + (dV - as * (y_last - y_old)) / jac;
                    if (y_new < yCrown)
                        y_new = yCrown - FUDGE;
                }
            }

/* engine/slots/slot_newton_524.patch, EPA SWMM 5.2.4 dynwave.c after line 698 */
        if ( SurchargeMethod == SLOT && Node[i].type == JUNCTION && !isPonded &&
             yCrown > 0.0 && yOld > yCrown && yLast > yCrown )
        {
            double as  = MAX(Xnode[i].newSurfArea, 0.0);
            double jac = as + 0.5 * dt * Xnode[i].sumdqdh;
            if ( jac > 0.0 )
            {
                yNew = yLast + (dV - as * (yLast - yOld)) / jac;
                if ( yNew < yCrown ) yNew = yCrown - FUDGE;
            }
        }`));
body.push(p("Lean (SlotFloor.lean): the step leaves the node where it is exactly when As·(y − yOld) = dV, so its fixed point books every drop of water that moved the node, whatever MIN_SURFAREA is (slotNewton_fixed_iff); when the net inflow is linear in head with slope −½·dt·Σdq/dh, one step lands on that balance (slotNewton_one_step); and with no slot at all it is EXTRAN's dQ/dH move with the trapezoid weight (slotNewton_no_slot). The crown clamp is not in the Lean model."));
body.push(table(["SURCHARGE_METHOD SLOT, EXPLICIT, deck step", "Stock 5.2.4", "5.2.4 + Newton", "Stock SWMM6", "SWMM6 + Newton"], [
  ["Small_Pump_FM", "44.091%", "−0.595%", "45.854%", "0.305%"],
  ["pump_exam", "55.621%", "0.889%", "59.273%", "0.383%"],
  ["Hazen-Williams comparison", "74.151%", "−1.197%", "48.627%", "−1.452%"],
  ["extran1_control_rules (S6-1, 60 s)", "−157,295,509%", "−1.119%", "−67.389%", "−0.706%"],
  ["OWA test1 (S6-1, 5 s)", "−2.590%", "−0.008%", "22.391%", "−0.008%"],
  ["routing_allow_ponding (S6-1, 5 s)", "−814.346%", "−0.008%", "−465.57%", "−0.008%"],
  ["First version, corpus SLOT runs moved more than 0.05 points (final figures in the full-set table below)", "58 of 256", "", "56", ""],
  ["Better / worse", "39 / 19", "", "36 / 18 (2 at the time limit)", ""],
  ["10% or more → under 1%", "6", "", "14", ""],
  ["Under 1% → 1% or more", "7", "", "4", ""],
], [2860, 1800, 1400, 1600, 1700]));
body.push(gap());
body.push(p("The runs that get worse are small moves except one. Copies of the EXTRAN example network (three in SWMM6, four in 5.2.4) and, in 5.2.4, two copies of 5_H&H_Elements go from about −0.7% or −0.8% to between −1.0% and −1.5%; routing_skip_steady goes from 0.11% to 3.6% in 5.2.4. The exception is air_release_valve: a constant-flow pump into a 3-inch force main whose slot is 0.1 ft², −0.48% to −5.2% in SWMM6 and −1.0% to −99% in 5.2.4. That deck fails under EXTRAN as written (−84.2% in both engines); the floor's standpipe was what made it look clean under SLOT. The two SWMM6 time-limit runs finish when allowed (Exercise8_Interceptor 0.613% against 0.622%). A first version also took the step under DYNAMIC_SLOT. It was not a fix there on its own: Small_Pump_FM went from 49.742% to −0.696%, but pump_exam stayed at −10.7%, the Hazen-Williams deck at −27.2%, and CoS-Reduced-Inlets went from 0.20% to −195%. The dynamic slot books its storage differently (Σ T·P²·Δh, S6-2 and S6-3), so As is only its surface, not what it books. So the candidate as published here is limited to SLOT, and on the corpus every DYNAMIC_SLOT run that finished is bit-identical with and without it. The reason the dynamic slot failed turned out to be a bug of its own, S6-12; with that fixed and S6-3's seed in place, the same step works under DYNAMIC_SLOT too. Engine: swmm6/engine/slots/slot_newton.patch, slot_newton_524.patch, newton_patch_results.txt, newton_524_results.txt, newton_summary.txt, summarize_patch.py."));

body.push(p("SEMI_IMPLICIT, the other SWMM6 solution, hides the same standpipe a different way. Its node update floors the denominator and, through the floored surface area, the capacitance, so a sealed junction still rises dV / 12.557 ft² a step. Then commitNodeDepthState books the step's whole net inflow above the crown as water held at the junction, while the conduits' volumes, read from the new depth, book the slot's As·dy of the same water again:"));
body.push(...code(`/* OpenSWMM 6 DynamicWave.cpp 4772-4774: the SEMI_IMPLICIT denominator */
        if (nodes.storage_area[ui] == 0.0)
            denom = std::max(denom, min_surf_area_);

/* OpenSWMM 6 DynamicWave.cpp 5037-5040, 5078: the held volume */
    const bool holds_surcharge = node_continuity == NodeContinuity::SEMI_IMPLICIT &&
                                 !t.is_storage && t.rpt_full_volume == 0.0 && t.y_crown > 0.0 &&
                                 nodes.storage_area[ui] == 0.0 && !is_inlet_node &&
                                 !lidnode::active(ctx, node_idx);
            ...
            held = nodes.old_held_volume[ui] + nodes.old_volume[ui] + dV - nodes.volume[ui];`));
body.push(p("So the books hold dV + As·dy for every dV that came in, and the continuity error turns negative (Lean: semi_double_count, semi_double_count_pos). On Small_Pump_FM the slot's share at the final depths is 198 ft³; the report shows 218 ft³ made (−7.571%, ledger resolution 44 ft³). The hydraulics are as wrong as under EXPLICIT: the outfall gets 0.009 million gallons, as EXPLICIT gives, against EXTRAN's 0.021, because the standpipe water now sits in Final Stored Volume as held water instead of vanishing. The −7.6% is the smaller of two errors, not a sign SEMI_IMPLICIT handles force mains."));
body.push(p("The candidate for SEMI_IMPLICIT uses the slot area as the sealed junction's capacitance, drops the floor from that step, and holds no water at a SLOT junction, since the conduits already book it. With phi = 1 and capacitance As, SEMI_IMPLICIT's update is exactly the EXPLICIT candidate's Newton step (Lean: slotNewton_eq_semiNew, against the existing transcription semiNew), so both solutions now solve the same equation for a sealed junction and a converged step books dV exactly (semi_candidate_exact)."));
body.push(...code(`/* engine/slots/slot_newton.patch, OpenSWMM 6 DynamicWave.cpp after line 4774 (SEMI_IMPLICIT) */
        if (surcharge_method == SurchargeMethod::SLOT && !is_storage && t.is_virtual == 0 &&
            nodes.storage_area[ui] == 0.0 && nodes.type[ui] == NodeType::JUNCTION &&
            !is_ponded && yCrown > 0.0 && y_old > yCrown && y_last > yCrown) {
            const double as = std::max(xnode_.new_surf_area[ui], 0.0);
            if (as + 0.5 * dt * xnode_.sumdqdh[ui] > 0.0) {
                a_node = as;
                dv_eff = dV;
                denom = as + 0.5 * dt * xnode_.sumdqdh[ui];
            }
        }

/* and in commitNodeDepthState: no held water at a SLOT junction */
    const bool holds_surcharge = node_continuity == NodeContinuity::SEMI_IMPLICIT &&
                                 surcharge_method != SurchargeMethod::SLOT &&
                                 ...`));
body.push(table(["SLOT, deck step", "EXPLICIT stock", "EXPLICIT + candidate", "SEMI_IMPLICIT stock", "SEMI_IMPLICIT + candidate"], [
  ["Small_Pump_FM", "45.854%", "0.305%", "−7.571%", "0.306%"],
  ["Small_Pump_FM outfall volume (EXTRAN 0.021 MG)", "0.009 MG", "0.020 MG", "0.009 MG", "0.020 MG"],
  ["pump_exam", "59.273%", "0.383%", "−11.923%", "0.489%"],
  ["Hazen-Williams comparison", "48.627%", "−1.452%", "−9.544%", "−1.452%"],
  ["Exercise1_small_pump_fm_model", "−25,744%", "−130,596%", "−98.714%", "−7.749%"],
  ["PUMP_STATION", "−34.5%", "−34.4%", "−114.346%", "−34.395%"],
  ["Corpus runs that finished (259 decks)", "255", "", "255", ""],
  ["First version, moved more than 0.05 points: better / worse (final figures in the full-set table below)", "", "37 / 18", "", "15 / 22"],
  ["10% or more → under 1%", "", "14", "", "0"],
  ["Under 1% → 1% or more", "", "4", "", "5"],
], [2760, 1500, 1700, 1600, 1800]));
body.push(gap());
body.push(p("Under SEMI_IMPLICIT the candidate helps less often but where it matters: the pumped and force-main decks (Exercise1_small_pump_fm_model −98.7% to −7.7%, a deck EXPLICIT breaks with or without the candidate, PUMP_STATION −114% to −34%, air_release_valve −23.2% to −8.3%, 5000_Links_linear_links −6.5% to −1.8%, AD_SSF ForceMains −2.45% to 0.92%). Most of the 22 that get worse move by less than half a point. The five that cross 1%, and FM_OFFSET_ISSUE (−2.7% to 6.5%), are mostly decks where EXTRAN itself is off: Storage units vs junctions for surcharged conduits 0.15% to 3.2% (EXTRAN 30%), EDSYPHON 0.05% to 1.35% (EXTRAN 6.2%), High_Low_Flow −0.79% to −1.41% (EXTRAN 5.8%), FM_OFFSET_ISSUE (EXTRAN 4.5% to 4.9%, outfall 0.155 against EXTRAN's 0.161 to 0.173 and stock SLOT's 0.121). There the standpipe was hiding a problem the deck already has. The other two are copies of the EXTRAN example network, −0.73% and −0.81% to −1.28% and −1.15% (EXTRAN −0.65%), a real if small loss. An extension that also took the step on the step a node first crosses its crown was tried and rejected: EDSYPHON EXPLICIT −1.1% to −86%, extran1_control_rules −0.7% to −9.5%. Engine: swmm6/engine/slots/slot_both_check.py, slot_both_results.csv."));

body.push(p("Further tests of the candidate. The step size first: on the force mains the stock error does not shrink with the step, so it is not a step effect, and the candidate stays small at every step; on the OWA deck both converge; on the EXTRAN example the first candidate's loss grew as the step shrank (−1.25% at 10 s to −1.44% at 1 s), which led to the dead-end junction below; with the slot-area rule the candidate matches stock there at every step."));
body.push(table(["SLOT, fixed step", "EXPLICIT stock", "EXPLICIT + candidate", "SEMI_IMPLICIT stock", "SEMI_IMPLICIT + candidate"], [
  ["Small_Pump_FM, 5 s", "46.220%", "0.228%", "−7.201%", "0.224%"],
  ["Small_Pump_FM, 1 s", "45.717%", "0.628%", "−7.366%", "0.603%"],
  ["Small_Pump_FM, 0.25 s", "45.470%", "0.288%", "−7.345%", "0.280%"],
  ["OWA test1, 5 s / 1 s / 0.25 s", "22.391 / −0.001 / −0.001%", "−0.008 / −0.001 / −0.001%", "−0.014 / −0.001 / −0.001%", "−0.016 / −0.001 / −0.001%"],
  ["master_extran_with_storage, 10 / 5 / 2 / 1 s", "−0.76 / −0.78 / −0.78 / −0.78%", "−0.76 / −0.78 / −0.78 / −0.80%", "−0.81 / −0.80 / −0.79 / −0.79%", "−0.80 / −0.80 / −0.79 / −0.79%"],
], [2860, 1600, 1700, 1600, 1700]));
body.push(gap());
body.push(p("The EXTRAN example's extra loss was traced by bisection: an engine that skips the candidate at a listed set of nodes showed that one junction carries all of it. Junction 82308D is a dead end whose only link is a 2 ft side orifice from storage node 82309D. Orifices add no surface area, so above the crown its slot area is zero; the candidate's step then takes its head straight to the storage node's, while the junction books no water, and when the storage level falls the orifice runs backwards out of a junction that holds none on the books. The stock floor gave it 12.566 ft² of phantom storage, which slowed that down. The candidate rests on only the slot storing water, so it now requires a positive slot area, and under SEMI_IMPLICIT a slotless junction keeps the stock held booking:"));
body.push(...code(`/* slot_newton.patch: the step only where the slot exists */
                if (as > 0.0 && jac > 0.0) {
/* and in commitNodeDepthState */
                                 (surcharge_method != SurchargeMethod::SLOT ||
                                  !(xnode_.new_surf_area[ui] > 0.0)) &&

/* slot_newton_524.patch */
            if ( as > 0.0 && jac > 0.0 )`));
body.push(p("With that rule the EXTRAN example copies return to their stock values (master_extran_with_storage −0.762% both, SEMI_IMPLICIT −0.801% against −0.808%, 5.2.4 −0.791% against −0.796%; High_Low_Flow, Cycling_pumps and Exercise1_InflowOrificeRule within 0.01 point). Three moved decks remain, and none is a booking error. 5_H&H_Elements (−0.04% to −0.48% at its variable step) is a step effect spread over many chain junctions: at a fixed 1 s both converge, EXPLICIT 0.165% stock and 0.012% candidate, SEMI_IMPLICIT 0.164% and 0.037%, and at a fixed 30 s the stock blows up (−661%) while the candidate holds at −2.3%. routing_skip_steady (1.4% to 4.4%) is the SKIP_STEADY_STATE option's own error: with it on, both are 4.4% to 4.6% at 1 s; with it off the candidate takes the deck from 22.4% to −0.008%. air_release_valve fails under EXTRAN as written (−84.2%)."));
body.push(p("Anderson acceleration exposed one more interaction. On two street-inlet decks the candidate with ANDERSON_ACCEL YES went from 0.19% to −57% (CoS-Reduced-Inlets, SEMI_IMPLICIT) and from −0.10% to −1.46% (Example7-Inlets, EXPLICIT); without Anderson Example7-Inlets had already moved from 0.003% to −0.80%. SWMM6 books floor water above the rim at an inlet's capture node on purpose (parity fix #32), so the candidate's slot-only booking there counts against it. The candidate now leaves inlet and capture nodes alone, and both decks return to their stock values to the third decimal, with and without Anderson:"));
body.push(...code(`/* added to both candidate conditions in slot_newton.patch */
                !(ui < ctx.inlet_capture_node.size() && ctx.inlet_capture_node[ui] != 0) &&
                !(ui < ctx.nodes.is_inlet.size() && ctx.nodes.is_inlet[ui] != 0) &&`));
body.push(p("The Lean step against the engine, call for call. An engine built with calls/slot_log.patch (the candidate plus a log line) printed the inputs and output of every candidate step on Small_Pump_FM, pump_exam (every 500th of its 67 million steps), OWA test1 and the Hazen-Williams deck, under both solutions: 1,124,536 steps. Read back as exact decimals, the Lean slotNewton reproduces every one within 6.7e-14 ft at depths up to 763 ft, and under SEMI_IMPLICIT the existing transcription semiNew, run with the candidate's capacitance, gives the same numbers (engine/calls/CheckSlot.lean, slot_results.txt)."));
body.push(p("Virtual junctions. The candidate skips virtual junctions, but their neighbours take it. On the S6-1 chain deck under SLOT, with J2 and J3 virtual (BASIC or FULL), the candidate stays within 0.03 points of stock at 5 s under both solutions, and with the outfall held at 101 m it helps (SEMI_IMPLICIT, no virtual junctions, −0.655% to −0.249%). At 20 s under EXPLICIT the candidate cures the chain's S6-1 failure without virtual junctions (9.10% to −0.08%), but with them the run is already broken stock (−35.9%) and the candidate makes it worse (−689%). SEMI_IMPLICIT at 20 s is fine either way (−0.09% both). So the candidate does not rescue EXPLICIT with virtual junctions at long steps; use SEMI_IMPLICIT there."));
body.push(p("The final corpus runs use the full set (slot_newton.patch with the inlet exclusion and the slot-area rule, plus S6-11's hot-start fix, which does nothing on a cold start), at each deck's own step with a 20 s limit; the 5.2.4 row is slot_newton_524.patch with the same rule:"));
body.push(table(["Full set, 259-deck sample", "Runs", "Moved > 0.05 points: better / worse", "10%+ → under 1%", "Under 1% → 1%+", "No result"], [
  ["SLOT EXPLICIT", "256", "37 / 12", "14", "1", "1 time limit"],
  ["SLOT SEMI_IMPLICIT", "257", "16 / 17", "0", "2", "2 time limit"],
  ["SLOT EXPLICIT, ANDERSON_ACCEL", "257", "33 / 15", "15", "1", "1 time limit"],
  ["SLOT SEMI_IMPLICIT, ANDERSON_ACCEL", "256", "15 / 17", "0", "2", "1 time limit"],
  ["DYNAMIC_SLOT EXPLICIT (control)", "256", "0 moved; all 256 bit-identical", "", "", ""],
  ["EPA 5.2.4 SLOT", "256", "39 / 12", "6", "3", "0"],
], [3000, 800, 2160, 1200, 1200, 1000]));
body.push(gap());
body.push(p("What still crosses 1%: under EXPLICIT only air_release_valve, which fails under EXTRAN too; under SEMI_IMPLICIT Storage units vs junctions for surcharged conduits (EXTRAN 30%) and EDSYPHON (EXTRAN 6.2%); in 5.2.4 the two copies of 5_H&H_Elements (the step effect above) and routing_skip_steady (the SKIP_STEADY_STATE error). The time-limit runs finish when allowed (10000FootSurchargeDepth, 32_Weirs, AD_SSF Siphon)."));

body.push(h("S6-11. A hot start under SLOT opens without the slot water", HeadingLevel.HEADING_2));
body.push(p("Severity: Medium, for any SLOT run restarted from a hot start file while pipes are surcharged. Status: traced in both engines, proved in Lean, fix candidate tested in both engines. Found while testing S6-10's candidate.", { run: { italics: true } }));
body.push(p("During routing a SLOT conduit books its mid-length area, which may exceed the full area, but it stores its depth capped at the crown. A hot start file carries that capped depth, and the restart rebuilds the conduit's volume from it, so the slot water the saving run closed with is missing from the restart's Initial Stored Volume. The first routing step rebuilds the slot from the node heads, and the water seems to come from nowhere:"));
body.push(...code(`/* EPA SWMM 5.2.4 dwflow.c 284-289: during routing */
    Link[j].newDepth  = MIN(yMid, xsect->yFull);
    aMid = (a1 + a2) / 2.0;
//  aMid = MIN(aMid, xsect->aFull);  //Slot can have aMid > aFull
    Link[j].newVolume = aMid * link_getLength(j) * barrels;

/* EPA SWMM 5.2.4 flowrout.c 495-502: at the start, and after a hot start */
            Conduit[k].a1 = xsect_getAofY(&Link[i].xsect, Link[i].newDepth);
            ...
                Link[i].newVolume = Conduit[k].a1 * link_getLength(i) *
                                    Conduit[k].barrels;

/* OpenSWMM 6 SWMMEngine.cpp 1913-1915: the rebuild after a legacy-format hot start */
                    double vol = xsect::getAofY(xs, y) * len * barrels;
                    ctx_.links.volume[uj] = vol;
                    ctx_.links.old_volume[uj] = vol;`));
body.push(p("Lean (SlotFloor.lean): with 5.2.4's slot area aFull + (y − yFull)·w, the volume the run closes with less the volume the restart opens with is exactly (yMid − yFull)·w·L, and positive whenever the conduit is surcharged (hotstart_drops_slot, hotstart_drops_slot_pos)."));
body.push(p("The test splits Small_Pump_FM at 06:00 (SAVE HOTSTART, then USE HOTSTART for the second half). Under EXTRAN both engines carry the storage across. Under SLOT both drop it; with S6-10's candidate the force mains really are full at the split, and the drop shows as a −10% restart. The fix candidate rebuilds a conduit's area from the restored end-node heads, slot included, as the solver will on its first step, but only for a conduit full at both ends (flowrout.c initLinks after a hot start; SWMMEngine.cpp after a legacy-format hot start). At a free end the solver uses critical or normal depth, not the node head, and a legacy hot start file does not say which ends those were. A first version rebuilt any conduit whose mid-depth from the node heads was above the crown; it closed Small_Pump_FM's gap exactly (0.008 → 0.008, restart 1.62%) but opened 17 corpus restarts with more water than the first half closed with, up to 2 acre-feet on the EXTRAN example. Testing the saved link depth instead, which the file stores as MIN(yMid, yFull), picks the same conduits, so it is no better."));
body.push(table(["Small_Pump_FM split at 06:00", "Stored at 06:00 → restart opens with", "First half / restart continuity"], [
  ["5.2.4 EXTRAN", "0.003 → 0.003 acre-ft", "−3.104% / 1.482%"],
  ["5.2.4 SLOT, stock", "0.007 → 0.004", "78.913% / −0.752%"],
  ["5.2.4 SLOT, S6-10 candidate", "0.007 → 0.004", "−1.144% / −10.221%"],
  ["5.2.4 SLOT, S6-10 + S6-11 candidates", "0.007 → 0.006", "−1.144% / −2.100%"],
  ["SWMM6 EXTRAN", "0.003 → 0.003", "−1.951% / 2.642%"],
  ["SWMM6 SLOT, stock, EXPLICIT", "0.007 → 0.003", "79.845% / 1.355%"],
  ["SWMM6 SLOT, stock, SEMI_IMPLICIT", "0.037 → 0.003 (held water dropped too)", "−13.030% / −11.296%"],
  ["SWMM6 SLOT, S6-10 candidate, either solution", "0.008 → 0.004", "0.57% / −10.40%"],
  ["SWMM6 SLOT, S6-10 + S6-11, EXPLICIT", "0.008 → 0.007", "0.565% / −2.140%"],
], [3560, 3000, 2800]));
body.push(gap());
body.push(...code(`/* engine/slots/hotstart_slot.patch, OpenSWMM 6 SWMMEngine.cpp after line 1913 */
                    if (ctx_.options.routing_model == RoutingModel::DYNWAVE &&
                        ctx_.options.surcharge_method == 1 && xs.y_full > 0.0 &&
                        !hsSlotOpenShape(ctx_.links.xsect_shape[uj])) {
                        ...
                        const double y1 =
                            std::max(ctx_.nodes.depth[un1] - ctx_.links.offset1[uj], 0.0);
                        const double y2 =
                            std::max(ctx_.nodes.depth[un2] - ctx_.links.offset2[uj], 0.0);
                        const double y_mid = 0.5 * (y1 + y2);
                        if (y1 > xs.y_full && y2 > xs.y_full)
                            vol = (xs.a_full + hsSlotArea(y_mid, xs.y_full, xs.w_max)) * len *
                                  barrels;
                    }`));
body.push(p("Small_Pump_FM's last force main ends at a free outfall, so the both-ends rule leaves its slot water out and the restart shows −2.1% in both engines instead of −10.2%; the two halves still deliver what the single run does (0.026 + 0.035 against 0.061 acre-ft in SWMM6). Across the corpus, splitting each of the decks the S6-10 candidate moves at its midpoint under SLOT EXPLICIT:"));
body.push(table(["Hot-start split, SLOT EXPLICIT", "Decks", "Restart opens with less / more", "Sum of |gap|, acre-ft", "Median |restart continuity|"], [
  ["SWMM6 stock", "49", "31 / 6", "4.735", "5.743%"],
  ["SWMM6 + S6-10 candidate (first version)", "49", "33 / 4", "4.036", "0.399%"],
  ["SWMM6 + S6-10 + S6-11 (final)", "49", "11 / 13", "3.289", "0.191%"],
  ["5.2.4 stock", "47", "25 / 12", "1,228 (extran1_control_rules blows up)", "1.458%"],
  ["5.2.4 + S6-10 candidate (first version)", "47", "31 / 9", "4.012", "0.406%"],
  ["5.2.4 + S6-10 + S6-11 (final)", "47", "13 / 13", "3.807", "0.220%"],
], [3060, 800, 2000, 1900, 1600]));
body.push(gap());
body.push(p("The gaps that remain are mostly on decks whose stock restart already opens with more water than the first half closed with (the EXTRAN example copies, 55.09 → 56.37 acre-ft stock), so part of what is left belongs to the hot start itself, not to the slot. A native SWMM6 hot start file stores each link's volume and does not take this path. Engine: swmm6/engine/slots/hotstart_slot.patch (SWMM6), hotstart_slot_524.patch (5.2.4), hotstart_check.py, hotstart_results.csv."));

body.push(h("S6-12. The dynamic slot credits its end nodes with half its growth", HeadingLevel.HEADING_2));
body.push(p("Severity: High under DYNAMIC_SLOT, though the stock MIN_SURFAREA floor hides most of it. Status: traced, proved in Lean, fix candidate tested together with S6-3 and S6-10. Found while extending S6-10's candidate to the dynamic slot.", { run: { italics: true } }));
body.push(p("Under SURCHARGE_METHOD DYNAMIC_SLOT, applyDPSGeometry grows a surcharged conduit's slot area by Ts·dhs, with the surcharge head taken from the mid-depth yMid = (y1 + y2)/2, so over a step the conduit books Ts·L·(dy1 + dy2)/2. For the nodes' depth updates it then gives each end a surface area of a quarter of the slot's plan area. The comment beside the line says what was meant: (w + w)·L/4 is w·L/2, not w·L/4:"));
body.push(...code(`/* OpenSWMM 6 DynamicWave.cpp 322, 359-363 (applyDPSGeometry) */
        double As_new = dps_.As[uci] + Ts * dhs;
        ...
        const double L = cached_length_[uj];
        const double slot_surf_per_end = 0.25 * Ts * L; // matches SUBCRITICAL: (w+w)·L/4
        if (y1 > yf)
            surf_area1_[uj] = slot_surf_per_end;
        if (y2 > yf)
            surf_area2_[uj] = slot_surf_per_end;

/* engine/slots/dps_halfwidth.patch */
        const double slot_surf_per_end = 0.5 * Ts * L;`));
body.push(p("Lean (Dps.lean): with k·Ts·L per end the nodes account for k·Ts·L·(dy1 + dy2); k = 1/2 accounts for exactly what the conduit books (dps_half_exact), the stock k = 1/4 for half (dps_quarter_half), and (w + w)·L/4 = w·L/2 (subcritical_end_area). Under the stock dynamic slot the MIN_SURFAREA floor is usually larger than either, so the half barely shows on its own (dps_halfwidth.patch alone moves Small_Pump_FM from 49.742% to 49.847%). Once S6-10's step takes the floor away, the missing half books slot water nobody put in: that was the −10.7% on pump_exam and the −6.7% on OWA test1 in S6-10's first try. The Hazen-Williams deck needed S6-3 as well: its junctions start at 2 ft over 4-inch force mains, already above the crown, which is S6-3's phantom slot storage."));
body.push(p("With all three (S6-3's seed, the half width, and S6-10's step extended to DYNAMIC_SLOT; engine/slots/s6_all_with_dps.patch):"));
body.push(table(["DYNAMIC_SLOT, deck step", "EXPLICIT stock", "EXPLICIT fixed", "SEMI_IMPLICIT stock", "SEMI_IMPLICIT fixed"], [
  ["Small_Pump_FM", "49.742%", "0.943%", "−3.206%", "0.924%"],
  ["pump_exam", "62.951%", "0.039%", "−8.126%", "0.085%"],
  ["Hazen-Williams comparison", "46.353%", "−0.067%", "−11.816%", "−0.071%"],
  ["OWA test1 (S6-1)", "21.605%", "−0.014%", "−0.012%", "−0.012%"],
  ["extran1_control_rules (S6-1)", "−1,241,160%", "−0.844%", "−1.112%", "−1.051%"],
], [3160, 1500, 1500, 1600, 1600]));
body.push(gap());
body.push(table(["Corpus, 259-deck sample, s6_all_with_dps.patch", "Runs", "Moved > 0.05 points: better / worse", "10%+ → under 1%", "Under 1% → 1%+", "No result"], [
  ["DYNAMIC_SLOT EXPLICIT", "257", "43 / 20", "14", "2", "2 time limit"],
  ["DYNAMIC_SLOT SEMI_IMPLICIT", "257", "26 / 20", "1", "5", "1 time limit"],
  ["SLOT EXPLICIT (control: same as the SLOT full set)", "257", "37 / 12", "14", "1", "1 time limit"],
], [3160, 800, 2000, 1200, 1200, 1000]));
body.push(gap());
body.push(p("Of the runs that cross 1%, Jutras2_v12 (0.20% to 1.17%; EXTRAN 23.6%), the two usgs_miami copies (SEMI_IMPLICIT 0.90% to 1.50%; EXTRAN 4.2%) and air_release_valve (SEMI_IMPLICIT −0.02% to 1.09%; EXTRAN −84%) are decks where EXTRAN is off too. outletdividers is a real regression: 0.97% to 1.34% under EXPLICIT and 0.45% to 1.83% under SEMI_IMPLICIT, against 0.05% under EXTRAN. It is traced in S6-13. pump_exam reaches the 20 s limit in the sweep; run directly it is 0.039% and 0.085%. Engine: dps_halfwidth.patch, s6_all_with_dps.patch, dps_results.csv."));

body.push(h("S6-13. The dynamic slot credits its ends over the lengthened length, and one crowned end as if both were", HeadingLevel.HEADING_2));
body.push(p("Severity: Medium, on lengthened conduits and partly surcharged ones under DYNAMIC_SLOT. Status: traced on outletdividers, proved in Lean; one part fixed (the length), one part open. Found tracing why S6-12's half width made outletdividers worse.", { run: { italics: true } }));
body.push(p("outletdividers is a short dead-end branch off a flow divider: DIV-10 feeds a 22.6 ft pipe to junction SMH2195W12 and a 39 ft pipe to the outfall, and is fed by a 58 ft pipe. DIV-10 is the only node that surcharges. Built one piece at a time, the half width alone moves the deck (DYNAMIC_SLOT EXPLICIT 0.967% to 1.340%, SEMI_IMPLICIT 0.451% to 1.817%); S6-10's step alone does not (0.967%, 0.458%). So the regression is in the end credit, not the step."));
body.push(p("The conduit books its volume over its input length, but the credit uses the length after LENGTHENING_STEP. This deck has LENGTHENING_STEP 7, so the three surcharged pipes are credited over 79.2, 143.2 and 226.1 ft against 22.6, 39.0 and 58.0 ft booked, 3.5 to 3.9 times:"));
body.push(...code(`/* OpenSWMM 6 DynamicWave.cpp 3179-3182 (what the conduit books) */
    double aMidAvg = (area1_[uj] + area2_[uj]) * 0.5;
    // Volume uses RAW user-input length (matching legacy \`dwflow.c:288\`:
    links.volume[uj] = aMidAvg * tile_links_length_[uci] * barrels_d;

/* DynamicWave.cpp 887-890 and 361-362 (what the ends are credited) */
        double len = CD.mod_length[ucr];
        ...
        cached_length_[uj] = len;
        ...
        const double L = cached_length_[uj];
        const double slot_surf_per_end = 0.25 * Ts * L; // matches SUBCRITICAL: (w+w)·L/4

/* engine/slots/dps_halfwidth_truelength.patch */
        const double slot_surf_per_end = 0.5 * Ts * tile_links_length_[uci];`));
body.push(p("Lean (Dps.lean): with the half width over a credited length Lc and a booked length Lb, the gap is Ts·(Lc − Lb)·(dy1 + dy2)/2 (dps_length_gap), and Lb times the credit is Lc times the booking (dps_length_ratio). On outletdividers, crediting over the input length takes EXPLICIT from 1.340% to 0.441%, better than the stock 0.967%. SEMI_IMPLICIT only goes from 1.825% to 1.735% (stock 0.451%). Of the sample decks, 44 use lengthening and two move: outletdividers, and simple_two_pump_model (EXPLICIT −12.205% to −12.438%, a deck already at −10.6% stock)."));
body.push(p("The second gap is what the half width assumes. The conduit books V = L·(a1 + a2)/2, with af + As at an end above the crown and the open-section area below it, and As moves only while yMid is above the crown. With both ends above the crown the slot books Ts·L·(dy1 + dy2)/2, and L·Ts/2 per crowned end matches (S6-12). With one end above it books half that, spread over both ends' depths, while the credit goes to the crowned end alone: off by L·Ts·(dy1 − dy2)/4 with the half width (dps_one_end_half) and by −L·Ts·dy2/4 with the stock quarter (dps_one_end_quarter); L·Ts/4 at both ends is exact (dps_one_end_consistent). And once yMid falls below the crown with As left over, the crowned end keeps its credit while nothing is booked (dps_frozen_credit_unbooked)."));
body.push(p("The exact rule is not the fix it looks like. Crediting L·Ts·n/4 at both ends (n the number of crowned ends) only while yMid is above the crown takes outletdividers EXPLICIT to 0.614%, but pump_exam goes from 0.039% to −4.627% and Small_Pump_FM from 0.943% to −0.191%. The conduit's own booking jumps by L·As/2 each time an end crosses the crown (its area switches between the open section and af + As) and drops by up to L·As when updateDPSState clears a leftover As, and no surface-area credit can follow a jump. Why the half width does better on the force-main decks is not traced; these jumps are the first place to look. Fixing it means booking the slot as L·As apart from the end areas, which is a change to the dynamic slot's design and is left open."));
body.push(p("What is left on SEMI_IMPLICIT is the divider. S6-10's candidate acts on JUNCTION nodes only, and DIV-10 is a DIVIDER, so it keeps the MIN_SURFAREA standpipe. Letting the candidate act at dividers takes SEMI_IMPLICIT to −0.152% but EXPLICIT to −1.019%, so it is not adopted. In 5.2.4 dynamic wave treats a divider as a junction; whether S6-10 should is open."));
body.push(table(["outletdividers, DYNAMIC_SLOT", "EXPLICIT", "SEMI_IMPLICIT"], [
  ["EXTRAN (stock)", "0.053%", "0.046%"],
  ["Stock dynamic slot", "0.967%", "0.451%"],
  ["S6-3 + S6-10 + S6-12 (s6_all_with_dps)", "1.340%", "1.825%"],
  ["… with the input length (s6_all_with_dps_v2, S6-13)", "0.441%", "1.735%"],
  ["… with L·Ts·n/4 at both ends instead (not adopted)", "0.614%", "1.253%"],
  ["… v2 with S6-10 at dividers too (not adopted)", "−1.019%", "−0.152%"],
], [4760, 2300, 2300]));
body.push(gap());
body.push(p("Booking the slot as L·As, apart from the end areas (each capped at the full area so an end crossing the crown moves the booking smoothly, with L·Ts/2 credited at both ends while yMid is above the crown), was the next test. It does not fix the deck: outletdividers 0.391% and 1.646%, and pump_exam gets worse (0.039% to 0.321%). Keeping the leftover As instead of clearing it at depressurization is worse still (outletdividers −3.548%, Small_Pump_FM −0.717%), so the leftover is not water the nodes put in, and clearing it is right."));
body.push(p("What decides the deck is lengthening. With LENGTHENING_STEP 0, EXTRAN closes to 0.000%, and stock, the S6-12 set and the S6-13 set give the same DYNAMIC_SLOT result to the last digit (−0.625% EXPLICIT, −0.715%/−0.728% SEMI_IMPLICIT). So on this deck the fixes only matter through lengthening. A per-node ledger (water received minus volume booked, summed every step) puts the 1.735% almost all at three nodes: SPMH_2195W11 +57,452 ft³, SMH2195W12 −29,840 ft³ and DIV-10 +27,270 ft³. SPMH_2195W11 never surcharges. Its surface area is built from its two pipes' flow states over the lengthened lengths (legacy dwflow.c:136 uses modLength there; the volume uses the input length). It averages 808 to 848 ft² while DIV-10 is below its crown and 425 to 471 ft² while DIV-10 is crowned, at about the same depth. The node rises at one area and falls at the other, and the difference is water no volume holds (area_cycle_gap: (Au − Ad)·d per cycle of d)."));
body.push(p("Building those node areas over the input length instead is not a fix: EXTRAN SEMI_IMPLICIT goes to −29.6%, because lengthening exists to keep the step stable and the node areas are part of that. So the rest of outletdividers belongs to how SWMM lengthens conduits, in 5.2.4 as in SWMM6, made visible because the dynamic slot changes which states DIV-10 visits. It is not a slot defect, and S6-13's input-length credit is the part that belongs to the slot."));
body.push(table(["outletdividers, DYNAMIC_SLOT, on top of s6_all_with_dps_v2", "EXPLICIT", "SEMI_IMPLICIT"], [
  ["v2 as published", "0.441%", "1.735%"],
  ["Slot booked as L·As apart from the end areas (DPS_BOOK)", "0.391%", "1.646%"],
  ["Leftover As kept at depressurization (DPS_KEEP_AS)", "−3.548%", "−1.983%"],
  ["LENGTHENING_STEP 0 (stock, S6-12 set and v2 identical)", "−0.625%", "−0.715%"],
  ["Node surface areas over the input length (SURF_TRUE_LENGTH)", "−1.800%", "−0.319%"],
  ["EXTRAN with node areas over the input length", "1.249%", "−29.630%"],
], [5160, 2100, 2100]));
body.push(gap());
body.push(p("Engine: engine/slots/dps_halfwidth_truelength.patch, s6_all_with_dps_v2.patch, dps_credit_modes.patch (DPS_CREDIT_MODE and DPS_DIV switches), dps_credit_modes.txt, dps_length_results.csv, dps_length_check.py, dps_credit_split.py, dps_credit_split_events.py; the follow-up switches DPS_BOOK, DPS_KEEP_AS, DPS_LEDGER, DPS_LEDGER_NODE and SURF_TRUE_LENGTH are in dps_book_ledger_diag.patch, with dps_book_run.py, method_run.py and node_ledger_split.py."));

body.push(h("S6-14. Lengthening books volume over one length and stores it over another, in both engines; it still pays for itself", HeadingLevel.HEADING_2));
body.push(p("Severity: Low, a note rather than a defect. Status: proved in Lean, measured on 87 lengthened decks in EPA SWMM 5.2.4 and OpenSWMM 6. Followed from S6-13, where outletdividers' remaining error went away with lengthening off.", { run: { italics: true } }));
body.push(p("LENGTHENING_STEP makes a short conduit behave as a longer one so the step can be larger. EPA SWMM 5.2.4 builds the node surface areas and the momentum terms over the lengthened length and books the conduit's volume over the input length; OpenSWMM 6 copies it:"));
body.push(...code(`/* EPA SWMM 5.2.4 dwflow.c:136 and :291 */
    length = Conduit[k].modLength;
    ...
    Link[j].newVolume = aMid * link_getLength(j) * barrels;

/* OpenSWMM 6 DynamicWave.cpp 2409 and 3182 */
        double length = tile_length_[uci];          // = mod_length
    ...
    links.volume[uj] = aMidAvg * tile_links_length_[uci] * barrels_d;`));
body.push(p("Lean (Lengthening.lean): if the nodes hold r = modLength / length times what the conduit books at every step, the run leaves (r − 1) times the booked total unbooked (lengthened_gap). What a conduit books telescopes to its last volume minus its first (vdiffs_sum), so with surface areas that follow depth alone the gap is (r − 1)·(V_end − V_start), and a run that ends where it started loses nothing (lengthened_gap_telescopes, lengthened_closed_run). The gap that survives a closed run comes from surface areas that also depend on the flow state, which is S6-13's area_cycle_gap scaled by r. On outletdividers r is 3.5 to 3.9."));
body.push(p("Is it worth it? Every eighth of the corpus's 689 lengthened dynamic-wave decks (87 decks) was run four ways in 5.2.4 and six in OpenSWMM 6, with a 20 s limit per run. Turning lengthening off makes continuity worse more often than better (about two to one), and some decks blow up. Booking the volume over the lengthened length instead (vol_mod_length_524.patch) is no better than leaving it: about as many decks get worse as better."));
body.push(table(["87 lengthened decks, |continuity error|", "Both ran", "Median, with → without", "Over 1%", "Better / worse", "Blow-ups without (≥10%)"], [
  ["5.2.4 EXTRAN", "38", "0.627% → 1.183%", "18 → 21", "6 / 13", "6"],
  ["5.2.4 SLOT", "38", "0.744% → 1.052%", "15 → 19", "7 / 10", "5"],
  ["SWMM6 EXTRAN", "40", "0.511% → 1.141%", "16 → 21", "5 / 14", "7"],
  ["SWMM6 SLOT", "39", "0.567% → 0.848%", "15 → 19", "6 / 11", "8"],
  ["SWMM6 DYNAMIC_SLOT", "36", "0.531% → 1.058%", "11 → 18", "6 / 9", "8"],
  ["5.2.4 EXTRAN, input length → modLength volume", "52", "1.112% → 0.703%", "29 → 25", "9 / 10", "—"],
  ["5.2.4 SLOT, input length → modLength volume", "53", "0.865% → 0.770%", "25 → 26", "13 / 9", "—"],
], [2860, 900, 1900, 1100, 1300, 1300]));
body.push(gap());
body.push(p("Without lengthening, 10 to 15 more runs per method also hit the 20 s limit (one more for DYNAMIC_SLOT). outletdividers is the exception, not the rule: with lengthening off, 5.2.4 EXTRAN goes from 0.053% to 0.000% and 5.2.4 SLOT from 5.290% to −2.399%; booking over modLength takes 5.2.4 SLOT to 15.256%. So lengthening stays; the slot's own credits should use the input length the volume is booked over (S6-13); and what is left on decks like outletdividers is the price of lengthening, which a modeler can check by running once with LENGTHENING_STEP 0. Engine: vol_mod_length_524.patch, lengthening_study.py, lengthening_summary.py, lengthening_runs.tsv, lengthening_results.csv, lengthening_summary.txt."));
body.push(h("S6-15. The dynamic slot's books can be closed conduit by conduit, but not stably", HeadingLevel.HEADING_2));
body.push(p("Severity: Medium (the open part of S6-13). Status: traced on pump_exam event by event, proved in Lean, an exact rule built and tested; not adopted. Followed from S6-13's open item, a conduit with one crowned end.", { run: { italics: true } }));
body.push(p("pump_exam closes to 0.039% under S6-13 and to −4.627% with the dV/dy credit. A per-node ledger shows why: under S6-13 the force-main nodes carry errors of about ±400 ft³ that cancel (SFT24108000 +447, SFT24101500 −393), and the dV/dy credit removes the positive ones and leaves the negative. So the small total was cancellation, and the question is what the negative ones are."));
body.push(p("Logging every slot conduit every step and comparing what it booked with what its two nodes were credited, step by step, sorts the gap by event. With both ends above the crown the books balance to the cubic foot over 16 million conduit-steps, which is S6-12 confirmed in the engine. Everything else is in the transitions:"));
body.push(table(["pump_exam EXPLICIT, credit − booked (ft³)", "S6-13 (half width)", "dV/dy credit", "Slot booked as L·As", "… and exact end credits"], [
  ["Both ends crowned, yMid above (16.0 million steps)", "−0.0", "+0.0", "−0.0", "+0.0"],
  ["An end crosses into the crown (1 → 2)", "−1,432.5", "−1,631.8", "−59.0", "−40.0"],
  ["One end crowned, yMid above", "+323.9", "−893.7", "−859.7", "−9.4"],
  ["One end crowned, yMid below", "+766.2", "+768.2", "+727.0", "+0.0"],
  ["yMid crosses the crown", "+71.5", "+4.0", "+22.0", "+38.7"],
  ["Other events", "+16.1", "+26.4", "+0.4", "+16.7"],
  ["Total", "−254.8", "−1,726.9", "−169.3", "+6.0"],
  ["Report continuity error", "0.039%", "−4.627%", "0.321%", "0.436%"],
], [3160, 1500, 1500, 1500, 1700]));
body.push(gap());
body.push(p("The biggest piece is the crown crossing. The conduit books L·(a1 + a2)/2 with af + As at a crowned end; when an end crosses into the crown its area switches from af to af + As and the booking jumps by L·As/2 in one step, with no node depth change to pay for it (crossing_jump_stock). Booking the slot as L·As apart from the end areas, each capped at af, removes the jump (crossing_no_jump_separate, capA_above), and with that booking the slot part of dV/dy is L·Ts/2 at both ends while yMid is above the crown (separate_slot_credit_exact). The two one-end rows that remain come from the legacy free-surface area at the other end: (w_end + w_mid)·L/4, with w_mid at a crowned midpoint, against the w_end·L/2 the booking implies; and a crowned end keeping its crown-cutoff area while the slot is idle and nothing is booked."));
body.push(p("Giving every end of a crowned conduit exactly what the booking implies (L·Ts/2 while yMid is above the crown, plus L·w(y_end)/2 at an end below it) closes pump_exam's slot books to +6 ft³. The report does not follow: pump_exam goes to 0.436%, because the slot conduits were never the only source, and on extran1_control_rules EXPLICIT the run goes unstable (outflow 42.806 acre-ft against 33.470 in, −28.9%). Exact areas shrink toward zero at the crown, which is what SWMM's crown cutoff exists to stop; restoring the cutoff (−20.9%) or the legacy areas at idle crowned ends (−21.0%) does not cure it. Elsewhere the exact rule helps: Jutras2_v12 1.170% → 0.028%, Exercise4_usgs_miami SEMI_IMPLICIT 1.498% → 0.583%, air_release_valve SEMI_IMPLICIT 1.086% → 0.194%, Small_Pump_FM 0.943% → 0.701%."));
body.push(table(["DYNAMIC_SLOT, EXPLICIT / SEMI_IMPLICIT", "S6-13 (half width)", "Slot booked as L·As", "… and exact end credits"], [
  ["pump_exam", "0.039 / 0.085%", "0.321 / 0.362%", "0.436 / 0.594%"],
  ["Small_Pump_FM", "0.943 / 0.924%", "0.924 / 0.811%", "0.701 / 0.571%"],
  ["Hazen-Williams", "−0.067 / −0.071%", "−0.068 / −0.067%", "−0.062 / −0.060%"],
  ["outletdividers", "0.441 / 1.735%", "0.391 / 1.646%", "5.644 / 4.991%"],
  ["Exercise4_usgs_miami", "−0.509 / 1.498%", "−0.332 / 1.803%", "0.619 / 0.583%"],
  ["Jutras2_v12", "1.170 / 1.171%", "1.287 / 1.288%", "0.028 / 0.151%"],
  ["extran1_control_rules", "−0.844 / −1.051%", "3.638 / −0.908%", "−28.939 / −1.134%"],
  ["air_release_valve", "−0.005 / 1.086%", "−0.003 / 1.006%", "−0.005 / 0.194%"],
], [2860, 2100, 2100, 2300]));
body.push(gap());
body.push(p("So the slot's books can be made exact, and the cost is node capacitance the step needs. The rest is a design choice for the OpenSWMM team: keep the half width and accept cancelling per-node errors, or book the slot apart from the end areas and find a stable way to give nodes the storage it implies. Engine: dps_exact_credit_diag.patch (DPS_CREDIT_MODE 7 to 11, DPS_LEDGER, DPS_LEDGER_NODE, DPS_STEPLOG), dps_event_split.py, node_trace_split.py, dps_credit_modes_run.py, dps_exact_credit.txt."));
body.push(h("S6-16. S6-10 at divider nodes: not adopted", HeadingLevel.HEADING_2));
body.push(p("Severity: Low. Status: measured on every dynamic-wave deck with dividers, both engines; closes the last open item from S6-13.", { run: { italics: true } }));
body.push(p("Dynamic wave treats a flow divider as a junction (5.2.4's dynwave.c never tests the node type), but S6-10's candidate acts only where Node[i].type == JUNCTION, so outletdividers' DIV-10 kept the MIN_SURFAREA standpipe. Letting the candidate act at dividers too (s610_divider_diag.patch, s610_divider_524_diag.patch, switch S610_DIV) was run on all 43 dynamic-wave decks in the corpus that have a [DIVIDERS] section, under SLOT and DYNAMIC_SLOT with both node-continuity options, and on 5.2.4 SLOT, with a 40 s limit per run. It moves 10 decks, which are six distinct models:"));
body.push(table(["Deck (continuity %, off → on)", "SWMM6 SLOT EXPL", "SWMM6 SLOT SEMI", "SWMM6 DPS EXPL", "SWMM6 DPS SEMI", "5.2.4 SLOT", "EXTRAN"], [
  ["outletdividers", "−1.369 → 7.081", "0.609", "0.441 → −1.019", "1.735 → −0.152", "5.290 → −4.261", "0.053"],
  ["looped_fm (Session52, 3 copies)", "−0.560 → −0.720", "−1.020 → −0.977", "−1.673 → −1.123", "−1.257 → −1.271", "−1.001 → −1.192", "−0.529"],
  ["looped_fm (EPA, 2 copies)", "−1.393", "−1.262 → −1.302", "−1.402 → −1.407", "−1.376 → −1.375", "−1.402", "−1.344"],
  ["InfoSewer_ICM (2 copies)", "−0.090 → 0.049", "−0.047 → 0.076", "−0.091 → −0.032", "0.000 → 0.176", "−0.472 → −0.310", "−0.687"],
  ["28_Sub_266_Link", "7.406 → 7.405", "7.298", "4.834 → 5.880", "6.674", "7.610", "7.551"],
  ["1200_Nodes", "−4.449 → −4.448", "−4.433 → −4.434", "time limit", "time limit", "−4.461 → −4.470", "−4.521"],
], [2060, 1250, 1250, 1250, 1250, 1250, 1060]));
body.push(gap());
body.push(p("No method improves across the board. outletdividers swings both ways (SLOT EXPLICIT −1.369% → 7.081%; DYNAMIC_SLOT SEMI_IMPLICIT 1.735% → −0.152%; 5.2.4 SLOT 5.290% → −4.261%), and on the other decks the changes are small and mixed. So S6-10 stays at junctions only. Dividers that seal above their crown are rare in the corpus: six distinct models out of 43 move at all. Engine: divider_study.py, divider_summary.py, divider_runs.tsv, divider_summary.txt."));
body.push(h("S6-17. A stage boundary adds and removes conduit water that no flow books", HeadingLevel.HEADING_2));
body.push(p("Severity: Medium (tidal and stage outfalls). Status: found at 598b907f; measured on three decks, explained on one; no patch written.", { run: { italics: true } }));
body.push(p("SWMM books a conduit's volume from its end depths, (A(y1) + A(y2))/2 times its length, not from its flow. Where an outfall's stage sets one end's depth, the conduit's volume follows the stage, and no link flow carries the difference in or out. Commit 598b907f now opens the continuity ledger with the volume the first step holds, which is right at the first step, and that makes the full-run term visible."));
body.push(p("EXAM2_WITH_TIDE_SW5 (OWA_EXTRAN), conduit 1030: TRIANGULAR 9 × 54 ft, 4500 ft, so A(y) = 3y². At t = 0 junction 10309 is dry and tidal outfall 10208 (invert −10 ft, tide −2 ft) is 8 ft deep. The first step holds (A(0) + A(8))/2 × 4500 = 431,700 ft³ (the .out file, period 1); EPA SWMM 5.2.4 and the old 6.0 opening booked A(4) × 4500 = 216,000 ft³. At 0.5 h the flow in 1030 is 0.00 and its volume has fallen 17,800 ft³ to 413,894; at 8 h it is 217,182 ft³, near where the old opening started, so the two errors cancelled. Removing the flap gate changes nothing."));
body.push(table(["Run length", "EPA 5.2.4 (and stock 94c5bb9e)", "598b907f"], [
  ["10 min", "−87.934%", "1.015%"],
  ["2 h", "−8.241%", "9.219%"],
  ["8 h", "0.733%", "12.089%"],
  ["Initial Stored Volume", "4.959 acre-ft", "9.917 acre-ft"],
], [3000, 3180, 3180]));
body.push(gap());
body.push(p("Existing System 2008 (DYNAMIC_SLOT EXPLICIT) and 5000_Links_linear_links (SLOT SEMI_IMPLICIT) show the same signature: at 1 minute 49.882% and 48.437% with the old opening, 0.000% and −0.548% with the new; at full length −1.064% to −6.980% and −3.043% to −6.235%. What to do: keep 598b907f's opening, and book the volume a stage boundary adds or removes, or credit it to the outfall, so the full run closes. No Lean theorem covers it yet."));

body.push(h("The Lean node updates against the engine, call for call", HeadingLevel.HEADING_2));
body.push(p("An engine built with engine/calls/semi_log.patch printed the inputs and output of every SEMI_IMPLICIT update and every Anderson blend on four decks. engine/calls/CheckCalls.lean reads each printed value back as an exact decimal and runs the Lean semiNew and aaMix on it."));
body.push(table(["Deck", "semiNew calls / largest difference", "aaMix calls / largest difference"], [
  ["SLOT, SEMI_IMPLICIT, Anderson, 5 s", "18,909 / 2.5e-15 ft", "10,230 / 2.7e-15 ft"],
  ["DYNAMIC_SLOT, SEMI_IMPLICIT, Anderson, 20 s", "6,081 / 2.6e-15 ft", "1,727 / 0.2e-15 ft"],
  ["EXTRAN, SEMI_IMPLICIT, Anderson, outfall at 101 m", "28,629 / 2.7e-15 ft", "19,796 / 4.8e-15 ft"],
  ["EXTRAN, SEMI_IMPLICIT, Anderson, 1.5 m³/s", "25,905 / 4.4e-15 ft", "16,845 / 5.3e-15 ft"],
], [4200, 2580, 2580]));
body.push(gap());
body.push(p("The calls took every branch of the models except storage nodes: the surcharged fade (phi < 1) 41,886 times, the min_surf_area floor 29,307, strict blends 9,915, α clamped to 1 9,331, and the 1e-30 gate 4,641."));

body.push(h("Pumps sharing a wet well (SWMM5 finding 6) in SWMM6", HeadingLevel.HEADING_2));
body.push(p("SWMM6 keeps 5.2.4's limiter on purpose (its comment cites Bellinge pump stations). Lean transcribes both branches. On a junction, the pump that would run the well dry returns the node's whole inflow, so pumps wanting 0.08 and 0.05 m³/s from a well fed 0.10 send out 0.18 in one order and 0.15 in the other (pumps6_overdraw, pumps6_order_matters). On a storage unit each pump is capped at inflow + oldVolume/dt without counting the others, so n pumps can take n times what the well holds (storage6_overdraw). A cap that subtracts what is already assigned never overdraws, for any number of pumps in any order (firstCome_le)."));
body.push(...code(`/* OpenSWMM 6 HydStructures.cpp 562-564, 576-585 */
                    double max_q = nodes.inflow[un1] + nodes.old_volume[un1] / dt;
                    if (q > max_q)
                        q = max_q;
            ...
                double net_inflow = nodes.inflow[un1] - nodes.outflow[un1] - q;
                double net_vol = 0.5 * (nodes.old_net_inflow[un1] + net_inflow) * dt;
                ...
                if (y_new <= 0.0)
                    q = std::max(nodes.inflow[un1], 0.0);`));

body.push(h("The options on real models (corpus sample)", HeadingLevel.HEADING_1));
body.push(p("397 dynamic wave decks were drawn from Bob's 1729-SWMM5-Models-2030 corpus, up to 15 from each of its 40 folders, under 1.5 MB, with a fixed seed. Each ran five ways, with a time limit of 60 s for the first runs and 20 s after: EPA 5.2.4; SWMM6 as the deck is; SWMM6 with NODE_CONTINUITY SEMI_IMPLICIT; SWMM6 with SURCHARGE_METHOD DYNAMIC_SLOT; and the same with the S6-3 fix. 259 decks gave a result all five ways (most of the rest need data files the corpus does not carry, run too long, or are S6-9 decks)."));
body.push(table(["Run", "Median |routing continuity|", "Decks above 1% / 5% / 10%"], [
  ["EPA 5.2.4", "0.143%", "56 / 28 / 16"],
  ["SWMM6 as is", "0.130%", "53 / 27 / 14"],
  ["SWMM6, SEMI_IMPLICIT", "0.152%", "51 / 28 / 16"],
  ["SWMM6, DYNAMIC_SLOT", "0.179%", "61 / 38 / 31"],
  ["SWMM6, DYNAMIC_SLOT with the S6-3 fix", "0.179%", "61 / 37 / 30"],
], [3600, 2880, 2880]));
body.push(gap());
body.push(p("SWMM6 matches 5.2.4 to within 0.05 points on 228 of the 259 decks. SEMI_IMPLICIT is not a free improvement: better than the deck as it is by more than 0.05 points on 40, worse on 53, and no clean deck goes above 10% (two training copies of the USGS Miami model go from 4.2% to 24.2%). It repairs one deck outright (a 10,000 ft surcharge depth, 19.0% to 0.000%), and median iterations per step are the same (2.06 and 2.05). DYNAMIC_SLOT is better on 41 and worse on 57, with the failures of S6-8. The S6-3 fix leaves 250 decks within 0.05 points (235 with identical continuity and final storage), improves 7 (Existing System 2008: −13.2% to −7.4%) and worsens 2, the larger a Hazen-Williams force main already at 46%. Engine: engine/corpus/sweep.py, analyse.py, sweep.csv, analysis.txt."));

body.push(h("What has been proved", HeadingLevel.HEADING_1));
body.push(table(["Property", "Theorem and engine evidence"], [
  ["SEMI_IMPLICIT converges to the same balance as EXPLICIT", "semi_fixed_iff, semi_fixed_free, relax_fixed_iff; sealed limit semi_fixed_sealed"],
  ["SEMI_IMPLICIT is exact in one iteration for linear flows", "semi_one_step; engine: clean at 20 s where EXPLICIT with a slot breaks (S6-1)"],
  ["Explicit Picard error factor is −dt·S/(2A), growing with the square of the step", "picard_error, picard_factor_dt2, picard_factor_half; engine: extran1_control_rules factor ≈ 8.4 at 60 s, 0.058 at 5 s"],
  ["Anderson stays between its inputs and never moves a converged node", "aaMix_between, aaMix_nonneg, aaMix_fixed"],
  ["Anderson is exact on an overshooting linear iteration, idle on a monotone one", "aaMix_linear_exact, picard_linear_alternates, aaMix_same_sign_shrinking"],
  ["Dynamic slot area never falls as the head rises", "dps_area_mono, dps_area_nonneg, dps_area_ge_full"],
  ["With P fixed, slot area is a function of head", "dps_telescope"],
  ["P stays in [1, P_hat_0] and decays; smoothing's max never binds; celerity ≤ target", "phat_bounds, phat_mono, smooth_ge_one, celerity_le"],
  ["First come, first served pump sharing never overdraws", "firstCome_le"],
  ["Hargreaves argument always within acos's domain (finding 21 fixed)", "harg6_in_domain; engine: 0.058 ha-m at 70°N, no NaN"],
  ["Every lookup table passes the low-end slope test; every inverted table increases", "lowEnd_*6 (41), *_inc (15), segQ6_mono; egg6_fixed"],
  ["Under SEMI_IMPLICIT a submerged bottom orifice is corrected once and submerged flow ramps to zero", "si_bottom_once, si_zero_at_equal_heads, si_joins, si_ramp_mono; engine: 470 flow reversals to 0"],
  ["Virtual junction updates: semi-implicit branch as for real nodes; zero-storage branch stops at a flow balance", "vj_semi_is_semi, vj_semi_fixed, vj_newton_fixed"],
  ["The Lean SEMI_IMPLICIT and Anderson updates match the engine", "128,122 recorded calls, largest difference 5.3e-15 ft (engine/calls)"],
  ["Under SLOT, a junction whose slot area is below MIN_SURFAREA leaves (Amin − As)·dy of every step unbooked; none when the floor does not bind", "slot_floor_unbooked, slot_floor_unbooked_pos, slot_no_floor_all_booked; engine: Small_Pump_FM 1,329 ft³ predicted, 1,350 reported; patch 45.854% → 0.063%"],
  ["Credited over the lengthened length Lc against the input length Lb, the half width is off by Ts·(Lc − Lb)·dyMid; with one end crowned only L·Ts/4 at both ends is exact", "dps_length_gap, dps_length_ratio, dps_one_end_is_half, dps_one_end_half, dps_one_end_quarter, dps_one_end_consistent, dps_frozen_credit_unbooked; engine: outletdividers 1.340% → 0.441% (EXPLICIT)"],
  ["An end crossing the crown makes the stock booking jump by L·As/2; booking L·As apart from capped end areas does not jump, and its slot part of dV/dy is L·Ts/2 at each end", "crossing_jump_stock, capA_self, capA_above, crossing_no_jump_separate, separate_slot_credit_exact; engine: pump_exam slot books −254.8 → +6.0 ft³"],
  ["Nodes holding r times what conduits book leave (r − 1) times the booked total unbooked; with depth-only areas that is (r − 1)·(V_end − V_start), zero for a closed run", "vsum_scale, lengthened_gap, vdiffs_sum, lengthened_gap_telescopes, lengthened_closed_run; engine: 87 lengthened decks, both engines"],
  ["A node area that depends on more than the node's depth absorbs (Au − Ad)·d over a rise and fall of d", "area_cycle_gap; engine: outletdividers SPMH_2195W11, 808 against 471 ft², +57,452 ft³ unbooked"],
  ["The dynamic slot's end nodes account for k·Ts·L·(dy1 + dy2); k = 1/2 matches what the conduit books, the stock 1/4 half of it", "dps_half_exact, dps_quarter_half, subcritical_end_area; engine: with S6-3 and S6-10, Hazen-Williams 46.353% → −0.067%, pump_exam 62.951% → 0.039%"],
  ["A SLOT hot start rebuilt from the saved (capped) depth opens short by (yMid − yFull)·w·L for each surcharged conduit", "hotstart_drops_slot, hotstart_drops_slot_pos; engine: Small_Pump_FM 0.007 → 0.004 acre-ft in 5.2.4, 0.008 → 0.004 in SWMM6 with the S6-10 candidate"],
  ["Stock SEMI_IMPLICIT under SLOT books dV + As·dy for each dV: the slot water is counted twice", "semi_double_count, semi_double_count_pos; engine: Small_Pump_FM 198 ft³ predicted, 218 ft³ reported made"],
  ["The candidate puts both SWMM6 solutions on the same Newton step for a sealed junction, and a converged step books dV exactly", "slotNewton_eq_semiNew, semi_candidate_exact; engine: Small_Pump_FM 0.305% EXPLICIT, 0.306% SEMI_IMPLICIT"],
  ["The Newton candidate's fixed point books exactly the water that moves a sealed junction; one step is exact for linear flows; with no slot it is EXTRAN's dQ/dH move", "slotNewton_fixed_iff, slotNewton_one_step, slotNewton_no_slot; engine: SLOT force mains 45.854% → 0.305% (SWMM6), 44.091% → −0.595% (5.2.4)"],
  ["With the tested fix, a conduit starting above its crown books no slot area, at start or after a reset", "fix_start_no_phantom, fix_reset_keeps_datum, fix_drained_same; engine −0.608% → −0.016%"],
], [4400, 4960]));
body.push(gap());

body.push(h("How to reproduce", HeadingLevel.HEADING_1));
body.push(p("Lean: cd swmm6 && lake build (Lean 4.24.0). Engines: OpenSWMM 6 at swmm6_rel ec9f139f, cmake with -DCMAKE_BUILD_TYPE=Release -DOPENSWMM_WITH_GEOPACKAGE=OFF -DOPENSWMM_WITH_HDF5=OFF -DOPENSWMM_BUILD_2D=OFF -DOPENSWMM_BUILD_GPU_PLUGIN=OFF, target openswmm; EPA SWMM 5.2.4 from tag v5.2.4 with src/run/main.c. Set SWMM524 and SWMM6 to the two programs and run from the repository root."));
body.push(table(["Finding", "Command", "Expected (5.2.4 / SWMM6)"], [
  ["6", "python3 swmm6/engine/pumps/run.py", "Two pumps on a junction −99.951 / −99.951%"],
  ["Carry-over", "python3 swmm6/engine/carry/run.py", "Sag grate −37.185 / −37.183%; 70°N NaN / 0.058"],
  ["S6-1, S6-5", "python3 swmm6/engine/dps/matrix.py", "20 s SLOT EXPLICIT +9.099%, SEMI −0.072%"],
  ["S6-2", "apply dps_log.patch, rebuild; python3 swmm6/engine/dps/drop_check.py <engine> <libdir>", "3 drops, 0.346 m³ on the first deck"],
  ["S6-3", "python3 swmm6/engine/dps/s63_prefill.py (and s63_probe, s63_time, s63_start)", "Started full: stored 85 → 109 m³ (DYNAMIC_SLOT), 92 (SLOT), 87 (5.2.4 SLOT)"],
  ["S6-3 fix", "apply dps_start_seed.patch, rebuild; python3 swmm6/engine/dps/fix_check.py <stock> <lib> <patched> <lib>", "Started full: −0.608% → −0.016%; other decks identical"],
  ["S6-7", "python3 swmm6/engine/vj/vj_run.py", "Outfall at 101 m, EXTRAN, SEMI_IMPLICIT: −0.113% → +0.637%"],
  ["S6-8 traced", "python3 swmm6/engine/slots/trace.py <corpus> <e5> <e6>", "extran1_control_rules SLOT: −67.4% at 60 s, −0.93% SEMI_IMPLICIT, −0.86% at 1 s"],
  ["S6-10", "python3 swmm6/engine/slots/floor_trace.py <corpus> (SWMM524, OPENSWMM6 set)", "Small_Pump_FM SLOT 44.091 / 45.854%; floor 1.0: 0.631 / 0.513%; Lean 1,329 ft³ against 1,350"],
  ["S6-10 patch", "apply slots/slot_floor.patch, rebuild; python3 swmm6/engine/slots/floor_patch_check.py <corpus> <decks> <stock> <lib> <patched> <lib>", "SLOT 0.063%, 0.283%, −1.455% on the three force mains"],
  ["S6-10 fix candidate", "apply slots/slot_newton.patch (SWMM6) or slot_newton_524.patch (5.2.4), rebuild; floor_patch_check.py as above; summarize_patch.py <results>", "SLOT: 14 runs from ≥10% to <1% (SWMM6), 6 (5.2.4); 1 run crossing 1% under EXPLICIT; force mains 0.305%, 0.383%, −1.452%"],
  ["S6-10, both solutions", "python3 swmm6/engine/slots/slot_both_check.py <corpus> <decks> <stock> <lib> <patched> <lib>", "SLOT EXPLICIT 37 better / 18 worse; SEMI_IMPLICIT 15 / 22; DYNAMIC_SLOT identical"],
  ["S6-10 + S6-11, full set", "apply slots/s6_10_11_all.patch; slot_both_check.py (EXTRA_OPTIONS=\"ANDERSON_ACCEL YES\" for Anderson); summarize with the SUMMARY block", "fullset_results.csv, fullset_anderson_results.csv"],
  ["S6-10, Lean against engine", "apply calls/slot_log.patch, rebuild; sh engine/calls/run_slot_calls.sh <engine> <lib> <corpus>", "1,124,536 steps, largest difference 6.7e-14 ft"],
  ["S6-17", "python3 engine/upstream_598b907f/short_run_continuity.py <deck> <method> <continuity> <minutes>; exam2_tide_runs.txt; .out link 1030 volume via engine/upstream_94c5bb9e/outread.py", "EXAM2_WITH_TIDE 10 min −87.934 / 1.015%, 8 h 0.733 / 12.089%"],
  ["S6-16", "apply slots/s610_divider_diag.patch (SWMM6) and s610_divider_524_diag.patch (5.2.4, on top of slot_newton_524 and hotstart_slot_524); divider_study.py with S610_DIV unset and set", "divider_runs.tsv, divider_summary.txt"],
  ["S6-15", "apply slots/dps_exact_credit_diag.patch; DPS_STEPLOG=1 with DPS_CREDIT_MODE=6, 5, 7, 8 on pump_exam, then dps_event_split.py; dps_credit_modes_run.py for the deck table", "dps_exact_credit.txt"],
  ["S6-14", "lengthening_study.py (5.2.4 with vol_mod_length_524.patch, OpenSWMM 6 stock) over every 8th lengthened deck; lengthening_summary.py", "lengthening_runs.tsv, lengthening_summary.txt"],
  ["S6-13", "apply slots/s6_all_with_dps_v2.patch; dps_length_check.py over the 44 lengthened decks; dps_credit_modes.patch with DPS_CREDIT_MODE=0..6 and DPS_DIV=1, dps_credit_modes_run.py", "dps_length_results.csv, dps_credit_modes.txt"],
  ["S6-12", "apply slots/s6_all_with_dps.patch (S6-3 + S6-10 for both slots + S6-11 + S6-12); VARIANTS=\"DYNAMIC_SLOT/EXPLICIT,DYNAMIC_SLOT/SEMI_IMPLICIT,SLOT/EXPLICIT\" slot_both_check.py", "dps_results.csv"],
  ["S6-11", "apply slots/hotstart_slot.patch (SWMM6) or hotstart_slot_524.patch (5.2.4); python3 swmm6/engine/slots/hotstart_check.py <corpus> slot_both_results.csv EXPLICIT|- NAME=EXE[:LIB] ...; summarize_hotstart.py", "Median |restart continuity| 5.743% → 0.191% (SWMM6), 1.458% → 0.220% (5.2.4)"],
  ["Corpus", "python3 swmm6/engine/corpus/sweep.py <corpus> decks.txt sweep.csv <e5> <e6> <lib> <e6fix> <lib> 20; python3 analyse.py sweep.csv", "259 decks all five ways; DYNAMIC_SLOT 31 above 10%"],
  ["Calls", "apply calls/semi_log.patch, rebuild; sh engine/calls/run_calls.sh <engine> <libdir> (from swmm6/)", "Largest difference 5.3e-15 ft"],
], [1600, 4200, 3560]));
body.push(gap());

body.push(h("What this does not show", HeadingLevel.HEADING_1));
for (const t of [
  "Lean checks the transcription, not the C++. semiNew and aaMix have been run on recorded engine calls; the other transcriptions are tied to the engine by reading the source and by report-level runs.",
  "The proofs are over exact rationals; floating-point behaviour is measured, not proved. exp, pow, tan and acos are inputs.",
  "The SEMI_IMPLICIT and Anderson theorems are about one node with flows linear in head. Real conduits are not linear and their head response changes from iteration to iteration, so the engine needs more than one iteration; with the slots, SEMI_IMPLICIT averaged slightly more iterations than EXPLICIT on these decks (2.19 against 2.00).",
  "S6-1, S6-3 and S6-7 come from one three-pipe chain at a few steps and peaks; the corpus sample tests the options, not these mechanisms one by one. S6-3 was not tried with a hot start file. S6-10's Lean model is one node in one step with the slot area held fixed; the engine match is at the end of one run on one deck, and the patch was tested on three force mains and the corpus sample, not on every slot model.",
  "TPA, the finite-volume router, 2D, transport and the momentum coupling of virtual junctions are not modelled. Findings 16, 18 and 24 were checked in SWMM6 by reading the code, not by running it.",
  "The patched 5.2.4 builds must be compiled with -D_FORTIFY_SOURCE=0, as the stock build was; Ubuntu's gcc default adds buffer-overflow checks that abort while reading the input file of any deck with a [FILES] section. The 5.2.4 corpus figures were rerun with that build and came out the same.",
  "Fifteen patches were written: S6-3 (the dynamic slot's start), S6-10's diagnostic (no floor above the crown), S6-10's Newton candidate and S6-11's hot-start rebuild (both in SWMM6 and in 5.2.4), S6-12's half width, S6-13's input length, the combined dynamic-slot set before and after S6-13, a diagnostic that switches between seven end-credit rules, and one for the slot booking, the leftover slot area, a per-node ledger and node areas over the input length, one 5.2.4 diagnostic that books conduit volume over the lengthened length, one with five more end-credit rules, a per-conduit step log and a node trace, and two (one per engine) that let S6-10 act at dividers. All were run on their own decks and on the corpus sample at each deck's own step; the Newton candidate was run under EXPLICIT and SEMI_IMPLICIT, with and without ANDERSON_ACCEL, on hot-start splits, at smaller fixed steps on three decks, and with virtual junctions on the chain deck only. The S6-11 rebuild covers legacy-format hot start files and conduits full at both ends only. DYNAMIC_SLOT is fixed on pump_exam and the Hazen-Williams deck only with S6-3, S6-12 and S6-10 together (s6_all_with_dps.patch); outletdividers regresses under it; S6-13 traces that, fixes the EXPLICIT part, and leaves the one-crowned-end booking and dividers under SEMI_IMPLICIT open; what remains on that deck goes away with lengthening off and is SWMM's lengthening, not the slot. Nothing was proposed upstream.",
]) body.push(bullet(t));

body.push(h("Where it lives", HeadingLevel.HEADING_1));
body.push(new Paragraph({ spacing: { after: 120 }, children: [
  new TextRun({ text: "GitHub: ", font: FONT, size: 22 }),
  new ExternalHyperlink({ link: "https://github.com/SWMMBobSWMM6/swmm6-lean",
    children: [new TextRun({ text: "https://github.com/SWMMBobSWMM6/swmm6-lean", style: "Hyperlink", font: FONT, size: 20 })] }),
  new TextRun({ text: " (MIT for this work; the OpenSWMM patches stay Apache-2.0). Lean library Swmm6, README.md, engine/ scripts and results, examples/, app/, docs/ generator. The OpenSWMM source is HydroCouple/openswmm.engine, branch swmm6_rel.", font: FONT, size: 22 })] }));
body.push(new Paragraph({ spacing: { after: 120 }, children: [
  new TextRun({ text: "SWMM5 work: ", font: FONT, size: 22 }),
  new ExternalHyperlink({ link: "https://github.com/dickinsonre/swmm5-xsect-lean/tree/stage1-dynwave-order-independence",
    children: [new TextRun({ text: "https://github.com/dickinsonre/swmm5-xsect-lean/tree/stage1-dynwave-order-independence", style: "Hyperlink", font: FONT, size: 20 })] })] }));

body.push(h("AI use", HeadingLevel.HEADING_1));
body.push(p("Claude (Anthropic, Opus 5.5) read the OpenSWMM 6 and EPA SWMM 5.2.4 source, chose the SWMM6 passages to transcribe, wrote the Lean definitions and proofs, built both engines, seven instrumented and seven patched SWMM6 builds and a patched 5.2.4, wrote and ran the comparison scripts, and drafted this document. The Lean kernel checked every theorem. Bob Dickinson asked for Lean proofs for SWMM6 like those done for SWMM5, and to keep going, then to trace the force-main loss, keep going, use both SWMM6 solutions, and keep going (three times), then to do the next step (trace outletdividers), and keep going (four times), then to check Caleb Buahin's new commits (94c5bb9e) against the findings; Claude rebuilt the engine at that commit, reran the checks and the corpus sample, traced One_Sub_Pump_Model and wrote the v2 patch. Bob is responsible for what is published."));

const doc = new Document({
  creator: "Bob Dickinson", title: TITLE,
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: "Title", name: "Title", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 40, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 30, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 25, bold: true, color: "2E5395" }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [{ reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•",
    alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
      new TextRun({ text: "OpenSWMM 6 in Lean — page ", font: FONT, size: 16, color: "808080" }),
      new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: "808080" })] })] }) },
    children: body,
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync("SWMM6 Lean Findings.docx", b); console.log("wrote SWMM6 Lean Findings.docx"); });
