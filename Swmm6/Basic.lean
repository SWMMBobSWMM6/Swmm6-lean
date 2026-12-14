/-! Small facts about exact rationals used throughout `Swmm6`. Core Lean only. -/
namespace Swmm6

theorem half_nonneg {x : Rat} (h : 0 ≤ x) : 0 ≤ x / 2 := by
  rw [Rat.div_def]; exact Rat.mul_nonneg h (by decide +kernel)

theorem half_pos {x : Rat} (h : 0 < x) : 0 < x / 2 := by
  rw [Rat.div_def]; exact Rat.mul_pos h (by decide +kernel)

/-- `std::max(a, b)` as the C++ library defines it: `(a < b) ? b : a`. -/
def smax (a b : Rat) : Rat := if a < b then b else a

/-- `std::min(a, b)`: `(b < a) ? b : a`. -/
def smin (a b : Rat) : Rat := if b < a then b else a

theorem smax_ge_left (a b : Rat) : a ≤ smax a b := by unfold smax; split <;> grind
theorem smax_ge_right (a b : Rat) : b ≤ smax a b := by unfold smax; split <;> grind

theorem sq_nonneg' (r : Rat) : 0 ≤ r * r := by
  by_cases h : 0 ≤ r
  · exact Rat.mul_nonneg h h
  · have h' : 0 ≤ -r := by grind
    have := Rat.mul_nonneg h' h'
    grind

theorem sq_pos' (r : Rat) (h : r ≠ 0) : 0 < r * r := by
  by_cases h0 : 0 < r
  · exact Rat.mul_pos h0 h0
  · have h' : 0 < -r := by grind
    have := Rat.mul_pos h' h'
    grind

theorem div_le_one_of_le {n d : Rat} (hd : 0 < d) (h : n ≤ d) : n / d ≤ 1 := by
  rw [Rat.div_def]
  have := Rat.mul_le_mul_of_nonneg_right h (Rat.le_of_lt (Rat.inv_pos.mpr hd))
  rw [Rat.mul_inv_cancel d (by grind)] at this
  exact this

theorem div_nonneg' {n d : Rat} (hn : 0 ≤ n) (hd : 0 < d) : 0 ≤ n / d := by
  rw [Rat.div_def]; exact Rat.mul_nonneg hn (Rat.le_of_lt (Rat.inv_pos.mpr hd))

theorem div_nonpos' {n d : Rat} (hn : n ≤ 0) (hd : 0 < d) : n / d ≤ 0 := by
  rw [Rat.div_def]
  have := Rat.mul_nonneg (show 0 ≤ -n by grind) (Rat.le_of_lt (Rat.inv_pos.mpr hd))
  grind

end Swmm6
