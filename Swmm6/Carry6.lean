import Swmm6.Basic
/-!
# SWMM5 findings 7, 16, 20, 21, 22 and 24 in OpenSWMM 6

OpenSWMM 6.0.0-alpha.4, branch `swmm6_rel`, commit `ec9f139f`. Each definition below is the
SWMM6 line, transcribed; each theorem says whether the 5.2.4 finding still holds there.

| Finding | SWMM6 source | Status |
|---|---|---|
| 20 negative evaporation | `hydrology/Climate.cpp` 148-153 | carries over (`evap6_negative`) |
| 21 Hargreaves NaN | `hydrology/Climate.cpp` 94-96 | **fixed**: the argument is clamped (`harg6_in_domain`) |
| 22 1 ft³ cut-off | `core/SimulationContext.hpp` 1656-1683 | carries over (`report6_flume`) |
| 24 CLOCKTIME at midnight | `controls/Controls.cpp` 500-506 | carries over (`clock6_before_midnight_never`) |
| 7 step below MINIMUM_STEP | `hydraulics/DynamicWave.cpp` 5127-5218 | first step fixed; later steps carry over (`laterStep6_below`) |
| 16 negative grate capture | `hydraulics/Inlet.cpp` 298-305 | carries over (`grate6_negative`) |
-/
namespace Swmm6

/-! ## Finding 20: a monthly evaporation adjustment can make evaporation negative

```cpp
/* hydrology/Climate.cpp 148-153 */
    // Apply monthly adjustment — legacy setEvap: Evap.rate += Adjust.evap[mon-1]
    ...
    if (state.evap_method != EvapMethod::TIMESERIES && state.evap_method != EvapMethod::PAN)
        state.evap_rate += state.adjust_evap[month];
```
-/

def evap6 (base adj : Rat) : Rat := base + adj

/-- No floor: a 1 mm/day rate with a −3 mm/day adjustment is −2 mm/day. The engine deck
    (`swmm6/engine/carry`) books −0.108 ha-m of evaporation in both engines. -/
theorem evap6_negative : evap6 1 (-3) = -2 := by decide +kernel

theorem evap6_negative_iff (base adj : Rat) : evap6 base adj < 0 ↔ base + adj < 0 := by
  unfold evap6; exact Iff.rfl

/-! ## Finding 21: Hargreaves above the Arctic Circle — fixed

```cpp
/* hydrology/Climate.cpp 94-96 */
    double x = -std::tan(phi) * std::tan(delta);
    x = std::max(-1.0, std::min(1.0, x));
    double omega = std::acos(x);
```
-/

/-- `std::max(-1.0, std::min(1.0, x))`. -/
def clampArg (x : Rat) : Rat := smax (-1) (smin 1 x)

/-- **The argument of `acos` is always in its domain**, for every latitude and declination
    (the `tan` values are inputs). 5.2.4 passed `x ≈ −1.19` at 70° on the June solstice
    straight to `acos` and got NaN; SWMM6 clamps it to −1 (sun up all day). -/
theorem harg6_in_domain (tanPhi tanDel : Rat) :
    -1 ≤ clampArg (-(tanPhi * tanDel)) ∧ clampArg (-(tanPhi * tanDel)) ≤ 1 := by
  unfold clampArg smax smin
  constructor <;> split <;> split <;> grind

theorem harg6_70N : clampArg (-((2747/1000) * (4337/10000))) = -1 := by decide +kernel

/-! ## Finding 22: any imbalance under 1 ft³ reads 0.000%

```cpp
/* core/SimulationContext.hpp 1676-1681 (routing_report_error) */
            if (std::fabs(tin - tout) < 1.0)
                return 0.0;
            if (std::fabs(tin) > 0.0)
                return 1.0 - tout / tin;
```

The same test is in the groundwater block of `plugins/DefaultReportPlugin.cpp` (1358). The
quality blocks use 0.001 of the user's mass unit instead. SWMM6 also keeps an exact ledger,
`routing_error()` (lines 1642-1649), which has no cut-off; the report prints the other one.
-/

def sabs (x : Rat) : Rat := if x < 0 then -x else x

/-- `routing_report_error`, as a fraction. -/
def report6 (tin tout : Rat) : Rat :=
  if sabs (tin - tout) < 1 then 0
  else if sabs tin > 0 then 1 - tout / tin
  else if sabs tout > 0 then tin / tout - 1 else 0

/-- **The lab flume of `engine/massbal` reads 0** in SWMM6 too: 5.297 ft³ in, 4.917 ft³ out
    and stored, a 7.2% imbalance; a hundred times larger, it is reported. -/
theorem report6_flume :
    report6 (5297/1000) (4917/1000) = 0 ∧ 1 - (4917/1000) / (5297/1000) > 7/100 ∧
    report6 (5297/10) (4917/10) ≠ 0 := by
  unfold report6 sabs; decide +kernel

/-- In general: whatever the totals, an imbalance under 1 ft³ is reported as exactly 0, even
    when it is all of the inflow. -/
theorem report6_cutoff (tin tout : Rat) (h : sabs (tin - tout) < 1) : report6 tin tout = 0 := by
  unfold report6; rw [if_pos h]

/-! ## Finding 24: a CLOCKTIME premise at midnight does not wrap

```cpp
/* controls/Controls.cpp 500-506 */
bool ControlEngine::compareTimes(double lhs, CompareOp op, double rhs, double half_step) const {
    if (op == CompareOp::EQ)
        return (lhs >= rhs - half_step && lhs < rhs + half_step);
    ...
```

The same expression as 5.2.4's `compareTimes` (controls.c 1405-1411). Times in seconds here.
-/

def timeEq6 (lhs rhs halfStep : Rat) : Bool :=
  decide (lhs ≥ rhs - halfStep ∧ lhs < rhs + halfStep)

/-- **No clock time from `h/2` to midnight matches `CLOCKTIME = 00:00:00`**: the window
    `[−h/2, h/2)` is not wrapped round the day, so its late half (23:59:5x) is never seen. -/
theorem clock6_before_midnight_never (c h : Rat) (hc : h / 2 ≤ c) :
    timeEq6 c 0 (h / 2) = false := by
  unfold timeEq6
  simp only [decide_eq_false_iff_not]
  grind

/-- With a 7 s step, rule evaluations at 23:59:58 and 00:00:05 both miss midnight. -/
theorem clock6_7s_example :
    timeEq6 86398 0 (7/2) = false ∧ timeEq6 5 0 (7/2) = false := by
  decide +kernel

/-! ## Finding 16: a grate inlet can capture negative flow on steep streets

```cpp
/* hydraulics/Inlet.cpp 298-305 (getGrateInletCapture) */
    if (V > Vo)
        Rf = 1.0 - 0.09 * (V - Vo); // HEC-22 Eq(4-18)
    ...
    return Q * (Rf * Eo + Rs * (1.0 - Eo)); // HEC-22 Eq(4-21)
```

The same lines as 5.2.4's inlet.c 1462: nothing floors `Rf` at 0.
-/

def grateRf (V Vo : Rat) : Rat := if V > Vo then 1 - 9/100 * (V - Vo) else 1

/-- **Frontal efficiency goes negative** once the street velocity exceeds the splash-over
    velocity by more than 100/9 ≈ 11.1 ft/s. -/
theorem grate6_negative (V Vo : Rat) (h : V - Vo > 100/9) : grateRf V Vo < 0 := by
  unfold grateRf; rw [if_pos (by grind)]
  have h1 := Rat.mul_lt_mul_of_pos_left h (by decide +kernel : (0:Rat) < 9/100)
  have h2 : (9/100 : Rat) * (100/9) = 1 := by decide +kernel
  grind

/-! ## Finding 7: a variable step below MINIMUM_STEP

```cpp
/* hydraulics/DynamicWave.cpp 5127-5130 (getRoutingStep, first call) */
    if (variable_step_ <= 0.0) {
        variable_step_ = min_route_step;
        return variable_step_;
    }
/* DynamicWave.cpp 5214-5218 (every later call) */
    const double min_step = min_route_step;
    const bool floored = dt_min < min_step;
    dt_min = std::max(dt_min, min_step);
    // Round to milliseconds for deterministic behavior
    dt_min = std::floor(1000.0 * dt_min) / 1000.0;
```

The first step is no longer rounded (5.2.4 rounded it, finding 7), but every later step that
the minimum raises is rounded down after being raised, as in 5.2.4.
-/

def laterStep6 (dtCfl minStep : Rat) : Rat :=
  ((1000 * smax dtCfl minStep).floor : Rat) / 1000

/-- **A later step can still fall below MINIMUM_STEP**: with MINIMUM_STEP 0.0015 s and a
    Courant step of 0.0012 s, the step taken is 0.001 s. -/
theorem laterStep6_below : laterStep6 (12/10000) (15/10000) = 1/1000 ∧ (1:Rat)/1000 < 15/10000 := by
  unfold laterStep6 smax; decide +kernel

end Swmm6
