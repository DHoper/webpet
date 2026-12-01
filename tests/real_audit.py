# 照真實網站常見寫法做的仿真頁：data-expect=yes 的要能站、no 的不能站
import os, sys, tempfile, glob
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); ext = os.path.join(here, "..", "extension"); errs = []
PAGES = sys.argv[1:] or sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(here, 'real', '*.html')))
EXP = """(()=>{const out=[];const walk=(root)=>{for(const e of root.querySelectorAll('*')){if(e.dataset&&e.dataset.expect){const r=e.getBoundingClientRect();out.push([e.dataset.expect,Math.round(r.left),Math.round(r.top),Math.round(r.width),(e.className||e.tagName)+' '+(e.textContent||'').trim().slice(0,8)]);}if(e.shadowRoot)walk(e.shadowRoot);}};walk(document);return out})()"""
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m',stay:true}})")
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    for name in PAGES:
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f"http://127.0.0.1:8794/real/{name}.html"); pg.wait_for_timeout(1800)
        plats = sw.evaluate("chrome.tabs.query({active:true}).then(([t])=>chrome.tabs.sendMessage(t.id,{type:'plats'}))") or []
        exp = pg.evaluate(EXP); bad = []
        for want, l, t, w, label in exp:
            hit = any(abs(l - a) <= 3 and abs(t - b) <= 3 for a, b, _ in plats)
            if (want == 'yes') != hit:
                why = sw.evaluate(f"chrome.tabs.query({{active:true}}).then(([t])=>chrome.tabs.sendMessage(t.id,{{type:'why',x:{l + min(w // 2, 30)},y:{t + 4}}}))")
                bad.append(f"{label}({'應該能站' if want == 'yes' else '不該能站'}) {why}")
        print(f"{name:10} {'OK' if not bad else 'X ' + ', '.join(bad)}")
        errs += [f'{name}: {b}' for b in bad]
        pg.close()
    print(errs)
