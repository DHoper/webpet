"""技能：把擴充功能那一邊的 Math.random 固定成很小，等每分鐘的檢查觸發，確認東西有掉出來或進背包。
跑法：python3 skills.py penguin,shiba,chihuahua"""
import asyncio, sys, os, json
from playwright.async_api import async_playwright
EXT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'extension'))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
async def run(p, pet):
    ctx = await p.chromium.launch_persistent_context(f'/tmp/wp-skill-{pet}', executable_path=CHROME, headless=True,
        args=[f'--disable-extensions-except={EXT}', f'--load-extension={EXT}', '--headless=new'], viewport={'width': 1100, 'height': 700})
    await asyncio.sleep(1)
    sw = ctx.service_workers[0] if ctx.service_workers else await ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    ext = await ctx.new_page(); await ext.goto(f'chrome-extension://{eid}/popup.html'); await ext.wait_for_timeout(400)
    await ext.evaluate("""(pet) => { const ST = WEBPET_STATE, s = ST.fresh(); s.owned[pet] = ST.newPet(pet, 'adult'); s.active = pet;
      s.owned[pet].needs = { hunger: 90, clean: 90, mood: 90, energy: 90 }; return chrome.storage.local.set({ webpet_state: s }); }""", pet)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://127.0.0.1:8794/page.html'); await pg.wait_for_timeout(2500)
    cdp = await ctx.new_cdp_session(pg)
    ctxs = []
    cdp.on('Runtime.executionContextCreated', lambda e: ctxs.append(e['context']))
    await cdp.send('Runtime.enable'); await pg.wait_for_timeout(300)
    iso = [c for c in ctxs if c.get('auxData', {}).get('type') == 'isolated']
    for c in iso: await cdp.send('Runtime.evaluate', {'expression': 'Math.random = () => 0.001', 'contextId': c['id']})
    await pg.bring_to_front()
    await pg.wait_for_timeout(66000)
    # 點掉掉在地上的東西
    host = "document.querySelector('div[data-webpet]')"
    st = await ext.evaluate("chrome.storage.local.get('webpet_state').then(r => r.webpet_state)")
    print(pet, 'coins', st['coins'], 'inv', {k: v for k, v in st['inv'].items() if v}, 'bucket', [f['sp'] for f in st['fish']['bucket']], 'state', await pg.evaluate(host + ".dataset.state"))
    await pg.screenshot(path=f'out/skill_{pet}.png')
    print('ERR', errs)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        for pet in (sys.argv[1] if len(sys.argv) > 1 else 'penguin,shiba,chihuahua').split(','):
            await run(p, pet)
asyncio.run(main())
