#!/usr/bin/env bash
# House round trip (phase 3): in a COPY of stage/house.blend move the desk (fur.desk, +0.3 m east) and the present spot (spot.treePresent, +0.3 m south, -0.2 m west),
# export over src/stage/house.json, run the browser check (detail_loop/stage_roundtrip_house.cjs), restore, and compare sha256 of every stage/*.blend and src/stage/*.json before and after.
# usage: tools/stage_roundtrip_house.sh PORT   (a dev server for this worktree must run on PORT)
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-5381}"; D="$(mktemp -d)"; BAK="$D/house.json"
sha() { sha256sum stage/*.blend src/stage/*.json; }
sha > "$D/before.txt"
cp src/stage/house.json "$BAK"
trap 'cp "$BAK" src/stage/house.json; echo restored' EXIT
bash tools/stage_run.sh tools/stage_move.py --area house --blend stage/house.blend --moves "fur.desk:0.3:0;spot.treePresent:-0.2:-0.3" --out "$D/house.blend"
bash tools/stage_run.sh tools/stage_export.py --area house --blend "$D/house.blend" --out src/stage/house.json
diff "$BAK" src/stage/house.json | head -12 || true
sleep 3
PORT="$PORT" node detail_loop/stage_roundtrip_house.cjs "$PORT"
cp "$BAK" src/stage/house.json
sha > "$D/after.txt"
if cmp -s "$D/before.txt" "$D/after.txt"; then echo "BYTE-IDENTICAL: every stage/*.blend and src/stage/*.json equals its state before the round trip"; else echo "NOT IDENTICAL"; diff "$D/before.txt" "$D/after.txt"; exit 1; fi
