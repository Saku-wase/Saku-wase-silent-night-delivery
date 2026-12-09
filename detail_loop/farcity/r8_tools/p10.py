import sys
from PIL import Image
import numpy as np
for f in sys.argv[1:]:
    a=np.asarray(Image.open(f).convert('RGB')).astype(float)[150:540]
    L=a@[.3,.59,.11]
    print(f.split('/')[-1], 'p10=%.1f mean=%.1f p1=%.1f'%(np.percentile(L,10),L.mean(),np.percentile(L,1)))
