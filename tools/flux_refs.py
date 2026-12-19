#!/usr/bin/env python3
"""Make model reference images with FLUX.1 [schnell] (Hugging Face Space).

FLUX is weak at multi-view sheets, so each item gets one image per view
(prop: front / side / three-quarter, character: front / side / back,
creature: front / side / three-quarter), all with the same seed.

Uses tools/refs/prompts.json (shared with gemini_refs.py).
Output: art/refs/<id>/<id>_<view>.png and prompt.txt

  python tools/flux_refs.py                 # stages A and C
  python tools/flux_refs.py --stage D opt
  python tools/flux_refs.py --only toy_camera --force
  python tools/flux_refs.py --sheet         # also try a one-image sheet

Needs HF auth for the Space (in cloud sessions the proxy adds it;
elsewhere set HF_TOKEN).
"""
import argparse, io, json, os, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPACE = "https://black-forest-labs-flux-1-schnell.hf.space"
VIEWS = {
    "prop": ["front", "side", "three-quarter"],
    "character": ["front", "side", "back"],
    "creature": ["front", "side", "three-quarter"],
}
VIEW_TEXT = {
    "front": "Straight-on front view, orthographic, centred, whole object visible.",
    "side": "Exact side profile view (90 degrees), orthographic, centred, whole object visible.",
    "back": "Straight-on back view, orthographic, centred, whole body visible.",
    "three-quarter": "Three-quarter view from slightly above, centred, whole object visible.",
}
POSE = {"character": "Full body, standing in a relaxed A-pose, arms slightly away from the body, neutral expression, feet visible."}


def req(url, data=None, timeout=60):
    h = {"Content-Type": "application/json"}
    tok = os.environ.get("HF_TOKEN")
    if tok:
        h["Authorization"] = "Bearer " + tok
    r = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None, headers=h)
    return urllib.request.urlopen(r, timeout=timeout)


def flux(prompt, seed, w, h, steps=4):
    with req(f"{SPACE}/gradio_api/call/infer", {"data": [prompt, seed, False, w, h, steps]}) as r:
        eid = json.load(r)["event_id"]
    ev = None
    with req(f"{SPACE}/gradio_api/call/infer/{eid}", timeout=300) as r:
        for raw in r:
            line = raw.decode().strip()
            if line.startswith("event:"):
                ev = line[6:].strip()
            elif line.startswith("data:") and ev in ("complete", "error"):
                payload = line[5:].strip()
                if ev == "error":
                    raise RuntimeError("space error: " + payload[:300])
                url = json.loads(payload)[0]["url"]
                with req(url, timeout=120) as f:
                    return f.read()
    raise RuntimeError("no result")


def save_png(blob, path):
    try:
        from PIL import Image
        Image.open(io.BytesIO(blob)).save(path)
    except ImportError:
        path = path[:-4] + ".webp"
        open(path, "wb").write(blob)
    return path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", nargs="+", default=["A", "C"])
    ap.add_argument("--only", nargs="+")
    ap.add_argument("--out", default=os.path.join(ROOT, "art", "refs"))
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--sheet", action="store_true", help="also make a one-image multi-view sheet")
    ap.add_argument("--steps", type=int, default=4)
    a = ap.parse_args()
    data = json.load(open(os.path.join(ROOT, "tools", "refs", "prompts.json")))
    items = [i for i in data["items"] if (i["id"] in a.only if a.only else i["stage"] in a.stage)]
    for it in items:
        d = os.path.join(a.out, it["id"])
        os.makedirs(d, exist_ok=True)
        seed = sum(map(ord, it["id"])) * 7919 % 2147483647
        jobs = [(v, f"{it['prompt']} {POSE.get(it['view'], '')} {VIEW_TEXT[v]} {data['style']}",
                 (768, 1344) if it["view"] == "character" else (1024, 1024)) for v in VIEWS[it["view"]]]
        if a.sheet:
            jobs.append(("sheet", f"{it['prompt']}\n{data['views'][it['view']]}\n{data['style']}", (1344, 768)))
        log = []
        for v, p, (w, h) in jobs:
            path = os.path.join(d, f"{it['id']}_{v}.png")
            log.append(f"[{v}] seed={seed} {w}x{h}\n{p}\n")
            if os.path.exists(path) and not a.force:
                print("skip", path); continue
            for n in range(3):
                try:
                    t = time.time()
                    out = save_png(flux(p, seed, w, h, a.steps), path)
                    print(f"ok {out} ({time.time()-t:.0f}s)"); break
                except Exception as e:
                    print(f"retry {it['id']}_{v}: {e}", file=sys.stderr); time.sleep(5 * (n + 1))
        open(os.path.join(d, "prompt.txt"), "w").write("\n".join(log))


if __name__ == "__main__":
    main()
