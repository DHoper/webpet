# 台詞佇列：洗牌輪一輪不重複、限定動物／時段；提醒由動物說（回報有說到）、平常碎念蓋不掉提醒；魚上鉤時動物喊、魚跑掉會講、上鉤的話會收掉
import os, tempfile, json, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SEND = "(m)=>chrome.tabs.query({active:true}).then(([t])=>chrome.tabs.sendMessage(t.id,m))"
SAY = "document.querySelector('body > div:last-child').dataset.say"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    # 1) 挑台詞的規則（直接在一般頁面載入 talk.js）
    pg = ctx.new_page(); pg.goto("http://127.0.0.1:8794/blank.html"); pg.add_script_tag(path=os.path.join(ext, 'talk.js'))
    r = pg.evaluate("""(()=>{const T=WEBPET_TALK,mem={};const c={id:'shiba',spec:{dog:true},hour:15,name:'小柴'};
      const n=T.TOPICS.water.lines.filter(x=>typeof x==='string'||!x.who&&!(x.h)||(x.who==='dog')||(x.h&&15>=x.h[0]&&15<x.h[1])).length;
      const round=[];for(let i=0;i<n;i++)round.push(T.choose('water',c,mem));
      const next=T.choose('water',c,mem);
      const cat=[];for(let i=0;i<40;i++)cat.push(T.choose('water',{id:'british',spec:{cat:true},hour:15},{}));
      const late=[];const m2={};for(let i=0;i<30;i++)late.push(T.choose('stand',{id:'shiba',spec:{dog:true},hour:2},m2));
      const seq=[];const m3={};for(let i=0;i<4;i++)seq.push(T.choose('biteNag',c,m3));
      return {n,round,next,cat,late,seq}})()""")
    print('round', r['round'])
    if len(set(r['round'])) != len(r['round']): errs.append('bag repeated a line within one round')
    if r['next'] == r['round'][-1]: errs.append('new round started with the same line')
    if any('汪' in x for x in r['cat']): errs.append('cat got a dog line')
    if any('早上' in x or '睡前' in x for x in r['cat']): errs.append('hour filter failed')
    if not any('很晚了' in x for x in r['late']): errs.append('late-night line never used at 2am')
    if r['seq'][3] != r['seq'][0] or len(set(r['seq'][:3])) != 3: errs.append(f'seq mode wrong {r["seq"]}')
    pg.close()
    # 2) 提醒由動物說
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(1800)
    lines = []
    for i in range(4):
        rep = sw.evaluate(SEND, {'type': 'remind', 'kind': 'water'})
        if not (rep and rep.get('spoke')): errs.append(f'remind not spoken {rep}')
        pg.wait_for_timeout(200); s1 = pg.evaluate(SAY)
        if i == 0: pg.screenshot(path='out/talk_remind.png')
        sw.evaluate(SEND, {'type': 'cheer'}); pg.wait_for_timeout(200)
        if pg.evaluate(SAY) != s1: errs.append('chatter overrode the reminder')
        lines.append(s1); pg.wait_for_timeout(4600)
    print('reminders', lines)
    if len(set(lines)) != len(lines): errs.append('reminder repeated')
    # 3) 魚上鉤：存檔裡出現 bite → 動物喊；魚跑掉 → 收掉上鉤的話、講一句
    sw.evaluate("(async()=>{const r=await chrome.storage.local.get('webpet_state');const s=r.webpet_state;s.angle={where:'pond',t0:Date.now(),last:Date.now(),got:[],lost:0,bite:{sp:'fi01',cm:20,big:false,until:Date.now()+60000},cast:true,u:.4};s._w='bg';await chrome.storage.local.set({webpet_state:s})})()")
    pg.wait_for_timeout(1800); b = pg.evaluate(SAY); print('bite', b); pg.screenshot(path='out/talk_bite.png')
    if not any(k in b for k in ['魚', '浮標', '收竿', '拉', '線']): errs.append(f'no bite call: {b}')
    sw.evaluate("(async()=>{const r=await chrome.storage.local.get('webpet_state');const s=r.webpet_state;s.angle.bite=null;s.angle.lost=1;s._w='bg';await chrome.storage.local.set({webpet_state:s})})()")
    pg.wait_for_timeout(1800); l = pg.evaluate(SAY); print('lost', l)
    if not any(k in l for k in ['跑掉', '可惜', '下次', '魚…']): errs.append(f'no lost line: {l}')
    pg.screenshot(path='out/talk_lost.png')
    print(errs)
