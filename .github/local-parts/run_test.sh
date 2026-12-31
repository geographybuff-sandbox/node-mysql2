#!/bin/bash
# run_test.sh <dir> <label> <cases that have to fail, or none> <command...>
# Runs test-local-address.test.mts and compares the failing cases with the expected ones.
set -u
dir=$1 label=$2 expected=$3; shift 3
log=$(mktemp)
(cd "$dir" && timeout 120 "$@" test/integration/connection/test-local-address.test.mts) > "$log" 2>&1
rc=$?
sed 's/\x1b\[[0-9;]*m//g' "$log" | tee "$log.txt"
# A case starts with an open circle; a cross before its closing line is a failed assertion.
failed=$(awk '/◌ should/{n++; f=0} /✘/{f=1} /● should/{if(f) s=s (s?",":"") n} END{print n+0 ":" (s?s:"none")}' "$log.txt")
want_rc=1; [ "$expected" = none ] && want_rc=0
if [ "$failed" = "3:$expected" ] && [ $rc = $want_rc ]; then v=OK; else v=DIFFERENT; fi
echo "RESULT $label: exit code $rc, cases run:failed = $failed, expected 3:$expected $v"
[ $v = OK ]
