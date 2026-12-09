import json, urllib.request, urllib.parse as up, concurrent.futures as cf, ssl, re
d = json.load(open('topiclinks.json')); U = {}
for t, ls in d.items():
    for l in ls: U.setdefault(l['u'], set()).add('topic: ' + t)
r = json.load(open('report2.json'))
for e in r['external']:
    for f in e['from']: U.setdefault(e['u'], set()).add(f.split('.run/')[1])
ctx = ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
def get(url, method='GET'):
    req = urllib.request.Request(url, method=method, headers={'User-Agent': 'link-checker/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=25, context=ctx) as x: return x.status
    except urllib.error.HTTPError as e: return e.code
    except Exception as e: return 'ERR ' + str(e)[:80]
def check(url):
    p = up.urlparse(url)
    if p.netloc == 'doi.org':
        doi = up.unquote(p.path[1:])
        s = get('https://api.crossref.org/works/' + up.quote(doi, safe='/'))
        if s == 200: return url, 'ok-crossref'
        s2 = get('https://doi.org/api/handles/' + up.quote(doi, safe='/'))
        return url, 'ok-handle' if s2 == 200 else f'DOI not found (crossref {s}, handle {s2})'
    if p.netloc == 'mathematical-index.ample.run':
        s = get(url.split('#')[0]); return url, 'ok' if s == 200 else f'status {s}'
    if p.netloc in ('scholar.google.com', 'search.crossref.org', 'zbmath.org') and p.query: return url, 'search-link'
    s = get(url, 'HEAD')
    if isinstance(s, int) and s in (403, 405, 501): s = get(url)
    return url, 'ok' if s in (200, 301, 302) else f'status {s}'
res = {}
with cf.ThreadPoolExecutor(12) as ex:
    for u, s in ex.map(check, U): res[u] = s
json.dump({u: [res[u], sorted(U[u])] for u in U}, open('linkcheck.json', 'w'), indent=1)
import collections
print(collections.Counter(v if not v.startswith(('status ERR', 'status 4', 'status 5', 'DOI')) else v.split(' ')[0] + ' ' + v.split(' ')[1][:10] for v in res.values()).most_common(20))
