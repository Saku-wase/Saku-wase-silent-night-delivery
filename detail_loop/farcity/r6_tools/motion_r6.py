import sys, numpy as np
from PIL import Image
S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/'
tag=sys.argv[1] if len(sys.argv)>1 else 'r6'
for v in ['circle','S','SW']:
    fr=[np.asarray(Image.open(f'{S}{tag}_mot_{v}_{i}.png').convert('RGB')).astype(int) for i in range(4)]
    W,H=960,540; strip=Image.new('RGB',(W,H*2//1)); 
    big=Image.new('RGB',(W*2,H*2))
    for i,f in enumerate(fr): big.paste(Image.fromarray(f.astype('uint8')),((i%2)*W,(i//2)*H))
    big.resize((W,H)).save(f'{S}{tag}_motion_{v}.png')
    d=np.abs(fr[3]-fr[0]).max(axis=2); Image.fromarray(np.clip(d*8,0,255).astype('uint8')).save(f'{S}{tag}_motion_{v}_heat.png')
    d2=np.abs(fr[2]-fr[0]).max(axis=2); town=np.zeros((H,W),bool); town[135:440,:]=True
    print(v,'changed>=1 level (41->44) in town rows %.2f%%'%((d[town]>=1).mean()*100),' >=4 levels %.2f%%'%((d[town]>=4).mean()*100))
