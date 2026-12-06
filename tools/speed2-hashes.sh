#!/bin/sh
# Speed pass 2: replays the 9 recorded games and compares their per-turn hashes with the baseline.
#   sh tools/speed2-hashes.sh [out dir]    (default: a fresh folder under the system's temp dir)
# Exit code 0 when every run is identical turn by turn, 1 otherwise.
set -e
OUT=${1:-$(mktemp -d)}
mkdir -p "$OUT"
h() { npx tsx tools/bench.ts "$@" > /dev/null; }
h --turns 150 --seed 1 --hashes "$OUT/world-s1-p2.json" &
h --turns 150 --seed 1 --pacing 18m --campaign short --hashes "$OUT/world-s1-18m.json" &
h --turns 150 --seed 2 --hashes "$OUT/world-s2-p2.json" &
wait
h --turns 150 --seed 3 --hashes "$OUT/world-s3-p2.json" &
h --turns 150 --seed 1 --pacing 1 --hashes "$OUT/world-s1-p1.json" &
h --turns 150 --seed 4 --historical-maps --hashes "$OUT/world-s4-maps.json" &
wait
for s in 1 2 3; do h --turns 150 --seed $s --scenario regional_slice --hashes "$OUT/regional-s$s.json" & done
wait
npx tsx tools/compare-hashes.ts docs/speed2/baseline/hashes "$OUT"
