"""Annual stock-flow scenarios using the verified, currency-specific financial panel."""
import json
import math
import os
from collections import Counter
from functools import lru_cache
from pathlib import Path
from statistics import median

import duckdb
from django.http import JsonResponse
from django.shortcuts import render

from . import forecast_macro

DATA = Path(os.getenv("GAAP_FORECAST_DATA", Path(__file__).resolve().parents[3]/"artifacts/gaapminder/forecast-data"))
FIELDS = ("revenue","cogs","net_income","cash","receivables","inventory","other_assets","assets","liabilities","equity","opening_difference","reconciled_equity","equity_adjustment","dividends","ocf","capex","funding","other_cash_flows","cash_change")
MODELS = {"firm","industry","economy"}


def page(request):
    return render(request,"forecast.html")


def file(year):
    path=DATA/f"year={year}"/"data_0.parquet"
    if not path.is_file():
        raise ValueError("Fiscal year unavailable")
    return str(path)


def rows(query, args):
    with duckdb.connect() as db:
        db.execute("SET threads=1")
        result=db.execute(query, args)
        keys=[f[0] for f in result.description]
        return [dict(zip(keys,r)) for r in result.fetchall()]


@lru_cache(maxsize=1)
def sic_names():
    return json.loads(Path(__file__).with_name("sic_reference.json").read_bytes())


def catalog(request):
    try:
        years=sorted(int(p.name[5:]) for p in DATA.glob("year=*"))
        year=int(request.GET.get("year",2025))
        code=request.GET.get("country","USA")
        currency=request.GET.get("currency","USD")
        table=file(year)
        choices=rows("select distinct fic,currency from read_parquet(?) where fic is not null and currency is not null order by 1,2",[table])
        industries=rows("select distinct coalesce(sic,'Unclassified') sic from read_parquet(?) where fic=? and currency=? order by 1",[table,code,currency])
        for entry in industries:
            entry["description"]=sic_names().get(entry["sic"],"No reported SIC" if entry["sic"]=="Unclassified" else "Description unavailable")
        text=request.GET.get("q","").strip()[:100]
        firms=rows("""select gvkey,name,ticker from read_parquet(?) where fic=? and currency=? and
          (contains(lower(coalesce(name,'')),lower(?)) or contains(lower(coalesce(ticker,'')),lower(?)) or gvkey=?)
          order by case when gvkey=? or upper(ticker)=upper(?) then 0 else 1 end,name limit 200""",
          [table,code,currency,text,text,text,text,text])
        return JsonResponse({"years":years,"choices":choices,"industries":industries,"firms":firms})
    except (ValueError,TypeError) as e:
        return JsonResponse({"error":str(e)},status=400)


def acceptable(r):
    if any(r[k] is None or not math.isfinite(r[k]) for k in ("assets","cash","liabilities","equity","revenue","net_income")):
        return "Incomplete opening statement"
    if r["assets"]<=0 or not 0<=r["cash"]<=r["assets"] or r["liabilities"]<0 or r["revenue"]<=0:
        return "Unsupported opening stock or revenue"
    if abs(r["assets"]-r["liabilities"]-r["equity"])>max(.01,.0001*r["assets"]):
        return "Opening statement does not reconcile"
    if r["ng"]<2 or r["nm"]<2:
        return "Too few growth or profitability observations"
    if r["financial"] and (r["ry"] is None or r["ry"]<=0):
        return "Revenue yield unavailable"
    return None


def project(r,horizon,shock,expense,payout):
    # Anchored component stocks and a fixed opening reconciliation item preserve double entry.
    fin=r["financial"]
    ar_known=not fin and r["ar"] is not None and r["receivables"] is not None and r["receivables"]>=0
    inv_known=not fin and all(r[k] is not None and r[k]>=0 for k in ("inv","inventory","cr"))
    other=r["assets"]-r["cash"]-(r["receivables"] if ar_known else 0)-(r["inventory"] if inv_known else 0)
    if other < -1e-7:
        raise ValueError("Opening asset components overlap or exceed total assets")
    gap=r["assets"]-r["liabilities"]-r["equity"]
    factor=math.exp(max(-math.log(2),min(math.log(2),r["growth"]+shock)))
    equity=r["equity"]; cash=r["cash"]; extra_debt=0.; out=[]
    for step in range(1,horizon+1):
        scale=factor**step
        driver=(r["assets"] if fin else r["revenue"])*scale
        revenue=driver*r["ry"] if fin else driver
        ni=driver*(r["margin"]-expense)
        cogs=None if fin or r["cr"] is None else revenue*(r["cr"]+expense)
        ar=revenue*r["ar"] if ar_known else None
        inv=cogs*r["inv"] if inv_known else None
        # The historical non-income equity movement can include noncash items.
        dividends=max(ni,0)*payout if payout is not None else None
        adjustment=-dividends if dividends is not None else driver*(r["eq_adj"] or 0.)
        equity+=ni+adjustment
        ocf=ni+driver*r["ocf_adj"] if r["ocf_adj"] is not None else None
        capex=driver*r["capex_rate"] if r["capex_rate"] is not None else None
        noncash=other*scale+(ar or 0)+(inv or 0)
        liabilities=r["liabilities"]*scale+extra_debt
        before=liabilities+equity+gap-noncash
        funding=max(-before,0.)
        extra_debt+=funding
        liabilities+=funding
        end_cash=before+funding
        assets=noncash+end_cash
        if not math.isclose(assets,liabilities+equity+gap,rel_tol=1e-10,abs_tol=1e-6):
            raise ArithmeticError("Stock-flow reconciliation failed")
        out.append(dict(revenue=revenue,cogs=cogs,net_income=ni,cash=end_cash,receivables=ar,inventory=inv,other_assets=other*scale,
                        assets=assets,liabilities=liabilities,equity=equity,reconciled_equity=equity+gap,opening_difference=gap,dividends=dividends,
                        equity_adjustment=adjustment,ocf=ocf,capex=capex,funding=funding,
                        other_cash_flows=end_cash-cash-ocf+capex-funding+(dividends or 0.) if ocf is not None and capex is not None else None,
                        cash_change=end_cash-cash))
        cash=end_cash
    return out


def cohort(year,mode,country,currency,key):
    filters="fic=? and currency=?"
    args=[file(year),country,currency]
    if mode!="economy":
        filters+=" and "+("gvkey" if mode=="firm" else "coalesce(sic,\'Unclassified\')")+"=?"
        args.append(key)
    return rows("select * from read_parquet(?) where "+filters,args)


def macro(country,currency,year,horizon,shock,projected):
    signals=rows("""select year,signal from read_parquet(?) where fic=? and currency=? and firms>=10 and year<=?""",
                 [str(DATA/"country-signals.parquet"),country,currency,year])
    return forecast_macro.scenario(country,year,horizon,shock,{r["year"]:r["signal"] for r in signals},
                                   [median(v) if len(v)>=10 else None for v in projected])


def sales_path(row,horizon,shock):
    opening=row["revenue"]
    if opening is None or not math.isfinite(opening) or opening<0:
        return None
    step=max(-math.log(2),min(math.log(2),row["sales_log_step"]+shock))
    return [opening*math.exp(step*t) for t in range(horizon+1)]


def simulate(request):
    try:
        q=request.GET; year=int(q.get("year",2025)); mode=q.get("level","firm")
        country=q.get("country","USA"); currency=q.get("currency","USD"); key=q.get("key","001690")
        rival_shock=float(q.get("rival_shock",0) or 0)/100
        horizon=int(q.get("horizon",3));shock=float(q.get("shock",0))/100;expense=float(q.get("expense",0))/10000;payout=float(q["payout"])/100 if q.get("payout") else None
        if not -.3<=rival_shock<=.3:raise ValueError("Competitor shock outside supported range")
        if mode not in MODELS or not 1<=horizon<=5 or not -.3<=shock<=.3 or not 0<=expense<=.1 or (payout is not None and not 0<=payout<=1):
            raise ValueError("Scenario parameters outside supported range")
        source=cohort(year,mode,country,currency,key)
        excluded=Counter(); sectors=Counter(); drivers=Counter(); sums=[Counter() for _ in range(horizon)]; support=Counter()
        fitted=None; max_gap=0.; projected=[[] for _ in range(horizon)]
        sales={"firms":0,"with_estimated_growth":0,"path":[0.]*(horizon+1),"lower":[0.]*(horizon+1),"upper":[0.]*(horizon+1)}
        for r in source:
            wide=sales_path(r,horizon,shock)
            if wide is not None:
                sales["firms"]+=1
                sales["with_estimated_growth"]+=int(r["sales_pairs"]>=3 and r["sales_log_step"]!=0)
                lower=sales_path(r,horizon,shock-.05)
                upper=sales_path(r,horizon,shock+.05)
                for i,v in enumerate(wide):
                    sales["lower"][i]+=lower[i];sales["upper"][i]+=upper[i]
                    sales["path"][i]+=v
                    if mode=="economy" and i>0 and wide[i-1]>0 and v>0:
                        projected[i-1].append(math.log(v/wide[i-1]))
            reason=acceptable(r)
            if reason:excluded[reason]+=1;continue
            try:path=project(r,horizon,shock,expense,payout)
            except ValueError as e:excluded[str(e)]+=1;continue
            sectors[r["sic"] or "Unclassified"]+=1
            drivers["Asset-based" if r["financial"] else "Revenue-based"]+=1
            for k,v in path[0].items():
                if v is not None:support[k]+=1
            for i,row in enumerate(path):
                sums[i].update({k:v for k,v in row.items() if v is not None})
                max_gap=max(max_gap,abs(row["assets"]-row["equity"]-row["liabilities"]-row["opening_difference"]))
            if mode=="firm":
                fitted={k:r[k] for k in ("name","gvkey","sic","financial","datadate","eq_adj","ocf_adj","capex_rate","ng","nm","growth","margin","cr","ar","inv","ry","revenue","net_income","assets","liabilities","equity","cash")}
        valid=sum(drivers.values())
        return JsonResponse({"year":year,"covered":len(source),"sales":sales,"eligible":valid,"excluded":excluded,"drivers":drivers,"industries":len(sectors),
         "support":support,"forecast":[{k:s[k] if support[k] else None for k in FIELDS} for s in sums],"firm":fitted,"max_balance_error":max_gap,
         "gdp":macro(country,currency,year,horizon,shock,projected) if mode=="economy" else None,
         "validation":validation(year,mode,country,currency,key),
         "relations":_relations(mode,year,source,country,currency,key,horizon,shock,rival_shock)})
    except (ValueError,TypeError,OverflowError) as e:return JsonResponse({"error":str(e)},status=400)


def _relations(mode,year,source,country,currency,key,horizon,shock,rival_shock):
    """Competitors and supply-chain links for the scenario; never blocks the forecast itself."""
    try:
        from . import simulation_relations
        return simulation_relations.forecast(mode,rows,file(year),source,country,currency,key,horizon,shock,rival_shock,sales_path)
    except Exception as e:
        return {"error":"Competitor and industry data unavailable: "+str(e)[:160]}


@lru_cache(maxsize=128)
def validation(year,mode,country,currency,key):
    stats={k:[0,0.,0.,0.] for k in ("revenue","net_income","ocf","capex","broad_revenue")}
    aggregate={k:[0,0.,0.,0.] for k in stats}
    for origin in range(year-4,year):
        totals={k:[0,0.,0.,0.] for k in stats}
        if not (DATA/f"year={origin}").is_dir():continue
        for r in cohort(origin,mode,country,currency,key):
            wide=sales_path(r,1,0.)
            actual=r["actual_next_revenue"]
            if wide is not None and actual is not None:
                a=stats["broad_revenue"];g=totals["broad_revenue"]
                a[0]+=1;a[1]+=abs(wide[1]-actual);a[2]+=abs(wide[0]-actual);a[3]+=abs(actual)
                g[0]+=1;g[1]+=wide[1];g[2]+=wide[0];g[3]+=actual
            if acceptable(r):continue
            try:pred=project(r,1,0.,0.,None)[0]
            except ValueError:continue
            for k,target in (("revenue","actual_next_revenue"),("net_income","actual_next_income"),("ocf","actual_next_ocf"),("capex","actual_next_capex")):
                if any(v is None for v in (r[target],r[k],pred[k])):continue
                group=totals[k];group[0]+=1;group[1]+=pred[k];group[2]+=r[k];group[3]+=r[target]
                s=stats[k];s[0]+=1;s[1]+=abs(r[target]-pred[k]);s[2]+=abs(r[target]-r[k]);s[3]+=abs(r[target])
        for k,(n,forecast,flat,actual) in totals.items():
            if n:
                s=aggregate[k];s[0]+=1;s[1]+=abs(forecast-actual);s[2]+=abs(flat-actual);s[3]+=abs(actual)
    return {k:{"pairs":n,"model_wape":a/d if d else None,"flat_wape":b/d if d else None,
               "origins":aggregate[k][0],"group_wape":aggregate[k][1]/aggregate[k][3] if aggregate[k][3] else None,
               "group_flat_wape":aggregate[k][2]/aggregate[k][3] if aggregate[k][3] else None}
            for k,(n,a,b,d) in stats.items()}
