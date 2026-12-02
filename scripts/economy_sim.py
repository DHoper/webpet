# 模擬一般玩家的進度：多久能養第 N 隻、寶寶多久長大、每天收入多少
# 假設：瀏覽器每天在前面 4／8／10 小時（一般上班族 8 小時）、餵 5 次、清便便 2 次、簽到、番茄鐘 1 輪、待辦 3 項、
# 每週目標拿 2 個、釣魚每天 3 條、種田每天收 2 次、在家的動物每隻每天產出約 30（賣掉）
import json, re, sys, math
src = open('extension/shop.js').read()
EARN = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)[,\s]", src[src.index('globalThis.WEBPET_EARN'):src.index('globalThis.WEBPET_ACH_TIER')])}
TIER = {int(k): int(v) for k, v in re.findall(r'(\d): (\d+)', src[src.index('WEBPET_ACH_TIER = {'):src.index('};', src.index('WEBPET_ACH_TIER = {'))])}
ach = [(i, int(r)) for i, r in re.findall(r"\{ id: '(\w+)', r: (\d)", src)]
grows = [int(g) for g in re.findall(r"grow: (\d+),", open('extension/pets.js').read())]
def adopt(k): return round((300 + 200 * k + 20 * k * k) / 10) * 10    # k＝已經有幾隻減 1（跟 state.js adoptPrice 一樣）
def play(minutes=180, hours_note=''):
    coins, owned, day, streak = 50, 1, 0, 0
    got = {1: 0, 2: 0, 3: 0, 4: 0}
    # 成就什麼時候拿到（大概）：1 類前 3 天平均拿完、2 類第 3～14 天、3 類第 14～60 天、4 類第 60～180 天
    window = {1: (0, 3), 2: (3, 14), 3: (14, 60), 4: (60, 180)}
    per = {t: [i for i, r in ach if r == t] for t in TIER}
    log = []
    adults = 0; baby_growth = 0; baby_need = sorted(grows)[len(grows)//2]; grow_days = []
    born = 0
    while day < 240:
        day += 1; streak += 1
        m = minutes
        inc = 0
        inc += min(m, EARN['minuteCap']) * EARN['minute'] + max(0, m - EARN['minuteCap']) * EARN['minute'] * 0.5
        inc += EARN['checkin'] + min(30, (streak - 1) * EARN['checkinStreak'])
        inc += 5 * EARN['feed'] + 2 * EARN['clean'] + 0.3 * EARN['bath'] + EARN['pomodoro'] + 3 * EARN['todo']
        inc += 200 / 7                      # 每週目標
        inc += 3 * 35                       # 釣魚 3 條、一條約 35
        inc += 2 * 30 if day > 2 else 0     # 種田
        n = max(0, owned - 1); inc += HOME * n / max(1, math.sqrt(n / 4))     # 家裡的動物產出（越多隻每隻越慢）
        for t, (a, b) in window.items():
            if a < day <= b: inc += TIER[t] * len(per[t]) / (b - a)
        coins += inc
        # 成長：每分鐘 +1、餵 5 次約 +25、摸摸 +20
        baby_growth += min(EARN['growDay'], min(m, EARN['minuteCap']) + max(0, m - EARN['minuteCap']) * 0.5 + 25 + 20)
        if baby_growth >= baby_need: grow_days.append(day - born); born = day; baby_growth = 0
        while owned < 22 and coins >= adopt(owned - 1) + 40:   # 留一點買食物
            coins -= adopt(owned - 1); owned += 1; log.append((owned, day))
        if day in (1, 3, 7, 14, 30, 60, 90, 120, 180): print(f'  第 {day:3d} 天：{owned:2d} 隻，這天收入約 {inc:5.0f}，手上 {coins:5.0f}')
    return log, grow_days
HOME = float(sys.argv[1]) if len(sys.argv) > 1 else 28
for m, who in ((240, '輕度（每天 4 小時）'), (480, '一般上班族（每天 8 小時）'), (600, '重度（每天 10 小時）')):
    print(who)
    log, g = play(m)
    marks = {n: d for n, d in log}
    print('  第 2/3/4/5/10/22 隻在第', [marks.get(n, '—') for n in (2, 3, 4, 5, 10, 22)], '天；寶寶長大約', g[0] if g else '—', '天')
print('全部收集要', sum(adopt(k) for k in range(21)), '小魚乾；成就合計', sum(TIER[r] for _, r in ach))
