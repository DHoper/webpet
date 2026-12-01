# 大中小三種尺寸：每隻動物和牠旁邊的碗、玩具、小窩、便便比例對不對；便便拖得動、點一下會掃掉
import os, sys, tempfile, io
from playwright.sync_api import sync_playwright
from PIL import Image
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
PETS = sys.argv[1:] or ['cat_grey', 'hamster', 'cockatiel', 'giraffe', 'hen', 'cow']
def st(pg):
    v = pg.evaluate("document.querySelector('body > div:last-child')?.dataset.state || ''").split()
    return v
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 700, "height": 300})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    rows = []
    for pet in PETS:
        row = []
        for size in 'sml':
            sw.evaluate(f"chrome.storage.sync.set({{webpet_settings:{{...WEBPET_DEFAULTS,size:'{size}',stay:true}}}})")
            sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned['{pet}']=S.newPet('{pet}','adult');s.active='{pet}';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s.inv.can=3;s.placed=[{{item:'ball',x:.12,id:1}},{{item:'bed',x:.82,id:2}}];s.poops=[{{x:.62,id:3}}];s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(1800)
            sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'care',action:'feed',food:'can'}).catch(()=>0))))")
            pg.wait_for_timeout(400); pg.mouse.click(300, 296); pg.wait_for_timeout(900)
            row.append(Image.open(io.BytesIO(pg.screenshot())))
            pg.close()
        rows.append(row)
    W, H = rows[0][0].size; k = 0.5
    sheet = Image.new('RGB', (int(W * k) * 3, int(H * k) * len(rows)), 'white')
    for r, row in enumerate(rows):
        for c, im in enumerate(row): sheet.paste(im.resize((int(W * k), int(H * k))), (c * int(W * k), r * int(H * k)))
    sheet.save('out/size_sheet.png')
    print(errs)
