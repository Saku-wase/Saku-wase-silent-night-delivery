import sys, numpy as np
from PIL import Image
S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/'
tag=sys.argv[1] if len(sys.argv)>1 else 'r7'
N=41
for v in ['circle','S','SW']:
    fr=[np.asarray(Image.open(f'{S}r7_mot_{v}_{i}.png').convert('RGB')).astype(int) for i in range(N)]
    W,H=960,540
    big=Image.new('RGB',(W*3,H*2))
    for k,i in enumerate([0,8,16,24,32,40]): big.paste(Image.fromarray(fr[i].astype('uint8')),((k%3)*W,(k//3)*H))
    big.resize((W*3//2,H)).save(f'{S}{tag}_motion_{v}.png')
    A=np.stack(fr); d=(A.max(axis=0)-A.min(axis=0)).max(axis=2)
    Image.fromarray(np.clip(d*8,0,255).astype('uint8')).save(f'{S}{tag}_motion_{v}_heat.png')
    L=(A*[.3,.59,.11]).sum(axis=3); lit=((A[...,0]>150)&(A[...,0]>A[...,2]*1.25)&(L>110)).any(axis=0)
    # lit-window pixels = warm and bright in some frame; changed = max-min >8 levels
    ch=(d>8)
    town=np.zeros((H,W),bool); town[120:480,:]=True
    m=lit&town
    print(v,'lit warm px',m.sum(),'changed>8 in 10 s: %.1f%%'%(ch[m].mean()*100 if m.sum() else 0),'| any px >=8: %.1f%%'%(ch[town].mean()*100))
    gif=[Image.fromarray(f.astype('uint8')).resize((480,270)) for f in fr]
    gif[0].save(f'{S}{tag}_motion_{v}.gif',save_all=True,append_images=gif[1:],duration=250,loop=0)
