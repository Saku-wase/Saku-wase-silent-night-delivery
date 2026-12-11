#!/usr/bin/env bash
# Run a stage script with bpy. $BLENDER (a blender binary) wins; otherwise the pinned bpy venv from stage_env.sh.
# usage: tools/stage_run.sh tools/stage_export.py [args...]
set -euo pipefail
cd "$(dirname "$0")/.."
S="$1"; shift
if [ -n "${BLENDER:-}" ]; then
  exec "$BLENDER" -b --factory-startup --python "$S" -- "$@"
fi
read -r VER PYV < tools/stage_bpy_version
ENV="${SND_BPY_ENV:-$HOME/.cache/snd-bpy-$VER}"
[ -x "$ENV/bin/python" ] || bash tools/stage_env.sh >/dev/null
exec "$ENV/bin/python" "$S" -- "$@"
