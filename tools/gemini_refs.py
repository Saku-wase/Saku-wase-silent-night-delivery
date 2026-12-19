"""Generate reference images for the 3D models with Gemini (image generation).

Usage (on your own computer):
  pip install google-genai
  export GEMINI_API_KEY=...            # https://aistudio.google.com/apikey
  python tools/gemini_refs.py                      # every item of stages A and C
  python tools/gemini_refs.py --stage A C D opt    # choose stages
  python tools/gemini_refs.py --only toy_camera music_box_monster -n 3
  python tools/gemini_refs.py --list               # show ids and stop
  python tools/gemini_refs.py --print toy_camera   # print the full prompt (to paste into the Gemini app)

Images land in art/refs/<id>/<id>_<n>.png. Existing files are kept (use --force to redo).
Prompts and the shared style live in tools/refs/prompts.json.
"""
import argparse, json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
PROMPTS = os.path.join(HERE, 'refs', 'prompts.json')
DEFAULT_MODEL = os.environ.get('GEMINI_IMAGE_MODEL', 'gemini-2.5-flash-image')


def load():
    with open(PROMPTS, encoding='utf-8') as f:
        return json.load(f)


def full_prompt(data, item):
    return f"{item['prompt']}\n\n{data['views'][item['view']]}\n\n{data['style']}"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--stage', nargs='*', default=['A', 'C'], help='stages to generate: A C D opt (default: A C)')
    ap.add_argument('--only', nargs='*', help='item ids (overrides --stage)')
    ap.add_argument('-n', type=int, default=2, help='images per item (default 2)')
    ap.add_argument('--out', default=os.path.join(HERE, '..', 'art', 'refs'))
    ap.add_argument('--model', default=DEFAULT_MODEL, help=f'Gemini image model (default {DEFAULT_MODEL}; or set GEMINI_IMAGE_MODEL)')
    ap.add_argument('--force', action='store_true', help='overwrite existing images')
    ap.add_argument('--list', action='store_true', help='list ids and stop')
    ap.add_argument('--print', dest='show', nargs='*', help='print the full prompt of these ids and stop')
    a = ap.parse_args()

    data = load()
    items = data['items']
    if a.list:
        for it in items: print(f"{it['stage']:>3}  {it['id']:<20} {it['ja']}")
        return
    if a.show is not None:
        for it in items:
            if it['id'] in a.show: print(f"### {it['id']} ({it['ja']})\n{full_prompt(data, it)}\n")
        return
    pick = [it for it in items if it['id'] in a.only] if a.only else [it for it in items if it['stage'] in a.stage]
    if not pick: sys.exit('nothing selected (see --list)')
    if not os.environ.get('GEMINI_API_KEY') and not os.environ.get('GOOGLE_API_KEY'):
        sys.exit('set GEMINI_API_KEY first (https://aistudio.google.com/apikey)')

    from google import genai
    from google.genai import types
    client = genai.Client()

    def config(aspect):
        try:
            return types.GenerateContentConfig(response_modalities=['IMAGE'], image_config=types.ImageConfig(aspect_ratio=aspect))
        except (AttributeError, TypeError):   # older SDK without ImageConfig
            return types.GenerateContentConfig(response_modalities=['IMAGE'])

    made = 0
    for it in pick:
        d = os.path.join(a.out, it['id']); os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'prompt.txt'), 'w', encoding='utf-8') as f: f.write(full_prompt(data, it))
        for k in range(1, a.n + 1):
            path = os.path.join(d, f"{it['id']}_{k}.png")
            if os.path.exists(path) and not a.force: print('keep', path); continue
            for attempt in range(3):
                try:
                    r = client.models.generate_content(model=a.model, contents=[full_prompt(data, it)], config=config(it.get('aspect', '16:9')))
                    parts = r.candidates[0].content.parts if r.candidates and r.candidates[0].content else []
                    img = next((p.inline_data.data for p in parts if getattr(p, 'inline_data', None) and p.inline_data.data), None)
                    if img is None:
                        txt = ' '.join(p.text for p in parts if getattr(p, 'text', None))
                        raise RuntimeError(f'no image returned {txt[:200]}')
                    with open(path, 'wb') as f: f.write(img)
                    print('saved', path); made += 1
                    break
                except Exception as e:
                    print(f"  {it['id']} #{k} attempt {attempt + 1}: {e}")
                    time.sleep(5 * (attempt + 1))
    print(f'done: {made} new image(s) in {os.path.abspath(a.out)}')


if __name__ == '__main__':
    main()
