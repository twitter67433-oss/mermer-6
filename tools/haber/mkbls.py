import re,json,datetime
A="/cursor/stores/user/grok-bot/agents/c5e6356f-a221-4da7-832e-94898543769a/assets"
files={2021:"01M8SA7GP7H6DWVACK3XVCVQF8",2022:"01M8SA7H2JSREZA1Y3XW826BKD",2023:"01M8SA7GVJRAGDHN5BAB9QTF8V",2024:"01M8SA7G37RSJQQ02Q5CX3WAHP",2025:"01M8SA79WJ540P13KFGBVAK68Z",2026:"01M8SA7E1CDJB86M7NTNPC2FJ5"}
ev=[]
for y,f in files.items():
    for l in open(A+"/"+f+".txt",encoding="utf8"):
        m=re.match(r"\| \w+, (\w+) (\d+), (\d{4}) \| (\d\d:\d\d) (AM|PM) \| (Employment Situation|Consumer Price Index) for ",l)
        if m:
            d=datetime.datetime.strptime(f"{m.group(1)} {m.group(2)} {m.group(3)}","%B %d %Y").date().isoformat()
            tm=m.group(4); 
            ev.append({"k":"CPI" if m.group(6).startswith("Consumer") else "NFP","d":d,"t":tm+(" PM" if m.group(5)=="PM" else "")})
ev.sort(key=lambda e:(e["d"],e["k"]))
json.dump(ev,open("/workspace/haber-data/bls_hist.json","w"))
from collections import Counter
print(len(ev),Counter((e["k"],e["d"][:4]) for e in ev)); print([e for e in ev if e["t"]!="08:30"])
