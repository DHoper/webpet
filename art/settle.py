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
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(a, fh, ensure_ascii=False, indent=1)
    print('settle:', sum(len(i.get('settle', {})) for i in a['units'].values()), 'pop:', sum(len(i.get('pop', [])) for i in a['units'].values()))


if __name__ == '__main__':
    main()
