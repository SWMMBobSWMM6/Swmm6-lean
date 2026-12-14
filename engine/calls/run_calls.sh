#!/bin/sh
# Record SEMI_IMPLICIT and Anderson calls from an engine built with semi_log.patch, then
# evaluate the Lean transcriptions on them.  Usage (from swmm6/):
#   sh engine/calls/run_calls.sh <instrumented openswmm> <its lib dir>
set -e
E=$1; L=$2; T=$(mktemp -d)
for cfg in "SLOT SEMI_IMPLICIT YES 0.9 5" "DYNAMIC_SLOT SEMI_IMPLICIT YES 0.9 20" "EXTRAN SEMI_IMPLICIT YES 0.9 5 101" "EXTRAN SEMI_IMPLICIT YES 1.5 5"; do
  n=$(echo $cfg | tr ' ' '_')
  python3 engine/dps/dps_model.py $T/$n.inp $cfg
  SEMI_LOG=1 LD_LIBRARY_PATH=$L $E $T/$n.inp $T/$n.rpt $T/$n.out 2> $T/$n.log > /dev/null
  echo "== $n"; lake env lean --run engine/calls/CheckCalls.lean $T/$n.log
done
