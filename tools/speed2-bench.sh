#!/bin/sh
# Speed pass 2: the headless measurements and per-turn hashes, as one repeatable set.
#   sh tools/speed2-bench.sh <out dir>      (for example docs/speed2/baseline)
# Writes <out dir>/hashes/*.json (per-turn hashes) and <out dir>/bench.jsonl (one line per run).
# Run on a quiet machine. Compare hashes with: npm run compare-hashes -- <a>/hashes <b>/hashes
set -e
OUT=${1:?out dir}
mkdir -p "$OUT/hashes"
: > "$OUT/bench.jsonl"
b() { npx tsx --expose-gc tools/bench.ts "$@" | tail -1 >> "$OUT/bench.jsonl"; }
for run in 1 2 3; do
  H=""; [ $run = 1 ] && H="--hashes $OUT/hashes/world-s1-p2.json"
  b --turns 150 --seed 1 $H
  H=""; [ $run = 1 ] && H="--hashes $OUT/hashes/world-s1-18m.json"
  b --turns 150 --seed 1 --pacing 18m --campaign short $H
  for s in 1 2 3; do
    H=""; [ $run = 1 ] && H="--hashes $OUT/hashes/regional-s$s.json"
    b --turns 150 --seed $s --scenario regional_slice $H
  done
done
b --turns 150 --seed 2 --hashes "$OUT/hashes/world-s2-p2.json"
b --turns 150 --seed 3 --hashes "$OUT/hashes/world-s3-p2.json"
b --turns 150 --seed 1 --pacing 1 --hashes "$OUT/hashes/world-s1-p1.json"
b --turns 150 --seed 4 --historical-maps --hashes "$OUT/hashes/world-s4-maps.json"
echo done
