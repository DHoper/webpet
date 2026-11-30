# 每種作物：剛種（田的樣子）、小芽、長一半、成熟
FARM_SETUP="const W=WEBPET_WORLD; s.owned.sheep=S.newPet('sheep','adult'); s.active='sheep'; s.coins=5000; W.ensure(s);
while (s.farm.plots.length<12) s.farm.plots.push({crop:null,grown:0,wetUntil:0,last:0,fert:false});
const H=3600e3, now=Date.now(), P=s.farm.plots; s.inv.seed_carrot=3;
const set=(i,crop,frac,wet)=>Object.assign(P[i],{crop,grown:W.CROPS[crop].hours*H*frac,wetUntil:wet?now+3*H:0,last:now,fert:false});
['carrot','tomato','corn','strawberry'].forEach((c,i)=>set(i,c,.05,true)); ['rice','hay','carrot','tomato'].forEach((c,i)=>set(4+i,c,i<2?.05:.3,i%2==0)); ['corn','strawberry','rice','hay'].forEach((c,i)=>set(8+i,c,.3,true));" timeout 120 python3 farm_scene.py 2>&1
