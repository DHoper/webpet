"""家：養很多隻時的小視窗動物頁（有的餓、有的髒、有的做好東西、一隻在旅行）。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SETUP = """for(const id of ['cat_grey','hen','cow','sheep','shiba','hamster','horse','penguin','capy'])s.owned[id]=S.newPet(id,'adult');
s.owned.rabbit=S.newPet('rabbit','baby'); s.active='cat_grey'; s.coins=800;
const now=Date.now(),H=3600e3; s.owned.hen.home={t:now-13*H,n:0}; s.owned.cow.home={t:now-30*H,n:0}; s.owned.sheep.home={t:now-2*H,n:0};
s.owned.shiba.needs.hunger=12; s.owned.hamster.needs.clean=20; s.owned.capy.needs.mood=25; s.owned.penguin.home={t:now-25*H,n:0};
s.explore={day:'',energy:0,grid:[],found:{},trip:{id:'tw',pet:'horse',bento:'salad',start:now-H/2,end:now+H/2}};"""
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 1000})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(500)
    while pg.locator('.sheet button:has-text("好")').count(): pg.locator('.sheet button:has-text("好")').first.click(); pg.wait_for_timeout(200)   # 打開時補解鎖的成就卡
    pg.evaluate(f"(()=>{{const S=WEBPET_STATE;const s=S.fresh();{SETUP}s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
    pg.reload(); pg.wait_for_timeout(1200)
    pg.screenshot(path='out/home.png', full_page=True)
    pg.click('#collect-all'); pg.wait_for_timeout(300); print('after collect', pg.evaluate("JSON.stringify(st.inv)"))
    pg.click('#care-all'); pg.wait_for_timeout(300)
    pg.click('.ps:nth-child(3)'); pg.wait_for_timeout(300); pg.screenshot(path='out/home_cow.png', clip={'x':0,'y':0,'width':404,'height':420})
    pg.click('#rename'); pg.fill('#name-in', '花花'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); print('nick', pg.evaluate('st.owned.cow.nick'), pg.inner_text('#pet-name'))
    pg.screenshot(path='out/home_name.png', clip={'x':0,'y':0,'width':404,'height':420})
    pg.click('#out-btn'); pg.wait_for_timeout(400); print('active', pg.evaluate('st.active'))
    pg.screenshot(path='out/home2.png', full_page=True)
    print('ERR', errs)
