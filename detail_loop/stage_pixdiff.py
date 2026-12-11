#!/usr/bin/env python3
"""% of pixels whose max channel differs by more than 8 levels (same metric as farcity/r6_tools/stdiff.py).
usage: stage_pixdiff.py DIR TAG_A TAG_B  (compares DIR/TAG_A_<view>.png with DIR/TAG_B_<view>.png for the four market views)"""
import sys
import numpy as np
from PIL import Image
d, a, b = sys.argv[1:4]
for v in ['mk_south', 'mk_nw', 'mk_east', 'mk_north']:
    A = np.asarray(Image.open(f'{d}/{a}_{v}.png').convert('RGB')).astype(int)
    B = np.asarray(Image.open(f'{d}/{b}_{v}.png').convert('RGB')).astype(int)
    print(f'{a} vs {b} {v} %.3f%%' % ((np.abs(A - B).max(axis=2) > 8).mean() * 100))
