import Swmm6
/-!
Runs the Lean `semiNew` and `aaMix` on every call recorded from the engine
(SEMI and AA lines from the build with `calls/semi_log.patch`) and reports the largest
difference from what the engine computed.
  lake env lean --run engine/calls/CheckCalls.lean <log files...>
Each recorded double is printed with %.17g and read back here as an exact decimal, so the
comparison carries a rounding of about 1e-17 relative on each input.
-/
open Swmm6

/-- Exact rational value of a decimal string such as `-1.0337421402079003e-05`. -/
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
  let digits := ip ++ fp
  let n ← digits.toNat?
  let e : Int := ex - fp.length
  let v : Rat := if e ≥ 0 then (n : Rat) * (10 : Rat) ^ e.toNat else (n : Rat) / (10 : Rat) ^ (-e).toNat
  return if neg then -v else v

def rabs (x : Rat) : Rat := if x < 0 then -x else x

def toF (r : Rat) : Float := Float.ofInt r.num / Float.ofNat r.den

def main (args : List String) : IO Unit := do
  let mut nS := 0; let mut nA := 0
  let mut maxS : Rat := 0; let mut maxA : Rat := 0
  let mut badA := 0
  for f in args do
    for line in (← IO.FS.lines f) do
      let w := (line.splitOn " ").filter (· ≠ "")
      match w with
      | "SEMI" :: rest =>
        let v := rest.filterMap parseDec
        if v.length == 11 then
          let floorA := if v[8]! == 1 then v[9]! else -(10 : Rat) ^ 30
          let y := semiNew v[0]! v[1]! v[2]! v[3]! v[4]! v[5]! v[6]! v[7]! floorA
          let d := rabs (y - v[10]!)
          nS := nS + 1
          if d > maxS then maxS := d
      | "AA" :: rest =>
        let v := rest.filterMap parseDec
        if v.length == 5 then
          let y := aaMix (1 / (10 : Rat) ^ 30) v[0]! v[1]! v[2]! v[3]!
          let d := rabs (y - v[4]!)
          nA := nA + 1
          if d > maxA then maxA := d
          if d > 1 / (10 : Rat) ^ 9 then badA := badA + 1
      | _ => pure ()
  IO.println s!"semiNew: {nS} calls, largest |Lean - engine| = {toF (maxS * 10^15)} e-15 ft"
  IO.println s!"aaMix:   {nA} calls, largest |Lean - engine| = {toF (maxA * 10^15)} e-15 ft, calls off by more than 1e-9 ft: {badA}"
