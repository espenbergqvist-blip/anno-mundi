# Speed pass 2 measurements

- `baseline/`: measured before any change. Its **fingerprints** (`hashes/`) are the reference for "nothing changed"; its **timings** were taken while the Mac ran at about half speed and must not be used.
- `after/`: the final code measured with the same script as `baseline/` (fingerprints identical to the baseline).
- `side-by-side/`: the numbers in the report. The old code (commit 8352e40) and the new code were run one after the other, game by game, under the same conditions (`tools/speed2-side-by-side.sh`; browser: `measure-play`, `measure-pan`, `measure-startup` in each folder).
