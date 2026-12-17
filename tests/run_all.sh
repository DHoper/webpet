#!/bin/bash
# 回歸測試，分兩段（各自在 8 分鐘內跑完）：
#   bash run_all.sh popup   小視窗、存檔類（快）
#   bash run_all.sh page    網頁上的寵物、soak（慢）
#   bash run_all.sh behave  行為稽核：怕游標、摸摸、逗貓、洗澡、撿球、喜歡／怕的網頁
#   bash run_all.sh         兩段都跑
# 只印每個測試的最後一行（ERR、PROBLEMS、[]＝沒有錯）
cd "$(dirname "$0")"
PART=${1:-all}
python3 csp_server.py >/dev/null 2>&1 & SRV=$!
sleep 1
run() { printf '%-12s ' "$1"; timeout 200 python3 $1.py 2>&1 | grep -v proxy | grep -E "ERR|PROBLEMS|^\[|coins|after reel|derby" | tail -1 | cut -c1-120; }
if [ "$PART" != page ] && [ "$PART" != behave ]; then
  for t in world_test merge_test sinks_test give_test store_test store_fuzz content_test todo_test talent_test; do printf '%-12s ' $t; node $t.js | tail -1; done
  for t in popup_all oldsave tank_breed decor_test buyer_test derby_test backup_test farm_scene a11y_test race_test ach_test badge_test popup_size dig_test share_test gem_test farm_stage_test font_more_test econ_test feedback_test; do run $t; done
fi
if [ "$PART" = behave ] || [ "$PART" = all ]; then
  for t in fear_test rub_test play_test behavior_audit sleep_sync_test; do run $t; done
fi
if [ "$PART" != popup ] && [ "$PART" != behave ]; then
  for t in angle_test fish_flow fish_ui_test placed_new_test chat_test edge_test ledge_test hop_test solid_test photo_test layout_test visit_test climb_test reach_test close_test talk_test drag_test real_audit real_motion stay_test talk_level_test; do run $t; done
  printf '%-12s ' menu; timeout 150 python3 menu_click.py cat_grey 2>&1 | grep "ERR" | tail -1
  printf '%-12s ' soak; timeout 300 python3 soak.py ${SOAK:-6} ${SOAK_PETS:-cat_grey,shiba,cockatiel,horse,cow} 2>&1 | grep PROBLEMS
fi
kill $SRV
