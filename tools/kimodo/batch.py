#!/usr/bin/env python3
"""Generate every motion in prompts.json with the Kimodo HF Space and save BVH to art/motions/.
  python tools/kimodo/batch.py [--only id ...] [--seed N] [--force]"""
import argparse, json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(D))
ap = argparse.ArgumentParser(); ap.add_argument('--only', nargs='+'); ap.add_argument('--seed', type=int, default=1); ap.add_argument('--force', action='store_true')
a = ap.parse_args(); out = os.path.join(ROOT, 'art', 'motions')
for it in json.load(open(os.path.join(D, 'prompts.json')))['items']:
    if a.only and it['id'] not in a.only: continue
    if os.path.exists(os.path.join(out, it['id'] + '.bvh')) and not a.force: print('skip', it['id']); continue
    for n in range(3):
        r = subprocess.run([sys.executable, os.path.join(D, 'gen.py'), out, it['id'], str(it['frames']), str(it.get('seed', a.seed)), 'BVH', it['prompt']], capture_output=True, text=True, timeout=400)
        print(it['id'], r.stdout.strip().splitlines()[-1:] if r.stdout else r.stderr[-300:])
        if os.path.exists(os.path.join(out, it['id'] + '.bvh')): break
