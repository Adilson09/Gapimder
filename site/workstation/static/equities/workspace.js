const $=id=>document.getElementById(id),option=(text,value)=>new Option(text,value);
let issues=[],active=0,searchId=0,drawId=0;
const preset=new URLSearchParams(location.search);$('search').value=preset.get('q')||'';
async function get(url,params={}){const r=await fetch(url+'?'+new URLSearchParams(params)),v=await r.json();if(!r.ok)throw Error(v.error||'Request failed');return v}
const ident=()=>{const i=issues[+$('issue').value];if(!i)throw Error('Choose an issue.');return {gvkey:i.gvkey,iid:i.iid,currency:i.curcdd}};
const notify=e=>$('status').textContent=e.message;
async function list(){const id=++searchId,c=await get('/api/equities',{q:$('search').value});if(id!==searchId)return;
issues=c.issues;$('issue').replaceChildren(...issues.map((v,i)=>option(v.ticker+' · '+v.company+' · '+v.curcdd,i)));
if(!$('study').options.length){$('study').replaceChildren(...c.studies.map(s=>option(s,s)));$('study').value=c.studies.includes(preset.get('study'))?preset.get('study'):'RelativeStrengthIndex';for(const [k,v] of Object.entries(c.strategies))$('strategy').add(option(v,k))}
$('status').textContent=c.partitions.length?'Academic research · '+c.count.toLocaleString()+' issue/currency histories in completed partitions.':'Demonstration · simulated equity prices. No licensed subscriber feed is configured.';
if(c.coverage?.years){const v=c.coverage;$('status').append(' '+v.rows.toLocaleString()+' verified daily records across '+v.years+' calendar years ('+v.first+' to '+v.last+'). '+(v.complete?'Historical import complete.':'Historical coverage is partial.'))}
const isPreset=$('search').value===preset.get('q'),currency=isPreset&&preset.get('currency')==='CAD'?'CAD':'USD';
const issueId=isPreset?preset.get('iid'):null;
const exact=issues.findIndex(v=>issueId?v.gvkey===$('search').value&&v.iid===issueId&&v.curcdd===currency:String(v.ticker).toUpperCase()===$('search').value.toUpperCase()&&v.curcdd===currency);
if(issueId&&exact<0){$('issue').selectedIndex=-1;clearCharts();$('status').textContent='No price history matched this issue and quote currency.';return}if(exact>=0)$('issue').value=exact;
if(issues.length)await choose();else clearCharts()}
function clearCharts(){++drawId;for(const id of ['prices','indicator','ledger','legend','summary','basis'])$(id).replaceChildren()}
async function choose(){clearCharts();const i=issues[+$('issue').value];const last=i.last_date.slice(0,10),cut=new Date(last+'T12:00:00Z');cut.setUTCFullYear(cut.getUTCFullYear()-1);const first=[cut.toISOString().slice(0,10),i.first_date.slice(0,10)].sort()[1];$('start').value=$('entry').value=first;$('end').value=$('sale').value=last;await draw()}
const colors=['#226760','#ae642d','#435caf','#8a4772','#38897c'];
function plot(id,rows,indices,v){const host=$(id);host.replaceChildren();if(!rows.length)return;
const cols=v?.columns||[];const bar=k=>cols.indexOf('bar:'+k)+1;
if(id==='prices'&&v&&bar('open')>0){const bars=rows.filter(r=>Number.isFinite(r[2])).map(r=>({date:r[0],open:r[bar('open')],high:r[bar('high')],low:r[bar('low')],close:r[2],volume:r[bar('volume')]}));
 renderChart([],{bars,ylabel:'Split-adjusted price ('+ident().currency+')',parent:host,height:300});return}
const labels=v?cols.filter(c=>c.startsWith('study:')).map(c=>c.slice(6)):indices.map(()=>host.getAttribute('aria-label')||'Value');
const series=indices.map((j,k)=>({label:labels[k]||'Series '+(k+1),points:rows.map(r=>[Date.parse(r[0]+(r[0].length>10?'':'T00:00:00Z')),r[j]])}));
renderChart(series,{parent:host,ylabel:id==='indicator'?$('study').value:id==='stat-chart'?'Country statistic':'Value',height:240});
}
async function draw(){const seq=++drawId;const v=await get('/api/equities/chart',{...ident(),study:$('study').value,window:$('window').value,start:$('start').value,end:$('end').value,limit:$('limit').value,factor:$('factor').value});if(seq!==drawId)return;
plot('prices',v.rows,[1],v);plot('indicator',v.rows,v.columns.map((c,i)=>c.startsWith('study:')?i+1:-1).filter(i=>i>0),v);$('measure').textContent=$('study').value;
$('legend').replaceChildren(...v.columns.filter(c=>c.startsWith('study:')).map((s,i)=>{const e=document.createElement('span');e.textContent='● '+s.slice(6)+'   ';e.style.color=colors[i%colors.length];return e}));
$('basis').textContent=v.source+' · '+v.rows.length+' sessions · '+ident().currency+'. '+v.basis}
$('search').oninput=()=>{clearTimeout(active);active=setTimeout(()=>list().catch(notify),300)};$('issue').onchange=()=>choose().catch(notify);
$('chartform').onsubmit=e=>{e.preventDefault();draw().catch(err=>{clearCharts();notify(err)})};
async function follow(url,params,id,render){const box=$(id);if(!box)return;box.replaceChildren();const n=document.createElement('p');n.textContent='Loading competitors and industry links…';box.append(n);try{const r=await get(url,params);box.replaceChildren();render(box,r.relations??r)}catch(err){box.textContent='Competitor and industry data unavailable: '+err.message}}
$('tradeform').onsubmit=async e=>{e.preventDefault();$('ledger').replaceChildren();try{const g=ident(),p={...g,start:$('entry').value};for(const k of ['sale','shares','trades','commission','exchange','sec','strategy'])p[k]=$(k).value;
const r=await get('/api/equities/backtest',p),money=new Intl.NumberFormat('en',{style:'currency',currency:g.currency});$('summary').textContent='Acquisition outflow '+money.format(r.outflow)+' · Net sale '+money.format(r.net_sale)+' · Net price return '+(100*r.holding_period_return).toFixed(2)+'%'+(r.gross_reinvested_return===null?'':' · Gross reinvested return '+(100*r.gross_reinvested_return).toFixed(2)+'%');
const t=document.createElement('table'),head=t.createTHead().insertRow();for(const h of ['Date','Side','Shares','Close','Fees','Cash flow']){const th=document.createElement('th');th.textContent=h;head.append(th)}
const body=t.createTBody();for(const row of r.ledger){const tr=body.insertRow();row.forEach((v,i)=>tr.insertCell().textContent=i>2?money.format(v):v)}$('ledger').append(t);follow('/api/equities/backtest',{...p,relations:'only'},'trade-relations',(box,rel)=>GaapRelations.trade(box,rel,g.currency,r))}catch(err){$('summary').textContent=err.message}};
async function economics(){const base='/static/equities/',[map,runs,hq,coverage]=await Promise.all([fetch(base+'countries.geojson').then(r=>r.json()),fetch(base+'cge-runs.json').then(r=>r.json()),fetch(base+'business-addresses.json').then(r=>r.json()),fetch(base+'cge-coverage.csv').then(r=>r.text())]);
const covered=new Set(d3.csv.parse(coverage).map(r=>r.iso)),proj=d3.geo.orthographic().scale(148).translate([200,168]).clipAngle(90).rotate([35,-12]),path=d3.geo.path().projection(proj),svg=d3.select('#earth');
svg.append('path').datum({type:'Sphere'}).attr('fill','#e5f0f2');svg.selectAll('.land').data(map.features).enter().append('path').attr('class','land').attr('fill',f=>covered.has(f.properties.ADM0_A3)?'#74a299':'#d2d8d4').attr('stroke','white').attr('stroke-width',.5).append('title').text(f=>f.properties.ADMIN);
svg.selectAll('.office').data(hq.filter(r=>r.point)).enter().append('path').datum(r=>({type:'Point',coordinates:r.point,name:r.name})).attr('fill','#ad501d').append('title').text(r=>r.name);
function paint(){svg.selectAll('path').attr('d',path)}paint();
svg.call(d3.behavior.drag().on('drag',()=>{const a=proj.rotate();proj.rotate([a[0]+d3.event.dx*.5,Math.max(-89,Math.min(89,a[1]-d3.event.dy*.5))]);paint()}));
$('run').replaceChildren(...runs.map((r,i)=>option(r.region+' · '+(r.result.name||r.result.status||'scenario')+' · '+r.file,i)));
function show(){const r=runs[+$('run').value];if(window.GaapRelations&&r.result&&r.result.sector_results)follow('/api/invest/query',{view:'cge-pilot',file:r.file},'cge-firms',(box,d)=>GaapRelations.pilot(box,d));$('runinfo').textContent='Benchmark '+r.result.benchmark_year+' · '+(r.result.accepted?'Accepted equilibrium':'Review diagnostics');$('scenario').textContent=JSON.stringify(r.result,null,2);const f=map.features.find(x=>x.properties.ADM0_A3===r.region);if(f){const [lon,lat]=d3.geo.centroid(f);proj.rotate([-lon,-lat]);paint()}}
$('run').onchange=show;show();for(const row of hq){const p=document.createElement('p'),a=document.createElement('a');a.href=row.source;a.textContent=row.name;p.append(a,' · '+row.address.city+', '+row.address.stateOrCountry+' · '+(row.point?'Census address match':'Coordinates unavailable'));$('hq').append(p)}$('hq').append('SEC business addresses; an address may differ from an operating headquarters. Geography: Natural Earth 1:110m.')}
list().catch(notify);economics().catch(e=>$('runinfo').textContent=e.message);

$('mlform').onsubmit=async e=>{e.preventDefault();$('folds').replaceChildren();try{const r=await get('/api/equities/validation',{...ident(),start:$('start').value,end:$('end').value,horizon:$('horizon').value,barrier:$('barrier').value});
$('mlinfo').textContent=r.events+' events. '+r.description;const t=document.createElement('table');const head=t.createTHead().insertRow();for(const k of ['Test start','Test end','Train','Test','Purged','Accuracy','Majority baseline'])head.insertCell().textContent=k;for(const f of r.folds){const tr=t.insertRow();for(const k of ['first','last','train','test','purged','accuracy','baseline'])tr.insertCell().textContent=['accuracy','baseline'].includes(k)?(100*f[k]).toFixed(1)+'%':f[k]}$('folds').append(t);follow('/api/equities/validation',{...ident(),start:$('start').value,end:$('end').value,horizon:$('horizon').value,barrier:$('barrier').value,relations:'only'},'ml-relations',(box,rel)=>GaapRelations.validation(box,rel))}catch(err){$('mlinfo').textContent=err.message}};
