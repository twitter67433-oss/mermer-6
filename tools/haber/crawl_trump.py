import re,json,base64,time,urllib.request,html,sys
out='/workspace/haber-data/trump.jsonl'
seen=set(); n=0
try:
    for l in open(out): seen.add(json.loads(l)['id'])
except: pass
cur='2026-12-02 00:00:00'; f=open(out,'a')
def get(u):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read().decode()
        except Exception as e: time.sleep(3)
    return ''
while True:
    c=base64.b64encode(json.dumps({'status_created_at':cur,'_pointsToNextItems':True},separators=(',',':')).encode()).decode()
    h=get('https://www.trumpstruth.org/?sort=desc&per_page=100&cursor='+c)
    blocks=h.split('<div class="status" data-status-url=')[1:]
    if not blocks: break
    oldest=None; new=0
    for b in blocks:
        m=re.match(r'"https://www.trumpstruth.org/statuses/(\d+)"',b); t=re.search(r'<time datetime="([^"]+)"',b)
        if not m or not t: continue
        body=re.search(r'<div class="status__content"[^>]*>(.*?)</div>',b,re.S)
        txt=html.unescape(re.sub(r'<[^>]+>',' ',body.group(1))) if body else ''
        txt=re.sub(r'\s+',' ',txt).strip()[:400]
        iso=t.group(1); oldest=iso
        if m.group(1) in seen: continue
        seen.add(m.group(1)); new+=1
        f.write(json.dumps({'id':m.group(1),'t':iso,'x':txt},ensure_ascii=False)+'\n')
    f.flush(); n+=1
    print(n,oldest,len(blocks),new,flush=True)
    if not oldest or oldest<'2022-01-01': break
    cur=oldest[:19].replace('T',' ')
    time.sleep(0.4)
