#!/bin/sh
# The whole set of landscape pictures of one build, always under the same conditions and in the same
# order (still clock, high graphics, 1.5 picture points per screen point, all towns shown), so that
# two builds can be compared picture by picture:
#   sh tools/landscape-set.sh <build folder> <output folder> [port]
# About six minutes on a busy MacBook Air. The movement sheets are taken by tools/landscape-moves.ts.
# (Towns keep their plain or full form for a while when the camera moves, so a picture taken out of
# this order can show a town in its other form. Land, water and clouds are the same to the last dot.)
set -e
cd "$(dirname "$0")/.."
dist=$1 out=$2 port=${3:-4431}
shots() {
  npx tsx tools/landscape-shots.ts --dist "$dist" --port "$port" --graphics high --sharp 1.5 \
    --still 100 --jpeg 82 --out "$@"
}
shots "$out" --pages 2 --bare --no-names --all-towns --set grid,winter,region,clouds
shots "$out" --pages 2 --bare --no-names --all-towns --no-clouds --set cover
shots "$out" --pages 2 --realm byzantium --set readable
shots "$out/colourblind" --realm byzantium --colour-blind --only read_realms_110,read_relations_110
