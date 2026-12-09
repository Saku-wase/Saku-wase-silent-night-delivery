import sys,numpy as np
from collections import deque
from PIL import Image
D='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/'
def comps(m):
    seen=np.zeros_like(m);out=[];H,W=m.shape
    for y in range(H):
        for x in range(W):
            if m[y,x] and not seen[y,x]:
                q=deque([(y,x)]);seen[y,x]=1;ys=[y];xs=[x]
                while q:
                    cy,cx=q.popleft()
                    for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
                        ny,nx=cy+dy,cx+dx
                        if 0<=ny<H and 0<=nx<W and m[ny,nx] and not seen[ny,nx]:
                            seen[ny,nx]=1;q.append((ny,nx));ys.append(ny);xs.append(nx)
                out.append((max(ys)-min(ys)+1,max(xs)-min(xs)+1,len(ys)))
    return out
for t in ['before','after']:
    r=[]
    for v in 'NSW':
        pass
    row=[t]
    for v in ['N','S','SW']:
        a=np.asarray(Image.open(D+f'r8_{t}_roof{v}.png').convert('RGB')).astype(float); L=a@[.3,.59,.11]
        row.append('roof%s meanL %.1f'%(v,L[150:540].mean()))
    for v,b in [('S',(280,250,420,300)),('SW',(250,300,350,370))]:
        a=np.asarray(Image.open(D+f'r8_{t}_roof{v}.png').convert('RGB')).astype(float)[b[1]:b[3],b[0]:b[2]]; L=a@[.3,.59,.11]
        hue=((a[...,2]-a[...,0])>=14)&(L>=70)
        row.append('%s L>110 %.1f%% snowhue %.1f%%'%(v,(L>110).mean()*100,hue.mean()*100))
    a=np.asarray(Image.open(D+f'r8_{t}_op5.png').convert('RGB')).astype(float)[272:300,0:560]; L=a@[.3,.59,.11]
    m=(a[...,0]>a[...,2]*1.1)&(L>100)&(a[...,0]>115); c=[x for x in comps(m) if x[2]>=3]
    row.append('streaks n=%d h %.1f w %.1f aspect %.2f'%(len(c),np.mean([x[0] for x in c]),np.mean([x[1] for x in c]),np.mean([x[0]/x[1] for x in c])) if c else 'streaks none')
    print(' | '.join(row))
