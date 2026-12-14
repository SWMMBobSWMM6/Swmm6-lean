#!/bin/sh
# Record every S6-10 candidate step from an engine built with calls/slot_log.patch (the
# candidate plus logging) and evaluate the Lean slotNewton / semiNew on them.
# Usage (from swmm6/): sh engine/calls/run_slot_calls.sh <engine> <its lib dir> <corpus dir> [deck ...]
# Default decks: Small_Pump_FM, pump_exam, OWA test1, the Hazen-Williams comparison.
# A log over a million lines (pump_exam: 67 million) is checked on every 500th step.
set -e
E=$1; L=$2; C=$3; shift 3
[ $# -gt 0 ] || set -- "EPA/Small_Pump_FM.inp" "Hydraulics/pump_exam.inp" "OWA_ROUTING/test1.inp" "Simon_EPA/Session67_EPANET_SWMM Hazen Williams comparison.inp"
T=$(mktemp -d)
for d in "$@"; do
  for co in EXPLICIT SEMI_IMPLICIT; do
    n=$(basename "$d" .inp | tr ' ' '_')_$co
    python3 -c '
import re, sys
s = open(sys.argv[1], errors="replace").read()
s = re.sub(r"(?mi)^\s*(SURCHARGE_METHOD|NODE_CONTINUITY)\s.*$", "", s)
s = s.replace("[OPTIONS]", "[OPTIONS]\nSURCHARGE_METHOD SLOT\nNODE_CONTINUITY " + sys.argv[3], 1)
open(sys.argv[2], "w").write(s)' "$C/$d" "$T/$n.inp" "$co"
    (cd "$C/$(dirname "$d")" && SLOT_LOG=1 LD_LIBRARY_PATH=$L $E "$T/$n.inp" "$T/$n.rpt" "$T/$n.out" 2> "$T/$n.log" > /dev/null)
    if [ $(wc -l < "$T/$n.log") -gt 1000000 ]; then awk 'NR%500==0' "$T/$n.log" > "$T/$n.chk"; else cp "$T/$n.log" "$T/$n.chk"; fi
    echo "== $n"; lake env lean --run engine/calls/CheckSlot.lean "$T/$n.chk"
  done
done
