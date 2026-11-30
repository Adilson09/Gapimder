/* GAAPMinder Beta Suite: rolling factor loadings after the WRDS Beta Suite methodology.
   Pure functions live on the Beta object and are exported for tests; the UI attaches at the end. */
(function(global){
'use strict';
const Beta={};

/* ---------- parsing ---------- */
Beta.parseDate=function(raw){
  const s=String(raw).trim().replace(/"/g,'');
  let m;
  if((m=s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/)))return iso(m[1],m[2],m[3]);
  if((m=s.match(/^(\d{4})(\d{2})(\d{2})$/)))return iso(m[1],m[2],m[3]);
  if((m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)))return iso(m[3],m[1],m[2]);
  if((m=s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)))return iso(m[3],m[2],m[1]);
  if((m=s.match(/^(\d{4})[-\/](\d{1,2})$/)))return m[1]+'-'+pad(m[2]);
  if((m=s.match(/^(\d{4})(\d{2})$/)))return m[1]+'-'+m[2];
  return null;
  function pad(x){return String(x).padStart(2,'0');}
  function iso(y,mo,d){const mm=+mo,dd=+d;if(mm<1||mm>12||dd<1||dd>31)return null;return y+'-'+pad(mm)+'-'+pad(dd);}
};
Beta.parseCSV=function(text){
  const lines=text.replace(/\r/g,'').split('\n').filter(l=>l.trim().length);
  if(!lines.length)return {header:[],rows:[]};
  const delim=[',',';','\t'].map(d=>[d,(lines[0].match(new RegExp('\\'+d,'g'))||[]).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const split=l=>{const out=[];let cur='',q=false;for(const ch of l){if(ch==='"'){q=!q;continue;}if(ch===delim&&!q){out.push(cur);cur='';}else cur+=ch;}out.push(cur);return out.map(x=>x.trim());};
  const first=split(lines[0]);
  const hasHeader=Beta.parseDate(first[0])===null;
  const header=hasHeader?first:first.map((_,i)=>i?'series_'+i:'date');
  const rows=lines.slice(hasHeader?1:0).map(split);
  return {header,rows,delim};
};
Beta.parseReturns=function(text,units){
  const {header,rows,delim}=Beta.parseCSV(text);
  const num=v=>{let t=String(v==null?'':v).trim();if(delim===';')t=t.replace(/\./g,'').replace(',','.');t=t.replace(/[%\s]/g,'').replace(/,/g,'');return parseFloat(t);};
  if(header.length<2)throw new Error('Need a date column followed by at least one numeric column.');
  const names=header.slice(1);
  const dates=[];const raw=names.map(()=>[]);
  for(const row of rows){
    const d=Beta.parseDate(row[0]);if(!d)continue;
    dates.push(d);
    names.forEach((_,i)=>{const v=num(row[i+1]);raw[i].push(Number.isFinite(v)?v:null);});
  }
  if(dates.length<3)throw new Error('Fewer than three dated rows were recognised. Dates may be YYYY-MM-DD, YYYYMMDD, MM/DD/YYYY or YYYY-MM.');
  const order=dates.map((d,i)=>i).sort((a,b)=>dates[a]<dates[b]?-1:dates[a]>dates[b]?1:0);
  const sorted=order.map(i=>dates[i]);
  const series={};
  names.forEach((n,k)=>{
    const col=order.map(i=>raw[k][i]);
    if(units==='prices'){series[n]=col.map((p,i)=>i&&p!=null&&col[i-1]!=null&&col[i-1]!==0?p/col[i-1]-1:null);}
    else if(units==='percent'){series[n]=col.map(v=>v==null?null:v/100);}
    else series[n]=col.slice();
  });
  return {dates:sorted,names,series};
};
Beta.detectFrequency=function(dates){
  if(dates.length&&dates[0].length===7)return 'monthly';
  const gaps=[];for(let i=1;i<Math.min(dates.length,400);i++){const g=(Date.parse(dates[i])-Date.parse(dates[i-1]))/864e5;if(g>0)gaps.push(g);}
  gaps.sort((a,b)=>a-b);const med=gaps[Math.floor(gaps.length/2)]||1;
  return med<=3?'daily':med<=10?'weekly':'monthly';
};
Beta.weekKey=function(d){ // ISO week of the date, as YYYY-Www
  const dt=new Date(Date.parse(d.length===7?d+'-15':d));const day=(dt.getUTCDay()+6)%7;dt.setUTCDate(dt.getUTCDate()-day+3);
  const y=dt.getUTCFullYear();const jan4=new Date(Date.UTC(y,0,4));const week=1+Math.round(((dt-jan4)/864e5-3+((jan4.getUTCDay()+6)%7))/7);
  return y+'-W'+String(week).padStart(2,'0');
};
Beta.key=function(d,freq){return freq==='daily'?d:freq==='weekly'?Beta.weekKey(d):d.slice(0,7);};
Beta.aggregate=function(dates,series,to){ // compound simple returns inside each week or month bucket
  const out={dates:[],series:{}};const names=Object.keys(series);names.forEach(n=>out.series[n]=[]);
  let cur=null,growth=null,count=null,last=null;
  const flush=()=>{if(cur===null)return;out.dates.push(last);names.forEach((n,i)=>out.series[n].push(count[i]?growth[i]-1:null));};
  dates.forEach((d,i)=>{const k=Beta.key(d,to);if(k!==cur){flush();cur=k;growth=names.map(()=>1);count=names.map(()=>0);}last=d;
    names.forEach((n,j)=>{const v=series[n][i];if(v!=null&&Number.isFinite(v)){growth[j]*=1+v;count[j]++;}});});
  flush();return out;
};
/* Align one asset series with the factor payload (percent units) on the frequency's key. */
Beta.align=function(dates,values,factors,freq){
  const fkey=new Map();factors.dates.forEach((d,i)=>fkey.set(Beta.key(d,freq),i));
  const lm=factors.mktrf.map((m,i)=>m==null||factors.rf[i]==null?null:Math.log(1+(m+factors.rf[i])/100));
  const mk3=lm.map((v,i)=>i&&i<lm.length-1&&v!=null&&lm[i-1]!=null&&lm[i+1]!=null?lm[i-1]+v+lm[i+1]:null);
  const A={dates:[],r:[],mktrf:[],smb:[],hml:[],umd:[],rf:[],lm:[],mk3:[]};
  const seen=new Set();
  dates.forEach((d,i)=>{const k=Beta.key(d,freq);const j=fkey.get(k);if(j==null||seen.has(k))return;seen.add(k);
    A.dates.push(factors.dates[j]);A.r.push(values[i]);
    A.mktrf.push(pc(factors.mktrf[j]));A.smb.push(pc(factors.smb[j]));A.hml.push(pc(factors.hml[j]));A.umd.push(pc(factors.umd[j]));A.rf.push(pc(factors.rf[j]));A.lm.push(lm[j]);A.mk3.push(mk3[j]);});
  A.unmatched=dates.length-A.dates.length;
  return A;
  function pc(v){return v==null?null:v/100;}
};

/* ---------- linear algebra and regression ---------- */
Beta.solve=function(M,b){ // Gauss-Jordan with partial pivoting; returns null if singular
  const n=b.length;const A=M.map((r,i)=>r.concat([b[i]]));
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];
    if(Math.abs(A[c][c])<1e-14)return null;const d=A[c][c];for(let j=c;j<=n;j++)A[c][j]/=d;
    for(let r=0;r<n;r++)if(r!==c){const f=A[r][c];if(f)for(let j=c;j<=n;j++)A[r][j]-=f*A[c][j];}}
  return A.map(r=>r[n]);
};
Beta.MODELS={capm:['mktrf'],ff3:['mktrf','smb','hml'],ff4:['mktrf','smb','hml','umd'],sw:['mktrf']};
Beta.MODEL_NAMES={sw:'Scholes-Williams beta',capm:'CAPM market model',ff3:'Fama-French three factors',ff4:'Fama-French and Carhart four factors'};
/* OLS of y on [1, X...] from the index list idx. Returns coefficients, R², n, residual sd (n−k dof) and sd of y. */
Beta.ols=function(y,cols,idx){
  const k=cols.length+1,n=idx.length;if(n<=k)return null;
  const XtX=Array.from({length:k},()=>new Array(k).fill(0)),Xty=new Array(k).fill(0);let sy=0,syy=0;
  const x=new Array(k);
  for(const i of idx){x[0]=1;for(let c=1;c<k;c++)x[c]=cols[c-1][i];const yi=y[i];sy+=yi;syy+=yi*yi;
    for(let a=0;a<k;a++){Xty[a]+=x[a]*yi;const xa=x[a];const row=XtX[a];for(let b=a;b<k;b++)row[b]+=xa*x[b];}}
  for(let a=0;a<k;a++)for(let b=0;b<a;b++)XtX[a][b]=XtX[b][a];
  const beta=Beta.solve(XtX,Xty);if(!beta)return null;
  let bXty=0;for(let a=0;a<k;a++)bXty+=beta[a]*Xty[a];
  const ssr=Math.max(0,syy-bXty),sst=syy-sy*sy/n;
  return {coef:beta,n,r2:sst>0?1-ssr/sst:null,ivol:Math.sqrt(ssr/(n-k)),tvol:n>1?Math.sqrt(Math.max(0,sst)/(n-1)):null};
};
/* Rolling regressions. window and minWindow count observations in the aligned series. */
Beta.rolling=function(A,opts){
  const model=opts.model,W=Math.max(2,opts.window|0),minW=Math.max(2,Math.min(W,opts.minWindow|0));
  const rows=[];const N=A.r.length;
  if(model==='sw'){
    for(let e=0;e<N;e++){const s=Math.max(0,e-W+1);let n=0,Sxy=0,Sx=0,Sk=0,Smk=0,Sm=0,sr=0,srr=0;
      for(let i=s;i<=e;i++){const r=A.r[i],k3=A.mk3[i],m=A.lm[i];if(r==null||k3==null||m==null||!(1+r>0))continue;const lr=Math.log(1+r);n++;Sxy+=lr*k3;Sx+=lr;Sk+=k3;Smk+=m*k3;Sm+=m;sr+=r;srr+=r*r;}
      if(n<minW)continue;const den=Smk-Sm*Sk/n;if(Math.abs(den)<1e-18)continue;
      rows.push({date:A.dates[e],n,beta_mktrf:(Sxy-Sx*Sk/n)/den,tvol:n>1?Math.sqrt(Math.max(0,(srr-sr*sr/n)/(n-1))):null});}
    return rows;
  }
  const names=Beta.MODELS[model];const cols=names.map(nm=>A[nm]);
  const y=A.r.map((r,i)=>r==null||A.rf[i]==null?null:r-A.rf[i]);
  for(let e=0;e<N;e++){const s=Math.max(0,e-W+1);const idx=[];
    for(let i=s;i<=e;i++){if(y[i]==null)continue;let ok=true;for(const c of cols){if(c[i]==null){ok=false;break;}}if(ok)idx.push(i);}
    if(idx.length<minW)continue;const fit=Beta.ols(y,cols,idx);if(!fit)continue;
    const row={date:A.dates[e],n:fit.n,alpha:fit.coef[0],r2:fit.r2,ivol:fit.ivol,tvol:fit.tvol};names.forEach((nm,j)=>row['beta_'+nm]=fit.coef[j+1]);rows.push(row);}
  return rows;
};
Beta.summary=function(rows,field){const v=rows.map(r=>r[field]).filter(x=>x!=null&&Number.isFinite(x));if(!v.length)return null;const mean=v.reduce((a,b)=>a+b,0)/v.length;const sd=v.length>1?Math.sqrt(v.reduce((a,b)=>a+(b-mean)**2,0)/(v.length-1)):0;return {latest:v[v.length-1],mean,sd,min:Math.min(...v),max:Math.max(...v),count:v.length};};
Beta.toCSV=function(rows,columns){return [columns.join(',')].concat(rows.map(r=>columns.map(c=>r[c]==null?'':typeof r[c]==='number'?(Number.isInteger(r[c])?r[c]:r[c].toPrecision(8)):r[c]).join(','))).join('\n');};
Beta.PERIODS={daily:252,weekly:52,monthly:12};

if(typeof module!=='undefined'&&module.exports)module.exports=Beta;
global.Beta=Beta;

/* ---------- UI ---------- */
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id);
const state={asset:null,factors:{},rows:[],catalog:{}};
const fmt=(x,d=3)=>x==null||!Number.isFinite(x)?'—':x.toFixed(d);
async function getJSON(url){const r=await fetch(url,{headers:{Accept:'application/json'},credentials:'same-origin'});let body=null;try{body=await r.json();}catch(e){}if(!r.ok){const err=new Error((body&&body.error)||('HTTP '+r.status));err.status=r.status;throw err;}return body;}
async function loadFactors(freq){if(!state.factors[freq]){setStatus('Fetching '+freq+' Fama-French factors from the Kenneth R. French Data Library…');state.factors[freq]=await getJSON('/factors?freq='+freq);}return state.factors[freq];}
function setStatus(msg,bad){$('status').textContent=msg;$('status').dataset.bad=bad?'1':'';}
async function loadCatalog(){const freq=$('exampleFreq').value;const sel=$('sic');sel.disabled=true;$('loadSic').disabled=true;$('sicNote').textContent='Loading the industry catalogue…';
  try{const cat=state.catalog[freq]||(state.catalog[freq]=await getJSON('/industries?freq='+freq));
    sel.replaceChildren(...cat.industries.map(x=>{const o=document.createElement('option');o.value=x.sic;o.textContent='SIC '+x.sic+' · '+x.name+' · '+x.firms.toLocaleString()+' firms · '+x.first.slice(0,4)+'–'+x.last.slice(0,4);return o;}));
    sel.disabled=false;$('loadSic').disabled=false;$('sicNote').textContent=cat.industries.length+' SIC industries with '+freq+' portfolios. '+cat.source+'. '+cat.method+'.';}
  catch(e){sel.replaceChildren();if(e.status===401){$('sicNote').innerHTML='';const a=document.createElement('a');a.href='/lab';a.textContent='Sign in to the Analysis Lab';$('sicNote').append(a,' to load the SIC industry portfolios. They are built from licensed Compustat data and are served only to signed-in users. Your own series can be used without signing in.');}
    else $('sicNote').textContent=(e.status===503?'SIC industry portfolios are not loaded on the server yet. ':'Catalogue unavailable: ')+e.message;}}
$('exampleFreq').addEventListener('change',loadCatalog);
$('loadSic').addEventListener('click',async()=>{try{const freq=$('exampleFreq').value,sic=$('sic').value;setStatus('Loading SIC '+sic+' ('+freq+')…');const ser=await getJSON('/industries?freq='+freq+'&sic='+sic);
  const label='SIC '+ser.sic+' '+ser.name;state.asset={dates:ser.dates,names:[label],series:{[label]:ser.values.map(v=>v==null?null:v/100)},origin:ser.source+' ('+ser.currency+'; '+ser.method+'; '+ser.firms_total+' firms)'};
  $('freq').value=freq;$('inputs').value='';afterLoad();}catch(e){setStatus('Industry could not be loaded: '+e.message,true);}});
$('file').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{$('inputs').value=rd.result;parseUser();};rd.readAsText(f);});
$('parse').addEventListener('click',parseUser);
function parseUser(){try{const text=$('inputs').value;if(!text.trim())throw new Error('Paste or upload a CSV first, or load a SIC industry.');const parsed=Beta.parseReturns(text,$('units').value);state.asset={...parsed,origin:'User-supplied series'};$('freq').value=Beta.detectFrequency(parsed.dates);afterLoad();}catch(e){setStatus(e.message,true);}}
function afterLoad(){const a=state.asset;const sel=$('asset');sel.replaceChildren(...a.names.map((n,i)=>{const o=document.createElement('option');o.value=i;o.textContent=n;return o;}));sel.disabled=false;$('run').disabled=false;
  const nat=Beta.detectFrequency(a.dates);state.nativeFreq=nat;setStatus(a.names.length+' series, '+a.dates.length+' rows from '+a.dates[0]+' to '+a.dates[a.dates.length-1]+'. Detected frequency: '+nat+'. Source: '+a.origin);syncModel();}
function syncModel(){const freq=$('freq').value;const sw=$('model').querySelector('option[value=sw]');sw.disabled=freq!=='daily';if(freq!=='daily'&&$('model').value==='sw')$('model').value='capm';
  const defaults={daily:[252,120],weekly:[104,52],monthly:[60,36]}[freq];if($('windowAuto').checked){$('window').value=defaults[0];$('minWindow').value=defaults[1];}}
$('freq').addEventListener('change',syncModel);$('windowAuto').addEventListener('change',syncModel);
$('run').addEventListener('click',async()=>{try{setStatus('Running…');$('results').hidden=true;const a=state.asset;const freq=$('freq').value;const nat=state.nativeFreq;
  const order={daily:0,weekly:1,monthly:2};if(order[freq]<order[nat])throw new Error('The loaded series is '+nat+'; it cannot be studied at the '+freq+' frequency. Choose '+nat+' or coarser.');
  $('run').disabled=true;const factors=await loadFactors(freq);
  let dates=a.dates,series=a.series;if(freq!==nat){const ag=Beta.aggregate(a.dates,a.series,freq);dates=ag.dates;series=ag.series;}
  const name=a.names[+$('asset').value];const A=Beta.align(dates,series[name],factors,freq);
  if(A.dates.length<5)throw new Error('Only '+A.dates.length+' observations matched the factor calendar. Check the date format and frequency.');
  const model=$('model').value;const W=+$('window').value,minW=+$('minWindow').value;if(!(W>=2)||!(minW>=2)||minW>W)throw new Error('Estimation window and minimum window must be at least 2 and minimum must not exceed the window.');
  const t0=performance.now();const rows=Beta.rolling(A,{model,window:W,minWindow:minW});const ms=performance.now()-t0;
  state.rows=rows;state.model=model;state.freq=freq;state.assetName=name;
  if(!rows.length)throw new Error('No window reached the minimum of '+minW+' valid observations.');
  render(rows,model,freq,name,factors);setStatus(rows.length+' rolling estimates for '+name+' ('+Beta.MODEL_NAMES[model]+', '+freq+', window '+W+', minimum '+minW+') computed in '+ms.toFixed(0)+' ms. '+A.dates.length+' observations matched the factor calendar'+(A.unmatched?', '+A.unmatched+' did not':'')+'.');
  }catch(e){setStatus(e.message,true);}finally{$('run').disabled=false;}});
function render(rows,model,freq,name,factors){
  const betas=(model==='sw'?['mktrf']:Beta.MODELS[model]).map(f=>'beta_'+f);const ann=Math.sqrt(Beta.PERIODS[freq]);
  const tiles=[];const b=Beta.summary(rows,'beta_mktrf');tiles.push(['Market beta, latest window',fmt(b.latest),'mean '+fmt(b.mean)+' · sd '+fmt(b.sd)+' over '+b.count+' windows']);
  for(const f of betas.slice(1)){const s=Beta.summary(rows,f);tiles.push(['β '+f.replace('beta_','').toUpperCase()+', latest',fmt(s.latest),'mean '+fmt(s.mean)+' · sd '+fmt(s.sd)]);}
  if(model!=='sw'){const a=Beta.summary(rows,'alpha');tiles.push(['Alpha per period, latest',fmt(a.latest*100,3)+'%','annualised '+fmt(a.latest*Beta.PERIODS[freq]*100,2)+'%']);const r=Beta.summary(rows,'r2');tiles.push(['R², latest',fmt(r.latest),'mean '+fmt(r.mean)]);const iv=Beta.summary(rows,'ivol');tiles.push(['IVOL, latest',fmt(iv.latest*100,2)+'%','annualised '+fmt(iv.latest*ann*100,1)+'%']);}
  const tv=Beta.summary(rows,'tvol');tiles.push(['TVOL, latest',fmt(tv.latest*100,2)+'%','annualised '+fmt(tv.latest*ann*100,1)+'%']);
  $('tiles').replaceChildren(...tiles.map(([k,v,s])=>{const d=document.createElement('div');d.className='tile';d.innerHTML='<small></small><b></b><span></span>';d.children[0].textContent=k;d.children[1].textContent=v;d.children[2].textContent=s;return d;}));
  drawChart(rows,betas);
  const cols=['date','n'].concat(model==='sw'?['beta_mktrf','tvol']:['alpha'].concat(betas,['r2','ivol','tvol']));
  $('download').onclick=()=>{const csv=Beta.toCSV(rows,cols);const blob=new Blob([csv],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=('beta-suite-'+name+'-'+model+'-'+freq+'.csv').replace(/[^a-z0-9.\-]+/gi,'_');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
  $('download').disabled=false;$('downloadNote').textContent=rows.length+' windows, first '+rows[0].date+', last '+rows[rows.length-1].date+'. Columns: '+cols.join(', ')+'. Alpha, IVOL and TVOL are per period in decimals.';
  $('cite').textContent='Factors: '+factors.source+' ('+factors.files.join(', ')+'); '+factors.vintage+' Retrieved '+factors.retrieved+'. '+(factors.momentum_note||'')+' Asset: '+state.asset.origin+'. Method: WRDS Beta Suite (November 2016, updated August 2021), rolling '+$('window').value+'-period window, minimum '+$('minWindow').value+'. Computed in the browser on '+new Date().toISOString().slice(0,10)+'.';
  $('results').hidden=false;
}
function drawChart(rows,betas){const svg=$('chart');const W=1000,H=360,m={l:54,r:16,t:16,b:40};const xs=rows.map(r=>Date.parse(r.date.length===7?r.date+'-15':r.date));
  let lo=Infinity,hi=-Infinity;for(const r of rows)for(const f of betas){const v=r[f];if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v);}}if(!(hi>lo)){hi=lo+1;}const pad=(hi-lo)*0.08;lo-=pad;hi+=pad;lo=Math.min(lo,0);
  const px=x=>m.l+(x-xs[0])/((xs[xs.length-1]-xs[0])||1)*(W-m.l-m.r),py=y=>H-m.b-(y-lo)/(hi-lo)*(H-m.t-m.b);
  const colors=['#217169','#4b689a','#a87730','#8a3b5c'];let out='';
  const yt=ticks(lo,hi,6);for(const v of yt)out+=`<line x1="${m.l}" x2="${W-m.r}" y1="${py(v)}" y2="${py(v)}" stroke="${v===0?'#172d31':'#dde3df'}" stroke-width="${v===0?1.2:1}"/><text x="${m.l-8}" y="${py(v)+4}" text-anchor="end" font-size="12" fill="#53686a">${v.toFixed(2)}</text>`;
  const years=new Set();for(const [i,x] of xs.entries()){const y=new Date(x).getUTCFullYear();if(!years.has(y)&&(years.size===0||i%Math.max(1,Math.floor(rows.length/12))===0||rows.length<200)){years.add(y);}}
  const step=Math.max(1,Math.ceil(years.size/12));[...years].forEach((y,i)=>{if(i%step)return;const x=px(Date.UTC(y,0,1));if(x<m.l||x>W-m.r)return;out+=`<text x="${x}" y="${H-m.b+18}" text-anchor="middle" font-size="12" fill="#53686a">${y}</text>`;});
  betas.forEach((f,k)=>{let d='';let pen=false;rows.forEach((r,i)=>{const v=r[f];if(v==null){pen=false;return;}d+=(pen?'L':'M')+px(xs[i]).toFixed(1)+' '+py(v).toFixed(1);pen=true;});out+=`<path d="${d}" fill="none" stroke="${colors[k]}" stroke-width="${k?1.6:2.2}"/>`;});
  out+=`<line x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${H-m.b}" stroke="#94aaa4"/>`;
  svg.innerHTML=out;
  $('legend').replaceChildren(...betas.map((f,k)=>{const s=document.createElement('span');s.innerHTML='<i></i>';s.children[0].style.background=colors[k];s.append(' '+f.replace('beta_','β '));return s;}));
  function ticks(a,b,n){const span=b-a,raw=span/n,mag=Math.pow(10,Math.floor(Math.log10(raw))),r=raw/mag,st=(r<1.5?1:r<3?2:r<7?5:10)*mag;const t=[];for(let v=Math.ceil(a/st)*st;v<=b+1e-9;v+=st)t.push(Math.abs(v)<1e-12?0:v);return t;}
}
})(typeof window!=='undefined'?window:globalThis);
