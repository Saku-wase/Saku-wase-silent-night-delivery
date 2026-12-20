import asyncio, msgpack, websockets, ssl, os, time
CAM={'type':'ViewerCameraMessage','wxyz':[1,0,0,0],'position':[3,3,3],'image_height':800,'image_width':1200,'fov':1.0,'near':0.01,'far':1000,'look_at':[0,0,0],'up_direction':[0,1,0]}
class V:
    def __init__(s, url='wss://nvidia-kimodo.hf.space/', ver='1.0.16'):
        s.url, s.ver = url, ver; s.gui={}; s.files={}; s.done_files=[]; s.log=[]; s.timeline=[]; s.js=[]
    async def connect(s):
        ctx=ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
        s.ws=await websockets.connect(s.url, subprotocols=[f'viser-v{s.ver}'], ssl=ctx, max_size=None, open_timeout=30, ping_interval=20)
        await s.send(CAM); s.task=asyncio.create_task(s.reader())
    async def send(s,m): await s.ws.send(msgpack.packb(m))
    def handle(s,m):
        t=m.get('type','')
        if getattr(s,'trace',False): s.log.append(('t',t, sorted(m.keys())))
        if t.startswith('FileTransfer'): s.log.append(('ft',{k:(v if not isinstance(v,(bytes,bytearray)) else len(v)) for k,v in m.items()}))
        if t.startswith('Gui') and 'uuid' in m and 'props' in m:
            s.gui[m['uuid']]={'type':t,**m['props'], 'value': m.get('value', m['props'].get('value'))}
        elif t=='GuiUpdateMessage':
            g=s.gui.setdefault(m['uuid'],{}); g.update(m.get('updates',{}))
        elif t=='GuiRemoveMessage': s.gui.pop(m.get('uuid'),None)
        elif t in ('FileTransferStart','FileTransferStartDownload'):
            s.files[m['transfer_uuid']]={'name':m.get('filename'),'n':m.get('part_count'),'parts':{}}
        elif t=='FileTransferPart':
            f=s.files.get(m['transfer_uuid'])
            if f is not None:
                f['parts'][m['part_index']]=m['content']
                if len(f['parts'])==f['n']:
                    data=b''.join(f['parts'][i] for i in range(f['n'])); s.done_files.append((f['name'],data))
        elif t=='RunJavascriptMessage':
            s.js.append(m.get('source',''))
        elif t.startswith('Timeline'):
            s.timeline.append(m)
        elif t in ('NotificationMessage','UpdateNotificationMessage'):
            s.log.append(('note',m.get('props',m)))
    async def reader(s):
      try:
        async for raw in s.ws:
            s.nraw=getattr(s,'nraw',0)+1
            d=msgpack.unpackb(raw, raw=False, strict_map_key=False)
            for m in (d.get('messages',[d]) if isinstance(d,dict) else []): 
                try: s.handle(m)
                except Exception as e: s.log.append(('err',repr(e)))
      except Exception as e:
        s.log.append(('reader-died',repr(e)))
    def find(s,label,typ=None):
        for u,g in s.gui.items():
            if g.get('label')==label and (typ is None or g.get('type')==typ): return u
        raise KeyError(label)
    async def click(s,label): await s.send({'type':'GuiUpdateMessage','uuid':s.find(label,'GuiButtonMessage'),'updates':{'value':True}})
    async def set(s,label,val,typ=None): 
        u=s.find(label,typ); s.gui[u]['value']=val
        await s.send({'type':'GuiUpdateMessage','uuid':u,'updates':{'value':val}})
    def show(s):
        for u,g in s.gui.items():
            if g.get('type') in ('GuiMarkdownMessage',): print('  MD', str(g.get('content',''))[:150].replace('\n',' | ')); continue
            print(' ',g.get('type','?').replace('Gui','').replace('Message',''), repr(g.get('label')), repr(g.get('value'))[:50], str(g.get('options',''))[:100], 'DIS' if g.get('disabled') else '')
