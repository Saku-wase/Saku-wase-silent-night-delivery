#!/usr/bin/env bash
# Writes base64 .json copies of public/models/*.glb (fallback for hosts that only serve text, e.g. the claude.ai artifact).
set -euo pipefail
cd "$(dirname "$0")/.."
for g in public/models/*.glb; do
  python3 -c "import base64,json,sys;json.dump({'glb':base64.b64encode(open(sys.argv[1],'rb').read()).decode()},open(sys.argv[2],'w'))" "$g" "${g%.glb}.json"
done
