import base64, gzip, hashlib, hmac, json, os
from pathlib import Path
import boto3
import time
from urllib.parse import parse_qs
from django.core.wsgi import get_wsgi_application
from django.test.client import RequestFactory
from django.conf import settings

root=Path(__file__).parent
db=Path('/tmp/financial/snapshot.duckdb')
os.environ.update(DJANGO_SETTINGS_MODULE='country_lab.settings',COUNTRY_LAB_DATABASE=str(db))
settings.DEBUG=False
settings.ALLOWED_HOSTS=['localhost']
app=get_wsgi_application()
factory=RequestFactory()

def reply(status, body, mime, headers=None):
    return {'statusCode':status,'headers':{'Content-Type':mime,'Cache-Control':'private, no-store',**(headers or {})},'body':base64.b64encode(body).decode(),'isBase64Encoded':True}

_cold=True
def handler(event,context):
    global _cold
    started=time.time(); cold=_cold; _cold=False
    path=event.get('rawPath','/'); method=(event.get('requestContext') or {}).get('http',{}).get('method','GET')
    try:
        response=_handle(event,context)
        status=response.get('statusCode')
    except Exception:
        status=500
        print(json.dumps({'log':'request','path':path,'method':method,'status':500,'ms':int((time.time()-started)*1000),'cold':cold,'error':True}))
        raise
    print(json.dumps({'log':'request','path':path,'method':method,'status':status,'ms':int((time.time()-started)*1000),'cold':cold,'bytes':len(response.get('body','')),'ua':str(event.get('headers',{}).get('user-agent',''))[:120],'country':event.get('headers',{}).get('cloudfront-viewer-country','')}))
    return response

def _track(event):
    payload=event.get('body','') or ''
    if event.get('isBase64Encoded'):
        try: payload=base64.b64decode(payload).decode()
        except Exception: payload=''
    if len(payload)>65536: return reply(413,b'',"text/plain")
    try: data=json.loads(payload)
    except ValueError: return reply(400,b'',"text/plain")
    events=data.get('events') if isinstance(data,dict) else None
    if not isinstance(events,list): return reply(400,b'',"text/plain")
    ua=str(event.get('headers',{}).get('user-agent',''))[:120]
    for item in events[:50]:
        if not isinstance(item,dict): continue
        clean={k:(v if isinstance(v,(int,float,bool)) else str(v)[:200]) for k,v in item.items() if k!='p' and isinstance(k,str)}
        props=item.get('p') if isinstance(item.get('p'),dict) else {}
        clean['p']={str(k)[:40]:(v if isinstance(v,(int,float,bool)) else str(v)[:200]) for k,v in list(props.items())[:24]}
        clean['ua']=ua; clean['log']='track'
        print(json.dumps(clean,ensure_ascii=True))
    return {'statusCode':204,'headers':{'Cache-Control':'no-store'},'body':''}

def _handle(event,context):
    path=event.get('rawPath','/')
    headers=event.get('headers',{})
    if path=='/api/track':
        if event['requestContext']['http']['method']!='POST': return reply(405,b'',"text/plain")
        return _track(event)
    portal=root/'portal'
    resources={'/':('home.html','text/html; charset=utf-8'),'/desk.js':('desk.js','text/javascript'),'/geography':('geography.json','application/json'),'/market-data':('market.json','application/json')}
    resources.update({'/research':('research.html','text/html; charset=utf-8'),'/research/':('research.html','text/html; charset=utf-8'),'/research.js':('research.js','text/javascript'),'/research-relations.js':('research-relations.js','text/javascript')})
    resources.update({'/beta':('beta.html','text/html; charset=utf-8'),'/beta/':('beta.html','text/html; charset=utf-8'),'/beta.js':('beta.js','text/javascript')})
    resources.update({'/tools':('tools.html','text/html; charset=utf-8'),'/tools/':('tools.html','text/html; charset=utf-8'),'/tools.js':('tools.js','text/javascript')})
    if path in resources:
        filename,mime=resources[path]
        return reply(200,(portal/filename).read_bytes(),mime)
    if path=='/factors':
        from portal.factors import factors
        freq=parse_qs(event.get('rawQueryString','')).get('freq',['monthly'])[0]
        try:
            data=factors(freq)
        except ValueError as exc:
            return reply(400,json.dumps({'error':str(exc)}).encode(),'application/json')
        except Exception as exc:
            return reply(502,json.dumps({'error':'The Kenneth R. French Data Library could not be reached. Try again shortly.'}).encode(),'application/json')
        return reply(200,json.dumps(data).encode(),'application/json',{'Cache-Control':'public, max-age=3600'})
    if path in ('/wire','/feed.rss','/feed.json'):
        from portal.news import wire,syndicate,combined
        data=wire()
        if path=='/wire':return reply(200,json.dumps(data).encode(),'application/json')
        return reply(200,syndicate(combined(data),'json' if path.endswith('json') else 'rss'),'application/feed+json' if path.endswith('json') else 'application/rss+xml')
    if path in ['/static/'+name for name in ('favicon.svg','lab.js','lab.css','lab2.css','ratios.js','track.js','peers.js','techan.min.js','exceljs.min.js','jspdf.umd.min.js','jspdf.plugin.autotable.min.js')]:
        f=root/path.lstrip('/')
        return reply(200,f.read_bytes(),{'.svg':'image/svg+xml','.js':'text/javascript','.css':'text/css'}[f.suffix])
    auth=headers.get('authorization','')
    secret=os.environ['AUTH_HASH']
    def signed(expiry):
        return hmac.new(bytes.fromhex(secret), ('session:'+expiry).encode(), hashlib.sha256).hexdigest()
    if path=='/signin' and event['requestContext']['http']['method']=='POST':
        payload=event.get('body','')
        if event.get('isBase64Encoded'): payload=base64.b64decode(payload).decode()
        form=parse_qs(payload)
        credentials=form.get('username',[''])[0]+':'+form.get('password',[''])[0]
        auth='Basic '+base64.b64encode(credentials.encode()).decode()
        if hmac.compare_digest(hashlib.sha256(auth.encode()).hexdigest(),secret):
            expiry=str(int(time.time())+3600)
            nxt=form.get('next',['/lab'])[0]
            if nxt not in ('/lab','/indices','/tools','/research'): nxt='/lab'
            return {'statusCode':303,'headers':{'Location':nxt,'Cache-Control':'no-store'},'cookies':['lab_session='+expiry+'.'+signed(expiry)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600'],'body':''}
    authorized=hmac.compare_digest(hashlib.sha256(auth.encode()).hexdigest(),secret)
    for cookie in event.get('cookies',[]):
        if cookie.startswith('lab_session='):
            expiry,_,signature=cookie[12:].partition('.')
            if expiry.isascii() and expiry.isdigit() and len(expiry)<=11 and int(expiry)>time.time():
                authorized |= hmac.compare_digest(signature,signed(expiry))
    if not authorized:
        if path in ('/industries','/securities','/prices','/relations','/index-catalog') or path.startswith('/index-series/'): return reply(401,json.dumps({'error':'Sign in to the Analysis Lab to load licensed market data.','signin':'/signin'}).encode(),'application/json')
        if path in ('/lab','/indices','/signin'):
            nxt=parse_qs(event.get('rawQueryString','')).get('next',[path])[0]
            if nxt not in ('/lab','/indices','/tools','/research'): nxt='/lab'
            return reply(401,b'<!doctype html><meta name="viewport" content="width=device-width"><title>GAAPMinder sign in</title><main style="max-width:32rem;margin:12vh auto;font:1.2rem Georgia"><h1>GAAPMinder</h1><form method="post" action="/signin"><input type="hidden" name="next" value="'+nxt.encode()+b'"><p><label>Username <input name="username" autocomplete="username" required></label></p><p><label>Password <input type="password" name="password" autocomplete="current-password" required></label></p><button>Sign in to the Analysis Lab</button></form></main>','text/html')
        return reply(401,b'Authorized Analysis Lab access required.','text/plain')
    if path=='/industries':
        from portal.factors import sic_catalog,sic_series
        q=parse_qs(event.get('rawQueryString',''))
        freq=q.get('freq',['monthly'])[0]
        try:
            data=sic_series(freq,q['sic'][0]) if 'sic' in q else sic_catalog(freq)
        except ValueError as exc:
            return reply(400,json.dumps({'error':str(exc)}).encode(),'application/json')
        except FileNotFoundError as exc:
            return reply(503,json.dumps({'error':'SIC industry portfolios are not loaded yet.'}).encode(),'application/json')
        return reply(200,json.dumps(data).encode(),'application/json')
    if path=='/relations':
        from portal.market_relations import market_context
        q=parse_qs(event.get('rawQueryString',''))
        try:
            data=market_context(q.get('gvkey',[''])[0],q.get('iid',[None])[0] or None)
        except ValueError as exc:
            return reply(400,json.dumps({'error':str(exc)}).encode(),'application/json')
        except FileNotFoundError as exc:
            return reply(503,json.dumps({'error':str(exc)}).encode(),'application/json')
        body=json.dumps(data,separators=(',',':')).encode()
        if 'gzip' in headers.get('accept-encoding','') and len(body)>1024:
            return reply(200,gzip.compress(body,compresslevel=3),'application/json',{'Content-Encoding':'gzip'})
        return reply(200,body,'application/json')
    if path in ('/securities','/prices'):
        from portal.prices import search,prices
        q=parse_qs(event.get('rawQueryString',''))
        try:
            data=prices(q.get('gvkey',[''])[0],q.get('iid',['01'])[0]) if path=='/prices' else search(q.get('q',[''])[0],q.get('sic',[''])[0],q.get('fic',[''])[0],q.get('limit',['40'])[0])
        except ValueError as exc:
            return reply(400,json.dumps({'error':str(exc)}).encode(),'application/json')
        except FileNotFoundError as exc:
            return reply(503,json.dumps({'error':str(exc)}).encode(),'application/json')
        body=json.dumps(data,separators=(',',':')).encode()
        if 'gzip' in headers.get('accept-encoding','') and len(body)>1024:
            return reply(200,gzip.compress(body,compresslevel=3),'application/json',{'Content-Encoding':'gzip'})
        return reply(200,body,'application/json')
    if path=='/indices':return reply(200,(portal/'indices.html').read_bytes(),'text/html; charset=utf-8')
    if path=='/index-catalog':return reply(200,(portal/'indices.json').read_bytes(),'application/json')
    if path.startswith('/index-series/') and path.split('/')[-1].isdigit():
        file=portal/'series'/(path.split('/')[-1]+'.json')
        if file.is_file():return reply(200,file.read_bytes(),'application/json')
    if path not in ('/lab','/api/meta','/api/lab','/api/companies','/api/refresh','/api/health'):
        return reply(404,b'Page unavailable','text/plain')
    if path=='/api/refresh':
        return reply(200,json.dumps({'state':'complete','snapshot_refresh_state':'archived','snapshot_ready':db.exists(),'promotion':{'state':'complete','message':'Hosted validated financial archive.'}}).encode(),'application/json')
    if path!='/lab' and not db.exists():
        db.parent.mkdir(exist_ok=True)
        tmp=db.with_suffix('.part')
        boto3.client('s3').download_file(os.environ['BUCKET'],'data/snapshot.duckdb',str(tmp))
        with tmp.open('rb') as stream:
            if hashlib.file_digest(stream,'sha256').hexdigest()!=os.environ['DATA_HASH']: raise ValueError('Dataset integrity check failed')
        os.utime(tmp, ns=(1794234306000000000, 1794234306000000000))
        stat=tmp.stat()
        (db.parent/'validation.json').write_text(json.dumps({'status':'passed','database':str(db),'database_signature':{'size':stat.st_size,'mtime_ns':stat.st_mtime_ns}}))
        tmp.replace(db)
    from django.core.handlers.base import BaseHandler
    from django.core.handlers.wsgi import WSGIHandler
    req=factory.get(('/' if path=='/lab' else path)+'?'+event.get('rawQueryString',''),HTTP_HOST='localhost')
    response=app.get_response(req)
    body=response.content
    if 'gzip' in headers.get('accept-encoding','') and len(body)>1024:
        return reply(response.status_code,gzip.compress(body,compresslevel=3),response['Content-Type'],{'Content-Encoding':'gzip'})
    return reply(response.status_code,body,response['Content-Type'])

