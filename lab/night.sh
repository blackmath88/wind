#!/bin/sh
# Long solver runs, one after another, 4 threads. A step is skipped when its result exists, so the queue can be resumed.
cd "$(dirname "$0")/.." || exit 1; P=.venv/bin/python
[ -x lab/lbm ] || ${CC:-cc} -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp lab/lbm.c -lm -o lab/lbm || exit 1
r() { out=$1; shift; [ -s "$out" ] || nice -n 5 "$@" || echo "FAILED $*"; }
c() { r "results/aij-C-${1%%.*}-$2-$3-10.json" $P lab/bench_aij.py C 10 $1 $2 $([ $3 = m ] && echo -1 || echo 1); }
t() { r "results/turntable/$1-$(printf %03d $2)-$3.json" $P lab/turntable.py $1 $2 $3; }
c 0 1D p; t rhein 221 4; t rhein 41 4; t sperr 221 2
c 22.5 1D m; c 45 1D m
for d in 41 341 161 251 71 311 131 11 101 191 281; do t sperr $d 2; done
c 22.5 1D p
t rhein 221 2.5; t rhein 41 2.5
r results/aij-A-8.json $P lab/bench_aij.py A 8
c 0 2D p; c 22.5 2D m; c 45 2D m
for d in 0 30 60 90 120 150 180 210 240 270 300 330 15 45 75 105 135 165 195 225 255 285 315 345; do t rhein $d 4; done
c 0 0D p; c 22.5 0D m; c 45 0D m
r results/aij-A-12.json $P lab/bench_aij.py A 12
echo QUEUE DONE
