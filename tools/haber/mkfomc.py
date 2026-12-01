import re,json,datetime,calendar
h=open('/tmp/fomc.html',encoding='utf8').read()
secs=[(m.group(1),m.start()) for m in re.finditer(r'<h4><a id="[^"]*">(\d{4}) FOMC Meetings</a></h4>',h)]
secs.sort(key=lambda s:s[1]); ev=[]
M={m:i for i,m in enumerate(calendar.month_name) if m}
for i,(y,p) in enumerate(secs):
    end=min([q for _,q in secs if q>p]+[len(h)]) 
    seg=h[p:end]
    # each meeting: month div + date div
    for m in re.finditer(r'fomc-meeting__month[^>]*>\s*<strong>([A-Za-z/]+)</strong>.*?fomc-meeting__date[^>]*>\s*([0-9\-–]+)(\*?)',seg,re.S):
        mon=m.group(1); rng=m.group(2); star=m.group(3)
        mo=mon.split('/')[-1]; mo=[k for k in M if k.startswith(mo[:3])][0]
        if not re.search(r'[-–]',rng): continue
        last=int(re.split(r'[-–]',rng)[-1])
        d=datetime.date(int(y),M[mo],last)
        ev.append({"k":"FOMC","d":d.isoformat(),"t":"14:00","sep":bool(star)})
ev=sorted({e['d']:e for e in ev}.values(),key=lambda e:e['d'])
json.dump(ev,open('/workspace/haber-data/fomc.json','w'))
print(len(ev),[e['d'] for e in ev])
