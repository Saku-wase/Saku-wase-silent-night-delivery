import sys
from PIL import Image, ImageFilter
import numpy as np
def st(f,b):
    im=Image.open(f).convert('L').crop(b); a=np.asarray(im).astype(float)
    mx=np.asarray(im.filter(ImageFilter.MaxFilter(7))).astype(float)
    edge=((a<60)&(mx>110)).mean()*100   # % of pixels that are dark and within 3 px of bright snow = camouflage edge density
    return a.std(), edge
box=eval(sys.argv[1])
for f in sys.argv[2:]: print(f,'std=%.1f darkEdge%%=%.1f'%st(f,box))
