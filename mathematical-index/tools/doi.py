import json,sys,urllib.request,urllib.parse,time
H={'User-Agent':'index-check/1.0'}
def get(u):
    for i in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=30))
        except Exception as e: err=e; time.sleep(2)
    return {'err':str(err)}
for d in sys.argv[1:]:
    if d.startswith('q:'):
        r=get('https://api.crossref.org/works?rows=3&select=DOI,title,author,issued,container-title&query.bibliographic='+urllib.parse.quote(d[2:]))
        for it in r.get('message',{}).get('items',[]): print('  Q',d[2:40],'|',it['DOI'],'|',(it.get('title') or [''])[0][:90],'|',(it.get('author') or [{}])[0].get('family'),'|',it.get('issued',{}).get('date-parts',[[0]])[0][0])
        continue
    r=get('https://api.crossref.org/works/'+urllib.parse.quote(d))
    m=r.get('message')
    if not m: print(d,'| NOT FOUND',r.get('err','')); continue
    print(d,'|',(m.get('title') or [''])[0][:100],'|',(m.get('author') or [{}])[0].get('family'),'|',m.get('issued',{}).get('date-parts',[[0]])[0][0],'|',(m.get('container-title') or [''])[0][:50])
