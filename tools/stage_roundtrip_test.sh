#!/usr/bin/env bash
# Round trip (design 7.6): move a stall ~3 m and the barrow in a COPY of the .blend, export over src/stage/market.json, run the browser check, then restore.
# usage: tools/stage_roundtrip_test.sh PORT [shotdir]   (a dev server for this worktree must run on PORT)
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-5381}"; SHOTS="${2:-/tmp}"; RT="$(mktemp -d)/rt.blend"
bash tools/stage_run.sh tools/stage_move.py --blend stage/market.blend --name prop.stall.p02 --dy -3 --name2 tut.barrow --dx2 2 --out "$RT"
trap 'git checkout -- src/stage/market.json; echo restored' EXIT
bash tools/stage_run.sh tools/stage_export.py --blend "$RT" --out src/stage/market.json
git diff --stat src/stage/market.json
sleep 3
PORT="$PORT" node detail_loop/stage_roundtrip.cjs "$PORT" "$SHOTS"
