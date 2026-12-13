"""Local end-of-day equity analysis. Only completed parquet partitions are read."""
from functools import lru_cache
from pathlib import Path
import json
import math
import os
import duckdb
import numpy as np
import pandas as pd
from django.http import JsonResponse
from django.shortcuts import render
from . import technical

ROOT=Path(os.environ.get('GAAP_EQUITY_DATA',Path(__file__).resolve().parents[3]/'artifacts/daily-equities'))
STRATEGIES={'schedule':'Scheduled accumulation','trend':'50/200-session moving-average trend','breakout':'Prior 20-session high breakout','reversion':'RSI(14) below 30','momentum':'Positive 63-session momentum'}
def partitions(request):
    # This interface runs in the local academic Lab; hosted deployments default to demonstration only.
    from django.conf import settings
    local = request.META.get('REMOTE_ADDR') in {'127.0.0.1', '::1'}
    if not local or request.headers.get('Forwarded') or request.headers.get('X-Forwarded-For'):
        return ()
    if not (settings.DEBUG or getattr(settings, 'ACADEMIC_WORKSTATION', False)) or os.environ.get('AWS_LAMBDA_FUNCTION_NAME'):
        return ()
    return tuple((str(f), f.stat().st_mtime_ns) for f in sorted(ROOT.glob('*.parquet')))
DEMO={'gvkey':'DEMO','iid':'01','curcdd':'USD','ticker':'DEMO','company':'Illustrative equity · simulated data','first_date':'2022-01-03','last_date':'2025-12-31'}
def demo_prices():
    idx=pd.bdate_range(DEMO['first_date'],DEMO['last_date']);rng=np.random.default_rng(1009)
    c=100*np.exp(np.cumsum(rng.normal(.00025,.012,len(idx))));o=c*np.exp(rng.normal(0,.003,len(c)))
    return pd.DataFrame(dict(prccd=c,prcod=o,prchd=np.maximum(c,o)*1.003,prcld=np.minimum(c,o)*.995,cshtrd=rng.integers(10000,30000,len(c)),ajexdi=1.,trfd=1.,prcstd='demo'),index=idx)

def read(files,query,params):
    with duckdb.connect() as db:return db.execute(query,[[name for name, modified in files],*params]).df()
@lru_cache(maxsize=2)
def directory(files):
    if not files:return []
    from django.conf import settings
    index = getattr(settings, 'ACADEMIC_PRICE_INDEX', None)
    if index and (index / 'release.sha256').is_file():
        return json.loads((index / 'catalog.json').read_bytes())
    return read(files,"select gvkey,iid,curcdd, arg_max(tic,datadate) ticker,arg_max(conm,datadate) company,min(datadate)::varchar first_date,max(datadate)::varchar last_date from read_parquet(?) group by all order by company",[]).to_dict('records')
def import_coverage(files):
    if not files:
        return None
    try:
        report = json.loads((ROOT / 'verification.json').read_bytes())
    except (ValueError, OSError):
        return None
    dates = [part for key, part in report['partitions'].items() if key.isdigit() and part['rows']]
    return {'rows': report['annual_rows'], 'years': len(dates),
            'first': min((p['first'] for p in dates), default=None),
            'last': max((p['last'] for p in dates), default=None),
            'complete': report['year_files_complete']}


def page(request):return render(request,'equities.html')
def catalog(request):
    files=partitions(request);terms=request.GET.get('q','').lower();all_issues=directory(files) or [DEMO]
    matches = [x for x in all_issues if terms in (str(x['ticker'])+' '+str(x['company'])+' '+x['gvkey']).lower()]
    if not terms:
        matches.sort(key=lambda x: (x['gvkey'], x['iid'], x['curcdd']) != ('001690', '01', 'USD'))
    return JsonResponse({'issues':matches[:100],
    'count':len(all_issues),'coverage':import_coverage(files),'partitions':[Path(name).stem for name, modified in files],'studies':technical.NAMES,'strategies':STRATEGIES})
@lru_cache(maxsize=8)
def prices(files,gvkey,iid,currency):
    if gvkey=='DEMO':return demo_prices()
    if not files:raise ValueError('Daily import pending. Completed equity partitions appear automatically.')
    from django.conf import settings
    index = getattr(settings, 'ACADEMIC_PRICE_INDEX', None)
    if index and (index / 'release.sha256').is_file() and gvkey.isascii() and gvkey.isdecimal() and len(gvkey) <= 12:
        shard = index / f'{int(gvkey) % 64}.parquet'
        if shard.is_file():
            files = ((str(shard), shard.stat().st_mtime_ns),)
    f=read(files,"select distinct datadate,prccd,prcod,prchd,prcld,cshtrd,ajexdi,trfd,prcstd from read_parquet(?) where gvkey=? and iid=? and curcdd=? order by datadate",[gvkey,iid,currency])
    if f.empty:raise ValueError('No daily records for this security and currency.')
    if f.datadate.duplicated().any():raise ValueError('Conflicting records for the same session; series withheld.')
    return f.set_index('datadate')
def adjusted(f):
    factor=f.ajexdi.where(f.ajexdi>0)
    return pd.DataFrame({'open':f.prcod/factor,'high':f.prchd/factor,'low':f.prcld/factor,'close':f.prccd/factor,'volume':f.cshtrd*factor},index=f.index)
def frame(request):
    g=request.GET
    return prices(partitions(request),g.get('gvkey',''),g.get('iid',''),g.get('currency','USD'))
def numeric(x):return float(x) if pd.notna(x) and math.isfinite(x) else None
def chart(request):
    try:
        f=frame(request);g=request.GET;name=g.get('study','RelativeStrengthIndex');n=int(g.get('window',14));a=adjusted(f)
        series=technical.calculate(a,name,n,float(g['limit']) if g.get('limit') else None,float(g['factor']) if g.get('factor') else None)
        data=pd.concat([f.prccd.rename('raw_close'),a.close.rename('split_basis'),series.add_prefix('study:'),a[['open','high','low','volume']].add_prefix('bar:')],axis=1)
        data=data.loc[g.get('start') or None:g.get('end') or None]
        return JsonResponse({'columns':list(data.columns),'rows':[[i.date().isoformat(),*[numeric(v) for v in row]] for i,row in zip(data.index,data.to_numpy())],
        'source':'Simulated OHLCV demonstration' if g.get('gvkey')=='DEMO' else 'Academic WRDS Compustat North America, comp.secd','method':technical.ALIASES.get(name,name),'basis':'OHLC divided by AJEXDI; volume multiplied by AJEXDI. Raw close is PRCCD. Missing readings remain blank.'})
    except (ValueError,TypeError,KeyError,OverflowError) as e:return JsonResponse({'error':str(e)},status=400)
def simulate(f,start,sale,shares,trades,commission,exchange,sec,rule):
    if not 1<=trades<=shares<=100000000 or trades>1000 or rule not in STRATEGIES:raise ValueError('Enter 1–1,000 purchases and at least one whole share per purchase.')
    if not all(math.isfinite(x) and x>=0 for x in [commission,exchange,sec]):raise ValueError('Fees must be finite and nonnegative.')
    a=adjusted(f);c=a.close
    eligible=pd.Series(True,index=f.index)
    if rule=='trend':eligible=c.rolling(50).mean()>c.rolling(200).mean()
    elif rule=='breakout':eligible=c>a.high.shift().rolling(20).max()
    elif rule=='reversion':eligible=technical.calculate(a,'RelativeStrengthIndex').iloc[:,0]<30
    elif rule=='momentum':eligible=c>c.shift(63)
    eligible=eligible.shift(fill_value=False) if rule!='schedule' else eligible
    exit_rows=f.loc[sale:]
    if exit_rows.empty:raise ValueError('No reported close on or after the requested sale date.')
    sell=exit_rows.iloc[0];sell_date=exit_rows.index[0]
    dates=f.index[(f.index>=pd.Timestamp(start))&(f.index<sell_date)&eligible][:trades]
    if len(dates)!=trades:raise ValueError(f'Only {len(dates)} qualifying purchase sessions before sale; {trades} requested.')
    ledger=[];outflow=0.;units=0.;gross_tr=0.;has_tr=True
    for i,day in enumerate(dates):
        buy=f.loc[day];qty=shares//trades+int(i<shares%trades)
        if not all(pd.notna(v) and v>0 for v in (buy.ajexdi,sell.ajexdi,buy.prccd,sell.prccd)):raise ValueError('Missing executable close or split adjustment.')
        gross=qty*buy.prccd;fee=commission+qty*exchange
        units+=qty*buy.ajexdi/sell.ajexdi;outflow+=gross+fee
        if pd.notna(buy.trfd) and buy.trfd>0 and pd.notna(sell.trfd) and sell.trfd>0:gross_tr+=gross*(sell.prccd/sell.ajexdi*sell.trfd)/(buy.prccd/buy.ajexdi*buy.trfd)
        else:has_tr=False
        ledger.append([str(day.date()),'Buy',qty,buy.prccd,fee,-gross-fee])
    gross=units*sell.prccd;fee=commission+units*exchange+gross*sec/1e6;net=gross-fee
    ledger.append([str(sell_date.date()),'Sell',units,sell.prccd,fee,net])
    return {'ledger':ledger,'outflow':outflow,'net_sale':net,'profit':net-outflow,'holding_period_return':net/outflow-1,
            'gross_reinvested_return':gross_tr/sum(-x[5]-x[4] for x in ledger[:-1])-1 if has_tr else None}
def _relations(kind,gvkey,iid,currency,start,end,run,prices_fn):
    """Competitors and industry baskets for the trade simulation or validation; never blocks the main result."""
    if gvkey=='DEMO':return {'error':'Competitors are unavailable for the simulated demonstration issue.'}
    try:
        from . import simulation_relations as sr
        return (sr.trade if kind=='trade' else sr.validation)(gvkey,iid,currency,start,end,run,prices_fn)
    except Exception as e:
        return {'error':'Competitor and industry data unavailable: '+str(e)[:160]}
def backtest(request):
    try:
        g=request.GET
        result=simulate(frame(request),g['start'],g['sale'],int(g['shares']),int(g['trades']),float(g['commission']),float(g['exchange']),float(g['sec']),g['strategy'])
        if g.get('relations')=='only':
            files=partitions(request);cur=g.get('currency','USD')
            run_rule=lambda gv,ii:simulate(prices(files,gv,ii,cur),g['start'],g['sale'],int(g['shares']),int(g['trades']),float(g['commission']),float(g['exchange']),float(g['sec']),g['strategy'])
            return JsonResponse({'relations':_relations('trade',g.get('gvkey',''),g.get('iid',''),cur,g['start'],g['sale'],run_rule,lambda gv,ii,c:prices(files,gv,ii,c))})
        return JsonResponse(result)
    except (ValueError,TypeError,KeyError,OverflowError) as e:return JsonResponse({'error':str(e)},status=400)


def validation(request):
    from .equity_ml import validate
    try:
        g=request.GET
        c=adjusted(frame(request)).close.loc[g.get('start') or None:g.get('end') or None]
        result=validate(c,int(g.get('horizon',10)),float(g.get('barrier',3))/100)
        if g.get('relations')=='only':
            files=partitions(request);cur=g.get('currency','USD')
            run=lambda gv,ii:validate(adjusted(prices(files,gv,ii,cur)).close.loc[g.get('start') or None:g.get('end') or None],int(g.get('horizon',10)),float(g.get('barrier',3))/100)
            return JsonResponse({'relations':_relations('validation',g.get('gvkey',''),g.get('iid',''),cur,g.get('start'),g.get('end'),run,lambda gv,ii,c:prices(files,gv,ii,c))})
        return JsonResponse(result)
    except (ValueError,KeyError,TypeError) as e:return JsonResponse({'error':str(e)},status=400)
