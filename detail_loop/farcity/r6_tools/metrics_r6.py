import sys, numpy as np
from PIL import Image
def largest(mask):
    m=mask[::2,::2].copy(); H,W=m.shape; best=0
    for y in range(H):
        for x in range(W):
            if m[y,x]:
                st=[(y,x)]; m[y,x]=False; n=0
                while st:
                    a,b=st.pop(); n+=1
                    for da,db in((1,0),(-1,0),(0,1),(0,-1)):
                        c,d=a+da,b+db
                        if 0<=c<H and 0<=d<W and m[c,d]: m[c,d]=False; st.append((c,d))
                best=max(best,n)
    return best*4
S='/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/farcity/'
def rgb(p): return np.asarray(Image.open(S+p).convert('RGB')).astype(float)
def lum(a): return a[...,0]*.2126+a[...,1]*.7152+a[...,2]*.0722
def lstar(a):
    l=lum(a)/255; l=np.where(l>.008856*1,l,0); lin=((a/255+.055)/1.055)**2.4; Y=lin@np.array([.2126,.7152,.0722]); return np.where(Y>.008856,116*np.cbrt(Y)-16,903.3*Y)
def resid(l,box):
    x0,x1,y0,y1=box; q=l[y0:y1,x0:x1]; p=np.pad(q,1,mode='edge'); bl=sum(p[i:i+q.shape[0],j:j+q.shape[1]] for i in range(3) for j in range(3))/9; r=np.abs(q-bl); return r[r<6].mean()
def p2(l,box):   # energy at the 2 px period / total band energy of a patch
    x0,x1,y0,y1=box; q=l[y0:y1,x0:x1]; q=q-q.mean(); F=np.abs(np.fft.fft2(q))**2; h,w=q.shape; fy=np.fft.fftfreq(h)[:,None]; fx=np.fft.fftfreq(w)[None,:]; fr=np.hypot(fx,fy); tot=F[(fr>.05)].sum()+1e-9; return F[(fr>.4)].sum()/tot
walls={'SW':[(200,330,300,380),(60,170,300,350)],'S':[(280,440,380,430)],'SE':None}
for tag in ['r6_before','r6_after']:
    out=[]
    for v,bx in [('SW',[(200,330,300,380),(70,170,300,340)]),('S',[(300,440,390,440),(0,230,300,360)])]:
        try: a=rgb(f'{tag}_roof{v}.png')
        except: continue
        l=lum(a); out.append(f'resid{v} %.2f p2 %.3f'%(np.mean([resid(l,b) for b in bx]),np.mean([p2(l,b) for b in bx])))
    for v,box in [('S',(0,230,430,540)),('E',(0,250,380,540)),('SW',(480,700,300,420))]:
        try: a=rgb(f'{tag}_roof{v}.png'); L=lstar(a); x0,x1,y0,y1=box; out.append(f'toe{v} L* %.1f'%np.percentile(L[y0:y1,x0:x1],10))
        except: pass
    for v in ['approach','circle']:
        try: a=rgb(f'{tag}_{v}.png')
        except: continue
        L=lstar(a); sat=(a.max(axis=2)-a.min(axis=2))/np.maximum(a.max(axis=2),1); bare=(L>38)&(sat<.55)&(L<75); big=largest(bare); out.append(f'{v} largest bright region %.1f%%'%(big/bare.size*100))
    print(tag,' | '.join(out))
