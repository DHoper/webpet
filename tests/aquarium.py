import os
import tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    getS = lambda: sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state)")
    # 舊存檔：魚缸放在網頁上 → 應該收回背包
    sw.evaluate("""(()=>{const S=WEBPET_STATE;const s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.owned.cat_grey.needs.energy=100;s.checkin.last=S.today();
      s.placed.push({id:1,item:'tank',x:.5});s.inv.tank=0;
      for(const sp of ['fi10','fi02','fi05','fi23','fi18','fi04'])S.catchFish(s,sp,Math.min(55,WEBPET_FISH[sp].cm[0]+6));
      s.fish.bucket.forEach(f=>{f.inTank=Date.now()-3*86400000});s.fish.tank=s.fish.bucket.splice(0,6);s.fish.dirt=80;s.fish.fedAt=0;s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(2500)
    s = getS(); print('migrated', s['inv'].get('tank'), [x['item'] for x in s['placed']])
    msg = lambda m: sw.evaluate(f"chrome.tabs.query({{}}).then(ts=>{{const t=ts.filter(t=>!t.url||t.url.includes('879')).pop();return chrome.tabs.sendMessage(t.id,{m})}})")
    msg("{type:'tank'}"); pg.wait_for_timeout(3000)
    pg.screenshot(path='out/aq1.png')
    # 魚缸位置（跟 fish.js 的預設算法一樣）
    st0 = pg.evaluate("document.querySelector('div[data-webpet]').dataset.state")
    px = int(st0.split()[2].split(',')[0])
    # 打開當下的寵物位置已經變了，從截圖看位置比較準：找木框顏色
    from PIL import Image
    im = Image.open('out/aq1.png').convert('RGB'); W, H = im.size
    xs = [x for x in range(W) if im.getpixel((x, 560)) == (216, 165, 126)]
    gx0, gx1 = min(xs), max(xs)
    ys = [y for y in range(H) if im.getpixel((gx0 + 2, y)) == (216, 165, 126)]
    gy0, gy1 = min(ys), max(ys)
    print('glass', gx0, gy0, gx1, gy1)
    head_y = gy0 - 22
    # 餵魚
    pg.mouse.click(gx1 - 150, head_y); pg.wait_for_timeout(200)
    pg.mouse.move((gx0 + gx1) / 2, gy0 + 60); pg.mouse.click((gx0 + gx1) / 2, gy0 + 60); pg.wait_for_timeout(1800)
    pg.screenshot(path='out/aq2.png')
    s = getS(); print('fed', s['stats']['tankFeeds'], 'hungry fedAt', s['fish']['fedAt'] > 0)
    # 擦玻璃
    pg.mouse.click(gx1 - 70, head_y); pg.wait_for_timeout(200)
    for i in range(40): pg.mouse.move(gx0 + 80, gy0 + 120, steps=3); pg.mouse.move(gx1 - 80, gy0 + 150, steps=3)
    pg.wait_for_timeout(500)
    s = getS(); print('dirt', s['fish']['dirt'], 'cleans', s['stats']['tankCleans'])
    pg.screenshot(path='out/aq3.png')
    # 拖標題列
    pg.mouse.move(gx0 + 60, head_y); pg.mouse.down(); pg.mouse.move(200, 200, steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    pg.screenshot(path='out/aq4.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    pg.screenshot(path='out/aq5.png')
    print('ERR', errs)
    ctx.close()
