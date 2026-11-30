#!/bin/bash
# 回歸測試：一次跑完主要的測試，只印每個的最後一行（ERR、PROBLEMS）
cd "$(dirname "$0")"
python3 csp_server.py >/dev/null 2>&1 & SRV=$!
sleep 1
for t in popup_all oldsave tank_breed decor_test buyer_test weekly_test derby_test backup_test angle_test farm_scene a11y_test layout_test visit_test race_test ach_test badge_test; do
  printf '%-12s ' "$t"; timeout 200 python3 $t.py 2>&1 | grep -v proxy | grep -E "ERR|PROBLEMS|^\[|coins|after reel|derby" | tail -1 | cut -c1-120
done
printf '%-12s ' menu; timeout 150 python3 menu_click.py cat_grey 2>&1 | grep "ERR" | tail -1
printf '%-12s ' soak; timeout 600 python3 soak.py ${SOAK:-6} ${SOAK_PETS:-cat_grey,shiba,cockatiel,horse,cow} 2>&1 | grep PROBLEMS
kill $SRV
