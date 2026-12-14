import Swmm6.SemiImplicit
/-!
# Virtual junctions: the node update (OpenSWMM 6)

A virtual junction is a pass-through node between two identical conduits that carries no
storage of its own. Its head update, `DWSolver::setNodeDepth`, branch `swmm6_rel`, commit
`ec9f139f`:

```cpp
/* src/engine/hydraulics/DynamicWave.cpp 4652-4693 */
    if (t.is_virtual != 0) {
        const double sum = xnode_.sumdqdh[ui];
        const double denom_semi = surf_area + 0.5 * dt * sum;
        const bool semi_implicit =
            (node_continuity == NodeContinuity::SEMI_IMPLICIT) && denom_semi > FUDGE;
        double y_vj;
        if (semi_implicit) {
            y_vj = y_last + (surf_area * (y_old - y_last) + dV) / denom_semi;
            ...
        } else if (surf_area > FUDGE && !is_surcharged) {
            y_vj = y_old + dV / surf_area;
            ...
        } else if (sum > FUDGE) {
            double denomv = sum;
            if (yCrown > 0.0 && y_last < 1.25 * yCrown) {
                const double f = (y_last - yCrown) / yCrown;
                denomv += (xnode_.old_surf_area[ui] / dt - sum) * std::exp(-15.0 * f);
            }
            y_vj = (denomv != 0.0) ? (y_last + dQ / denomv) : y_last;
            if (is_surcharged && y_vj < yCrown)
                y_vj = yCrown - FUDGE;
        } else {
            y_vj = y_last; // dry pair — hold
        }
        commitNodeDepthState(ctx, node_idx, y_vj, dV, dt);
        return;
    }
```

(Under-relaxation, applied in the first two branches for `step > 0`, keeps fixed points:
`relax_fixed_iff`.) What is proved, with `e = exp(−15 f)` an input:

* `vj_semi_is_semi`: the semi-implicit branch is the real-node SEMI_IMPLICIT update with
  `phi = 1` and no floor, so every theorem of `SemiImplicit.lean` applies to it; its fixed point
  is `A·(y − y_old) = dV` (`vj_semi_fixed`).
* `vj_newton_fixed`: the zero-storage branch stops only where the links balance, `dQ = 0`,
  whatever the crown blending; it is a Newton step on that balance.
The dry-pair branch holds the depth whatever `dV` the step brings; that is read, not proved.
-/
namespace Swmm6

/-- The semi-implicit branch. -/
def vjSemi (A dt S yOld yLast dV : Rat) : Rat :=
  yLast + (A * (yOld - yLast) + dV) / (A + dt * S / 2)

theorem vj_semi_is_semi (A dt S yOld yLast dV dQ floorA : Rat)
    (hfl : floorA ≤ A + dt * S / 2) :
    vjSemi A dt S yOld yLast dV = semiNew A 1 dt S yOld yLast dV dQ floorA := by
  unfold vjSemi semiNew
  simp only
  have e1 : A * 1 = A := by grind
  have e2 : A + (1 / 2 + (1 - 1)) * dt * S = A + dt * S / 2 := by grind
  have e3 : 1 * dV + (1 - 1) * dQ * dt = dV := by grind
  rw [e1] at *
  rw [e2, e3]
  unfold smax
  by_cases h : A + dt * S / 2 < floorA
  · exact absurd hfl (by grind)
  · rw [if_neg h]

theorem vj_semi_fixed (A dt S yOld yLast dV : Rat) (hd : A + dt * S / 2 ≠ 0) :
    vjSemi A dt S yOld yLast dV = yLast ↔ A * (yLast - yOld) = dV := by
  unfold vjSemi
  constructor
  · intro h
    have h0 : (A * (yOld - yLast) + dV) / (A + dt * S / 2) = 0 := by grind
    have := congrArg (· * (A + dt * S / 2)) h0
    simp only at this
    grind
  · intro h
    have : A * (yOld - yLast) + dV = 0 := by grind
    rw [this]; grind

/-- The zero-storage branch, with `e = exp(−15 f)` and the crown blending on or off. -/
def vjNewton (S oldA dt e yLast dQ : Rat) (blend : Bool) : Rat :=
  let denomv := if blend then S + (oldA / dt - S) * e else S
  if denomv ≠ 0 then yLast + dQ / denomv else yLast

/-- **The zero-storage update stops only where the links balance** (`dQ = 0`), for any
    non-zero denominator, blended or not. -/
theorem vj_newton_fixed (S oldA dt e yLast dQ : Rat) (blend : Bool)
    (hd : (if blend then S + (oldA / dt - S) * e else S) ≠ 0) :
    vjNewton S oldA dt e yLast dQ blend = yLast ↔ dQ = 0 := by
  unfold vjNewton
  simp only
  rw [if_pos hd]
  generalize (if blend then S + (oldA / dt - S) * e else S) = d at hd
  constructor
  · intro h
    have h0 : dQ / d = 0 := by grind
    have := congrArg (· * d) h0
    simp only at this
    grind
  · intro h; rw [h]; grind

end Swmm6
