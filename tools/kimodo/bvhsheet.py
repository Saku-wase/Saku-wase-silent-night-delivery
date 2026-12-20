import sys, numpy as np, re
from PIL import Image, ImageDraw
def parse(p):
    L=open(p).read().split('\n'); joints=[]; stack=[]; i=0
    while not L[i].strip().startswith('MOTION'):
        t=L[i].split()
        if t and t[0] in ('ROOT','JOINT','End'):
            name=t[1] if t[0]!='End' else (joints[stack[-1]]['name']+'_end')
            joints.append({'name':name,'parent':stack[-1] if stack else -1,'ch':[], 'end':t[0]=='End'}); cur=len(joints)-1
        elif t and t[0]=='{': stack.append(cur)
        elif t and t[0]=='}': stack.pop()
        elif t and t[0]=='OFFSET': joints[cur]['off']=np.array(list(map(float,t[1:4])))
        elif t and t[0]=='CHANNELS': joints[cur]['ch']=t[2:]
        i+=1
    nf=int(L[i+1].split()[1]); data=np.array([list(map(float,l.split())) for l in L[i+3:i+3+nf]])
    return joints,data
def R(axis,a):
    a=np.radians(a); c,s=np.cos(a),np.sin(a)
    return {'X':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'Y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'Z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[axis]
def fk(joints,row):
    k=0; P=[];G=[]
    for j in joints:
        rot=np.eye(3); pos=j['off'].copy()
        for c in j['ch']:
            v=row[k]; k+=1
            if c.endswith('position'): pos['XYZ'.index(c[0])]=v
            else: rot=rot@R(c[0],v)
        if j['parent']<0: Gr=rot; Gp=pos
        else: Gr=G[j['parent']]@rot; Gp=P[j['parent']]+G[j['parent']]@j['off']
        G.append(Gr); P.append(Gp)
    return np.array(P)
files=sys.argv[2:]; W=170; rows=[]
for f in files:
    J,D=parse(f); idx=np.linspace(0,len(D)-1,6).astype(int)
    keep=[i for i,j in enumerate(J) if not any(s in j['name'] for s in ('Thumb','Index','Middle','Ring','Pinky','Eye','Jaw','_end'))]
    for view in (0,2):  # front (x,y), side (z,y)
        im=Image.new('RGB',(W*6,W),'white'); d=ImageDraw.Draw(im)
        for n,fi in enumerate(idx):
            P=fk(J,D[fi]); ox=P[0][[0,2]]
            for i in keep:
                p=J[i]['parent']
                if p<0 or p not in keep and J[p]['name']!='Hips': continue
                a=P[i]; b=P[p]
                def s(q): return (n*W+W/2+(q[view]-ox[0 if view==0 else 1])*0.8, W-8-q[1]*0.8)
                d.line([s(a),s(b)],fill='black',width=2)
            d.text((n*W+3,2),f"{f.split('/')[-1][:-4]} {fi}",fill='red')
        rows.append(im)
out=Image.new('RGB',(W*6,W*len(rows)),'white')
for i,r in enumerate(rows): out.paste(r,(0,i*W))
out.save(sys.argv[1])
