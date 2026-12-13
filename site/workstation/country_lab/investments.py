"""Authenticated equity and multi-asset research using the installed, dated inputs."""
import json
import math
import os
import re
from functools import lru_cache
from pathlib import Path
from statistics import mean
import duckdb
import numpy as np
import pandas as pd
from django.conf import settings
from django.http import JsonResponse
from django.shortcuts import render
from . import equity_tools as equity
from . import investment_math as models
from . import investment_issuers

DATA=Path(os.getenv("GAAP_INVESTMENT_DATA", Path(__file__).resolve().parents[3]/"artifacts/gaapminder/investment-data"))
def page(request):
    return render(request, "investments.html", {"has_account": getattr(settings, "ACADEMIC_WORKSTATION", False)})

def rows(name,sql,args=()):
    target=DATA/(name+".parquet")
    with duckdb.connect() as conn:
        conn.execute("SET threads=1")
        result=conn.execute(sql,[str(target),*args])
        cols=[x[0] for x in result.description]
        return [dict(zip(cols,row)) for row in result.fetchall()]

@lru_cache(maxsize=1)
def geographical(vintage):
    return {r["id"]:r for r in json.loads((DATA/"geographic_indices.json").read_bytes())}

def geographical_indices():
    p=DATA/"geographic_indices.json"
    return geographical(p.stat().st_mtime_ns) if p.is_file() else {}

def value(q,k,default,lower,upper):
    v=float(q.get(k,default))
    if not math.isfinite(v) or not lower<=v<=upper:raise ValueError("Invalid "+k)
    return v

@lru_cache(maxsize=1)
def business_index(vintage):
    from collections import Counter
    records=rows("businesses","select ticker,company,busdesc,price_date from read_parquet(?) order by ticker")
    stop=set("the and for that with from this company companies its are also about have has through which their into what suggest looking portfolio investment investments firms stocks would long short horizon businesses want providing provides".split())
    doc_counts=Counter()
    corpus=[]
    for record in records:
        terms=Counter(w for w in re.findall(r"[a-z]{3,}",record['busdesc'].lower()) if w not in stop)
        doc_counts.update(terms.keys());corpus.append((record,terms))
    return corpus,{w:math.log(1+len(corpus)/n) for w,n in doc_counts.items()}

def match_businesses(brief):
    corpus,idf=business_index((DATA/'businesses.parquet').stat().st_mtime_ns)
    terms=set(re.findall(r"[a-z]{3,}",brief.lower()))
    ranked=[]
    for record,counts in corpus:
        hits=sorted(terms & counts.keys())
        if hits:
            score=sum(idf[w]*(1+math.log(counts[w])) for w in hits)/math.sqrt(max(1,len(counts)))
            ranked.append((score,dict(ticker=record["ticker"],company=record["company"],matched=", ".join(hits),description=record["busdesc"][:300],price_date=record["price_date"])))
    return [r for _,r in sorted(ranked,key=lambda pair:-pair[0])[:5]]

def query(request):
    try:
        q=request.GET; view=q.get("view","directory");term=q.get("q","")[:90].strip().lower()
        if view in ("competitors","links","sector-firms","cge-pilot","relation-sectors"):
            from . import industry_relations as rel
            if view=="competitors":return JsonResponse(rel.context(q.get("gvkey",""),q.get("currency") or None,int(q.get("limit",8))))
            if view=="links":return JsonResponse(rel.links(q.get("iso","USA"),q.get("sector",""),int(q.get("limit",8))))
            if view=="sector-firms":return JsonResponse(rel.sector_firms(q.get("iso","USA"),q.get("sector",""),q.get("currency") or None,int(q.get("limit",12))))
            if view=="relation-sectors":return JsonResponse({"sectors":rel.meta()["sectors"],"economies":rel.economies()})
            from . import simulation_relations as sr
            runs=json.loads((Path(__file__).resolve().parents[1]/"static"/"equities"/"cge-runs.json").read_bytes())
            run=next((r for r in runs if r["file"]==q.get("file","")),None)
            if run is None:return JsonResponse({"error":"Unknown CGE run."},status=404)
            return JsonResponse(sr.cge_pilot(run["region"],run["result"].get("sector_results")))
        if view=="issuer-research":
            report = investment_issuers.profile(rows, q)
            if report is None:
                return JsonResponse({"error":"This issuer identifier is absent from the Investment Tools release."}, status=404)
            return JsonResponse(report)
        if view=="issuer-search":
            output=investment_issuers.search(rows,term)
        elif view=="calendar":
            from .investment_calendar import calendar
            return JsonResponse(calendar())
        elif view=="proposal":
            output=match_businesses(term)
        elif view=="commodities":
            records=json.loads((DATA/"commodities.json").read_bytes())
            output=[r for r in records if term in r["market_and_exchange_names"].lower() and not re.search(r"bitcoin|ether|crypto|solana|dogecoin|litecoin|xrp",r["market_and_exchange_names"],re.I)]
        elif view=="insiders" and (DATA/"insiders_sec.parquet").is_file():
            with duckdb.connect() as db:
                sources=[str(DATA/(k+".parquet")) for k in ("insiders_sec","insiders") if (DATA/(k+".parquet")).is_file()]
                result=db.execute("""SELECT * FROM read_parquet(?,union_by_name=true) WHERE contains(lower(concat_ws(' ',ticker,issuer,insider,sic,transaction)),?) ORDER BY filing_date DESC,issuer,trade_date LIMIT 300""",[sources,term])
                output=[dict(zip([v[0] for v in result.description],r)) for r in result.fetchall()]
        elif view in ("analysts","managers","officers","categories","insiders","corporate_bonds","trace","options-chain","announced_events"):
            source={"options-chain":"option_sample"}.get(view,view)
            if view=="options-chain" and (DATA/"contracts.parquet").is_file():source="contracts"
            fields={"analysts":"symbol,company,currency","managers":"ticker,fund,manager,management_company,adviser",
                "officers":"ticker,company,executive,title","categories":"ticker,fund,category,objective",
                "insiders":"ticker,issuer,insider,sic,transaction","corporate_bonds":"issue,cusip,holding_fund",
                "trace":"symbol,issuer,cusip","options-chain":"ticker,issuer,side","announced_events":"company,headline"}
            orders={"insiders":"filing_date DESC","options-chain":"ticker,exdate,strike,side","officers":"fiscal_year DESC",
                "announced_events":"event_date DESC","trace":"cusip","categories":"fund","corporate_bonds":"issue","managers":"fund","analysts":"symbol"}
            output=rows(source,"select * from read_parquet(?) where contains(lower(concat_ws(' ',"+fields[view]+")),?) order by "+orders[view]+" limit 300",[term]) if (DATA/(source+".parquet")).is_file() else []
        elif view=="fund-lookthrough" and (DATA/"lookthrough.parquet").is_file():
            funds=q.get("funds","SPY,XLK").upper().split(",")
            if len(funds)>100:raise ValueError("Select at most 100 funds.")
            output=rows("lookthrough","select * from read_parquet(?) where upper(fund) in ("+",".join("?" for _ in funds)+")",funds)
        elif view in ("lookthrough","fund-lookthrough","executives"):
            source=DATA/("executives.json" if view=="executives" else "funds.json")
            records=json.loads(source.read_bytes()) if source.is_file() else []
            output=[r for r in records if term in " ".join(str(v) for v in r.values()).lower()]
            if view=="executives":output=output[:150]
        elif view=="news":
            from portal.news import wire
            data=wire()
            return JsonResponse({"rows":[r for r in data["items"] if term in " ".join(str(v) for v in r.values()).lower()][:150],
                                 "sources":data["sources"],"retrieved":data["retrieved_utc"]})
        elif view=="companies":
            output=rows("statements","""SELECT gvkey,ticker,name,fic,currency,sic,sic_description,datadate,revenue,net_income,assets FROM read_parquet(?)
            WHERE contains(lower(concat(ticker,' ',name,' ',fic,' ',sic_description)),?) QUALIFY row_number() over(partition by gvkey order by datadate desc,currency)=1 ORDER BY name LIMIT 150""",[term])
        elif view=="etf-categories":
            output=rows("directory","""SELECT market,exchange,count(*) listed FROM read_parquet(?) WHERE kind='%' AND status='A' AND contains(lower(concat(market,' ',exchange)),?) GROUP BY ALL ORDER BY listed DESC LIMIT 150""",[term])
        elif view=="earnings":
            output=rows("announcements","SELECT * FROM read_parquet(?) WHERE contains(lower(concat(ticker,' ',company)),?) ORDER BY reported_date DESC,gvkey LIMIT 150",[term])
        elif view=="sectors":
            output=rows("statements","""WITH s AS (select * from read_parquet(?) qualify row_number() over(partition by gvkey order by datadate desc,currency)=1)
                SELECT sic,sic_description,count(*) issuers FROM s WHERE contains(lower(concat(sic,' ',sic_description)),?) GROUP BY ALL ORDER BY issuers DESC LIMIT 150""",[term])
        elif view=="resolve":
            symbols=q.get("symbols","").upper().split(",")
            if len(symbols)>30:raise ValueError("Enter up to 30 symbols or GVKEY:issue pairs.")
            rows_out=[]
            for symbol in dict.fromkeys(symbols):
                symbol=symbol.strip()
                matches=rows("quotes","""SELECT * FROM read_parquet(?) WHERE (upper(ticker)=? OR concat(gvkey,':',iid)=?) AND currency=?
                    ORDER BY price_date DESC,gvkey,iid""",[symbol,symbol,q.get("currency","USD")])
                if not matches and (DATA/"fund_quotes.parquet").is_file():
                    matches=rows("fund_quotes","SELECT * FROM read_parquet(?) WHERE (upper(ticker)=? OR concat(gvkey,':',iid)=?) AND currency=? ORDER BY price_date DESC",[symbol,symbol,q.get("currency","USD")])
                if not matches:raise ValueError("No priced issue for "+symbol+". Choose another symbol or issue.")
                if len(matches)>1 and matches[0]["price_date"]==matches[1]["price_date"]:raise ValueError("Ambiguous ticker "+symbol+". Enter GVKEY:issue from Equity Search.")
                rows_out.append(dict(matches[0],symbol=symbol))
            output=rows_out
        elif view=="screen":
            args=[term,value(q,"minprice",0,0,1e10),value(q,"minvolume",0,0,1e12),q.get("currency","USD")]
            output=rows("quotes","""SELECT * FROM read_parquet(?) WHERE contains(lower(concat(ticker,' ',company)),?) AND price>=? AND volume>=? AND currency=? ORDER BY price_date DESC,volume DESC LIMIT 150""",args)
        elif view=="geo-indices":
            output=[]
            for rec in geographical_indices().values():
                series=rec["series"]
                recent,previous=series[-1],series[-2]
                adjacent=pd.Period(recent[0],freq="M")-1==pd.Period(previous[0],freq="M")
                output.append({**{k:v for k,v in rec.items() if k!="series"},"through":recent[0],"level":recent[1],"change":recent[1]/previous[1]-1 if adjacent else None})
        elif view=="indices":
            items=list(geographical_indices().values())+json.loads((DATA/"indices.json").read_bytes())
            if (DATA/"global_index_names.json").is_file():items+=json.loads((DATA/"global_index_names.json").read_bytes())
            items=[{k:v for k,v in r.items() if k!="series"} for r in items];output=[r for r in items if term in (r['name']+' '+r['ticker']).lower()][:250]
        elif view=="index-history":
            keys=q.get("keys","").split(",")
            geo=geographical_indices()
            if not 1<=len(keys)<=10 or not all(k in geo or re.fullmatch(r"G?[0-9]{6}",k) for k in keys):raise ValueError("Choose listed indices.")
            return JsonResponse({"series":{k:geo[k]["series"] if k in geo else json.loads((DATA/"series"/(k+".json")).read_bytes()) for k in keys}})
        else:
            filters={"stocks":["0","F"],"etfs":["%"],"us-etfs":["%"],"funds":["+","7","E","%"],"bonds":["3","6"],"options":["B"],"directory":[]}
            if view not in filters:raise ValueError("Unknown directory.")
            kinds=filters[view]
            conditions=["contains(lower(concat(ticker,' ',company,' ',issue,' ',isin,' ',exchange)),?)"]
            args=[term]
            if kinds:
                conditions.append("kind IN ("+",".join("?" for _ in kinds)+")");args+=kinds
            if view=="us-etfs":conditions.append("market='USA'")
            if q.get("active","yes")=="yes":conditions.append("status='A'")
            if q.get("market"):conditions.append('market=?');args.append(q['market'][:3].upper())
            if q.get("sic"):conditions.append('sic=?');args.append(q['sic'][:4])
            output=rows("directory","SELECT ticker,company,issue,instrument_type,market,exchange,status,sic,isin,gvkey,iid FROM read_parquet(?) WHERE "+" AND ".join(conditions)+" ORDER BY CASE WHEN lower(ticker)=? THEN 0 ELSE 1 END,company,iid LIMIT 150",[*args,term])
        return JsonResponse({"rows":output,"release":json.loads((DATA/"release.json").read_bytes())})
    except (ValueError,OSError,KeyError) as e:return JsonResponse({"error":"Input or reference file unavailable." if isinstance(e,OSError) else str(e)},status=400)

def ratio(x,y):return x/y if x is not None and y not in (None,0) else None
def diff(a,b):return None if a is None or b is None else a-b
def greater(x,y):return None if x is None or y is None else int(x>y)

def for_company(gvkey,currency,end):
    history=rows("statements","select * from read_parquet(?) where gvkey=? and currency=? and datadate<=? order by year desc limit 3",[gvkey,currency,end])
    if not history:return {"history":[]}
    a=history[0];b=history[1] if len(history)>1 and history[1]["year"]==a["year"]-1 else {}
    c=history[2] if len(history)>2 and b and history[2]["year"]==b["year"]-1 else {}
    extras=rows("annual_extras","select * from read_parquet(?) where gvkey=? and currency=? and datadate<=? order by datadate desc limit 12",[gvkey,currency,end])
    # Match equity issuance and shares to the fiscal endpoint.
    end_extra=next((r for r in extras if r["datadate"]==a["datadate"] and r["quarter"]==4),{})
    def metric(r,prior):
        start=prior.get("assets")
        average=(r["assets"]+start)/2 if r.get("assets") is not None and start is not None else None
        return [ratio(r.get("income_before_extra"),start),ratio(r.get("ocf"),start),ratio(r.get("long_term_debt"),average),
                ratio(r.get("current_assets"),r.get("current_liabilities")),ratio(diff(r.get("revenue"),r.get("cogs")),r.get("revenue")),ratio(r.get("revenue"),start)]
    x=metric(a,b);y=metric(b,c);issuance=end_extra.get("sstk")
    signals=dict(positive_ROA=greater(x[0],0),positive_operating_cash=greater(x[1],0),rising_ROA=greater(x[0],y[0]),
                 cash_exceeds_income=greater(x[1],x[0]),lower_leverage=greater(y[2],x[2]),higher_liquidity=greater(x[3],y[3]),
                 no_stock_sales=int(issuance==0) if issuance is not None else None,higher_gross_margin=greater(x[4],y[4]),higher_turnover=greater(x[5],y[5]))
    coverage=sum(v is not None for v in signals.values())
    dividends=[]
    if len(extras)>=4 and (pd.Timestamp(end)-pd.Timestamp(extras[0]["datadate"])).days<=150 and extras[0]["adj"] and extras[0]["adj"]>0:
        for r in extras:
            if r["dps"] is None or not r["adj"] or r["adj"]<=0 or (dividends and not 65<=(dividends[-1][0]-r["datadate"]).days<=120):break
            dividends.append([r["datadate"],r["dps"]*extras[0]["adj"]/r["adj"]])
    distress=[greater(0,a["net_income"]),greater(0,a["ocf"]),greater(a["liabilities"],a["assets"]),greater(a["current_liabilities"],a["current_assets"])]
    consensus=[]
    if (DATA/"analysts.parquet").is_file() and a.get("ticker") and a.get("fic")=="USA":
        consensus=rows("analysts","select mean_rating,buy_pct,rating_date,contributors,mean_target,currency from read_parquet(?) where symbol=? and rating_date::date<=? and rating_date::date>=cast(? as date)-interval 180 day",[a["ticker"],end,end])
    return {"analyst":consensus[0] if len(consensus)==1 else None,"history":history,"signals":signals,"coverage":coverage,"fscore":sum(signals.values()) if coverage==9 else None,
            "shares":end_extra.get('csho'),"dividends":dividends,"distress":100*mean(distress) if None not in distress else None}

def equity_report(request):
    try:
        q=request.GET;end=pd.Timestamp(q.get("end") or "today").date()
        return JsonResponse(for_company(q.get("gvkey","012141"),q.get("currency","USD"),end))
    except (TypeError,ValueError) as e:return JsonResponse({"error":str(e)},status=400)

@lru_cache(maxsize=2)
def benchmark(signature):
    return pd.read_csv(DATA/'benchmark.csv',parse_dates=['date']).set_index('date')

def portfolio(request):
    try:
        q=request.GET; legs=json.loads(q.get("legs","[]"));currency=q.get("currency","USD")
        if not isinstance(legs,list) or not 1<=len(legs)<=10 or currency not in ("USD","CAD"):raise ValueError("Select 1–10 issues in one reporting currency.")
        start=pd.Timestamp(q["start"]);end=pd.Timestamp(q["end"])
        if start>=end or (end-start).days>3660:raise ValueError("Choose a positive interval of up to ten years.")
        cash=value(q,"cash",0,0,1e12);risk=value(q,"risk",25,.01,300)/100;tax=value(q,"tax",20,0,100)/100
        capital=value(q,"capital",10000,1,1e12);goal=value(q,"goal",15000,0,1e15);contrib=value(q,"contribution",0,-1e9,1e9)
        years=int(value(q,"years",5,1,30));items=[];levels={};values=[];gain_rates=[]
        files=equity.partitions(request)
        if not files: raise ValueError("Academic price access is required.")
        for leg in legs:
            gvkey=str(leg['gvkey']);iid=str(leg['iid']);key=gvkey+'-'+iid
            if key in levels:raise ValueError("Combine lots into one position for return analysis.")
            qty=value(leg,'shares',1,1e-10,1e12);basis=leg.get('basis')
            if basis is not None:basis=value(leg,'basis',0,0,1e12)
            if gvkey.startswith("MF") and iid=="NAV" and currency=="USD" and gvkey[2:].isdigit():
                records=rows("fund_prices","select caldt,dnav,dret from read_parquet(?) where crsp_fundno=? order by caldt",[int(gvkey[2:])])
                if not records:raise ValueError("No CRSP fund NAV observations.")
                f=pd.DataFrame(records);f.index=pd.to_datetime(f.caldt);f["prccd"]=f.dnav
                if f.index.has_duplicates:raise ValueError("Duplicate dated fund NAVs.")
                tr=(1+f.dret.where(f.dret>=-1)).cumprod()
            else:
                f=equity.prices(files,gvkey,iid,currency)
                tr=(f.prccd/f.ajexdi.where(f.ajexdi>0)*f.trfd.where(f.trfd>0)).where(f.prccd>0)
            levels[key]=tr
            recent=f.loc[:end].dropna(subset=['prccd'])
            if recent.empty or (end-recent.index[-1]).days>8:raise ValueError("Select an earlier valuation date for "+key+". Last available close: "+(str(recent.index[-1].date()) if not recent.empty else "unavailable"))
            price=float(recent.prccd.iloc[-1]);values.append(price*qty);gain_rates.append(max(0,1-basis/price)*tax if basis is not None else 0)
            items.append(dict(key=key,shares=qty,price=price,price_date=str(recent.index[-1].date()),basis=basis))
        total=sum(values)+cash
        if cash:values.append(cash);gain_rates.append(0)
        weights=np.array(values)/total
        all_levels=pd.concat(levels,axis=1).sort_index()
        selected=all_levels.loc[start:end]
        selected=selected.loc[selected.notna().any(axis=1)]
        returns=selected.pct_change(fill_method=None).iloc[1:]
        common=returns.dropna()
        if len(common)<30:raise ValueError("Fewer than 30 matched daily returns. Select another interval or issue.")
        # Select a contiguous run so missing sessions never silently vanish from compounding.
        ids=returns.isna().any(axis=1).cumsum().loc[common.index]
        best_id=ids.value_counts().index[0];common=common.loc[ids==best_id].copy()
        if len(common)<30:raise ValueError("No contiguous matched history of at least 30 sessions.")
        if q.get("relations")=="only":
            try:
                from . import simulation_relations as sr
                windows=[('Financial crisis','2007-10-09','2009-03-09'),('COVID-19 selloff','2020-02-19','2020-03-23'),('2022 decline','2022-01-03','2022-10-12')]
                pairs=[(i,w) for i,w in zip(items,weights) if not i['key'].startswith('MF')]
                relations=sr.portfolio([p[0] for p in pairs],[p[1] for p in pairs],currency,common,start,end,
                    lambda g,i,c:equity.prices(files,g,i,c),models.monthly_returns,models.projection,capital,contrib,years,goal,windows,
                    q.get("shock_sector") or None,value(q,"shock_pct",-10,-50,50))
            except Exception as e:
                relations={"error":"Competitor and industry data unavailable: "+str(e)[:160]}
            return JsonResponse({"relations":relations,"names":list(common.columns),"currency":currency})
        if cash:common["Cash"]=0.
        opt=models.solve_allocations(common,risk,(weights,np.array(gain_rates)))
        arithmetic=common.to_numpy()@weights
        gross=(1+common).cumprod().to_numpy()@weights
        daily_values=np.cumprod(1+arithmetic); initial=selected.index[selected.index.get_loc(common.index[0])-1]
        dates=[str(initial.date()),*[str(d.date()) for d in common.index]]
        hist=[[dates[0],capital,capital]]+[[d,float(capital*a),float(capital*b)] for d,a,b in zip(dates[1:],gross,daily_values)]
        bench=benchmark((DATA/'benchmark.csv').stat().st_mtime_ns)
        for i,item in enumerate(items):
            col=common.iloc[:,i]
            item.update(weight=float(weights[i]),mean=float(col.mean()*252),vol=float(col.std()*np.sqrt(252)),total_return=float((1+col).prod()-1),
                        market=models.regression(col,bench) if currency=="USD" else None)
        stress=[]
        for label,left,right in [('Financial crisis','2007-10-09','2009-03-09'),('COVID-19 selloff','2020-02-19','2020-03-23'),('2022 decline','2022-01-03','2022-10-12')]:
            parts=[]
            for k,w in zip(levels,weights):
                s=levels[k].loc[left:right].dropna()
                ok=len(s)>1 and (s.index[0]-pd.Timestamp(left)).days<=4 and (pd.Timestamp(right)-s.index[-1]).days<=4
                parts.append(float(w*(s.iloc[-1]/s.iloc[0]-1)) if ok else None)
            stress.append(dict(event=label,start=left,end=right,impact=sum(parts) if None not in parts else None,contributions=parts))
        optimal=opt["optimal"]
        sims=models.projection(models.monthly_returns(common.index,arithmetic),capital,contrib,years,goal)
        alt=models.projection(models.monthly_returns(common.index,common.to_numpy()@optimal["weights"]),capital,contrib,years,goal) if optimal else None
        corr=common.iloc[:,:len(items)].corr().to_numpy()
        return JsonResponse(dict(items=items,total=total,labels=list(common.columns),cash=cash,weights=weights.tolist(),optimization=opt,
          correlation=[[equity.numeric(v) for v in row] for row in corr],stress=stress,history=hist,projection=sims,optimized_projection=alt,
          sessions=len(common),from_date=dates[0],to_date=dates[-1],requested_sessions=len(returns),benchmark_end=str(bench.index[-1].date()),
          tax_known=all(i['basis'] is not None for i in items)))
    except (KeyError,TypeError,ValueError,IndexError,OverflowError) as e:
        return JsonResponse({"error":str(e)},status=400)
