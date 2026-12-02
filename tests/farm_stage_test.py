# 作物分階段：每階段長完土就乾，要再澆水才會長下一階段；不澆水不會自己長完
import os, tempfile, json
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"])
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    r = sw.evaluate("""(()=>{const S=WEBPET_STATE,W=WEBPET_WORLD,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';W.ensure(s);s.inv.seed_carrot=1;
      const H=3600e3,T0=Date.now();const out=[];W.plant(s,0,'seed_carrot');const p=s.farm.plots[0];
      const at=(h)=>{const f=W.plotInfo(s,0,T0+h*H);return [h,f.step,f.steps,f.wet,f.ready,Math.round(f.t*100)];};
      out.push(at(5));                                   // 沒澆水：不長
      p.wetUntil=T0+5*H+6*H;p.last=T0+5*H; out.push(at(6)); out.push(at(20));   // 澆一次：只長完第一階段就乾
      p.wetUntil=T0+20*H+6*H;p.last=T0+20*H; out.push(at(30));
      p.wetUntil=T0+30*H+6*H;p.last=T0+30*H; out.push(at(40));
      p.wetUntil=T0+40*H+6*H;p.last=T0+40*H; out.push(at(50));   // 紅蘿蔔 4 階段：澆第 4 次才長完
      const h=W.harvest(s,0);return {out,h,old:(()=>{const s2=S.fresh();s2.farm={plots:[{crop:'rice',grown:7*H,wetUntil:0,last:T0,fert:false}]};W.ensure(s2);return [s2.farm.plots[0].stage,Math.round(s2.farm.plots[0].grown/H*10)/10]})()}})()""")
    print(json.dumps(r, ensure_ascii=False))
    o = r['out']
    if o[0][1] != 1 or o[0][5] != 0: errs.append('grew without water')
    if not (o[2][1] == 2 and o[2][3] is False): errs.append(f'one watering did more than one stage: {o[2]}')
    if o[4][4] or not o[5][4]: errs.append('not ready after watering every stage')
    if not r['h']: errs.append('harvest failed')
    if r['old'] != [1, 3.0]: errs.append(f'old save conversion wrong {r["old"]}')
    r2 = sw.evaluate("""(()=>{const S=WEBPET_STATE,W=WEBPET_WORLD,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';W.ensure(s);const H=3600e3,T=Date.now();
      // 會再長：番茄收完回到最後一階段，共收三次
      s.inv.seed_tomato=1;W.plant(s,0,'seed_tomato');const p=s.farm.plots[0];const picks=[];
      for(let k=0;k<4;k++){p.stage=W.CROPS.tomato.stages;const h=W.harvest(s,0);picks.push(h?[h.again,s.farm.plots[0].crop]:null);}
      // 照顧加成：沒乾太久多收一個；乾很久就沒有
      s.inv.seed_carrot=2;W.plant(s,1,'seed_carrot');const q=s.farm.plots[1];q.stage=W.CROPS.carrot.stages;q.dryMs=0;const good=W.harvest(s,1);
      W.plant(s,2,'seed_carrot');const q2=s.farm.plots[2];q2.stage=W.CROPS.carrot.stages;q2.dryMs=9*H;const bad=W.harvest(s,2);
      // 灑水器：前六塊自己澆，第七塊不會
      s.gear.sprinkler=true;while(s.farm.plots.length<7)s.farm.plots.push({crop:null,stage:0,grown:0,wetUntil:0,last:T,fert:false});
      s.inv.seed_hay=2;W.plant(s,3,'seed_hay');W.plant(s,6,'seed_hay');const a=s.farm.plots[3],b=s.farm.plots[6];a.last=b.last=T;
      const fa=W.plotInfo(s,3,T+7*H),fb=W.plotInfo(s,6,T+7*H);
      return {picks,good:good.cared,bad:bad.cared,spr:[fa.ready,fb.step]}})()""")
    print(json.dumps(r2, ensure_ascii=False))
    if [x[0] for x in r2['picks'][:3]] != [True, True, False] or r2['picks'][3] is not None: errs.append(f"tomato regrow wrong {r2['picks']}")
    if not r2['good'] or r2['bad']: errs.append('care bonus wrong')
    if r2['spr'] != [True, 1]: errs.append(f"sprinkler wrong {r2['spr']}")
    print(errs)
