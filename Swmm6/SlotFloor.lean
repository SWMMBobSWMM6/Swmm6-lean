import Swmm6.Basic
import Swmm6.SemiImplicit
/-!
# S6-10  Under SLOT the surface-area floor raises a junction for water nobody books

Under `SURCHARGE_METHOD SLOT` (EPA 5.2.4 and OpenSWMM 6, EXPLICIT node
continuity) a surcharged junction never takes the dQ/dH branch. Its depth is
moved by the free-surface rule

    dynwave.c 669-670      surfArea = Xnode[i].newSurfArea;
                           surfArea = MAX(surfArea, MinSurfArea);
    dynwave.c 697-698      dy = dV / surfArea;
                           yNew = yOld + dy;

(OpenSWMM 6: DynamicWave.cpp 4430 `surf_area = std::max(surf_area,
min_surf_area_);` and 4817 `double dy = dV / surf_area;`).

Above the crown the only storage that grows with depth is the slot itself:
`newSurfArea` is the half-length slot width sum `As`. The junction's own
volume is flat there (5.2.4: `fullVolume` of a junction is 0, node.c 251/376;
OpenSWMM 6: clamped at `full_volume`, Node.cpp 134-135). So the ledger books
`As * dy` while the depth was raised as if the node held `max(As, Amin) * dy`.
When the floor binds (`As < Amin`) the junction behaves as a standpipe of area
`Amin` whose water the ledger never reports (SWMMEngine.cpp reportedNodeVolume:
a plain junction reports 0). On a force main the standpipes fill to the
outfall's head and stay full, so that water never reaches the outfall.

All quantities are per node per step; `dV` is the net inflow volume.
-/
namespace Swmm6

/-- Depth change of a surcharged junction under SLOT (explicit). -/
def slotDy (As Amin dV : Rat) : Rat := dV / smax As Amin

/-- Volume the continuity ledger books for that depth change: only the slot grows. -/
def slotBooked (As Amin dV : Rat) : Rat := As * slotDy As Amin dV

/-- Water that raised the node but is booked nowhere. -/
def slotUnbooked (As Amin dV : Rat) : Rat := dV - slotBooked As Amin dV

/-- When the floor binds, the unbooked volume is exactly `(Amin - As) * dy`. -/
theorem slot_floor_unbooked {As Amin dV : Rat} (h : As < Amin) (hA : 0 < As) :
    slotUnbooked As Amin dV = (Amin - As) * slotDy As Amin dV := by
  have hm : smax As Amin = Amin := by unfold smax; simp [h]
  have hne : Amin ≠ 0 := by grind
  have key : Amin * (dV / Amin) = dV := by
    rw [Rat.div_def, Rat.mul_comm dV, ← Rat.mul_assoc, Rat.mul_inv_cancel Amin hne, Rat.one_mul]
  unfold slotUnbooked slotBooked slotDy
  rw [hm]
  grind

/-- When the floor does not bind, every unit of inflow is booked. -/
theorem slot_no_floor_all_booked {As Amin dV : Rat} (h : Amin ≤ As) (hA : 0 < As) :
    slotUnbooked As Amin dV = 0 := by
  have hm : smax As Amin = As := by unfold smax; split <;> grind
  have hne : As ≠ 0 := by grind
  unfold slotUnbooked slotBooked slotDy
  rw [hm, Rat.div_def, Rat.mul_comm dV, ← Rat.mul_assoc, Rat.mul_inv_cancel As hne,
      Rat.one_mul]
  grind

/-- Any inflow to a surcharged node leaves some water unbooked when the floor binds. -/
theorem slot_floor_unbooked_pos {As Amin dV : Rat} (h : As < Amin) (hA : 0 < As) (hV : 0 < dV) :
    0 < slotUnbooked As Amin dV := by
  rw [slot_floor_unbooked h hA]
  unfold slotDy
  have hm : smax As Amin = Amin := by unfold smax; simp [h]
  rw [hm]
  have hd : 0 < dV / Amin := by
    rw [Rat.div_def]; exact Rat.mul_pos hV (Rat.inv_pos.mpr (by grind))
  exact Rat.mul_pos (by grind) hd

/-- Small_Pump_FM, Junction1 (US units): two 4-inch force mains' half slots,
`As = 0.01 * (1/3) * 656.168 / 2` ft² ≈ 1.094, against MIN_SURFAREA 12.557 ft².
Of 1 ft³ entering the surcharged node more than 0.91 ft³ is never booked. -/
example : (91 : Rat) / 100 < slotUnbooked ((1 : Rat) / 100 * (1 / 3) * (656168 / 1000) / 2)
    (12557 / 1000) 1 := by decide +kernel

/-- Lowering the floor below the slot area (the engine-confirmed cure,
MIN_SURFAREA 1.0 on the same deck) books everything. -/
example : slotUnbooked ((1 : Rat) / 100 * (1 / 3) * (656168 / 1000) / 2) 1 1 = 0 := by
  decide +kernel

end Swmm6

namespace Swmm6

/-!
## The Newton candidate (engine/slots/slot_newton.patch)

For a plain junction sealed above its crown for the whole step, the candidate
replaces `y_old + dV / max(As, Amin)` with a Newton step on
`R(y) = As * (y - y_old) - dV(y)`, slope `As + J` where `J = 0.5 * dt * sumdqdh`:

    y_new = y_last + (dV - As * (y_last - y_old)) / (As + J)
-/

/-- The candidate update. -/
def slotNewton (As J yOld yLast dV : Rat) : Rat :=
  yLast + (dV - As * (yLast - yOld)) / (As + J)

/-- Its fixed point books exactly the water that moved the node: no floor appears. -/
theorem slotNewton_fixed_iff {As J yOld yLast dV : Rat} (h : 0 < As + J) :
    slotNewton As J yOld yLast dV = yLast ↔ As * (yLast - yOld) = dV := by
  unfold slotNewton
  have hne : As + J ≠ 0 := by grind
  have key : ∀ x : Rat, (As + J) * (x / (As + J)) = x := by
    intro x
    rw [Rat.div_def, Rat.mul_comm x, ← Rat.mul_assoc, Rat.mul_inv_cancel _ hne, Rat.one_mul]
  have k := key (dV - As * (yLast - yOld))
  constructor
  · intro hf
    have h0 : (dV - As * (yLast - yOld)) / (As + J) = 0 := by grind
    rw [h0] at k
    grind
  · intro hb
    have : dV - As * (yLast - yOld) = 0 := by grind
    rw [this, Rat.div_def, Rat.zero_mul]
    grind

/-- When the step's net inflow is linear in head with slope `-J`
(`dV(y) = dV(yLast) - J * (y - yLast)`), one candidate step lands where the
books balance exactly. -/
theorem slotNewton_one_step {As J yOld yLast dV : Rat} (h : 0 < As + J) :
    let y := slotNewton As J yOld yLast dV
    As * (y - yOld) = dV - J * (y - yLast) := by
  intro y
  have hne : As + J ≠ 0 := by grind
  have key : (As + J) * ((dV - As * (yLast - yOld)) / (As + J)) = dV - As * (yLast - yOld) := by
    rw [Rat.div_def, Rat.mul_comm (dV - _), ← Rat.mul_assoc, Rat.mul_inv_cancel _ hne,
      Rat.one_mul]
  show As * (slotNewton As J yOld yLast dV - yOld) =
    dV - J * (slotNewton As J yOld yLast dV - yLast)
  unfold slotNewton
  grind

/-- The step is bounded as the slot vanishes: with `As = 0` the move is `dV / J`,
EXTRAN's dQ/dH branch with the 0.5 trapezoid weight. -/
theorem slotNewton_no_slot (J yOld yLast dV : Rat) :
    slotNewton 0 J yOld yLast dV = yLast + dV / J := by
  unfold slotNewton
  have h1 : dV - 0 * (yLast - yOld) = dV := by grind
  have h2 : (0 : Rat) + J = J := by grind
  rw [h1, h2]

/-- The floored explicit update's fixed point instead books `As / Amin` of the
water when the floor binds (here: Small_Pump_FM Junction1, under 9%). -/
example : slotBooked ((1 : Rat) / 100 * (1 / 3) * (656168 / 1000) / 2) (12557 / 1000) 1
    < 9 / 100 := by decide +kernel

end Swmm6

namespace Swmm6

/-!
## SEMI_IMPLICIT under SLOT: the held volume counts the slot twice

OpenSWMM 6, NODE_CONTINUITY SEMI_IMPLICIT, stock: the node's capacitance is the
floored area `max(As, Amin)` (DynamicWave.cpp 4430, 4757), so at convergence the
node rises `dy = dV / max(As, Amin)`. `commitNodeDepthState` books the whole
step's net inflow above the crown as held water at the junction
(`held = old_held + old_volume + dV - volume`, volume 0 for a plain junction,
DynamicWave.cpp 5037-5085), while the conduits' volumes, read from the new
depth, book the slot's `As * dy` as well.
-/

/-- Water booked for one converged SEMI_IMPLICIT step above the crown (stock). -/
def semiBooked (As Amin dV : Rat) : Rat := dV + As * slotDy As Amin dV

/-- The stock books more than came in, by exactly the slot's share:
the continuity error is negative (water made). -/
theorem semi_double_count {As Amin dV : Rat} :
    semiBooked As Amin dV - dV = As * slotDy As Amin dV := by
  unfold semiBooked; grind

theorem semi_double_count_pos {As Amin dV : Rat} (hA : 0 < As) (hm : 0 < Amin) (hV : 0 < dV) :
    dV < semiBooked As Amin dV := by
  unfold semiBooked slotDy
  have hs : 0 < smax As Amin := by have := smax_ge_right As Amin; grind
  have : 0 < dV / smax As Amin := by
    rw [Rat.div_def]; exact Rat.mul_pos hV (Rat.inv_pos.mpr hs)
  have := Rat.mul_pos hA this
  grind

/-- With the candidate (capacitance `As`, no held water), a converged step books
`As * (dV / As) = dV`: nothing made, nothing lost. -/
theorem semi_candidate_exact {As dV : Rat} (hA : 0 < As) : As * (dV / As) = dV := by
  rw [Rat.div_def, Rat.mul_comm dV, ← Rat.mul_assoc, Rat.mul_inv_cancel As (by grind), Rat.one_mul]

end Swmm6

namespace Swmm6

/-- One step for both solutions: the EXPLICIT candidate is the SEMI_IMPLICIT update
(`semiNew`, DynamicWave.cpp 4757-4776) with capacitance `As`, `phi = 1`, `S = sumdqdh`
and no floor on the denominator. So the candidate puts both node-continuity solutions
on the same equation for a sealed junction. -/
theorem slotNewton_eq_semiNew (As dt S yOld yLast dV dQ : Rat) (h : 0 ≤ As + dt * S / 2) :
    slotNewton As (dt * S / 2) yOld yLast dV = semiNew As 1 dt S yOld yLast dV dQ 0 := by
  unfold slotNewton semiNew
  have h1 : As * 1 = As := by grind
  have h2 : (1 : Rat) * dV + (1 - 1) * dQ * dt = dV := by grind
  have h3 : As + (1 / 2 + (1 - 1)) * dt * S = As + dt * S / 2 := by grind
  have h4 : smax (As + dt * S / 2) 0 = As + dt * S / 2 := by unfold smax; split <;> grind
  simp only [h1, h2]
  rw [h3, h4]
  have h5 : dV - As * (yLast - yOld) = As * (yOld - yLast) + dV := by grind
  rw [h5]

end Swmm6

namespace Swmm6

/-!
## S6-11  A hot start under SLOT opens without the slot water

During routing a SLOT conduit books `aMid * L` with `aMid = aFull + (yMid - yFull) * w`
above the crown (dwflow.c 284-289: "Slot can have aMid > aFull"), but stores its depth
as `MIN(yMid, yFull)`. A hot start rebuilds the volume from that depth
(flowrout.c 495-502; SWMMEngine.cpp 1913), so it books `aFull * L`.
-/

/-- 5.2.4's slot area above the crown (dwflow.c getArea). -/
def slotAreaLin (aFull yFull w y : Rat) : Rat := aFull + (y - yFull) * w

/-- The volume the run closes with, less the volume the restart opens with,
is the slot water: `(yMid - yFull) * w * L`, positive whenever the conduit is surcharged. -/
theorem hotstart_drops_slot {aFull yFull w yMid L : Rat} :
    slotAreaLin aFull yFull w yMid * L - slotAreaLin aFull yFull w yFull * L =
      (yMid - yFull) * w * L := by
  unfold slotAreaLin; grind

theorem hotstart_drops_slot_pos {aFull yFull w yMid L : Rat}
    (hy : yFull < yMid) (hw : 0 < w) (hL : 0 < L) :
    slotAreaLin aFull yFull w yFull * L < slotAreaLin aFull yFull w yMid * L := by
  have h := hotstart_drops_slot (aFull := aFull) (yFull := yFull) (w := w) (yMid := yMid) (L := L)
  have : 0 < (yMid - yFull) * w * L := Rat.mul_pos (Rat.mul_pos (by grind) hw) hL
  grind

end Swmm6
