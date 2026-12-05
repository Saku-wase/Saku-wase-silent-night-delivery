import sys, numpy as np
from PIL import Image
S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/'
def L(p): a=np.asarray(Image.open(S+p).convert('RGB')).astype(float); return a[...,0]*.2126+a[...,1]*.7152+a[...,2]*.0722
def resid(l,box):
    x0,x1,y0,y1=box; q=l[y0:y1,x0:x1]; p=np.pad(q,1,mode='edge'); bl=sum(p[i:i+q.shape[0],j:j+q.shape[1]] for i in range(3) for j in range(3))/9
    r=np.abs(q-bl); return r[r<6].mean()   # ignore stars / snow flakes
boxes={'op7.5':[(60,300,20,120),(320,600,20,120),(620,900,20,120),(60,300,130,200),(620,900,130,200)],'op5':[(60,300,20,120),(320,600,20,120),(620,900,20,120)],'roofE':[(60,300,20,120),(320,600,20,120),(620,900,20,120)],'roofS':[(60,300,150,180),(500,900,20,120)]}
for tag in sys.argv[1:]:
    out=[]
    for k,bx in boxes.items():
        try: l=L(f'{tag}_{k if k.startswith("op") else "roof"+k[4:]}.png')
        except Exception as e: continue
        out.append(f'{k} {np.mean([resid(l,b) for b in bx]):.2f}')
    print(tag,' | '.join(out))
