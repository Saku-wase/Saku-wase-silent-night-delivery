#!/usr/bin/env bash
# Idempotent: create a uv venv with the pinned bpy (matches the user's Blender 4.5 LTS) and print its version.
set -euo pipefail
cd "$(dirname "$0")/.."
read -r VER PYV < tools/stage_bpy_version
ENV="${SND_BPY_ENV:-$HOME/.cache/snd-bpy-$VER}"
if [ ! -x "$ENV/bin/python" ]; then
  uv venv --python "$PYV" "$ENV"
  uv pip install --python "$ENV/bin/python" "bpy==$VER"
fi
"$ENV/bin/python" -c "import bpy; print('bpy', bpy.app.version_string)"
