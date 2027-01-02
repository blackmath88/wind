#!/bin/sh
# Every quick check, no network, about a minute. Long solver runs: lab/night.sh. Browser: lab/browser.mjs
cd "$(dirname "$0")/.." || exit 1; P=${PYTHON:-.venv/bin/python}; T=$(mktemp -d); bad=0
[ -x lab/lbm ] || ${CC:-cc} -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp lab/lbm.c -lm -o lab/lbm || exit 1
run() { n=$1; shift; ("$@" > "$T/$n" 2>&1; echo $? > "$T/$n.code") & }
run baseline01 node test.mjs; run tests03 node --test test03.mjs; run scorer $P lab/test_score.py; wait
run sweep node lab/sweep.mjs; wait; run cavity $P lab/bench_cavity.py 32; run tunnel $P lab/geometry_vs_tunnel.py; run agreement node lab/agreement.mjs; wait
for n in baseline01 tests03 scorer sweep cavity tunnel agreement; do c=$(cat "$T/$n.code"); [ "$c" = 0 ] && echo "ok  $n" || { echo "BAD $n"; tail -20 "$T/$n"; bad=1; }; done
rm -r "$T"; exit $bad
