import sys, numpy as np
from PIL import Image
S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/'
def L(p): return np.asarray(Image.open(S+p).convert('RGB')).astype(int)
a,b=sys.argv[1],sys.argv[2]
for v in ['lane','main','shops']:
    d=np.abs(L(f'st_{a}_{v}.png')-L(f'st_{b}_{v}.png')).max(axis=2); print(a,'vs',b,v,'%.2f%% >8 levels'%((d>8).mean()*100))
