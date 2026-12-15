#!/usr/bin/env bash
# Ground round trip (phase 2): move a pavement, a puddle in a COPY of stage/lane.blend and a paving patch in a COPY of stage/market.blend, export both over their src/stage/*.json,
# run the browser check (detail_loop/stage_roundtrip_ground.cjs), restore, and compare sha256 of every stage/*.blend and src/stage/*.json before and after (byte-identical).
# usage: tools/stage_roundtrip_ground.sh PORT [shotdir] [base_ground.json]   (a dev server for this worktree must run on PORT)
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-5381}"; SHOTS="${2:-/tmp}"; BASEJ="${3:-}"; D="$(mktemp -d)"; BAKL="$D/lane.json"; BAKM="$D/market.json"
sha() { sha256sum stage/*.blend src/stage/*.json; }
sha > "$D/before.txt"
cp src/stage/lane.json "$BAKL"; cp src/stage/market.json "$BAKM"
trap 'cp "$BAKL" src/stage/lane.json; cp "$BAKM" src/stage/market.json; echo restored' EXIT
bash tools/stage_run.sh tools/stage_move.py --area lane --blend stage/lane.blend --moves "gnd.lane.pave1:0:0.3;gnd.lane.pd05:1:0" --out "$D/lane.blend"
bash tools/stage_run.sh tools/stage_move.py --area market --blend stage/market.blend --moves "gnd.market.patch2:2:0" --out "$D/market.blend"
bash tools/stage_run.sh tools/stage_export.py --area lane --blend "$D/lane.blend" --out src/stage/lane.json
bash tools/stage_run.sh tools/stage_export.py --area market --blend "$D/market.blend" --out src/stage/market.json
diff "$BAKL" src/stage/lane.json | head -12 || true
diff "$BAKM" src/stage/market.json | head -6 || true
sleep 3
PORT="$PORT" node detail_loop/stage_roundtrip_ground.cjs "$PORT" "$SHOTS" $BASEJ
cp "$BAKL" src/stage/lane.json; cp "$BAKM" src/stage/market.json
sha > "$D/after.txt"
if cmp -s "$D/before.txt" "$D/after.txt"; then echo "BYTE-IDENTICAL: every stage/*.blend and src/stage/*.json equals its state before the round trip"; else echo "NOT IDENTICAL"; diff "$D/before.txt" "$D/after.txt"; exit 1; fi
