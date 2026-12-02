"""動作細節：每隻動物在網頁上抓幾個狀態（走、坐、拎起、在平台上、睡），裁寵物附近做成一張表。"""
import os, tempfile, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); ext = os.path.join(here, "..", "extension")
PETS = sys.argv[1].split(',') if len(sys.argv) > 1 else ['cat_grey', 'shiba', 'cockatiel', 'cow', 'giraffe', 'penguin']
def st(pg):
    m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(',')); return m, a, x, y
rows = []
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 640})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    for pid in PETS:
        sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned['{pid}']=S.newPet('{pid}','adult');s.active='{pid}';for(const a of WEBPET_ACHIEVEMENTS)s.ach[a.id]=1;s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = c.new_page(); pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2500)
        shots = []
        def grab(label):
            m, a, x, y = st(pg); x0 = max(0, min(1000 - 200, x - 100)); y0 = max(0, min(640 - 200, y - 170))
            pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'webpet-m.png'), clip={'x': x0, 'y': y0, 'width': 200, 'height': 200})
            im = Image.open(os.path.join(tempfile.gettempdir(), 'webpet-m.png')).convert('RGB'); shots.append((label + ' ' + a, im))
        for _ in range(20):
            m, a, x, y = st(pg)
            if a == 'walk' or a == 'trait1': break
            pg.wait_for_timeout(250)
        grab('走')
        m, a, x, y = st(pg); pg.mouse.move(x, y - 20); pg.mouse.down(); pg.mouse.move(x, y - 160, steps=6); pg.wait_for_timeout(350); grab('拎'); pg.mouse.up(); pg.wait_for_timeout(1500); grab('落地後')
        sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'trick',name:'nap'}).catch(()=>0))))"); pg.wait_for_timeout(4500); grab('睡')
        rows.append((pid, shots)); pg.close()
W = 200 * 4 + 10 * 3; H = 210 * len(rows)
sheet = Image.new('RGB', (W, H), 'white')
for r, (pid, shots) in enumerate(rows):
    for k, (lab, im) in enumerate(shots[:4]): sheet.paste(im, (k * 210, r * 210))
sheet.save(os.path.join(here, 'out', 'motion_sheet.png')); print([(pid, [l for l, _ in s]) for pid, s in rows])
