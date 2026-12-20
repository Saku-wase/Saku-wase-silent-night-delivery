import asyncio, sys, json, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from viser_client import V
# usage: gen.py out_dir name frames seed fmt "prompt"
out, name, frames, seed, fmt, text = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6]
async def main():
    v=V(); await v.connect(); await asyncio.sleep(6)
    await v.click('Start Demo'); await asyncio.sleep(4)
    for i in range(20):
        await asyncio.sleep(3)
        if any(g.get('label')=='Generate' for g in v.gui.values()) and v.timeline: break
    tl=[m for m in v.timeline if m.get('type')=='TimelineMessage'][-1]
    pid=tl['prompts'][0]['uuid']
    await v.send({'type':'TimelinePromptUpdateMessage','prompt_id':pid,'new_text':text})
    await v.send({'type':'TimelinePromptResizeMessage','prompt_id':pid,'new_start_frame':0,'new_end_frame':frames-1})
    await v.set('Seed', float(seed), 'GuiNumberMessage'); await asyncio.sleep(1)
    t=time.time(); await v.click('Generate')
    # wait until the Generate button is re-enabled / a notification arrives
    await asyncio.sleep(5)
    for i in range(60):
        await asyncio.sleep(2)
        g=v.gui[v.find('Generate','GuiButtonMessage')]
        if not g.get('disabled'): break
    print(f'generated in {time.time()-t:.0f}s')
    await v.set('Format', fmt, 'GuiDropdownMessage'); await v.set('Name', name, 'GuiTextMessage'); await asyncio.sleep(1)
    v.trace=True; await v.click('Download')
    for i in range(90):
        await asyncio.sleep(1)
        if v.done_files or v.js: break
    os.makedirs(out, exist_ok=True)
    import re, base64
    for j in v.js:
        fn=re.search(r'const filename = "([^"]+)"', j); b=re.search(r'const b64 = "([^"]+)"', j)
        if fn and b:
            p=os.path.join(out, fn.group(1)); open(p,'wb').write(base64.b64decode(b.group(1))); print('saved', p, os.path.getsize(p))
    for fn,data in v.done_files:
        p=os.path.join(out, fn); open(p,'wb').write(data); print('saved',p,len(data))
    if not v.done_files and not v.js: print('no file', [x for x in v.log if x[0]!='note'][-30:], 'task', v.task.done(), v.nraw)
    await v.ws.close()
asyncio.run(main())
