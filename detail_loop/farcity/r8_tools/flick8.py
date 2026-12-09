import sys,numpy as np
from PIL import Image
tag=sys.argv[1]
f=[np.asarray(Image.open(f'/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/flick_{tag}_{i}.png').convert('RGB')).astype(float) for i in range(4)]
L=[x@[.3,.59,.11] for x in f]
# lit window pixels: warm (R>B*1.3), bright, in the town (rows 200-380), outside the glove/HUD (x<540 or y<300)
def mask(a,l):
    m=(a[...,0]>a[...,2]*1.25)&(l>90); m[:, :]=m; m[:200]=False; m[380:]=False; m[:,540:]&=False; m[:, :20]=False
    return m
m=mask(f[0],L[0])&mask(f[2],L[2])
for a,b in [(0,2),(0,1),(1,3)]:
    d=np.abs(L[b][m]-L[a][m])/L[a][m]
    print(tag,'frames',a,b,'n=%d meanRelChange=%.1f%% frac>5%%=%.1f%%'%(m.sum(),d.mean()*100,(d>.05).mean()*100))
