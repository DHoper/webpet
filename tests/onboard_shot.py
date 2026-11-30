import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 700})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    pg = c.new_page(); pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(1200)
    pg.screenshot(path='out/onboard.png', full_page=True)
    pg.locator('.starter').nth(18).click(); pg.wait_for_timeout(500)
    pg.screenshot(path='out/onboard_pick.png')
    pg.click('#ob-go'); pg.wait_for_timeout(800)
    pg.screenshot(path='out/onboard_after.png', full_page=True)
    print('dots', pg.evaluate("[...document.querySelectorAll('.tabs button')].map(b=>b.textContent.trim()+(b.querySelector('.dot,.warn,[class*=dot]')?'•':''))"))
    print('badge', sw.evaluate("chrome.action.getBadgeText({})"))
    print('state', pg.evaluate("({coins:st.coins,inv:st.inv,checkin:st.checkin,ach:Object.keys(st.ach||{})})"))
    pg.evaluate("goTab('items')"); pg.wait_for_timeout(300); pg.screenshot(path='out/onboard_bag.png', full_page=True)
    pg.evaluate("goTab('ranch')"); pg.wait_for_timeout(300); pg.screenshot(path='out/onboard_ranch.png', full_page=True)
    q = c.new_page(); q.set_viewport_size({'width': 1000, 'height': 640}); q.goto("http://127.0.0.1:8794/page.html"); q.wait_for_timeout(3000)
    q.screenshot(path='out/onboard_page.png')
