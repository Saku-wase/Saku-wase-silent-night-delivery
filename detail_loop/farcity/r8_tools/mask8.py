import numpy as np
from PIL import Image
D='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/'
for t in ['before','after']:
    out=[]
    for v in ['S','SW','N']:
        a=np.asarray(Image.open(D+f'mask_{t}_roof{v}.png').convert('RGB')).astype(float)[120:540]
        sn=(a[...,0]>60)&(a[...,0]>a[...,1]*1.5); bare=(a[...,1]>60)&(a[...,1]>a[...,0]*1.5)
        out.append('%s roof-plane snow share %.1f%% (roof px %d)'%(v,100*sn.sum()/max(1,sn.sum()+bare.sum()),sn.sum()+bare.sum()))
    print(t,' | '.join(out))
