import Swmm6.Basic
/-!
# The structure laws that come with `NODE_CONTINUITY SEMI_IMPLICIT` (OpenSWMM 6)

Choosing SEMI_IMPLICIT node continuity also switches orifices, weirs and outlets to
"semi-implicit structure laws" (`src/engine/hydraulics/HydStructures.cpp` 80-98, branch
`swmm6_rel`, commit `ec9f139f`):

```cpp
/* HydStructures.cpp 95-98 */
static inline bool siStructureLaws(const SimulationContext& ctx) {
    return ctx.options.routing_model == RoutingModel::DYNWAVE &&
           ctx.options.node_continuity == NodeContinuity::SEMI_IMPLICIT;
}
/* HydStructures.cpp 894-916 (orifice_getInflow equivalent) */
        if (!siStructureLaws(ctx)) {
            if (f < 1.0 && h2 > hcrest) {
                double ratio = (h2 - hcrest) / (h1 - hcrest);
                q *= std::pow(1.0 - std::pow(ratio, 1.5), 0.385);
            }
        } else if (f < 1.0 && h2 > hcrest && !(head_is_difference && !is_side)) {
            const double H1 = h1 - hcrest;
            const double dh_now = h1 - h2;
            const double d = std::min(SI_SMOOTH_HEAD, H1);
            const double ratio = (dh_now >= d) ? (h2 - hcrest) / H1 : (H1 - d) / H1;
            const double F = villemonte(ratio, 1.5);
            ...
            q *= F;
            if (dh_now < d && d > 0.0) {
                dq = q / d;
                q *= dh_now / d;
            }
```

with `SI_SMOOTH_HEAD = 0.05 ft`. EPA 5.2.4's law (the `!siStructureLaws` branch, which SWMM6
keeps for EXPLICIT) is SWMM5 finding 19 for a bottom orifice: its head is already `h1 − h2`,
and Villemonte's factor then counts the tailwater a second time.

`V` stands for Villemonte's factor `(1 − r^1.5)^0.385`, an input here. What is proved:

* `si_bottom_once`, `ex_bottom_twice`: under the semi-implicit laws a submerged bottom orifice
  is corrected once (its weir flow is not multiplied by `V`); under EXPLICIT it is multiplied.
  **Finding 19 is fixed when SEMI_IMPLICIT is chosen**, and only then.
* `si_zero_at_equal_heads`, `si_joins`, `si_ramp_mono`: for the other cases the submerged flow
  runs linearly from zero at equal heads to the full Villemonte value at a head difference of
  `d`, where it meets the formula used above `d`. 5.2.4's law has `V(1) = 0` at equal heads
  too, but approaches it with infinite slope.

Engine (`engine/carry`): the finding 19 deck has 470 reversals of the orifice flow larger
than 1 L/s in 6 h under EXPLICIT, in both engines, and none under SEMI_IMPLICIT. The finding 13
decks (a side orifice and a weir as the level rises through the crown) still have 747 and 628,
against 765 and 642: the crown transition itself is unchanged.
-/
namespace Swmm6

/-- The submergence step of the orifice law under the semi-implicit laws, for flow `q` before the
    factor, upstream head above the crest `H1 = h1 − hcrest`, head difference `dh = h1 − h2`
    (so `h2 − hcrest = H1 − dh`) and smoothing head `d = min(SI_SMOOTH_HEAD, H1)`. -/
def siSubmerged (V : Rat → Rat) (q H1 dh d : Rat) : Rat :=
  let ratio := if dh ≥ d then (H1 - dh) / H1 else (H1 - d) / H1
  let q1 := q * V ratio
  if dh < d ∧ d > 0 then q1 * (dh / d) else q1

/-- The same step for a bottom orifice whose head is already `h1 − h2` (`head_is_difference`). -/
def siBottom (q : Rat) : Rat := q

/-- EPA 5.2.4's step (and SWMM6 EXPLICIT) for a submerged orifice: multiply by `V`. -/
def exSubmerged (V : Rat → Rat) (q H1 dh : Rat) : Rat := q * V ((H1 - dh) / H1)

/-- **SEMI_IMPLICIT corrects a submerged bottom orifice once.** -/
theorem si_bottom_once (q : Rat) : siBottom q = q := rfl

/-- **EXPLICIT corrects it twice**: with any factor below 1 its weir-regime flow is reduced on
    top of using `h1 − h2` as its head. -/
theorem ex_bottom_twice (V : Rat → Rat) (q H1 dh : Rat) (hq : 0 < q)
    (hV : V ((H1 - dh) / H1) < 1) : exSubmerged V q H1 dh < q := by
  unfold exSubmerged
  have := Rat.mul_lt_mul_of_pos_left hV hq
  grind

/-- **No flow at equal heads**, whatever the factor. -/
theorem si_zero_at_equal_heads (V : Rat → Rat) (q H1 d : Rat) (hd : 0 < d) :
    siSubmerged V q H1 0 d = 0 := by
  unfold siSubmerged
  simp only
  rw [if_neg (by grind : ¬ (0:Rat) ≥ d), if_pos (by grind)]
  grind

/-- **The ramp meets the formula used above `d`**: at `dh = d` both give `q·V((H1 − d)/H1)`,
    and just below `d` the ramp is that value times `dh/d`. -/
theorem si_joins (V : Rat → Rat) (q H1 d dh : Rat) (hd : 0 < d) (hdh : dh < d) :
    siSubmerged V q H1 d d = q * V ((H1 - d) / H1) ∧
    siSubmerged V q H1 dh d = q * V ((H1 - d) / H1) * (dh / d) := by
  unfold siSubmerged
  simp only
  constructor
  · rw [if_pos (show d ≥ d from Rat.le_refl), if_neg (show ¬ (d < d ∧ d > 0) by grind)]
  · rw [if_neg (show ¬ dh ≥ d by grind), if_pos (show dh < d ∧ d > 0 from ⟨hdh, hd⟩)]

/-- **Below `d` the flow rises with the head difference** (for a non-negative unsubmerged flow
    and factor). -/
theorem si_ramp_mono (V : Rat → Rat) (q H1 d a b : Rat) (hd : 0 < d)
    (hq : 0 ≤ q * V ((H1 - d) / H1)) (ha : 0 ≤ a) (hab : a ≤ b) (hb : b < d) :
    siSubmerged V q H1 a d ≤ siSubmerged V q H1 b d := by
  rw [(si_joins V q H1 d a hd (by grind)).2, (si_joins V q H1 d b hd hb).2]
  have hi : 0 < d⁻¹ := Rat.inv_pos.mpr hd
  have : a / d ≤ b / d := by
    rw [Rat.div_def, Rat.div_def]
    exact Rat.mul_le_mul_of_nonneg_right hab (Rat.le_of_lt hi)
  have := Rat.mul_le_mul_of_nonneg_left this hq
  grind

end Swmm6
