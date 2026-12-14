/-
  Lengthening: node surface areas over the lengthened length, conduit volume over the
  input length (EPA SWMM 5.2.4 dwflow.c:136 and :291; OpenSWMM 6 DynamicWave.cpp 2409
  and 3182). Core Lean only, exact rationals.
-/
namespace Swmm6

/-- Sum of a list of rationals. -/
def vsum : List Rat → Rat
  | [] => 0
  | x :: xs => x + vsum xs

theorem vsum_scale (r : Rat) (xs : List Rat) :
    vsum (xs.map (fun b => r * b)) = r * vsum xs := by
  induction xs with
  | nil => simp [vsum]
  | cons x xs ih => simp only [List.map, vsum, ih]; grind

/-- If each step the node holds `r` times what the conduit books (`r = modLength / length`
when surface areas follow the depth alone), the run's unbooked water is `(r - 1)` times
everything booked. -/
theorem lengthened_gap (r : Rat) (booked : List Rat) :
    vsum (booked.map (fun b => r * b)) - vsum booked = (r - 1) * vsum booked := by
  rw [vsum_scale]; grind

/-- Successive differences of a volume history. -/
def vdiffs : List Rat → List Rat
  | v0 :: v1 :: vs => (v1 - v0) :: vdiffs (v1 :: vs)
  | _ => []

/-- What a conduit books telescopes to its last volume minus its first. -/
theorem vdiffs_sum (v0 : Rat) (vs : List Rat) :
    vsum (vdiffs (v0 :: vs)) = (v0 :: vs).getLast (by simp) - v0 := by
  induction vs generalizing v0 with
  | nil => simp [vdiffs, vsum]; grind
  | cons v1 vs ih =>
    simp only [vdiffs, vsum]
    rw [ih v1]
    simp [List.getLast_cons]
    grind

/-- So with depth-only areas, lengthening loses or gains `(r - 1) * (V_end - V_start)`:
nothing over a run that starts and ends at the same volume, and a fixed share of the
change otherwise. -/
theorem lengthened_gap_telescopes (r v0 : Rat) (vs : List Rat) :
    vsum ((vdiffs (v0 :: vs)).map (fun b => r * b)) - vsum (vdiffs (v0 :: vs))
      = (r - 1) * ((v0 :: vs).getLast (by simp) - v0) := by
  rw [lengthened_gap, vdiffs_sum]

/-- A run from a dry pipe back to a dry pipe books nothing net, at any `r`. -/
theorem lengthened_closed_run (r v0 : Rat) (vs : List Rat)
    (h : (v0 :: vs).getLast (by simp) = v0) :
    vsum ((vdiffs (v0 :: vs)).map (fun b => r * b)) - vsum (vdiffs (v0 :: vs)) = 0 := by
  rw [lengthened_gap_telescopes, h]; grind

/-- outletdividers SML2195W11: 226.052 ft lengthened over 58 ft, r > 3.8. -/
example : (226.052 : Rat) / 58 > 19 / 5 := by decide +kernel

end Swmm6
