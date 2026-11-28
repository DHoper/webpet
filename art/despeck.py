"""despeck.py <frames/x/anim.png>: per 68px frame, drop small detached blobs (stray props) outside the main body."""
import sys
from PIL import Image
C=68
for path in sys.argv[1:]:
  im=Image.open(path).convert('RGBA'); px=im.load(); n=im.size[0]//C; dropped=0
  for f in range(n):
    seen=set(); comps=[]
    for y in range(C):
      for x in range(f*C,f*C+C):
        if px[x,y][3]==0 or (x,y) in seen: continue
        st=[(x,y)]; seen.add((x,y)); comp=[]
        while st:
          a,b=st.pop(); comp.append((a,b))
          for dx in(-1,0,1):
            for dy in(-1,0,1):
              q=(a+dx,b+dy)
              if f*C<=q[0]<f*C+C and 0<=q[1]<C and q not in seen and px[q][3]>0: seen.add(q); st.append(q)
        comps.append(comp)
    if not comps: continue
    big=max(comps,key=len)
    xs=[p[0] for p in big]; ys=[p[1] for p in big]
    x0,x1,y0,y1=min(xs)-2,max(xs)+2,min(ys)-2,max(ys)+2
    for c in comps:
      if c is big or len(c)>=len(big)*0.25: continue
      inside=sum(1 for a,b in c if x0<=a<=x1 and y0<=b<=y1)
      if inside<len(c)*0.5:
        for p in c: px[p]=(0,0,0,0)
        dropped+=len(c)
  im.save(path); print(path,'dropped',dropped,'px')
