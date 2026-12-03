"""tiers.py：裝備的高階圖示＝把基本款重新上色（金、鋼、木、夜光……），同一條看得出是同一件。"""
from PIL import Image
import colorsys, os, shutil
D = os.path.join(os.path.dirname(__file__), '..', 'extension', 'sprites', 'items')
MODES = {'gold': (0.12, 0.7, 1.12), 'steel': (0.58, 0.22, 1.45), 'wood': (0.07, 0.5, 0.85), 'glow': (0.5, 0.75, 1.15), 'purple': (0.78, 0.55, 1.0), 'red': (0.0, 0.55, 0.85)}
def tint(src, dst, mode, only_grey=False):
    im = Image.open(os.path.join(D, src)).convert('RGBA'); px = im.load(); H, S, L = MODES[mode]
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            if l < 0.16: continue                       # 外框
            if only_grey and s > 0.28: continue          # 只換金屬（灰色）部分，木柄留著
            nr, ng, nb = colorsys.hls_to_rgb(H, min(0.92, l * L), S)
            px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), a)
    im.save(os.path.join(D, dst))
if __name__ == '__main__':
    shutil.copy(os.path.join(D, 'rod.png'), os.path.join(D, 'rod1.png'))
    shutil.copy(os.path.join(D, 'reel.png'), os.path.join(D, 'reel2.png'))
    shutil.copy(os.path.join(D, 'bobber.png'), os.path.join(D, 'float1.png'))
    shutil.copy(os.path.join(D, 'hammer.png'), os.path.join(D, 'hammer1.png'))
    tint('reel.png', 'reel1.png', 'wood'); tint('reel.png', 'reel3.png', 'gold')
    tint('bobber.png', 'float3.png', 'glow')
    tint('hammer.png', 'hammer2.png', 'steel', True); tint('hammer.png', 'hammer3.png', 'gold', True)
    tint('can2.png', 'can3.png', 'gold'); tint('sprinkler.png', 'sprinkler2.png', 'gold', True)
    tint('hoe.png', 'hoe2.png', 'steel', True); tint('shears2.png', 'shears3.png', 'gold', True)
    tint('pot.png', 'pot2.png', 'red'); tint('drill.png', 'drill2.png', 'gold', True); tint('lamp.png', 'lamp2.png', 'purple')
