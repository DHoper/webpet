"""宣傳小圖 440×280：瀏覽器邊框＋一排動物站在有框線的平台上。"""
from PIL import Image, ImageDraw, ImageFont
import sys
import os
T=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','extension','sprites','thumbs')+'/'
BLK='/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'; MED='/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc'
def crop(n,k=2):
    im=Image.open(T+n+'.png').convert('RGBA'); im=im.crop(im.getbbox()); return im.resize((im.width*k,im.height*k),Image.NEAREST)
def make(W,H,out,big):
    k=W/440
    im=Image.new('RGBA',(W,H),'#FFF1DC'); d=ImageDraw.Draw(im)
    # browser bar
    bh=int(30*k); d.rectangle([0,0,W,bh],fill='#7FD6C7'); d.line([0,bh,W,bh],fill='#33305A',width=max(2,int(3*k)))
    for i,c in enumerate(['#FF8C82','#FFD36E','#FFFFFF']):
        x=int((18+i*18)*k); y=bh//2; r=int(5*k); d.ellipse([x-r,y-r,x+r,y+r],fill=c,outline='#33305A',width=max(1,int(2*k)))
    d.rounded_rectangle([int(80*k),int(7*k),int(300*k),bh-int(7*k)],radius=int(8*k),fill='#FFFFFF',outline='#33305A',width=max(1,int(2*k)))
    # title
    f1=ImageFont.truetype(BLK,int(44*k),index=3); f2=ImageFont.truetype(MED,int(17*k),index=3)
    d.text((int(26*k),int(44*k)),'網頁寵物',font=f1,fill='#33305A')
    d.text((int(28*k),int(104*k)),'住在網頁上的像素小動物',font=f2,fill='#5A5585')
    # bordered shelf the pets stand on
    sy=int(H-38*k); d.rounded_rectangle([int(-10*k),sy,W+int(10*k),H+int(20*k)],radius=int(10*k),fill='#BFE9C9',outline='#33305A',width=max(2,int(3*k)))
    for names,xs in big:
        pass
    sc=max(2,round(2*k))
    for n,x in big:
        s=crop(n,sc); im.alpha_composite(s,(int(x*k)-s.width//2, sy-s.height+int(4*k)))
    im.convert('RGB').save(out)
pets=[("tapir",372),("capy",262),("shiba",165),("redpanda",75),("cat_calico",330),("penguin",220),("rabbit",30)]
# order: back first
make(440,280,sys.argv[1],pets)

