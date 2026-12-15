#!/usr/bin/env bash
# Round trip (design 7.6 / areas 4.1): move props in a COPY of the .blend, export over src/stage/<area>.json, run the browser check, then restore the JSON.
# usage: tools/stage_roundtrip_test.sh AREA PORT [shotdir]   (a dev server for this worktree must run on PORT; AREA = market | lane | alley | road | station | decals)
set -euo pipefail
cd "$(dirname "$0")/.."
AREA="${1:-market}"; PORT="${2:-5381}"; SHOTS="${3:-/tmp}"; RT="$(mktemp -d)/rt.blend"; BAK="$(mktemp)"
[ "$AREA" = decals ] && JSON="src/stage/station.json" || JSON="src/stage/$AREA.json"; cp "$JSON" "$BAK"
trap 'cp "$BAK" "$JSON"; echo restored' EXIT
case "$AREA" in
  market) bash tools/stage_run.sh tools/stage_move.py --blend stage/market.blend --name prop.stall.p02 --dy -3 --name2 tut.barrow --dx2 2 --out "$RT"; CJS=detail_loop/stage_roundtrip.cjs ;;
  lane)   bash tools/stage_run.sh tools/stage_move.py --area lane --moves "prop.lbarrel.b08:2.1:2.0;prop.lantern.l3:1:0;npc.stranger:-1.6:0" --out "$RT"; CJS=detail_loop/stage_roundtrip_lane.cjs ;;
  alley)  bash tools/stage_run.sh tools/stage_move.py --area alley --moves "prop.cluster.a02:0:-2;tut.barrel:1:0" --points "path.constable:1:0:-2" --out "$RT"; CJS=detail_loop/stage_roundtrip_alley.cjs ;;
  road)   bash tools/stage_run.sh tools/stage_move.py --area road --moves "prop.trough.r01:2:0;anchor.dray:0:-2" --out "$RT"; CJS=detail_loop/stage_roundtrip_road.cjs ;;
  station) bash tools/stage_run.sh tools/stage_move.py --area station --moves "prop.bench.s01:0:-3;stn.02:1:0" --out "$RT"; CJS=detail_loop/stage_roundtrip_station.cjs ;;
  decals) bash tools/stage_run.sh tools/stage_move.py --area station --moves "dcl.station.sign:3:0;dcl.station.timetable:2:0" --out "$RT"; AREA=station; CJS=detail_loop/stage_roundtrip_decals.cjs ;;
  *) echo "no round trip for $AREA"; exit 2 ;;
esac
bash tools/stage_run.sh tools/stage_export.py --area "$AREA" --blend "$RT" --out "$JSON"
diff "$BAK" "$JSON" | head -20 || true
sleep 3
PORT="$PORT" node "$CJS" "$PORT" "$SHOTS"
