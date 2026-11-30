'use strict';

function technicalStudy(id){
 const study=id.slice(6),f=controls(),preset=new URLSearchParams(location.search);
 const symbol=field(f,'symbol','Issue symbol or GVKEY:issue',preset.get('issue')||'MSFT');
 const currency=field(f,'study-currency','Quote currency',preset.get('currency')==='CAD'?'CAD':'USD',['USD','CAD']);
 const windowSize=field(f,'study-window','Study window (sessions)',14,'number');windowSize.min='2';windowSize.max='252';windowSize.step='1';
 const range=field(f,'study-range','Price history',1,[[1,'1 year'],[3,'3 years'],[5,'5 years']]);
 const full=link('Full equity chart and trade simulator','/technical/',panel);
 function updateLink(){const typed=symbol.value.trim(),match=/^(\d{6}):([A-Za-z0-9]+)$/.exec(typed);
  full.href='/technical/?'+new URLSearchParams(match?{q:match[1],iid:match[2],currency:currency.value,study}:{q:typed,currency:currency.value,study})}
 symbol.addEventListener('input',updateLink);currency.addEventListener('change',updateLink);updateLink();
 let serial=0;
 async function draw(){
  const version=++serial,days=Number(windowSize.value);
  if(!Number.isInteger(days)||days<2||days>252)throw Error('Enter a study window from 2 to 252 sessions.');
  status('Reading price history…');const [issue]=await resolveLots({currency:currency.value,rows:[{symbol:symbol.value.trim().toUpperCase(),shares:1}]});
  const end=issue.price_date,start=new Date(end+'T12:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-Number(range.value));
  if(issue.iid==='NAV')throw Error('This study requires exchange-traded price history. Select an equity issue.');
  const r=await api('/api/equities/chart',{study,window:days,gvkey:issue.gvkey,iid:issue.iid,currency:currency.value,start:start.toISOString().slice(0,10),end});
  if(version!==serial)return;clean();if(!r.rows.length){paragraph('No price observations in this period.');return}
  status(issue.company+' · '+r.rows.length.toLocaleString()+' sessions · '+r.rows[0][0]+' to '+r.rows.at(-1)[0][0]);
  const line=(label,col)=>({label,points:r.rows.map(row=>[Date.parse(row[0]),row[col]])});
  const col=k=>r.columns.indexOf('bar:'+k)+1;
  if(col('open')>0)renderChart([],{bars:r.rows.filter(row=>Number.isFinite(row[2])).map(row=>({date:row[0],open:row[col('open')],high:row[col('high')],low:row[col('low')],close:row[2],volume:row[col('volume')]})),ylabel:issue.ticker+' split-adjusted price ('+currency.value+')'});
  else renderChart([line(issue.ticker+' reported close',1)],{ylabel:'Reported close ('+currency.value+')'});
  renderChart(r.columns.map((v,i)=>v.startsWith('study:')?line(v.slice(6),i+1):null).filter(Boolean),{ylabel:catalog.get(id)?.name||study});
  const details=node('details',null,out,'methodology');node('summary','Source and price basis',details);paragraph(r.source+' · '+r.basis,details);
 }
 button(f,'Update charts',draw);range.onchange=()=>execute(draw);execute(draw);
}
function statementExplorer(reports,legs,currency){
 if(!reports.some(r=>r.history.length))return;
 const block=node('section',null,out,'statement-explorer'),bar=node('div',null,block,'section-heading');
 node('h3','Statement history',bar);
 const metrics={revenue:'Revenue',net_income:'Net income',assets:'Total assets',liabilities:'Total liabilities',ocf:'Operating cash flow',capex:'Capital expenditure'};
 const select=field(bar,'statement-metric','Measure','revenue',Object.entries(metrics));
 const area=node('div',null,block);
 function draw(){area.replaceChildren();const key=select.value;
  const series=reports.map((r,i)=>({label:legs[i].symbol,points:r.history.map(s=>[Date.parse(s.datadate),s[key]]).sort((a,b)=>a[0]-b[0])}));
  renderChart(series,{parent:area,ylabel:metrics[key]+' ('+currency+' millions)'});
 }
 select.onchange=draw;draw();
}
function correlationDisplay(symbols,matrix){
 const t=table(['Issue',...symbols],matrix.map((row,i)=>[symbols[i],...row.map(v=>fmt(v,3))]));
 for(const [i,tr] of [...t.tBodies[0].rows].entries())for(const [j,value] of matrix[i].entries()){
  if(!Number.isFinite(value))continue;
  const td=tr.cells[j+1];td.style.backgroundColor=value>=0?'rgba(41,139,110,'+(.06+.29*Math.abs(value))+')':'rgba(181,95,60,'+(.06+.29*Math.abs(value))+')';
  td.title=symbols[i]+' / '+symbols[j]+' · '+fmt(value,4);
 }
 paragraph('Green indicates positive correlation and copper indicates negative correlation. Deeper shading indicates a stronger relationship.').className='note';
}
