"""動作收尾：每個動作的最後一格跟「站著」（idle 第 0 格）比，差很多的就記下來，給 pet.js 換動作時補過渡。
  settle[動作] = [來源動作, j]：來源動作從站著開始，第 j 格跟這個動作最後一格很像 → 從 j 倒著播回 0，自然站回去
  pop = 找不到像的格子：換動作時把最後一格淡出疊在新動作上
  start0 = 第 0 格就是站著的動作（只有換到這些動作才需要過渡）
比法：剪影（不透明的像素）重疊多少 ＋ 重疊處的顏色差。
用法：python3 art/settle.py（build.py 寫完 atlas.json 會自己跑）"""
import json, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SPR = os.path.join(HERE, '..', 'extension', 'sprites')
SKIP = ('walk', 'run', 'sleep', 'sleeploop', 'sitidle', 'held', 'tumble', 'idle')   # 會循環、或本來就接別的動作
SRC = ['jumpup', 'pounce', 'sit', 'stretch', 'startle', 'look', 'land', 'jumpdown', 'groom', 'eat', 'drink', 'swipe', 'shake', 'happy']
SAME, MATCH = 0.2, 0.22   # 跟站著差多少以內算「站回來了」；來源格要多像才用倒播


def dist(p, q):
    ma, mb = p[..., 3] > 40, q[..., 3] > 40
    un = (ma | mb).sum() or 1
    both = ma & mb
    col = (np.abs(p[..., :3] - q[..., :3]).sum(-1)[both].mean() / 765) if both.any() else 1
    return (ma ^ mb).sum() / un + 0.5 * col


def main():
    path = os.path.join(SPR, 'atlas.json')
    a = json.load(open(path, encoding='utf-8'))
    A, C = a['anims'], a['cell']
    for u, info in a['units'].items():
        cs = info.get('colours')
        f = os.path.join(SPR, f'{u}@{cs[0]}.png' if cs else f'{u}.png')
        if not os.path.exists(f):
            continue
        S = np.asarray(Image.open(f).convert('RGBA')).astype(np.int16)
        fr = info['frames']
        cell = lambda an, i: S[A.index(an) * C:(A.index(an) + 1) * C, i * C:(i + 1) * C]
        idle = cell('idle', 0)
        start0 = [an for an in fr if dist(cell(an, 0), idle) < SAME]
        settle, pop = {}, []
        for an, n in fr.items():
            if an in SKIP or n < 2:
                continue
            last = cell(an, n - 1)
            d0 = dist(last, idle)
            if d0 < SAME:
                continue
            best = (d0, None, None)
            for s in SRC:
                if s in fr and s in start0:
                    for j in range(1, min(9, fr[s])):
                        d = dist(last, cell(s, j))
                        if d < best[0]:
                            best = (d, s, j)
            if best[1] and best[0] < MATCH:
                settle[an] = [best[1], best[2]]
            else:
                pop.append(an)
        info['start0'], info['settle'], info['pop'] = start0, settle, pop
        # 抓起來的時候手抓哪裡：抓著時的姿勢（held 中間那格），頭頂往下一點、偏後面一點＝後頸
        if fr.get('held'):
            h = cell('held', min(10, fr['held'] - 1))
            ys, xs = np.nonzero(h[..., 3] > 40)
            if len(ys):
                ty, by, lx, rx = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
                if rx - lx > (by - ty) * 1.15:   # 橫的身體（牛、水豚、羊、貘）：抓背的中間
                    gx = round((lx + rx) / 2 - (rx - lx) * 0.08)
                    col = np.nonzero(h[:, gx, 3] > 40)[0]
                    info['grip'] = [gx, int(col.min()) + 3 if len(col) else ty + 3]
                else:                            # 直的（被拎著垂下來的貓狗）：頭頂中間往下到後頸
                    band = xs[(ys >= ty) & (ys <= ty + 10)]
                    hl, hr = int(band.min()), int(band.max())
                    info['grip'] = [round((hl + hr) / 2 - (hr - hl) * 0.08), ty + min(8, max(5, round((by - ty) * 0.12)))]   # 兩耳中間往下、頭後面
        # 循環動作：最後一格接回第 1 格差太多的，改成在最像第 1 格的那格（loopEnd）就繞回第 1 格
        # 有些小動物走路時整隻在格子裡慢慢往前飄（一圈下來差十幾格），繞回去就會「退一大步」：
        #   找最像的那格時也試著左右平移；要平移才像的，記 drift[動作] = 每一格要往回拉幾個像素
        loops, drift = {}, {}
        def shift(c, d):
            o = np.zeros_like(c)
            if d > 0: o[:, :C - d] = c[:, d:]
            elif d < 0: o[:, -d:] = c[:, :C + d]
            else: o[:] = c
            return o
        for an in ('walk', 'run', 'idle', 'sitidle', 'sleeploop'):
            n = fr.get(an, 0)
            if n < 6: continue
            seam = dist(cell(an, n - 1), cell(an, 1))
            if seam < 0.3: continue
            # 第 t 格～第 e 格前一格當一圈（跑步常常是頭兩格起跑，之後才是一圈一圈的）；平移的稍微扣分，能不平移就不平移
            best = min((dist(shift(cell(an, e), d), cell(an, t)) + 0.006 * abs(d), t, e, d)
                       for t in range(1, max(2, n // 3)) for e in range(t + 6, n) for d in range(-4, 23))
            if best[0] < seam * 0.6:
                _, t, e, d = best
                loops[an] = [t, e]
                if abs(d) >= 2:
                    drift[an] = [0] * t + [round(d * (f - t) / (e - t)) for f in range(t, e)] + [d] * (n - e)
        info['drift'] = drift
        info['loopEnd'] = loops
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(a, fh, ensure_ascii=False, indent=1)
    print('settle:', sum(len(i.get('settle', {})) for i in a['units'].values()), 'pop:', sum(len(i.get('pop', [])) for i in a['units'].values()))


if __name__ == '__main__':
    main()
