#!/bin/sh
# Speed pass 2: the browser measurements, as one repeatable set (run `npm run build` first).
#   sh tools/speed2-browser.sh <out dir>
# Writes <out dir>/play-3d.txt, play-2d.txt, pan-3d.txt, pan-2d.txt and startup.txt.
set -e
OUT=${1:?out dir}
mkdir -p "$OUT"
npx tsx tools/measure-play.ts --runs 3 --late-turns 100 > "$OUT/play-3d.txt" 2>&1
npx tsx tools/measure-play.ts --runs 3 --late-turns 100 --2d > "$OUT/play-2d.txt" 2>&1
npx tsx tools/measure-pan.ts --60hz > "$OUT/pan-3d.txt" 2>&1
npx tsx tools/measure-pan.ts --60hz --2d > "$OUT/pan-2d.txt" 2>&1
npx tsx tools/measure-startup.ts --runs 5 > "$OUT/startup.txt" 2>&1
echo done
