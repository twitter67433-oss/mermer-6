import json
f=json.load(open('/workspace/haber-data/fomc.json')); b=json.load(open('/workspace/haber-data/bls_hist.json'))
cpi27="2027-01-13 2027-02-11 2027-03-10 2027-04-13 2027-05-12 2027-06-10 2027-07-14 2027-08-11 2027-09-14 2027-10-14 2027-11-10 2027-12-10".split()
nfp27="2027-01-08 2027-02-05 2027-03-05 2027-04-02 2027-05-07 2027-06-04 2027-07-02 2027-08-06 2027-09-03 2027-10-08 2027-11-05 2027-12-03".split()
allev=[{"k":"FOMC","d":e["d"],"t":"14:00"} for e in f]+[{"k":e["k"],"d":e["d"],"t":"08:30"} for e in b]+[{"k":"CPI","d":d,"t":"08:30"} for d in cpi27]+[{"k":"NFP","d":d,"t":"08:30"} for d in nfp27]
allev=sorted({(e["k"],e["d"]):e for e in allev}.values(),key=lambda e:(e["d"],e["k"]))
json.dump(allev,open('/workspace/haber-data/cal_full.json','w'))
print(len(allev))
