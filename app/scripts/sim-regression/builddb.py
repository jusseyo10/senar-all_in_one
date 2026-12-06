import re,sqlite3,sys,os
app=sys.argv[1]; out=sys.argv[2]
src=open(os.path.join(app,'scripts/start-local.mjs'),encoding='utf8').read()
files=[]
for m in re.finditer(r'runD1Sql\("([^"]+)"\)|file: "([^"]+)"(.*?allowFail: true)?',src):
    f=m.group(1) or m.group(2)
    allow=bool(m.group(3)) if m.group(2) else False
    if m.group(2):
        line=src[m.start():src.find('\n',m.start())]
        allow='allowFail: true' in line
    files.append((f,allow))
seen=set();order=[]
for f,a in files:
    if f in seen: continue
    seen.add(f);order.append((f,a))
if os.path.exists(out): os.remove(out)
db=sqlite3.connect(out)
for f,a in order:
    try: db.executescript(open(os.path.join(app,'drizzle',f),encoding='utf8').read())
    except Exception as e:
        if a: continue
        print('FAIL',f,e); raise
db.commit(); print('applied',len(order))
