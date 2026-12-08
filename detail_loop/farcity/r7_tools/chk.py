import sys
from PIL import Image
import numpy as np
def m(f,box):
    a=np.asarray(Image.open(f).convert('L')).astype(float)[box[1]:box[3],box[0]:box[2]]
    ck=np.abs(a[:-1:2,:-1:2]-a[1::2,:-1:2]-a[:-1:2,1::2]+a[1::2,1::2]).mean()/4  # checker (Nyquist) component
    hp=np.abs(a[1:-1,1:-1]-(a[:-2,1:-1]+a[2:,1:-1]+a[1:-1,:-2]+a[1:-1,2:])/4).mean()
    return ck,hp,a.mean()
box=eval(sys.argv[1])
for f in sys.argv[2:]: print(f,'checker=%.3f hp=%.3f mean=%.1f'%m(f,box))
