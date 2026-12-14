import Swmm6
/-!
Runs the Lean `slotNewton` (Swmm6/SlotFloor.lean) on every S6-10 candidate step recorded
from the engine built with `calls/slot_log.patch` (the candidate plus logging), and reports
the largest difference from the depth the engine computed.
  lake env lean --run engine/calls/CheckSlot.lean <log files...>
SLOTN lines: EXPLICIT step, fields As dt sumdqdh y_old y_last dV y_new.
SLOTS lines: SEMI_IMPLICIT step with the candidate's capacitance, same fields; checked
against `semiNew As 1 dt S y_old y_last dV dQ 0` as well (slotNewton_eq_semiNew).
Each double is printed with %.17g and read back as an exact decimal.
-/
open Swmm6

def parseDec (s : String) : Option Rat := do
  let (neg, s) := if s.startsWith "-" then (true, s.drop 1) else (false, s)
  let (mant, ex) := match s.splitOn "e" with
    | [m] => (m, 0)
    | [m, e] => (m, (e.toInt?).getD 0)
    | _ => (s, 0)
  let (ip, fp) := match mant.splitOn "." with
    | [a] => (a, "")
    | [a, b] => (a, b)
    | _ => (mant, "")
  let n ← (ip ++ fp).toNat?
  let e : Int := ex - fp.length
  let v : Rat := if e ≥ 0 then (n : Rat) * (10 : Rat) ^ e.toNat else (n : Rat) / (10 : Rat) ^ (-e).toNat
  return if neg then -v else v

def rabs (x : Rat) : Rat := if x < 0 then -x else x
def toF (r : Rat) : Float := Float.ofInt r.num / Float.ofNat r.den

def main (args : List String) : IO Unit := do
  let mut nN := 0; let mut nS := 0
  let mut maxN : Rat := 0; let mut maxS : Rat := 0; let mut maxSemi : Rat := 0
  for f in args do
    for line in (← IO.FS.lines f) do
      let w := (line.splitOn " ").filter (· ≠ "")
      match w with
      | tag :: rest =>
        if tag == "SLOTN" || tag == "SLOTS" then
          let v := rest.filterMap parseDec
          if v.length == 7 then
            let (as, dt, S, yo, yl, dV, yn) := (v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, v[5]!, v[6]!)
            let y := slotNewton as (dt * S / 2) yo yl dV
            let d := rabs (y - yn)
            if tag == "SLOTN" then
              nN := nN + 1
              if d > maxN then maxN := d
            else
              nS := nS + 1
              if d > maxS then maxS := d
              let ys := semiNew as 1 dt S yo yl dV 0 0
              let d2 := rabs (ys - yn)
              if d2 > maxSemi then maxSemi := d2
      | _ => pure ()
  let e15 : Rat := (10 : Rat) ^ 15
  IO.println s!"EXPLICIT candidate steps {nN}: largest |slotNewton - engine| = {toF (maxN * e15)}e-15 ft"
  IO.println s!"SEMI_IMPLICIT candidate steps {nS}: largest |slotNewton - engine| = {toF (maxS * e15)}e-15 ft, |semiNew - engine| = {toF (maxSemi * e15)}e-15 ft"
