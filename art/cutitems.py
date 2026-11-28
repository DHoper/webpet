"""cutitems.py: 把 workbench 合成的物品、魚圖切成單張（去背、裁邊）。"""
from PIL import Image
import os
EXT='../extension/sprites'
def clean(im):
    im=im.convert('RGBA'); px=im.load(); bg=px[0,0]
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            r,g,b,a=px[x,y]
            if abs(r-bg[0])+abs(g-bg[1])+abs(b-bg[2])<6: px[x,y]=(0,0,0,0)
    return im
def square(im, bottom=True, pad=1):
    bb=im.getbbox(); c=im.crop(bb); w,h=c.size; n=max(w,h)+pad*2
    out=Image.new('RGBA',(n,n)); out.paste(c,((n-w)//2, n-h-pad if bottom else (n-h)//2)); return out
def cells(path, cols, names, cw=68, ch=68):
    im=clean(Image.open(path)); W,H=im.size; rows=(len(names)+cols-1)//cols
    top=H-rows*ch
    for i,nm in enumerate(names):
        if not nm: continue
        x=(i%cols)*cw; y=top+(i//cols)*ch
        yield nm, im.crop((x,y,x+cw,y+ch))
os.makedirs(EXT+'/fish',exist_ok=True)
items=['fish','bone','carrot','hay','corn','leaf','bamboo','seeds','cushion','bobber','rod','fishfood']
fish1=['mosquito','tilapia','crucian','zacco','carp','bass']
for nm,c in cells('sheets/items_2.png',6,items+fish1):
    if nm in fish1: square(c,bottom=False).save(f'{EXT}/fish/{nm}.png')
    else: square(c).save(f'{EXT}/items/{nm}.png')
for nm,c in cells('sheets/fish_2.png',7,['kuhua','catfish','goldfish','ayu','koi','eel','salmon']):
    square(c,bottom=False).save(f'{EXT}/fish/{nm}.png')
im=clean(Image.open('sheets/props_1.png')); W,H=im.size
tank=im.crop((0,H-144,160,H-72)); tank=tank.crop(tank.getbbox()); tank.save(f'{EXT}/items/tank.png'); print('tank',tank.size)
pond=im.crop((0,H-72,160,H)); pond.save(f'{EXT}/items/pond.png'); print('pond bbox',pond.getbbox())
