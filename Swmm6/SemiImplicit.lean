import Swmm6.Basic
/-!
# `NODE_CONTINUITY SEMI_IMPLICIT` (OpenSWMM 6)

OpenSWMM 6.0.0-alpha.4, `src/engine/hydraulics/DynamicWave.cpp`, branch `swmm6_rel`,
commit `ec9f139f` (2026-12-09), `DWSolver::setNodeDepth`, the SEMI_IMPLICIT branch (lines 4709-4785):

```cpp
/* DynamicWave.cpp 4764-4785 */
        double a_node = surf_area;
        double phi = 1.0; // 1: trapezoidal (free surface); 0: instantaneous (sealed)
        if (is_surcharged && surcharge_method == SurchargeMethod::EXTRAN && yCrown > 0.0 &&
            xnode_.sumdqdh[ui] > 0.0) {
            phi = std::exp(-15.0 * (y_last - yCrown) / yCrown);
            a_node = surf_area * phi;
        }
        const double dv_eff = phi * dV + (1.0 - phi) * dQ * dt;
        double denom = a_node + (0.5 * phi + (1.0 - phi)) * dt * xnode_.sumdqdh[ui];
        if (nodes.storage_area[ui] == 0.0)
            denom = std::max(denom, min_surf_area_);

        y_new = y_last + (a_node * (y_old - y_last) + dv_eff) / denom;
        ...
        if (step > 0) {
            y_new = (1.0 - omega) * y_last + omega * y_new;
        }
```

`dV = 0.5 * (old_net_inflow + dQ) * dt` and `dQ = inflow - outflow`, both evaluated with the
link flows of the latest iterate `y_last`. `sumdqdh ≥ 0` is the node's head response.

Until 2026-11-19 (commit `511cef84`) the line was `y_new = y_old + dV / denom`. The commit
message says that form counted the head response twice, "so nodes converged as if they had
extra surface area". This file proves both halves of that sentence, and what the new form buys:

* `semi_fixed_iff`, `relax_fixed_iff`: the new update stops moving exactly where
  `a_node · (y − y_old) = dv_eff`. With `phi = 1` that is `A · Δy = dV`, the equation the
  EXPLICIT branch solves; the head response, the `min_surf_area_` floor and the
  under-relaxation change the path, never the answer.
* `semi_one_step`: when the net inflow is linear in head (`dQ(y) = q0 − S·(y − y_old)`), the
  new update lands on the Crank–Nicolson solution in **one** iteration, from any `y_last`.
* `picard_error`: EPA 5.2.4's explicit update `y_old + dV/A` multiplies the error by
  `−dt·S/(2A)` each iteration, so it oscillates, and diverges once `dt·S > 2A`.
* `old_fixed`, `old_fixed_ne`: the pre-fix form settles on the Crank–Nicolson solution for a
  surface area of `A + dt·S/2`, which differs from the true one whenever water moves.

Over exact rationals; `exp` is an input (`phi`), not a formula in the model.
-/
namespace Swmm6

/-- The SEMI_IMPLICIT update before relaxation, DynamicWave.cpp 4764-4776.
    `floorA` is `min_surf_area_` for a non-storage node, and `0` for a storage node, where the
    floor is not applied. -/
def semiNew (A phi dt S yOld yLast dV dQ floorA : Rat) : Rat :=
  let aN := A * phi
  let dv := phi * dV + (1 - phi) * dQ * dt
  let den := smax (aN + (phi / 2 + (1 - phi)) * dt * S) floorA
  yLast + (aN * (yOld - yLast) + dv) / den

/-- The under-relaxation `(1 − ω)·y_last + ω·y_new`, applied for `step > 0`. -/
def relax (omega yLast y : Rat) : Rat := (1 - omega) * yLast + omega * y

/-- The denominator actually used. -/
def semiDen (A phi dt S floorA : Rat) : Rat :=
  smax (A * phi + (phi / 2 + (1 - phi)) * dt * S) floorA

/-- **The new update stops exactly where continuity holds.** Whatever the head response `S`,
    the floor and `phi`, `y_last` is a fixed point iff `A·phi·(y_last − y_old) = dv_eff`. -/
theorem semi_fixed_iff (A phi dt S yOld yLast dV dQ floorA : Rat)
    (hd : semiDen A phi dt S floorA ≠ 0) :
    semiNew A phi dt S yOld yLast dV dQ floorA = yLast ↔
      A * phi * (yLast - yOld) = phi * dV + (1 - phi) * dQ * dt := by
  unfold semiDen at hd
  unfold semiNew
  simp only
  generalize smax (A * phi + (phi / 2 + (1 - phi)) * dt * S) floorA = d at hd ⊢
  constructor
  · intro h
    have : (A * phi * (yOld - yLast) + (phi * dV + (1 - phi) * dQ * dt)) / d = 0 := by grind
    have h0 : A * phi * (yOld - yLast) + (phi * dV + (1 - phi) * dQ * dt) = 0 := by
      have := congrArg (· * d) this
      simp only at this
      grind
    grind
  · intro h
    have : A * phi * (yOld - yLast) + (phi * dV + (1 - phi) * dQ * dt) = 0 := by grind
    rw [this]
    grind

/-- Free surface (`phi = 1`): the fixed point is `A·(y − y_old) = dV`, EXPLICIT's equation. -/
theorem semi_fixed_free (A dt S yOld yLast dV dQ floorA : Rat)
    (hd : semiDen A 1 dt S floorA ≠ 0) :
    semiNew A 1 dt S yOld yLast dV dQ floorA = yLast ↔ A * (yLast - yOld) = dV := by
  rw [semi_fixed_iff A 1 dt S yOld yLast dV dQ floorA hd]
  grind

/-- Sealed (`phi = 0`, far above the crown): the fixed point is the instantaneous balance
    `dQ = 0` (for `dt ≠ 0`), not the trapezoidal `Q_old + Q_new = 0`. -/
theorem semi_fixed_sealed (A dt S yOld yLast dV dQ floorA : Rat) (hdt : dt ≠ 0)
    (hd : semiDen A 0 dt S floorA ≠ 0) :
    semiNew A 0 dt S yOld yLast dV dQ floorA = yLast ↔ dQ = 0 := by
  rw [semi_fixed_iff A 0 dt S yOld yLast dV dQ floorA hd]
  constructor
  · intro h
    have : dQ * dt = 0 := by grind
    rcases Rat.mul_eq_zero.mp this with h1 | h1
    · exact h1
    · exact absurd h1 hdt
  · intro h; rw [h]; grind

/-- **Under-relaxation keeps the fixed points.** For `ω ≠ 0`. -/
theorem relax_fixed_iff (omega yLast y : Rat) (hw : omega ≠ 0) :
    relax omega yLast y = yLast ↔ y = yLast := by
  unfold relax
  constructor
  · intro h
    have : omega * (y - yLast) = 0 := by grind
    rcases Rat.mul_eq_zero.mp this with h1 | h1
    · exact absurd h1 hw
    · grind
  · intro h; rw [h]; grind

/-! ## A node whose net inflow is linear in head

`qOld` is the start-of-step net inflow (`old_net_inflow`), and at head `y` the links deliver
`dQ(y) = q0 − S·(y − y_old)`, with `S = sumdqdh ≥ 0`. Then `dV(y) = (qOld + dQ(y))·dt/2`.
The Crank–Nicolson (trapezoidal) step is the `y` with `A·(y − y_old) = dV(y)`:
`y* = y_old + (qOld + q0)·dt/2 / (A + dt·S/2)`.
-/

def dQlin (q0 S yOld y : Rat) : Rat := q0 - S * (y - yOld)
def dVlin (qOld q0 S dt yOld y : Rat) : Rat := (qOld + dQlin q0 S yOld y) * dt / 2
def cnSol (A qOld q0 S dt yOld : Rat) : Rat := yOld + (qOld + q0) * dt / 2 / (A + dt * S / 2)

theorem cnSol_spec (A qOld q0 S dt yOld : Rat) (hd : A + dt * S / 2 ≠ 0) :
    A * (cnSol A qOld q0 S dt yOld - yOld) = dVlin qOld q0 S dt yOld (cnSol A qOld q0 S dt yOld) := by
  unfold cnSol dVlin dQlin
  grind

/-- **One iteration is enough.** On the free surface (`phi = 1`) with the floor not active,
    the SEMI_IMPLICIT update returns the Crank–Nicolson solution from **any** latest iterate. -/
theorem semi_one_step (A qOld q0 S dt yOld yLast floorA : Rat)
    (hpos : 0 < A + dt * S / 2) (hfl : floorA ≤ A + dt * S / 2) :
    semiNew A 1 dt S yOld yLast (dVlin qOld q0 S dt yOld yLast)
        (dQlin q0 S yOld yLast) floorA = cnSol A qOld q0 S dt yOld := by
  have hd : A + dt * S / 2 ≠ 0 := by grind
  have hden : smax (A * 1 + (1 / 2 + (1 - 1)) * dt * S) floorA = A + dt * S / 2 := by
    unfold smax
    have e : A * 1 + (1 / 2 + (1 - 1)) * dt * S = A + dt * S / 2 := by grind
    rw [e]
    split <;> grind
  unfold semiNew
  simp only
  rw [hden]
  unfold cnSol dVlin dQlin
  grind

/-- EPA SWMM 5.2.4's free-surface update (`dynwave.c` setNodeDepth): `y_new = y_old + dV / A`. -/
def picardNew (A qOld q0 S dt yOld yLast : Rat) : Rat :=
  yOld + dVlin qOld q0 S dt yOld yLast / A

/-- **Explicit Picard multiplies the error by `−dt·S/(2A)`.** So it overshoots and
    oscillates for any `S > 0`, and the error grows once `dt·S > 2A`, which is exactly a small
    node (little surface area) between steep or full conduits. -/
theorem picard_error (A qOld q0 S dt yOld yLast : Rat) (hA : 0 < A) (hpos : 0 < A + dt * S / 2) :
    picardNew A qOld q0 S dt yOld yLast - cnSol A qOld q0 S dt yOld
      = -(dt * S / (2 * A)) * (yLast - cnSol A qOld q0 S dt yOld) := by
  have h1 : A ≠ 0 := by grind
  have h2 : A + dt * S / 2 ≠ 0 := by grind
  unfold picardNew cnSol dVlin dQlin
  grind

/-! ## Why a long step breaks a slot: the error factor grows with the square of the step

A conduit's head response in the momentum equation is `dq/dh = g·A·dt/L` divided by a factor of
at least 1 (dynwave.c / DynamicWave.cpp `dqdh`), so a node's `S = Σ dq/dh` is at most `k·dt` with
`k = Σ g·A_pipe/L`. The explicit error factor `dt·S/(2A)` is then at most `k·dt²/(2A)`: halving
the step quarters it. A slot makes `A` small (its width times half the conduit lengths).
-/

/-- **The explicit error factor with `S = k·dt`.** -/
theorem picard_factor_dt2 (k dt A : Rat) (hA : A ≠ 0) :
    dt * (k * dt) / (2 * A) = k * dt * dt / (2 * A) := by grind

/-- Halving the step quarters the factor. -/
theorem picard_factor_half (k dt A : Rat) (hA : A ≠ 0) :
    k * (dt / 2) * (dt / 2) / (2 * A) = (k * dt * dt / (2 * A)) / 4 := by grind

/-- **The OWA deck `extran1_control_rules` under SURCHARGE_METHOD SLOT** (US units). Node 80608
    joins conduits 8040 (4 ft, 1,800 ft) and 8060 (4 ft, 2,075 ft); in deep surcharge the slot is
    0.01·4 = 0.04 ft wide, so with the 12.566 ft² minimum the node's area is
    `0.04·(1800 + 2075)/2 + 12.566 = 90.066 ft²`. With `k = 32.2·12.566·(1/1800 + 1/2075)`, the
    factor is about 8.4 at the deck's 60 s step (the iteration diverges) and 0.058 at 5 s. The
    engine: −157,295,509% (5.2.4) and −67.4% (SWMM6) at 60 s; −0.88% and −0.86% at 5 s. -/
example : let k : Rat := 322/10 * (12566/1000) * (1/1800 + 1/2075)
          let A : Rat := 4/100 * (1800 + 2075) / 2 + 12566/1000
          k * 60 * 60 / (2 * A) > 8 ∧ k * 5 * 5 / (2 * A) < 6/100 := by decide +kernel

/-- The pre-2026-11-19 SEMI_IMPLICIT line: `y_new = y_old + dV / denom`, free surface. -/
def oldNew (A qOld q0 S dt yOld yLast : Rat) : Rat :=
  yOld + dVlin qOld q0 S dt yOld yLast / (A + dt * S / 2)

/-- The old form's fixed point: the Crank–Nicolson solution for a node of area `A + dt·S/2`
    (and a head response of `S`). -/
def oldSol (A qOld q0 S dt yOld : Rat) : Rat := cnSol (A + dt * S / 2) qOld q0 S dt yOld

theorem old_fixed (A qOld q0 S dt yOld : Rat) (hpos : 0 < A + dt * S / 2) (hS : 0 ≤ dt * S) :
    oldNew A qOld q0 S dt yOld (oldSol A qOld q0 S dt yOld) = oldSol A qOld q0 S dt yOld := by
  have h2 : A + dt * S / 2 ≠ 0 := by grind
  have := half_nonneg hS
  have h3 : A + dt * S / 2 + dt * S / 2 ≠ 0 := by grind
  unfold oldNew oldSol cnSol dVlin dQlin
  grind

/-- **The old form settled on the wrong head.** Whenever water moves (`qOld + q0 ≠ 0`) and the
    links answer the head (`dt·S > 0`), its fixed point is not the Crank–Nicolson solution: the
    node behaved as if it had `dt·S/2` of extra surface area, as the commit message says. -/
theorem old_fixed_ne (A qOld q0 S dt yOld : Rat) (hA : 0 < A) (hS : 0 < dt * S)
    (hq : qOld + q0 ≠ 0) :
    oldSol A qOld q0 S dt yOld ≠ cnSol A qOld q0 S dt yOld := by
  unfold oldSol cnSol
  intro h
  have hS2 := half_pos hS
  have h1 : A + dt * S / 2 ≠ 0 := by grind
  have h2 : A + dt * S / 2 + dt * S / 2 ≠ 0 := by grind
  have hn : (qOld + q0) * dt / 2 ≠ 0 := by
    intro h0
    have : (qOld + q0) * dt = 0 := by grind
    rcases Rat.mul_eq_zero.mp this with h4 | h4
    · exact hq h4
    · rw [h4] at hS; grind
  have e : (qOld + q0) * dt / 2 / (A + dt * S / 2 + dt * S / 2)
      = (qOld + q0) * dt / 2 / (A + dt * S / 2) := by grind
  generalize hx : (qOld + q0) * dt / 2 = x at e hn
  have e2 : x * (A + dt * S / 2) = x * (A + dt * S / 2 + dt * S / 2) := by
    have := congrArg (· * ((A + dt * S / 2 + dt * S / 2) * (A + dt * S / 2))) e
    simp only at this
    grind
  have : x * (dt * S / 2) = 0 := by grind
  rcases Rat.mul_eq_zero.mp this with h4 | h4
  · exact hn h4
  · grind

/-- A worked case: a 1 m² node between links with `S = 2 m²/s`, `dt = 5 s`, net inflow
    0.1 m³/s throughout. Crank–Nicolson rises 1/12 m; the old form settled at 1/22 m, 55% of it;
    explicit Picard's error factor is −5. -/
example : cnSol 1 (1/10) (1/10) 2 5 0 = 1/12 := by decide +kernel
example : oldSol 1 (1/10) (1/10) 2 5 0 = 1/22 := by decide +kernel
example : -( (5:Rat) * 2 / (2 * 1)) = -5 := by decide +kernel

end Swmm6
