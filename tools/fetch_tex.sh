#!/usr/bin/env bash
# usage: tools/fetch_tex.sh <polyhaven_slug> [1k|512] [rough]
# Downloads a Poly Haven CC0 texture set into public/tex/<slug>/{diff,nor,rough}.jpg (q80) and credits it.
set -euo pipefail
slug=$1; size=${2:-1k}; want_rough=${3:-}
cd "$(dirname "$0")/.."
out=public/tex/$slug; mkdir -p "$out"
json=$(curl -fsS "https://api.polyhaven.com/files/$slug")
get() { python3 -c "import json,sys;d=json.loads(sys.argv[1]);print(d['$1']['1k']['jpg']['url'])" "$json"; }
fetch() { local key=$1 name=$2; local tmp; tmp=$(mktemp --suffix=.jpg); curl -fsS -o "$tmp" "$(get "$key")"
  if [ "$size" = 512 ]; then convert "$tmp" -resize 512x512 -quality 80 "$out/$name.jpg"; else convert "$tmp" -quality 80 "$out/$name.jpg"; fi; rm -f "$tmp"; }
[ -f "$out/diff.jpg" ] || fetch Diffuse diff
[ -f "$out/nor.jpg" ] || fetch nor_gl nor
if [ -n "$want_rough" ] && [ ! -f "$out/rough.jpg" ]; then fetch Rough rough; fi
grep -q "polyhaven.com/a/$slug" CREDITS.md 2>/dev/null || echo "- Texture \`$slug\` — Poly Haven (CC0), https://polyhaven.com/a/$slug" >> CREDITS.md
du -sh "$out"
