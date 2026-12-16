#!/usr/bin/env bash
# Building round trip (phase 4a): in a COPY of stage/alley.blend a building is moved and one parameter changed, exported over src/stage/alley.json, the browser check
# (detail_loop/stage_roundtrip_struct.cjs) follows, the json is restored, and sha256 of every stage/*.blend and src/stage/*.json is compared before and after.
# usage: tools/stage_roundtrip_struct.sh PORT SCEN BEFORE.json [SHOTDIR]    (a dev server for this worktree on PORT; BEFORE.json from `stage_roundtrip_struct.cjs PORT before FILE`)
#   SCEN 1: bld.alleyN.2.e +1 m east, fac.alleyN.2.e spacing 3.1;   SCEN 2: bld.alleyS.2.e +0.5 m east, fac.alleyS.2.e spacing 3.4
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-5381}"; SCEN="${2:-1}"; BEFORE="${3:?before json}"; SHOTS="${4:-/tmp}"; D="$(mktemp -d)"; BAK="$D/alley.json"
case "$SCEN" in 1) MV="bld.alleyN.2.e:1:0"; PR="fac.alleyN.2.e:spacing=3.1";; 2) MV="bld.alleyS.2.e:0.5:0"; PR="fac.alleyS.2.e:spacing=3.4";; *) echo "SCEN 1|2"; exit 2;; esac
sha() { sha256sum stage/*.blend src/stage/*.json; }
sha > "$D/before.txt"
cp src/stage/alley.json "$BAK"
trap 'cp "$BAK" src/stage/alley.json; echo restored' EXIT
bash tools/stage_run.sh tools/stage_move.py --area alley --blend stage/alley.blend --moves "$MV" --props "$PR" --out "$D/alley.blend"
bash tools/stage_run.sh tools/stage_export.py --area alley --blend "$D/alley.blend" --out src/stage/alley.json
diff "$BAK" src/stage/alley.json | cut -c1-200 | head -12 || true
sleep 3
node detail_loop/stage_roundtrip_struct.cjs "$PORT" after "$BEFORE" "$SCEN" "$SHOTS"
cp "$BAK" src/stage/alley.json
sha > "$D/after.txt"
if cmp -s "$D/before.txt" "$D/after.txt"; then echo "BYTE-IDENTICAL: every stage/*.blend and src/stage/*.json equals its state before the round trip"; else echo "NOT IDENTICAL"; diff "$D/before.txt" "$D/after.txt"; exit 1; fi
