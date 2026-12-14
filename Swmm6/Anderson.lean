import Swmm6.Basic
/-!
# `ANDERSON_ACCEL YES` (OpenSWMM 6)

OpenSWMM 6.0.0-alpha.4, `src/engine/hydraulics/DynamicWave.cpp`, branch `swmm6_rel`,
commit `ec9f139f`, the Picard node pass (lines 4240-4327). For each node, `g_k` is the plain
Picard update `G(y_k)` and `y_last = y_k` the latest iterate:

```cpp
/* DynamicWave.cpp 4265-4315 (gates abridged) */
            double r_k = g_k - y_last; // residual at current iterate
            if (std::fabs(r_k) <= 20.0 * head_tol) {
                double r_km1 = aa_r_prev_[ui]; // residual from previous iterate
                double dr = r_k - r_km1;
                double dr2 = dr * dr;
                if (dr2 > 1e-30) { // avoid division by zero
                    double alpha = std::max(0.0, std::min(1.0, r_k * dr / dr2));
                    double y_anderson = (1.0 - alpha) * g_k + alpha * aa_g_prev_[ui];
                    if (y_anderson >= 0.0) {
                        ...
                        commitNodeDepthState(ctx, i, y_anderson, dV, dt);
                    }
                }
            }
/* DynamicWave.cpp 4323-4327 */
            aa_y_prev_[ui] = y_last;
            aa_g_prev_[ui] = g_k;
            aa_r_prev_[ui] = g_k - y_last;
```

The blend is skipped at the flood limit, at storage and LID nodes, on the EXTRAN surcharge
branch, and on the first iteration; those gates are outside this model.

What is proved, over exact rationals:

* `aaMix_between`, `aaMix_nonneg`: the blend never leaves the interval between the two mapped
  values, so the `y_anderson >= 0.0` guard never fires when both are non-negative (the
  comment in the source says as much).
* `aaMix_linear_exact`: if the node's Picard map is linear, `G(y) = c + λ·y`, and the last two
  residuals have opposite signs (an oscillating iteration), one blend lands **exactly** on the
  fixed point.
* `picard_linear_alternates`: plain Picard on a linear map with `λ < 0` always gives residuals
  of opposite sign, so the exact case above is the one Picard produces when it overshoots, as
  EXPLICIT node continuity does once `dt·Σdq/dh > 2A` (`SemiImplicit.picard_error`).
* `aaMix_same_sign_shrinking`: when the residuals keep their sign and shrink (monotone
  convergence), α clamps to 0 and the blend **is** plain Picard: no acceleration.
* `aaMix_same_sign_growing`: when they keep their sign and grow, α clamps to 1 and the blend
  is the previous mapped value `g_prev`: the node steps back.
* `aaMix_fixed`: at a fixed point (`r_k = 0`) the blend returns the fixed point, so Anderson
  never moves a converged node.
-/
namespace Swmm6

/-- `std::max(0.0, std::min(1.0, x))`. -/
def clamp01 (x : Rat) : Rat := smax 0 (smin 1 x)

/-- The accepted depth after the Anderson step (DynamicWave.cpp 4274-4315), given
    `g_k`, `g_prev = aa_g_prev_`, `r_k`, `r_prev = aa_r_prev_` and the threshold `tiny = 1e-30`.
    When the blend is not taken, the node keeps `g_k`. -/
def aaMix (tiny gk gPrev rk rPrev : Rat) : Rat :=
  let dr := rk - rPrev
  let dr2 := dr * dr
  if dr2 > tiny then
    let alpha := clamp01 (rk * dr / dr2)
    let y := (1 - alpha) * gk + alpha * gPrev
    if y ≥ 0 then y else gk
  else gk

theorem clamp01_bounds (x : Rat) : 0 ≤ clamp01 x ∧ clamp01 x ≤ 1 := by
  unfold clamp01 smax smin
  constructor <;> split <;> split <;> grind

theorem clamp01_of_mem (x : Rat) (h0 : 0 ≤ x) (h1 : x ≤ 1) : clamp01 x = x := by
  unfold clamp01 smax smin
  split <;> split <;> grind

theorem clamp01_of_neg (x : Rat) (h : x ≤ 0) : clamp01 x = 0 := by
  unfold clamp01 smax smin
  split <;> split <;> grind

/-- A convex blend lies between its two ends. -/
theorem blend_between (a gk gp : Rat) (h0 : 0 ≤ a) (h1 : a ≤ 1) :
    ((gk ≤ gp) → gk ≤ (1 - a) * gk + a * gp ∧ (1 - a) * gk + a * gp ≤ gp) ∧
    ((gp ≤ gk) → gp ≤ (1 - a) * gk + a * gp ∧ (1 - a) * gk + a * gp ≤ gk) := by
  have hb : 0 ≤ 1 - a := by grind
  refine ⟨fun h => ⟨?_, ?_⟩, fun h => ⟨?_, ?_⟩⟩
  · have := Rat.mul_nonneg h0 (show 0 ≤ gp - gk by grind); grind
  · have := Rat.mul_nonneg hb (show 0 ≤ gp - gk by grind); grind
  · have := Rat.mul_nonneg hb (show 0 ≤ gk - gp by grind); grind
  · have := Rat.mul_nonneg h0 (show 0 ≤ gk - gp by grind); grind

/-- **The blend stays between the two mapped values.** -/
theorem aaMix_between (tiny gk gPrev rk rPrev : Rat) :
    let m := aaMix tiny gk gPrev rk rPrev
    (gk ≤ gPrev → gk ≤ m ∧ m ≤ gPrev) ∧ (gPrev ≤ gk → gPrev ≤ m ∧ m ≤ gk) := by
  intro m
  unfold m aaMix
  simp only
  split
  · have hb := clamp01_bounds ((rk * (rk - rPrev)) / ((rk - rPrev) * (rk - rPrev)))
    have := blend_between (clamp01 ((rk * (rk - rPrev)) / ((rk - rPrev) * (rk - rPrev)))) gk gPrev hb.1 hb.2
    split
    · exact this
    · grind
  · grind

/-- **The non-negativity guard never fires** when both mapped depths are non-negative. -/
theorem aaMix_nonneg (tiny gk gPrev rk rPrev : Rat) (h1 : 0 ≤ gk) (h2 : 0 ≤ gPrev) :
    0 ≤ aaMix tiny gk gPrev rk rPrev := by
  have := aaMix_between tiny gk gPrev rk rPrev
  simp only at this
  by_cases h : gk ≤ gPrev
  · have := (this.1 h).1; grind
  · have h' : gPrev ≤ gk := Rat.le_of_lt (Rat.not_le.mp h)
    have := (this.2 h').1; grind

/-- **Exact in one blend for a linear, oscillating iteration.** Let the node's Picard map be
    `G(y) = c + λ·y` with `λ ≠ 1`, so its fixed point is `c / (1 − λ)`. Take any two iterates
    `y1` (previous) and `y2` (latest) whose residuals `G(y) − y` have opposite signs and whose
    squared difference clears the threshold. Then the Anderson blend is the fixed point. -/
theorem aaMix_linear_exact (tiny c lam y1 y2 : Rat) (hl : lam ≠ 1)
    (hsign : (c + lam * y2 - y2) * (c + lam * y1 - y1) ≤ 0)
    (htiny : ((c + lam * y2 - y2) - (c + lam * y1 - y1)) *
              ((c + lam * y2 - y2) - (c + lam * y1 - y1)) > tiny)
    (htiny0 : 0 ≤ tiny)
    (hpos : 0 ≤ c / (1 - lam)) :
    aaMix tiny (c + lam * y2) (c + lam * y1) (c + lam * y2 - y2) (c + lam * y1 - y1)
      = c / (1 - lam) := by
  generalize hr2 : c + lam * y2 - y2 = r2 at hsign htiny
  generalize hr1 : c + lam * y1 - y1 = r1 at hsign htiny
  have hdr : r2 - r1 ≠ 0 := by
    intro h; rw [h] at htiny; grind
  have hl' : 1 - lam ≠ 0 := by grind
  -- α = r2 / (r2 − r1) lies in [0, 1] because r1, r2 have opposite signs
  have ha : r2 / (r2 - r1) = r2 * (r2 - r1) / ((r2 - r1) * (r2 - r1)) := by grind
  have hsq : 0 < (r2 - r1) * (r2 - r1) := sq_pos' _ hdr
  have s1 := sq_nonneg' r1
  have s2 := sq_nonneg' r2
  have hnum0 : 0 ≤ r2 * (r2 - r1) := by grind
  have hnum1 : r2 * (r2 - r1) ≤ (r2 - r1) * (r2 - r1) := by grind
  have h0 : 0 ≤ r2 * (r2 - r1) / ((r2 - r1) * (r2 - r1)) := div_nonneg' hnum0 hsq
  have h1 : r2 * (r2 - r1) / ((r2 - r1) * (r2 - r1)) ≤ 1 := div_le_one_of_le hsq hnum1
  unfold aaMix
  simp only
  rw [if_pos htiny, clamp01_of_mem _ h0 h1]
  have key : (1 - r2 * (r2 - r1) / ((r2 - r1) * (r2 - r1))) * (c + lam * y2)
      + r2 * (r2 - r1) / ((r2 - r1) * (r2 - r1)) * (c + lam * y1) = c / (1 - lam) := by
    rw [← ha]
    subst hr1 hr2
    grind
  rw [key, if_pos hpos]

/-- **Picard overshoots in alternating residuals when `λ < 0`.** If `y2 = G(y1)`, then
    `r2 = λ·r1`, so `r2·r1 = λ·r1² ≤ 0`. -/
theorem picard_linear_alternates (c lam y1 : Rat) (hl : lam < 0) :
    let y2 := c + lam * y1
    (c + lam * y2 - y2) * (c + lam * y1 - y1) ≤ 0 := by
  intro y2
  have e : c + lam * y2 - y2 = lam * (c + lam * y1 - y1) := by unfold y2; grind
  rw [e]
  generalize c + lam * y1 - y1 = r
  have : 0 ≤ r * r := by
    by_cases h : 0 ≤ r
    · exact Rat.mul_nonneg h h
    · have h' : 0 ≤ -r := by grind
      have := Rat.mul_nonneg h' h'
      grind
  have := Rat.mul_nonneg (show 0 ≤ -lam by grind) this
  grind

/-- **No acceleration when the residuals keep their sign and shrink.** Then `r·dr ≤ 0`,
    α clamps to 0 and the node keeps the plain Picard value `g_k`. -/
theorem aaMix_same_sign_shrinking (tiny gk gPrev rk rPrev : Rat) (ht : 0 ≤ tiny)
    (hs : (0 ≤ rk ∧ rk ≤ rPrev) ∨ (rPrev ≤ rk ∧ rk ≤ 0)) :
    aaMix tiny gk gPrev rk rPrev = gk := by
  unfold aaMix
  simp only
  split
  · rename_i htiny
    have hsq : 0 < (rk - rPrev) * (rk - rPrev) := by grind
    have hn : rk * (rk - rPrev) ≤ 0 := by
      rcases hs with ⟨a, b⟩ | ⟨a, b⟩
      · have := Rat.mul_nonneg a (show 0 ≤ rPrev - rk by grind); grind
      · have := Rat.mul_nonneg (show 0 ≤ -rk by grind) (show 0 ≤ rk - rPrev by grind); grind
    have hq : rk * (rk - rPrev) / ((rk - rPrev) * (rk - rPrev)) ≤ 0 := div_nonpos' hn hsq
    rw [clamp01_of_neg _ hq]
    grind
  · rfl

theorem clamp01_of_ge (x : Rat) (h : 1 ≤ x) : clamp01 x = 1 := by
  unfold clamp01 smax smin
  split <;> split <;> grind

/-- **Growing residuals of one sign send the node back to `g_prev`.** If the residual grows
    away from zero (`0 ≤ r_prev < r_k` or `r_k < r_prev ≤ 0`), α ≥ 1 clamps to 1 and the blend is
    the previous mapped value, not the latest one. 9,331 of 48,598 recorded engine calls took
    this branch (`engine/calls`). -/
theorem aaMix_same_sign_growing (tiny gk gPrev rk rPrev : Rat)
    (htiny : (rk - rPrev) * (rk - rPrev) > tiny)
    (hs : (0 ≤ rPrev ∧ rPrev < rk) ∨ (rk < rPrev ∧ rPrev ≤ 0)) (hgp : 0 ≤ gPrev) :
    aaMix tiny gk gPrev rk rPrev = gPrev := by
  have hdr : rk - rPrev ≠ 0 := by rcases hs with ⟨_, b⟩ | ⟨a, _⟩ <;> grind
  have hsq : 0 < (rk - rPrev) * (rk - rPrev) := sq_pos' _ hdr
  have hge : (rk - rPrev) * (rk - rPrev) ≤ rk * (rk - rPrev) := by
    rcases hs with ⟨a, b⟩ | ⟨a, b⟩
    · have := Rat.mul_nonneg a (show 0 ≤ rk - rPrev by grind); grind
    · have := Rat.mul_nonneg (show 0 ≤ -rPrev by grind) (show 0 ≤ rPrev - rk by grind); grind
  have h1 : 1 ≤ rk * (rk - rPrev) / ((rk - rPrev) * (rk - rPrev)) := by
    rw [Rat.div_def]
    have := Rat.mul_le_mul_of_nonneg_right hge (Rat.le_of_lt (Rat.inv_pos.mpr hsq))
    rw [Rat.mul_inv_cancel _ (by grind)] at this
    exact this
  unfold aaMix
  simp only
  rw [if_pos htiny, clamp01_of_ge _ h1]
  have e : (1 - 1) * gk + 1 * gPrev = gPrev := by grind
  rw [e, if_pos hgp]

/-- **A converged node stays put.** With `r_k = 0`, α = 0 and the blend is `g_k`. -/
theorem aaMix_fixed (tiny gk gPrev rPrev : Rat) :
    aaMix tiny gk gPrev 0 rPrev = gk := by
  unfold aaMix
  simp only
  split
  · have : (0:Rat) * (0 - rPrev) / ((0 - rPrev) * (0 - rPrev)) = 0 := by grind
    rw [this, clamp01_of_neg 0 (by grind)]
    grind
  · rfl

/-- Worked case: `G(y) = 1 − y` (fixed point 1/2), iterates 0 then 1. Residuals +1 and −1;
    plain Picard would bounce between 0 and 1 for ever; the blend gives 1/2. -/
example : aaMix (1/10^30) (1 - 1) (1 - 0) ((1 - 1) - 1) ((1 - 0) - 0) = 1/2 := by decide +kernel

end Swmm6
