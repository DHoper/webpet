"""rec.py <unit> anim=jobid ... : 記錄寶寶動畫 job id 到 jobs.json"""
import json, sys
j = json.load(open('jobs.json'))
d = j['baby_anim'].setdefault(sys.argv[1], {})
for kv in sys.argv[2:]:
    k, v = kv.split('='); d[k] = v
json.dump(j, open('jobs.json', 'w'), indent=1, ensure_ascii=False)
print(sys.argv[1], len(d))
