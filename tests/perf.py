"""量寵物在網頁上的 CPU：10 秒內主執行緒花在腳本、版面、繪製的時間。"""
import os
import tempfile, sys
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
pid = sys.argv[1] if len(sys.argv) > 1 else 'shiba'
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    def run(enabled, label, url="http://127.0.0.1:8794/page.html"):
        sw.evaluate(f"""(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','adult');s.active='{pid}';s.checkin.last=WEBPET_STATE.today();s._w='t';
          return chrome.storage.local.set({{webpet_state:s}}).then(()=>chrome.storage.sync.set({{webpet_settings:{{...(globalThis.WEBPET_DEFAULTS||{{}}), enabled:{str(enabled).lower()}, pageAware:true}}}}))}})()""")
        pg = ctx.new_page(); pg.goto(url); pg.wait_for_timeout(3000)
        print(label, 'host display', pg.evaluate("getComputedStyle(document.querySelector('div[data-webpet]')).display"), pg.evaluate("document.getAnimations().length"))
        cdp = ctx.new_cdp_session(pg); cdp.send('Performance.enable')
        m0 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        pg.wait_for_timeout(10000)
        m1 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        d = {k: (m1[k] - m0[k]) for k in ('TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount')}
        print(label, {k: round(v * (1000 if 'Duration' in k else 1), 1) for k, v in d.items()}, 'ms per 10s')
        pg.close()
    run(False, 'off ')
    run(True, 'on  ')
