#!/bin/sh
# Speed pass 2: old and new code measured one after the other, game by game, so both see the
# same machine. sh tools/speed2-side-by-side.sh <old worktree> [out dir]; run from the repo root.
S=${2:-/tmp/speed2}; mkdir -p $S
OLD=${1:?folder with the old code (a git worktree, npm ci done)}
NEW=$(pwd)
: > $S/bench-old.jsonl; : > $S/bench-new.jsonl
b() { (cd $OLD && npx tsx --expose-gc tools/bench.ts "$@" | tail -1 >> $S/bench-old.jsonl)
      (cd $NEW && npx tsx --expose-gc tools/bench.ts "$@" | tail -1 >> $S/bench-new.jsonl); }
for run in 1 2 3; do
  b --turns 150 --seed 1
  b --turns 150 --seed 1 --pacing 18m --campaign short
  for s in 1 2 3; do b --turns 150 --seed $s --scenario regional_slice; done
done
b --turns 150 --seed 2
b --turns 150 --seed 3
b --turns 150 --seed 1 --pacing 1
b --turns 150 --seed 4 --historical-maps
echo done
