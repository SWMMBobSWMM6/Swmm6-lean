import Swmm6.Basic
/-!
# Pumps sharing a wet well (OpenSWMM 6) — SWMM5 finding 6 carries over

OpenSWMM 6.0.0-alpha.4, branch `swmm6_rel`, commit `ec9f139f`. The pump limiter, kept for parity
with 5.2.4's `getModPumpFlow` (the source says so):

```cpp
/* src/engine/hydraulics/HydStructures.cpp 545-586 */
        // Limit pump flow to prevent inlet node from going dry
        // (matching legacy getModPumpFlow in dynwave.c lines 445-486)
        if (q > 0.0) {
            if (nodes.type[un1] == NodeType::STORAGE || nodes.storage_area[un1] > 0.0 ||
                pumps_.curve_type[uk] == 1 /* TYPE1 pump, legacy node_getMaxOutflow */) {
                ...
                if (full_vol > 0.0) {
                    double max_q = nodes.inflow[un1] + nodes.old_volume[un1] / dt;
                    if (q > max_q)
                        q = max_q;
                }
                if (q < 0.0)
                    q = 0.0;
            } else if (ct == 2 || ct == 3 || ct == 4) {
                double net_inflow = nodes.inflow[un1] - nodes.outflow[un1] - q;
                double net_vol = 0.5 * (nodes.old_net_inflow[un1] + net_inflow) * dt;
                double surf = ...;
                double y_new = nodes.old_depth[un1] + net_vol / surf;
                if (y_new <= 0.0)
                    q = std::max(nodes.inflow[un1], 0.0);
            }
        }
```

and the links are computed and scattered one at a time, in link order, so a later pump sees
the earlier pump in `outflow`:

```cpp
/* src/engine/core/SWMMEngine.cpp 5789-5796 (comment), 5872-5883 */
        // PARITY: legacy findLinkFlows (dynwave.c:383-398) processes
        // non-conduit links ONE AT A TIME in link-index order — ...
            if (q >= 0.0) {
                ctx.nodes.outflow[un1] += q;
                ctx.nodes.inflow[un2] += q;
            }
```

What is proved (first Picard iteration, no under-relaxation, setting 1):

* `pumps6_overdraw`, `pumps6_order_matters`: a junction wet well, the numbers of the SWMM5
  counterexample. A wet well that gets 0.10 m³/s with pumps that want 0.08 and 0.05 sends out
  0.18 in one order and 0.15 in the other; both exceed what comes in. The pump that would run
  the well dry returns the node's **whole** inflow, not what is left.
* `storage6_overdraw`: a storage wet well. Each pump is capped at `inflow + oldVolume/dt`
  without counting the others, so `n` pumps can take `n` times what the well holds.
* `firstCome_le`: a cap that also subtracts what is already assigned
  (`inflow − outflow + oldVolume/dt`) keeps any number of pumps, in any order, within the well.
  This is the "first come, first served" fix that was built and tested for 5.2.4.
-/
namespace Swmm6

/-- The node state the limiter reads. -/
structure WetWell where
  inflow : Rat
  outflow : Rat
  oldNet : Rat
  oldDepth : Rat
  surf : Rat
  oldVol : Rat
deriving Repr

/-- The junction branch (curve types 2, 3, 4), HydStructures.cpp 576-586. -/
def limJunction (dt q : Rat) (w : WetWell) : Rat :=
  if q > 0 then
    let net := w.inflow - w.outflow - q
    let nv := (w.oldNet + net) * dt / 2
    let y := w.oldDepth + nv / w.surf
    if y ≤ 0 then smax w.inflow 0 else q
  else q

/-- The storage branch with `full_vol > 0`, HydStructures.cpp 549-568. -/
def limStorage (dt q : Rat) (w : WetWell) : Rat :=
  if q > 0 then
    let maxQ := w.inflow + w.oldVol / dt
    let q1 := if q > maxQ then maxQ else q
    if q1 < 0 then 0 else q1
  else q

/-- Run pumps that share one wet well in list order: each one's flow is limited, then added to
    the well's `outflow` before the next one looks. Returns the flows. -/
def runPumps (lim : Rat → WetWell → Rat) : WetWell → List Rat → List Rat
  | _, [] => []
  | w, q :: qs =>
    let f := lim q w
    f :: runPumps lim { w with outflow := w.outflow + f } qs

def total : List Rat → Rat
  | [] => 0
  | x :: xs => x + total xs

/-- An empty junction wet well fed 0.10 m³/s, surface 1 m², `dt` 5 s. -/
def wellJ : WetWell := ⟨1/10, 0, 0, 0, 1, 0⟩

/-- **Two pumps on a junction pump out more than comes in.** -/
theorem pumps6_overdraw :
    runPumps (limJunction 5) wellJ [8/100, 5/100] = [8/100, 1/10] ∧
    runPumps (limJunction 5) wellJ [5/100, 8/100] = [5/100, 1/10] ∧
    total (runPumps (limJunction 5) wellJ [8/100, 5/100]) = 18/100 ∧
    total (runPumps (limJunction 5) wellJ [5/100, 8/100]) = 15/100 := by
  decide +kernel

/-- **Order matters**: the 0.08 pump gets 0.08 listed first and 0.10 listed second. -/
theorem pumps6_order_matters :
    (runPumps (limJunction 5) wellJ [8/100, 5/100]).head? = some (8/100) ∧
    (runPumps (limJunction 5) wellJ [5/100, 8/100]).getLast? = some (1/10) := by
  decide +kernel

/-- **Storage wet wells: `n` pumps can each take the whole well.** Any number of pumps that each
    want at least `inflow + oldVolume/dt` (with that cap positive) each get exactly the cap, so
    together they take `n` times it. -/
theorem storage6_overdraw (dt : Rat) (w : WetWell) (qs : List Rat)
    (hcap : 0 < w.inflow + w.oldVol / dt)
    (hq : ∀ q ∈ qs, w.inflow + w.oldVol / dt ≤ q) :
    ∀ w' : WetWell, w'.inflow = w.inflow → w'.oldVol = w.oldVol →
      total (runPumps (limStorage dt) w' qs) = qs.length * (w.inflow + w.oldVol / dt) := by
  induction qs with
  | nil => intro w' _ _; simp [runPumps, total]
  | cons q qs ih =>
    intro w' h1 h2
    have hq1 := hq q (by simp)
    have hcap' : limStorage dt q w' = w.inflow + w.oldVol / dt := by
      unfold limStorage
      simp only
      rw [h1, h2]
      rw [if_pos (by grind)]
      by_cases hc : q > w.inflow + w.oldVol / dt
      · rw [if_pos hc, if_neg (by grind)]
      · rw [if_neg hc]
        have : q = w.inflow + w.oldVol / dt := by grind
        rw [if_neg (by grind)]; exact this
    simp only [runPumps, total]
    rw [hcap']
    rw [ih (fun x hx => hq x (by simp [hx])) { w' with outflow := w'.outflow + (w.inflow + w.oldVol / dt) } h1 h2]
    simp only [List.length_cons]
    have : ((qs.length + 1 : Nat) : Rat) = (qs.length : Rat) + 1 := by
      rw [Rat.natCast_add]; rfl
    rw [this]
    grind

/-- A storage wet well holding 6 m³, fed 0.10 m³/s, `dt` 5 s: each of two pumps that want
    2 m³/s is capped at 0.10 + 6/5 = 1.3 m³/s, together 2.6 m³/s. In one step they would take
    13 m³ from a well that has 6.5 m³. -/
example : total (runPumps (limStorage 5) ⟨1/10, 0, 0, 0, 1, 6⟩ [2, 2]) = 13/5 := by decide +kernel

/-- The fix: the cap also subtracts what other links already take from the well. -/
def limFirstCome (dt q : Rat) (w : WetWell) : Rat :=
  let avail := w.inflow - w.outflow + w.oldVol / dt
  if q > avail then smax avail 0 else smax q 0

/-- **First come, first served never overdraws**, for any number of pumps in any order:
    starting from `outflow = o0 ≤ avail`, everything assigned stays within
    `inflow + oldVolume/dt − o0`. -/
theorem firstCome_le (dt : Rat) (qs : List Rat) :
    ∀ w : WetWell, w.outflow ≤ w.inflow + w.oldVol / dt →
      total (runPumps (limFirstCome dt) w qs) ≤ w.inflow + w.oldVol / dt - w.outflow := by
  induction qs with
  | nil => intro w h; simp only [runPumps, total]; grind
  | cons q qs ih =>
    intro w h
    simp only [runPumps, total]
    have hf0 : 0 ≤ limFirstCome dt q w := by
      unfold limFirstCome; simp only
      split
      · exact smax_ge_right _ _
      · exact smax_ge_right _ _
    have hfa : limFirstCome dt q w ≤ w.inflow - w.outflow + w.oldVol / dt := by
      unfold limFirstCome; simp only
      split
      · unfold smax; split <;> grind
      · unfold smax; split <;> grind
    have := ih { w with outflow := w.outflow + limFirstCome dt q w } (by simp only; grind)
    simp only at this
    grind

end Swmm6
