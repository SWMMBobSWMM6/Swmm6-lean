import Swmm6.Basic
/-!
# `SURCHARGE_METHOD DYNAMIC_SLOT` (OpenSWMM 6)

The dynamic Preissmann slot of Sharior, Hodges & Vasconcelos (2023), as built in OpenSWMM
6.0.0-alpha.4, `src/engine/hydraulics/DynamicWave.cpp`, branch `swmm6_rel`, commit `ec9f139f`.

Geometry, once per Picard iteration (`applyDPSGeometry`):

```cpp
/* DynamicWave.cpp 310-345 */
        const double hs_iter = (yMid > yf) ? (yMid - yf) : 0.0;
        const double hs_prev = dps_.hs_prev_iter[uci];
        const double dhs = hs_iter - hs_prev;
        const double P = dps_.P[uci];
        const double Ts = dps_.T_s_target[uci] * P * P;
        double As_new = dps_.As[uci] + Ts * dhs;
        if (As_new < 0.0)
            As_new = 0.0;
        const bool slot_active = (hs_iter > 0.0) || (As_new > 0.0);
        dps_.As[uci] = As_new;
        dps_.hs[uci] = hs_iter;
        dps_.hs_prev_iter[uci] = hs_iter;
        if (!slot_active) {
            continue;
        }
        const double A_total = af + As_new;
        area_mid_[uj] = A_total;
```

State, once per routing step (`updateDPSState`):

```cpp
/* DynamicWave.cpp 586-609 */
        bool now_surcharged = (depth_mid_[uj] > yf && dps_.As[uci] > 0.0);
        if (now_surcharged && !was_surcharged) {
            dps_.t_s[uci] = sim_time_;
        }
        if (now_surcharged) {
            double dt_surcharge = sim_time_ - dps_.t_s[uci];
            dps_.P_hat[uci] =
                (dps_.P_hat_0[uci] - 1.0) * std::exp(-10.0 * dt_surcharge / dps_config_.r) + 1.0;
        } else {
            dps_.P_hat[uci] = dps_.P_hat_0[uci];
            dps_.As[uci] = 0.0;
            dps_.hs[uci] = 0.0;
            dps_.hs_prev_iter[uci] = 0.0;
        }
```

and `P = max(½(P_face1 + P_face2), 1)` with each face the mean `P_hat` of the conduits at that
node (`spatialSmoothP`, lines 621-675). `T_s_target = g·A_full/c_pT²` and
`P_hat_0 = max(c_pT/(α·c_g), 1)` are set at init (lines 973-986).

What is proved:

* `dps_area_mono`: within one iteration the slot area never falls as the head rises. The
  static slot of 5.2.4 did (SWMM5 finding 5, `slotArea_falls`).
* `dps_area_ge_full`: the flow area of an active slot is never below the full area.
* `dps_telescope`: while `P` is constant and the area stays positive, the slot area is a state
  function, `As = T·P²·hs`, whatever path the iterates took.
* `dps_residual`: but `P` is not constant. It starts at `P_hat_0` and decays. A head that rises
  by `h` while `P = P0` and falls back to the crown after `P` reached 1 leaves a slot area of
  `T·(P0² − 1)·h` in a conduit whose water is at or below its crown, and the slot stays
  active, so `area_mid = A_full + As`.
* `dps_reset_drops`: at the end of that step the conduit is no longer surcharged, and
  `updateDPSState` sets `As` to zero. The slot area left over is dropped in one step.
* `dps_start_phantom`: a conduit found above its crown on its first pass books `T·P0²·h` of
  slot area that no water filled, and keeps it while it stays surcharged.
* `phat_bounds`, `phat_mono`, `smooth_ge_one`, `celerity_le`: `1 ≤ P_hat ≤ P_hat_0`; it decays
  with time; the `max(·, 1)` after smoothing never binds; the pressure celerity `c_pT/P` never
  exceeds its target.

`exp` is an input (`e` in `(0, 1]`), not a formula in the model. Over exact rationals.
-/
namespace Swmm6

/-- `applyDPSGeometry` for one conduit: returns the new `As` and `hs`. -/
def dpsGeom (TsT P As hsPrev yMid yf : Rat) : Rat × Rat :=
  let hs := if yMid > yf then yMid - yf else 0
  let asNew := As + TsT * P * P * (hs - hsPrev)
  ((if asNew < 0 then 0 else asNew), hs)

/-- Whether the slot overrides the geometry (`slot_active`). -/
def dpsActive (TsT P As hsPrev yMid yf : Rat) : Bool :=
  let r := dpsGeom TsT P As hsPrev yMid yf
  decide (r.2 > 0) || decide (r.1 > 0)

/-- `area_mid_` after the override (`af + As_new` when active; `aBatch` otherwise). -/
def dpsAreaMid (af aBatch TsT P As hsPrev yMid yf : Rat) : Rat :=
  if dpsActive TsT P As hsPrev yMid yf then af + (dpsGeom TsT P As hsPrev yMid yf).1 else aBatch

/-- `updateDPSState`'s effect on `As` at the end of the routing step. -/
def dpsEndAs (As yMid yf : Rat) : Rat :=
  if yMid > yf ∧ As > 0 then As else 0

theorem hs_mono (yf y y' : Rat) (h : y ≤ y') :
    (if y > yf then y - yf else 0) ≤ (if y' > yf then y' - yf else 0) := by
  split <;> split <;> grind

/-- **The dynamic slot's area never falls as the head rises**, for any state, any `P` and any
    non-negative `T_s_target`. -/
theorem dps_area_mono (TsT P As hsPrev yf y y' : Rat) (hT : 0 ≤ TsT) (h : y ≤ y') :
    (dpsGeom TsT P As hsPrev y yf).1 ≤ (dpsGeom TsT P As hsPrev y' yf).1 := by
  unfold dpsGeom
  simp only
  have hm := hs_mono yf y y' h
  generalize (if y > yf then y - yf else 0) = a at hm
  generalize (if y' > yf then y' - yf else 0) = b at hm
  have hk : 0 ≤ TsT * P * P := by
    have := Rat.mul_nonneg hT (sq_nonneg' P)
    grind
  have : TsT * P * P * (a - hsPrev) ≤ TsT * P * P * (b - hsPrev) := by
    have := Rat.mul_nonneg hk (show 0 ≤ b - a by grind)
    grind
  split <;> split <;> grind

/-- The new slot area is never negative. -/
theorem dps_area_nonneg (TsT P As hsPrev y yf : Rat) : 0 ≤ (dpsGeom TsT P As hsPrev y yf).1 := by
  unfold dpsGeom; simp only
  generalize As + TsT * P * P * ((if y > yf then y - yf else 0) - hsPrev) = a
  split <;> grind

/-- **An active slot's flow area is at least the full area.** -/
theorem dps_area_ge_full (af aBatch TsT P As hsPrev y yf : Rat)
    (hact : dpsActive TsT P As hsPrev y yf = true) :
    af ≤ dpsAreaMid af aBatch TsT P As hsPrev y yf := by
  unfold dpsAreaMid
  rw [if_pos hact]
  have := dps_area_nonneg TsT P As hsPrev y yf
  grind

/-- One iteration with no clamp: `As' = As + T·P²·(hs − hs_prev)`. -/
theorem dps_step_noclamp (TsT P As hsPrev y yf : Rat)
    (h : 0 ≤ As + TsT * P * P * ((if y > yf then y - yf else 0) - hsPrev)) :
    (dpsGeom TsT P As hsPrev y yf).1 = As + TsT * P * P * ((if y > yf then y - yf else 0) - hsPrev) := by
  unfold dpsGeom; simp only; rw [if_neg (by grind)]

/-- Run the geometry update over a list of mid-point depths with a fixed `P`, carrying
    `(As, hs_prev)` from iterate to iterate. -/
def dpsRun (TsT P yf : Rat) : Rat × Rat → List Rat → Rat × Rat
  | s, [] => s
  | (As, hp), y :: ys => dpsRun TsT P yf (dpsGeom TsT P As hp y yf) ys

/-- No clamp anywhere along the path. -/
def noClamp (TsT P yf : Rat) : Rat × Rat → List Rat → Prop
  | _, [] => True
  | (As, hp), y :: ys =>
      0 ≤ As + TsT * P * P * ((if y > yf then y - yf else 0) - hp) ∧
      noClamp TsT P yf (dpsGeom TsT P As hp y yf) ys

/-- **With `P` fixed, the slot area is a state function of the head.** Starting from any
    `(As, hs_prev)`, after any sequence of iterates (no clamp) the area is
    `As + T·P²·(hs_last − hs_prev)`: it depends only on where the head ends. -/
theorem dps_telescope (TsT P yf : Rat) :
    ∀ (ys : List Rat) (As hp : Rat), noClamp TsT P yf (As, hp) ys →
      (dpsRun TsT P yf (As, hp) ys).1 = As + TsT * P * P * ((dpsRun TsT P yf (As, hp) ys).2 - hp) := by
  intro ys
  induction ys with
  | nil => intro As hp _; simp only [dpsRun]; grind
  | cons y ys ih =>
    intro As hp hnc
    simp only [noClamp] at hnc
    simp only [dpsRun]
    have e := dps_step_noclamp TsT P As hp y yf hnc.1
    have := ih (dpsGeom TsT P As hp y yf).1 (dpsGeom TsT P As hp y yf).2
      (by cases hg : dpsGeom TsT P As hp y yf; rw [hg] at hnc; exact hnc.2)
    have e2 : (dpsGeom TsT P As hp y yf).2 = (if y > yf then y - yf else 0) := by
      unfold dpsGeom; rfl
    cases hg : dpsGeom TsT P As hp y yf with
    | mk a b =>
      rw [hg] at this e e2
      simp only at this e e2
      rw [this, e, e2]
      grind

/-- **Rise under `P0`, fall under `P = 1`: slot area left at the crown.** A conduit starts
    unsurcharged (`As = 0`, `hs_prev = 0`). In its first surcharged step `P = P0` and the
    mid-point head rises `h` above the crown. Later, with `P` decayed to 1, it falls back to the
    crown. The slot keeps `T·(P0² − 1)·h`, is still active, and the flow area is
    `A_full + T·(P0² − 1)·h` although the water is at the crown. -/
theorem dps_residual (TsT P0 yf h af aBatch : Rat) (hT : 0 < TsT) (hP : 1 < P0) (hh : 0 < h) :
    let s1 := dpsGeom TsT P0 0 0 (yf + h) yf
    let s2 := dpsGeom TsT 1 s1.1 s1.2 yf yf
    s2.1 = TsT * (P0 * P0 - 1) * h ∧ 0 < s2.1 ∧ s2.2 = 0 ∧
    dpsAreaMid af aBatch TsT 1 s1.1 s1.2 yf yf = af + TsT * (P0 * P0 - 1) * h := by
  intro s1 s2
  have hp2 : 1 < P0 * P0 := by
    have := Rat.mul_pos (show 0 < P0 - 1 by grind) (show 0 < P0 + 1 by grind); grind
  have hpos : 0 < TsT * (P0 * P0 - 1) * h :=
    Rat.mul_pos (Rat.mul_pos hT (by grind)) hh
  have e1 : s1 = (TsT * P0 * P0 * h, h) := by
    unfold s1 dpsGeom
    simp only
    have hy : yf + h > yf := by grind
    rw [if_pos hy]
    have hge : 0 ≤ TsT * P0 * P0 * h := by
      have := Rat.mul_pos (Rat.mul_pos (Rat.mul_pos hT (by grind : (0:Rat) < P0)) (by grind : (0:Rat) < P0)) hh
      grind
    have : ¬ (0 + TsT * P0 * P0 * (yf + h - yf - 0) < 0) := by grind
    rw [if_neg this]
    simp only [Prod.mk.injEq]
    constructor <;> grind
  have e2 : s2 = (TsT * (P0 * P0 - 1) * h, 0) := by
    unfold s2
    rw [e1]
    unfold dpsGeom
    simp only
    rw [if_neg (by grind : ¬ (yf > yf))]
    rw [if_neg (by grind)]
    simp only [Prod.mk.injEq]
    constructor <;> grind
  refine ⟨by rw [e2], by rw [e2]; exact hpos, by rw [e2], ?_⟩
  unfold dpsAreaMid dpsActive
  rw [e1]
  have e2' : dpsGeom TsT 1 (TsT * P0 * P0 * h) h yf yf = (TsT * (P0 * P0 - 1) * h, 0) := by
    have := e2; unfold s2 at this; rw [e1] at this; exact this
  rw [e2']
  simp only
  have : (decide ((0:Rat) > 0) || decide (TsT * (P0 * P0 - 1) * h > 0)) = true := by
    simp [hpos]
  rw [if_pos this]

/-- **A conduit found above its crown books slot area that no water filled.** On its first
    geometry pass (`As = 0`, `hs_prev = 0`, the state after `resize` at init or after a reset) a
    conduit whose mid-point is already `h` above the crown gets `As = T·P0²·h`, although no node
    depth moved and no flow entered. `updateDPSState` keeps it while the conduit stays
    surcharged. -/
theorem dps_start_phantom (TsT P0 yf h : Rat) (hT : 0 < TsT) (hP : 0 < P0) (hh : 0 < h) :
    dpsGeom TsT P0 0 0 (yf + h) yf = (TsT * P0 * P0 * h, h) ∧ 0 < TsT * P0 * P0 * h := by
  have hpos : 0 < TsT * P0 * P0 * h :=
    Rat.mul_pos (Rat.mul_pos (Rat.mul_pos hT hP) hP) hh
  refine ⟨?_, hpos⟩
  unfold dpsGeom
  simp only
  rw [if_pos (by grind : yf + h > yf)]
  rw [if_neg (by grind : ¬ (0 + TsT * P0 * P0 * (yf + h - yf - 0) < 0))]
  simp only [Prod.mk.injEq]
  constructor <;> grind

/-- The engine deck of S6-3: three 0.6 m pipes, 100 m long, started under an outfall held at
    101 m. `T_s_target = 9.81·0.2827/25² ≈ 0.00444 m`, `P0 = 25/(3·√(9.81·0.471)) ≈ 3.88`,
    mid-point heads above the crown ≈ 0.65, 1.15 and 1.65 m. Slot volume booked on the first
    step: ≈ 23 m³ (the engine's stored volume jumps from 85 to 108 m³ in one 5 s step with no
    flow). -/
example : (444/100000 : Rat) * (388/100) * (388/100) * (65/100 + 115/100 + 165/100) * 100
    = 72063531/3125000 := by decide +kernel

/-- **The left-over slot area is dropped at the end of the step.** With the water at or
    below the crown, `updateDPSState` finds the conduit not surcharged and sets `As = 0`. -/
theorem dps_reset_drops (As yMid yf : Rat) (h : yMid ≤ yf) : dpsEndAs As yMid yf = 0 := by
  unfold dpsEndAs
  rw [if_neg (by grind)]

/-! ## The fix tested for S6-3 (`engine/dps/dps_start_seed.patch`)

Two lines change. At init `hs_prev_iter` is set to −1 ("not seeded"), and the first geometry
pass uses the conduit's own surcharge head as its datum; and the end-of-step reset sets
`hs_prev_iter = max(depth_mid − yf, 0)` instead of 0.
-/

/-- `applyDPSGeometry` with the seeded datum. -/
def dpsGeomFix (TsT P As hsPrev yMid yf : Rat) : Rat × Rat :=
  let hs := if yMid > yf then yMid - yf else 0
  dpsGeom TsT P As (if hsPrev < 0 then hs else hsPrev) yMid yf

/-- The reset's new datum. -/
def dpsEndDatum (yMid yf : Rat) : Rat := if yMid - yf < 0 then 0 else yMid - yf

/-- **With the fix, a conduit found above its crown books no slot area** on its first pass. -/
theorem fix_start_no_phantom (TsT P yf h : Rat) (hh : 0 < h) :
    dpsGeomFix TsT P 0 (-1) (yf + h) yf = (0, h) := by
  unfold dpsGeomFix dpsGeom
  simp only
  rw [if_pos (by grind : yf + h > yf), if_pos (by grind : (-1 : Rat) < 0)]
  simp only [Prod.mk.injEq]
  constructor
  · rw [if_neg (by grind)]; grind
  · grind

/-- **And the end-of-step reset keeps that datum**: a conduit still at the same head above the
    crown with no slot area books none on the next pass either. (With the stock reset to 0 it
    books `T·P²·h`: `dps_start_phantom`.) -/
theorem fix_reset_keeps_datum (TsT P yf h : Rat) (hh : 0 < h) :
    (dpsGeomFix TsT P 0 (dpsEndDatum (yf + h) yf) (yf + h) yf).1 = 0 := by
  unfold dpsGeomFix dpsEndDatum dpsGeom
  simp only
  rw [if_neg (by grind : ¬ (yf + h - yf < 0))]
  rw [if_neg (by grind : ¬ (yf + h - yf < 0))]
  rw [if_pos (by grind : yf + h > yf)]
  rw [if_neg (by grind)]
  grind

/-- With the datum at the crown (a drained conduit), the fix changes nothing: the next pass is
    the stock one. -/
theorem fix_drained_same (TsT P As yMid yf : Rat) :
    dpsGeomFix TsT P As 0 yMid yf = dpsGeom TsT P As 0 yMid yf := by
  unfold dpsGeomFix
  simp only
  rw [if_neg (by grind : ¬ (0:Rat) < 0)]

/-- Eq. 22 with `e = exp(−10·(t − t_s)/r) ∈ (0, 1]`. -/
def pHat (P0 e : Rat) : Rat := (P0 - 1) * e + 1

theorem phat_bounds (P0 e : Rat) (hP : 1 ≤ P0) (he0 : 0 ≤ e) (he1 : e ≤ 1) :
    1 ≤ pHat P0 e ∧ pHat P0 e ≤ P0 := by
  unfold pHat
  have a := Rat.mul_nonneg (show 0 ≤ P0 - 1 by grind) he0
  have b := Rat.mul_nonneg (show 0 ≤ P0 - 1 by grind) (show 0 ≤ 1 - e by grind)
  constructor <;> grind

/-- `P_hat` falls as time passes (`e` falls). -/
theorem phat_mono (P0 e e' : Rat) (hP : 1 ≤ P0) (h : e' ≤ e) : pHat P0 e' ≤ pHat P0 e := by
  unfold pHat
  have := Rat.mul_nonneg (show 0 ≤ P0 - 1 by grind) (show 0 ≤ e - e' by grind)
  grind

/-- The mean of a non-empty list whose entries are all at least 1 is at least 1. -/
def lsum : List Rat → Rat
  | [] => 0
  | x :: xs => x + lsum xs

theorem lsum_ge_len (xs : List Rat) (h : ∀ x ∈ xs, 1 ≤ x) : (xs.length : Rat) ≤ lsum xs := by
  induction xs with
  | nil => simp [lsum]; exact Rat.le_refl
  | cons x xs ih =>
    simp only [lsum, List.length_cons]
    have h1 := h x (by simp)
    have h2 := ih (fun y hy => h y (by simp [hy]))
    have : ((xs.length + 1 : Nat) : Rat) = (xs.length : Rat) + 1 := by
      rw [Rat.natCast_add]; rfl
    grind

theorem mean_ge_one (xs : List Rat) (hne : xs ≠ []) (h : ∀ x ∈ xs, 1 ≤ x) :
    1 ≤ lsum xs / (xs.length : Rat) := by
  have hl : 0 < (xs.length : Rat) := by
    have : 0 < xs.length := List.length_pos_iff.mpr hne
    have : (1 : Rat) ≤ (xs.length : Rat) := by
      have h1 : ((1 : Nat) : Rat) ≤ (xs.length : Rat) := Rat.natCast_le_natCast.mpr this
      exact h1
    grind
  have hs := lsum_ge_len xs h
  have := Rat.mul_le_mul_of_nonneg_right hs (Rat.le_of_lt (Rat.inv_pos.mpr hl))
  rw [Rat.mul_inv_cancel _ (by grind)] at this
  rw [Rat.div_def]
  exact this

/-- **The `max(·, 1)` after smoothing never binds.** If every conduit's `P_hat ≥ 1`, both face
    means are at least 1, and so is their average. -/
theorem smooth_ge_one (face1 face2 : List Rat) (h1 : face1 ≠ []) (h2 : face2 ≠ [])
    (hf1 : ∀ x ∈ face1, 1 ≤ x) (hf2 : ∀ x ∈ face2, 1 ≤ x) :
    1 ≤ (lsum face1 / (face1.length : Rat) + lsum face2 / (face2.length : Rat)) / 2 := by
  have a := mean_ge_one face1 h1 hf1
  have b := mean_ge_one face2 h2 hf2
  have : 2 ≤ lsum face1 / (face1.length : Rat) + lsum face2 / (face2.length : Rat) := by grind
  rw [Rat.div_def]
  have := Rat.mul_le_mul_of_nonneg_right this (by decide +kernel : (0:Rat) ≤ 2⁻¹)
  have e : (2:Rat) * 2⁻¹ = 1 := by decide +kernel
  grind

/-- **The pressure celerity never exceeds its target**: `c_p = c_pT / P ≤ c_pT` for `P ≥ 1`. -/
theorem celerity_le (cpT P : Rat) (hc : 0 ≤ cpT) (hP : 1 ≤ P) : cpT / P ≤ cpT := by
  have hp : 0 < P := by grind
  rw [Rat.div_def]
  have hi : P⁻¹ ≤ 1 := by
    have := Rat.mul_le_mul_of_nonneg_right hP (Rat.le_of_lt (Rat.inv_pos.mpr hp))
    rw [Rat.mul_inv_cancel _ (by grind)] at this
    grind
  have := Rat.mul_le_mul_of_nonneg_right hi hc
  grind

/-- Worked case, SI: a 1 m pipe (`A_full = π/4 ≈ 0.785 m²`, so `T_s_target = 9.81·0.785/25² ≈
    0.0123 m`), with `P_hat_0 = 4` for round numbers (the engine's `c_pT/(α·c_g)` gives about 3.0
    for this pipe and 3.9 for a 0.6 m one). The head rises 0.5 m in the first surcharged step and falls back
    to the crown after `P` reached 1. Left-over slot area `0.0123·15·0.5 ≈ 0.092 m²`, 12% of
    the full area, booked while the pipe is at its crown. -/
example : (dpsGeom (123/10000) 1 (dpsGeom (123/10000) 4 0 0 (3/2) 1).1
            (dpsGeom (123/10000) 4 0 0 (3/2) 1).2 1 1).1 = 369/4000 := by decide +kernel

end Swmm6

namespace Swmm6

/-!
## S6-12  The dynamic slot credits its end nodes with half its growth

applyDPSGeometry (DynamicWave.cpp 322, 359-363) grows a surcharged conduit's slot area by
`Ts * dhs`, with `hs` from the mid-depth `yMid = (y1 + y2) / 2`, so over a step the
conduit books `Ts * L * (dy1 + dy2) / 2`. It gives each end node a surface area of
`k * Ts * L` for the node's depth update (stock `k = 1/4`, "matches SUBCRITICAL:
(w+w)·L/4"), so the nodes account for `k * Ts * L * (dy1 + dy2)`.
-/

/-- Slot volume the conduit books when its end depths move by `dy1`, `dy2`. -/
def dpsBooked (Ts L dy1 dy2 : Rat) : Rat := Ts * L * ((dy1 + dy2) / 2)

/-- Slot volume the end nodes' surface areas account for, at `k * Ts * L` per end. -/
def dpsCredited (k Ts L dy1 dy2 : Rat) : Rat := k * Ts * L * dy1 + k * Ts * L * dy2

/-- With `k = 1/2` the nodes account for exactly what the conduit books. -/
theorem dps_half_exact (Ts L dy1 dy2 : Rat) :
    dpsCredited (1 / 2) Ts L dy1 dy2 = dpsBooked Ts L dy1 dy2 := by
  unfold dpsCredited dpsBooked; grind

/-- The stock `k = 1/4` accounts for exactly half. -/
theorem dps_quarter_half (Ts L dy1 dy2 : Rat) :
    dpsCredited (1 / 4) Ts L dy1 dy2 = dpsBooked Ts L dy1 dy2 / 2 := by
  unfold dpsCredited dpsBooked; grind

/-- The comment's own formula: `(w + w) * L / 4` is `w * L / 2`, not `w * L / 4`. -/
theorem subcritical_end_area (w L : Rat) : (w + w) * L / 4 = (1 / 2) * w * L := by grind

/-!
## S6-13  The slot credits use the lengthened length, and one crowned end is not two

The conduit books its volume as `L_true * (a1 + a2) / 2` (DynamicWave.cpp 3182, the raw
input length, legacy dwflow.c:288), with `a_end = af + As` at an end above the crown and
the open-section area below it. applyDPSGeometry credits the ends with `k * Ts * L_mod`,
`L_mod = cached_length_`, the length after LENGTHENING_STEP. Two separate gaps follow:
the credits are `L_mod / L_true` times too large on a lengthened conduit, and with only
one end above the crown the conduit's slot volume moves by half of `dpsBooked`, spread
over both end depths, while the credit goes to the crowned end alone.
-/

/-- With the half width but the lengthened length, the gap is `Ts * (Lc - Lb) * dyMid`. -/
theorem dps_length_gap (Ts Lc Lb dy1 dy2 : Rat) :
    dpsCredited (1 / 2) Ts Lc dy1 dy2 - dpsBooked Ts Lb dy1 dy2
      = Ts * (Lc - Lb) * ((dy1 + dy2) / 2) := by
  unfold dpsCredited dpsBooked; grind

/-- The credit is the booking scaled by `Lc / Lb`: `Lb * credit = Lc * booked`. -/
theorem dps_length_ratio (Ts Lc Lb dy1 dy2 : Rat) :
    Lb * dpsCredited (1 / 2) Ts Lc dy1 dy2 = Lc * dpsBooked Ts Lb dy1 dy2 := by
  unfold dpsCredited dpsBooked; grind

/-- outletdividers SML2195W0C: 22.569 ft booked, 79.18472640 ft credited, 3.5 times. -/
example : (79.18472640 : Rat) / 22.569 > 7 / 2 := by decide +kernel

/-- Slot volume booked when only one end is above the crown: half the two-end figure. -/
def dpsBookedOne (Ts L dy1 dy2 : Rat) : Rat := L / 2 * Ts * ((dy1 + dy2) / 2)

theorem dps_one_end_is_half (Ts L dy1 dy2 : Rat) :
    dpsBookedOne Ts L dy1 dy2 = dpsBooked Ts L dy1 dy2 / 2 := by
  unfold dpsBookedOne dpsBooked; grind

/-- Half width at the crowned end alone: off by `L * Ts * (dy1 - dy2) / 4`. -/
theorem dps_one_end_half (Ts L dy1 dy2 : Rat) :
    (1 / 2) * Ts * L * dy1 - dpsBookedOne Ts L dy1 dy2 = L * Ts * (dy1 - dy2) / 4 := by
  unfold dpsBookedOne; grind

/-- The stock quarter width at the crowned end alone: off by `-L * Ts * dy2 / 4`. -/
theorem dps_one_end_quarter (Ts L dy1 dy2 : Rat) :
    (1 / 4) * Ts * L * dy1 - dpsBookedOne Ts L dy1 dy2 = -(L * Ts * dy2) / 4 := by
  unfold dpsBookedOne; grind

/-- `L * Ts / 4` at BOTH ends (the dV/dy rule) is exact with one end crowned. -/
theorem dps_one_end_consistent (Ts L dy1 dy2 : Rat) :
    dpsCredited (1 / 4) Ts L dy1 dy2 = dpsBookedOne Ts L dy1 dy2 := by
  unfold dpsCredited dpsBookedOne; grind

/-- With yMid below the crown `As` is frozen and nothing is booked, yet a crowned end
with leftover `As > 0` keeps its credit: any move of that end is unbooked. -/
theorem dps_frozen_credit_unbooked (k Ts L dy1 : Rat) (hk : 0 < k) (hT : 0 < Ts)
    (hL : 0 < L) (hy : dy1 ≠ 0) : k * Ts * L * dy1 - 0 ≠ 0 := by
  have hp : 0 < k * Ts * L := Rat.mul_pos (Rat.mul_pos hk hT) hL
  intro h
  have h2 : (k * Ts * L) * dy1 = 0 := by grind
  rcases Rat.mul_eq_zero.mp h2 with h3 | h3
  · grind
  · exact hy h3

/-- A node whose surface area depends on more than its own depth is not a store: rise by
`d` at area `Au` and fall back by `d` at area `Ad`, and it has absorbed `(Au - Ad) * d`
that no booked volume holds. Legacy surface areas depend on the links' flow states, and
LENGTHENING_STEP multiplies them by `L_mod / L_true`. -/
theorem area_cycle_gap (Au Ad d : Rat) : Au * d + Ad * (-d) = (Au - Ad) * d := by grind

/-- outletdividers SPMH_2195W11: about 808 ft2 rising with DIV-10 below its crown, about
471 ft2 falling with it crowned; one foot of that cycle absorbs 337 ft3. -/
example : (808 : Rat) * 1 + 471 * (-1) = 337 := by decide +kernel

/-!
## S6-15  Booking the slot apart from the end areas removes the crown-crossing jump

Stock DYNAMIC_SLOT books `L * (a1 + a2) / 2` with `a_end = af + As` above the crown and
the open-section area below. When an end crosses the crown its area switches from `A(yf) = af`
to `af + As`, so the booking jumps by `L * As / 2` with no node depth change to pay for it.
Booking `L * (cap a1 + cap a2) / 2 + L * As`, each end area capped at `af`, is continuous there.
-/

/-- Booked conduit volume from the two end areas. -/
def vEnds (L a1 a2 : Rat) : Rat := L * (a1 + a2) / 2

/-- Cap an end area at the full area. -/
def capA (af a : Rat) : Rat := if a ≤ af then a else af

/-- Stock booking: an end crossing the crown adds `L * As / 2` at once. -/
theorem crossing_jump_stock (L af As a2 : Rat) :
    vEnds L (af + As) a2 - vEnds L af a2 = L * As / 2 := by
  unfold vEnds; grind

/-- Separate booking: the same crossing books nothing extra. -/
theorem capA_self (af : Rat) : capA af af = af := by
  unfold capA; split <;> rfl

theorem capA_above (af As : Rat) (hA : 0 ≤ As) : capA af (af + As) = af := by
  unfold capA; split <;> grind

theorem crossing_no_jump_separate (L af As a2 : Rat) (hA : 0 ≤ As) :
    (vEnds L (capA af (af + As)) (capA af a2) + L * As)
      - (vEnds L (capA af af) (capA af a2) + L * As) = 0 := by
  rw [capA_above af As hA, capA_self]; grind

/-- With separate booking, the slot part of dV/dy_end is `L * Ts / 2` at each end while
yMid is above the crown, whatever the other end does: `As` moves by `Ts * dyMid`. -/
theorem separate_slot_credit_exact (L Ts dy1 dy2 : Rat) :
    L * (Ts * ((dy1 + dy2) / 2)) = (L * Ts / 2) * dy1 + (L * Ts / 2) * dy2 := by grind

/-- pump_exam: 79 crossings from one crowned end to two booked +1,508.6 ft3 under the
stock booking, 1,432.5 ft3 more than the nodes were credited. -/
example : (1508.6 : Rat) - 76.2 = 1432.4 := by decide +kernel

end Swmm6
