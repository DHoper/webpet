"""Slice joined PixelLab preview sheets into per-animation strips.
usage: extract.py <animal> <sheet.png> <anim1> <anim2> ...  (anims in join order)
Writes art/frames/<animal>/<anim>.png as a horizontal strip of 68px frames (frame 0 = start pose)."""
import sys, json, os
from PIL import Image
CELL=68; COLS=15
spec=json.load(open(os.path.join(os.path.dirname(__file__),'jobs.json')))['spec']
animal, path, anims = sys.argv[1], sys.argv[2], sys.argv[3:]
counts=[spec[a.split(':')[-1]][0]+1 if a!='-' else spec['walk'][0]+1 for a in anims]; total=sum(counts)
rows=(total+COLS-1)//COLS
raw=Image.open(path).convert('RGBA'); W,H=raw.size
sheet=raw.crop((0,H-rows*CELL,COLS*CELL if total>=COLS else total*CELL,H))
bg=sheet.getpixel((sheet.size[0]-1,sheet.size[1]-1)) if total%COLS else sheet.getpixel((0,0))
bg=raw.getpixel((W-1,H-1))
px=sheet.load()
for y in range(sheet.size[1]):
  for x in range(sheet.size[0]):
    r,g,b,a=px[x,y]
    if abs(r-bg[0])+abs(g-bg[1])+abs(b-bg[2])<6: px[x,y]=(0,0,0,0)
out=os.path.join(os.path.dirname(__file__),'frames',animal); os.makedirs(out,exist_ok=True)
i=0
for a,c in zip(anims,counts):
  if a=='-': i+=c; continue
  strip=Image.new('RGBA',(c*CELL,CELL))
  for k in range(c):
    n=i+k; strip.paste(sheet.crop(((n%COLS)*CELL,(n//COLS)*CELL,(n%COLS)*CELL+CELL,(n//COLS)*CELL+CELL)),(k*CELL,0))
  strip.save(os.path.join(out,a+'.png')); i+=c
print(animal,'ok',total,'frames')
