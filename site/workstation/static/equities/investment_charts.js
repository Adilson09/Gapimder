'use strict';
/* GAAPMinder investment charts, drawn with TechanJS 0.8.0 (Andre Dumas) on D3 v4.
   The page also loads d3 v3 for its maps, so d3 v4 is captured as window.d3v4 before v3 replaces window.d3.

   renderChart(series, options) keeps the interface every tool already uses:
     series  [{label, points:[[x, y], ...]}]   lines over a date axis (xlabel 'Date', x in ms) or a numeric axis
     options {scatter, xlabel, ylabel, height, parent, compact, bars, studies}
   New: options.bars = [{date, open, high, low, close, volume}] draws candlestick, OHLC, Heikin-Ashi or close
   bars with the full TechanJS indicator set (SMA, EMA, Bollinger, Ichimoku, VWAP, ATR trailing stop, volume,
   MACD, RSI, ATR, stochastic, Williams %R, Aroon, ADX), a crosshair with axis annotations, zoom and pan, and
   drawable trendlines, support and resistance levels and trade marks. Every chart on the page goes through here. */

const D3=window.d3v4||window.d3;
const chartPalette=['#007f77','#bd742c','#4965a8','#a05281','#537642','#786998'];
const chartPainters=new WeakMap();
let chartSequence=0;
window.addEventListener('resize',()=>{for(const figure of document.querySelectorAll('.viz'))chartPainters.get(figure)?.()});
const chartNumber=(v,d=3)=>typeof fmt==='function'?fmt(v,d):(Number.isFinite(v)?new Intl.NumberFormat('en',{maximumFractionDigits:d}).format(v):'—');
const chartDate=D3.utcFormat('%Y-%m-%d'),chartMonth=D3.utcFormat('%b %y'),chartVolume=D3.format(',.3s');
const chartFormat=v=>new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(v);
function chartNode(tag,text,parent,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;parent.append(n);return n}
const chartTrack=(e,p)=>{try{window.track&&window.track(e,p)}catch(err){}};

function renderChart(series,{scatter=false,xlabel='Date',ylabel='',height=240,parent=(typeof out!=='undefined'?out:document.getElementById('output')),compact=false,bars=null,studies=null}={}){
 if(typeof techan==='undefined'||!D3){chartNode('p','The charting library did not load. Reload the page.',parent);return}
 if(bars&&bars.length)return renderBars(bars,{series,ylabel,xlabel,height,parent,studies});
 const entries=(series||[]).map((s,i)=>({
  label:s.label,source:s.points,points:s.points.filter(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)),
  color:chartPalette[i%chartPalette.length],visible:true
 })).filter(s=>s.points.length);
 if(!entries.length){chartNode('p','No observations to chart for this selection.',parent);return}
 const isDate=xlabel==='Date'&&!scatter;
 const figure=chartNode('figure',null,parent,compact?'viz mini-viz techan':'viz techan');
 if(!compact){const cap=chartNode('figcaption',ylabel||'Series comparison',figure);chartNode('small',xlabel,cap)}
 const svg=D3.select(figure).append('svg').attr('tabindex',0).attr('role','group').attr('aria-label',(ylabel||'Value')+' by '+xlabel+'. Use the arrow keys to inspect observations; scroll to zoom the time axis.');
 const legend=chartNode('div',null,figure,'chart-legend'),reading=chartNode('div',null,figure,'reading');
 reading.setAttribute('aria-live','off');
 const formatX=x=>isDate?chartDate(new Date(x)):chartNumber(x,3);
 for(const s of entries){
  const b=chartNode('button',null,legend);b.type='button';b.style.setProperty('--swatch',s.color);
  const m=document.createElement('span');m.className='swatch';b.append(m,document.createTextNode(s.label));s.button=b;
  b.onclick=()=>{if(s.visible&&entries.filter(v=>v.visible).length===1)return;s.visible=!s.visible;selected=null;paint();chartTrack('chart_series_toggle',{label:s.label,on:s.visible})};
 }
 if(entries.length===1)legend.hidden=true;
 let selected=null,observations=[],zoomTransform=null,show=null,hide=null;
 function paint(){
  svg.selectAll('*').remove();reading.replaceChildren();
  for(const s of entries){s.button.setAttribute('aria-pressed',String(s.visible));s.button.disabled=s.visible&&entries.filter(v=>v.visible).length===1}
  const shown=entries.filter(s=>s.visible),byX=new Map();
  for(const s of shown)for(const [x,y] of s.points){if(!byX.has(x))byX.set(x,[]);byX.get(x).push({x,y,s})}
  observations=scatter?[...byX.values()].flat().sort((a,b)=>a.x-b.x).map(p=>[p]):[...byX.entries()].sort((a,b)=>a[0]-b[0]).map(r=>r[1]);
  const width=Math.min(1200,Math.max(260,Math.round(figure.clientWidth)||650)),h=height;
  const margin={top:12,right:compact?12:52,bottom:26,left:compact?47:58},innerW=width-margin.left-margin.right,innerH=h-margin.top-margin.bottom;
  svg.attr('viewBox','0 0 '+width+' '+h).style('height',h+'px');
  const g=svg.append('g').attr('transform','translate('+margin.left+','+margin.top+')');
  // x: TechanJS financetime scale for dates (trading-calendar aware, zoomable), linear otherwise
  const xs=observations.map(r=>r[0].x);
  const x=isDate?techan.scale.financetime().range([0,innerW]):D3.scaleLinear().range([0,innerW]);
  if(isDate)x.domain(xs.map(v=>new Date(v)));else x.domain(xs.length>1?D3.extent(xs):[xs[0]-1,xs[0]+1]);
  const zoomableInit=isDate?x.zoomable().clamp(false).copy():null;
  if(isDate&&zoomTransform)x.zoomable().domain(zoomTransform.rescaleX(zoomableInit).domain());
  const y=D3.scaleLinear().range([innerH,0]);
  const xAxis=isDate?D3.axisBottom(x).ticks(width<430?3:6):D3.axisBottom(x).ticks(width<430?3:6).tickFormat(chartFormat);
  const yAxis=D3.axisLeft(y).ticks(4).tickFormat(chartFormat);
  const gridG=g.append('g').attr('class','grid'),plotG=g.append('g').attr('class','series'),xAxisG=g.append('g').attr('class','x axis').attr('transform','translate(0,'+innerH+')'),yAxisG=g.append('g').attr('class','y axis');
  const overlay=g.append('g').attr('class','selection').style('pointer-events','none');
  const crosshairG=g.append('g').attr('class','crosshair');
  const inView=()=>{if(!isDate)return observations;const dom=x.domain(),a=+dom[0],b=+dom[dom.length-1];return observations.filter(r=>r[0].x>=a&&r[0].x<=b)};
  function render(){
   const vis=inView(),rows=vis.length?vis:observations;let low=Infinity,high=-Infinity;
   for(const row of rows)for(const p of row){low=Math.min(low,p.y);high=Math.max(high,p.y)}
   const pad=(high-low)*.1||Math.max(Math.abs(low)*.02,.1);y.domain([low-pad,high+pad]);
   gridG.call(D3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));
   xAxisG.call(xAxis);yAxisG.call(yAxis);
   plotG.selectAll('*').remove();
   for(const s of shown){const color=compact?'#8fe0c3':s.color;
    if(scatter||s.points.length===1){
     plotG.selectAll(null).data(s.points).enter().append('circle').attr('class','point').attr('cx',d=>x(isDate?new Date(d[0]):d[0])).attr('cy',d=>y(d[1])).attr('r',4.5).attr('fill',color);
    }else if(isDate){
     // TechanJS line plot: null values break the line, so gaps in the source stay visible
     const data=s.source.map(([vx,vy])=>({date:new Date(vx),value:Number.isFinite(vx)&&Number.isFinite(vy)?vy:null})).filter(d=>!isNaN(+d.date));
     const line=techan.plot.sma().xScale(x).yScale(y);
     if(compact){const area=D3.area().defined(d=>d.value!=null).x(d=>x(d.date)).y0(innerH).y1(d=>y(d.value));const token='chart-fill-'+(++chartSequence);
      const grad=plotG.append('defs').append('linearGradient').attr('id',token).attr('x1',0).attr('y1',0).attr('x2',0).attr('y2',1);
      grad.append('stop').attr('offset','0%').attr('stop-color',color).attr('stop-opacity',.3);grad.append('stop').attr('offset','100%').attr('stop-color',color).attr('stop-opacity',0);
      plotG.append('path').attr('class','fill').attr('d',area(data)).attr('fill','url(#'+token+')')}
     plotG.append('g').attr('class','line').style('stroke',color).datum(data).call(line);
    }else{
     const path=D3.line().defined(d=>Number.isFinite(d[0])&&Number.isFinite(d[1])).x(d=>x(d[0])).y(d=>y(d[1]));
     plotG.append('path').attr('class','line').attr('d',path(s.source)).attr('fill','none').attr('stroke',color).attr('stroke-width',2.4).attr('stroke-linejoin','round').attr('stroke-linecap','round');
    }
   }
   // crosshair with axis annotations on both axes (TechanJS)
   const xAnn=techan.plot.axisannotation().axis(xAxis).orient('bottom').format(isDate?chartDate:v=>chartNumber(v,2)).width(isDate?78:60).translate([0,innerH]);
   const yAnn=techan.plot.axisannotation().axis(yAxis).orient('left').format(v=>chartNumber(v,2));
   const crosshair=techan.plot.crosshair().xScale(x).yScale(y).xAnnotation(xAnn).yAnnotation(yAnn)
    .on('move',c=>{const target=isDate?+c.x:c.x;show(nearest(target,isDate?null:c.y),false)})
    .on('out',()=>{if(document.activeElement!==svg.node())hide()});
   crosshairG.datum([]).call(crosshair);
   if(selected!=null)show(selected,true);
  }
  const px=v=>isDate?x(new Date(v)):x(v);
  function nearest(tx,ty){let best=0,dist=Infinity;for(let i=0;i<observations.length;i++){const p=observations[i][0],dx=px(p.x)-px(tx),dy=scatter&&ty!=null?y(p.y)-y(ty):0,d=dx*dx+dy*dy;if(d<dist){best=i;dist=d}}return best}
  show=(index,keep)=>{
   selected=Math.max(0,Math.min(index,observations.length-1));
   const row=observations[selected];overlay.selectAll('*').remove();reading.replaceChildren();
   overlay.append('line').attr('class','crosshair').attr('x1',px(row[0].x)).attr('x2',px(row[0].x)).attr('y1',0).attr('y2',innerH);
   chartNode('strong',formatX(row[0].x),reading);
   for(const {x:vx,y:vy,s} of row){overlay.append('circle').attr('cx',px(vx)).attr('cy',y(vy)).attr('r',4).attr('fill',compact?'#8fe0c3':s.color).attr('stroke',compact?'#1b454b':'white').attr('stroke-width',1.5);chartNode('span',s.label+'  '+chartNumber(vy,3),reading)}
  };
  hide=()=>{overlay.selectAll('*').remove();reading.replaceChildren();chartNode('span',isDate&&!compact?'Inspect a point with the pointer or arrow keys; scroll or pinch to zoom, drag to pan':'Inspect a point with the pointer or arrow keys',reading);selected=null};
  render();
  if(isDate&&!compact&&observations.length>4){
   const zoom=D3.zoom().scaleExtent([1,Math.max(2,observations.length/8)]).on('zoom',()=>{zoomTransform=D3.event.transform;x.zoomable().domain(zoomTransform.rescaleX(zoomableInit).domain());render()}).on('end',()=>chartTrack('chart_zoom',{k:Math.round((zoomTransform||{k:1}).k*100)/100}));
   crosshairG.style('cursor','crosshair').call(zoom).on('dblclick.zoom',()=>{zoomTransform=null;paint()});
   if(zoomTransform)crosshairG.call(zoom.transform,zoomTransform);
  }
  if(selected==null)hide();
 }
 const node_=svg.node();
 node_.addEventListener('focus',()=>{reading.setAttribute('aria-live','polite');show(selected??observations.length-1)});
 node_.addEventListener('blur',()=>{reading.setAttribute('aria-live','off');hide()});
 node_.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();
  show(e.key==='Home'?0:e.key==='End'?observations.length-1:(selected??0)+(e.key==='ArrowRight'?1:-1));
 });
 chartPainters.set(figure,paint);paint();return figure;
}

/* ---------- OHLC bars with the full TechanJS indicator set ---------- */
const barDefaults={plot:'candlestick',log:false,overlays:new Set(['sma20','sma50']),panels:new Set(['volume','macd','rsi'])};
const overlayNames={sma20:'SMA 20',sma50:'SMA 50',sma200:'SMA 200',ema12:'EMA 12',ema26:'EMA 26',bollinger:'Bollinger 20, 2σ',ichimoku:'Ichimoku 9, 26, 52',vwap:'VWAP',atrstop:'ATR trailing stop 14, 3'};
const panelNames={volume:'Volume',macd:'MACD 12, 26, 9',rsi:'RSI 14',atr:'ATR 14',stochastic:'Stochastic 14, 3',williams:'Williams %R 14',aroon:'Aroon 25',adx:'ADX 14'};
const overlayColours={sma20:'#1f77b4',sma50:'#ff7f0e',sma200:'#9467bd',ema12:'#2ca02c',ema26:'#d62728',bollinger:'#1f77b4',ichimoku:'#9fc9bf',vwap:'#8c564b',atrstop:'#217169'};

function renderBars(rawBars,{series=[],ylabel='',xlabel='Date',height=320,parent,studies=null}){
 const bars=rawBars.map(b=>({date:b.date instanceof Date?b.date:new Date(typeof b.date==='number'?b.date:String(b.date).slice(0,10)+'T00:00:00Z'),open:+b.open,high:+b.high,low:+b.low,close:+b.close,volume:b.volume==null?0:+b.volume}))
  .filter(b=>!isNaN(+b.date)&&Number.isFinite(b.close)).map(b=>{const o=Number.isFinite(b.open)?b.open:b.close;return {date:b.date,open:o,high:Math.max(Number.isFinite(b.high)?b.high:b.close,o,b.close),low:Math.min(Number.isFinite(b.low)?b.low:b.close,o,b.close),close:b.close,volume:Number.isFinite(b.volume)?b.volume:0}}).sort((a,b)=>a.date-b.date);
 if(bars.length<2){chartNode('p','Too few sessions to chart.',parent);return}
 const hasVolume=bars.some(b=>b.volume>0);
 const figure=chartNode('figure',null,parent,'viz techan bars');
 const cap=chartNode('figcaption',ylabel||'Price bars',figure);chartNode('small',bars.length.toLocaleString()+' sessions · '+chartDate(bars[0].date)+' to '+chartDate(bars[bars.length-1].date),cap);
 const state={plot:barDefaults.plot,log:barDefaults.log,overlays:new Set(barDefaults.overlays),panels:new Set([...barDefaults.panels].filter(p=>p!=='volume'||hasVolume)),drawMode:null,trendlines:[],levels:[],trades:[],pending:null,zoomTransform:null};
 // toolbar
 const bar=chartNode('div',null,figure,'techan-toolbar');
 const group=(label)=>{const w=chartNode('div',null,bar,'techan-group');chartNode('span',label,w,'techan-label');return w};
 const plotG=group('Bars');for(const [k,label] of [['candlestick','Candlestick'],['ohlc','OHLC'],['heikinashi','Heikin-Ashi'],['close','Close']]){const b=chartNode('button',label,plotG);b.type='button';b.dataset.plot=k;b.setAttribute('aria-pressed',String(k===state.plot));b.onclick=()=>{state.plot=k;plotG.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));chartTrack('chart_bars_plot',{plot:k});paint()}}
 const logLabel=chartNode('label',null,plotG,'techan-check');const logBox=chartNode('input',null,logLabel);logBox.type='checkbox';logLabel.append(' Log axis');logBox.onchange=()=>{state.log=logBox.checked;paint()};
 const ovG=group('Overlays');for(const [k,label] of Object.entries(overlayNames)){const l=chartNode('label',null,ovG,'techan-check');const c=chartNode('input',null,l);c.type='checkbox';c.value=k;c.checked=state.overlays.has(k);if(k==='vwap'&&!hasVolume){c.disabled=true;l.title='VWAP needs traded volume'}l.append(' '+label);c.onchange=()=>{if(c.checked)state.overlays.add(k);else state.overlays.delete(k);chartTrack('chart_overlay',{name:k,on:c.checked});paint()}}
 const pnG=group('Panels');for(const [k,label] of Object.entries(panelNames)){const l=chartNode('label',null,pnG,'techan-check');const c=chartNode('input',null,l);c.type='checkbox';c.value=k;c.checked=state.panels.has(k);if(k==='volume'&&!hasVolume){c.disabled=true;l.title='No volume in this series'}l.append(' '+label);c.onchange=()=>{if(c.checked)state.panels.add(k);else state.panels.delete(k);chartTrack('chart_panel',{name:k,on:c.checked});paint()}}
 const drG=group('Draw');const drawButtons={};for(const [k,label] of [['trendline','Trendline'],['level','Support / resistance'],['buy','Buy mark'],['sell','Sell mark']]){const b=chartNode('button',label,drG);b.type='button';b.setAttribute('aria-pressed','false');drawButtons[k]=b;b.onclick=()=>{state.drawMode=state.drawMode===k?null:k;state.pending=null;for(const [k2,b2] of Object.entries(drawButtons))b2.setAttribute('aria-pressed',String(state.drawMode===k2));chartTrack('chart_drawmode',{mode:state.drawMode||'off'});paint()}}
 const clr=chartNode('button','Clear drawings',drG);clr.type='button';clr.onclick=()=>{state.trendlines=[];state.levels=[];state.trades=[];state.pending=null;paint()};
 const rz=chartNode('button','Reset zoom',drG);rz.type='button';rz.onclick=()=>{state.zoomTransform=null;paint()};
 const svg=D3.select(figure).append('svg').attr('tabindex',0).attr('role','group').attr('aria-label',(ylabel||'Price')+' bars with technical indicators. Scroll to zoom the time axis, drag to pan.');
 const reading=chartNode('div','Move the pointer over the chart to read values.',figure,'reading');
 const legend=chartNode('div',null,figure,'chart-legend techan-legend');
 let computed={};
 function compute(){const ind=techan.indicator,o={};
  for(const k of state.overlays){if(k.startsWith('sma'))o[k]=ind.sma().period(+k.slice(3))(bars);else if(k.startsWith('ema'))o[k]=ind.ema().period(+k.slice(3))(bars);else if(k==='bollinger')o[k]=ind.bollinger()(bars);else if(k==='ichimoku')o[k]=ind.ichimoku()(bars);else if(k==='vwap'&&hasVolume)o[k]=ind.vwap()(bars);else if(k==='atrstop')o[k]=ind.atrtrailingstop()(bars)}
  for(const k of state.panels){if(k==='macd')o[k]=ind.macd()(bars);else if(k==='rsi')o[k]=ind.rsi()(bars);else if(k==='atr')o[k]=ind.atr()(bars);else if(k==='stochastic')o[k]=ind.stochastic()(bars);else if(k==='williams')o[k]=ind.williams()(bars);else if(k==='aroon')o[k]=ind.aroon()(bars);else if(k==='adx')o[k]=ind.adx()(bars)}
  if(state.plot==='heikinashi')o.heikinashi=ind.heikinashi()(bars);
  if(state.log){if(o.bollinger)o.bollinger=o.bollinger.filter(r=>r.lowerBand>0);if(o.atrstop)o.atrstop=o.atrstop.filter(r=>r.up>0&&r.down>0)}
  return o}
 function paint(){
  svg.selectAll('*').remove();computed=compute();
  const data=state.plot==='heikinashi'?computed.heikinashi:bars;
  const panels=[...state.panels].filter(p=>p!=='volume'||hasVolume);
  const width=Math.min(1200,Math.max(300,Math.round(figure.clientWidth)||700));
  const margin={top:14,right:60,bottom:28,left:58},innerW=width-margin.left-margin.right;
  const mainH=Math.max(height,Math.min(420,Math.round(innerW*.42))),panelH=100,gap=34,total=mainH+panels.length*(panelH+gap);
  svg.attr('viewBox','0 0 '+width+' '+(total+margin.top+margin.bottom)).style('height',(total+margin.top+margin.bottom)+'px');
  const defs=svg.append('defs');const clipId='clip-'+(++chartSequence);defs.append('clipPath').attr('id',clipId).append('rect').attr('width',innerW).attr('height',mainH);
  const g=svg.append('g').attr('transform','translate('+margin.left+','+margin.top+')');
  const x=techan.scale.financetime().range([0,innerW]);x.domain(data.map(d=>d.date));
  const zoomableInit=x.zoomable().clamp(false).copy();if(state.zoomTransform)x.zoomable().domain(state.zoomTransform.rescaleX(zoomableInit).domain());
  const y=(state.log?D3.scaleLog():D3.scaleLinear()).range([mainH,0]);const yVolume=D3.scaleLinear().range([mainH,mainH*.72]);
  const xAxis=D3.axisBottom(x),yAxis=D3.axisLeft(y).ticks(7,state.log?',.4s':undefined).tickFormat(chartFormat),yAxisRight=D3.axisRight(y).ticks(7).tickFormat(chartFormat);
  const plots=techan.plot;
  const price={candlestick:plots.candlestick,ohlc:plots.ohlc,heikinashi:plots.heikinashi,close:plots.close}[state.plot]().xScale(x).yScale(y);
  const accessor=price.accessor();const volumeInMain=hasVolume&&!state.panels.has('volume');
  const overlayPlots={};for(const k of state.overlays){if(!computed[k])continue;overlayPlots[k]=(k.startsWith('sma')?plots.sma():k.startsWith('ema')?plots.ema():k==='bollinger'?plots.bollinger():k==='ichimoku'?plots.ichimoku():k==='vwap'?plots.vwap():plots.atrtrailingstop()).xScale(x).yScale(y)}
  const trendline=plots.trendline().xScale(x).yScale(y).on('drag',()=>render()),supstance=plots.supstance().xScale(x).yScale(y).on('drag',()=>render());
  const tradearrow=plots.tradearrow().xScale(x).yScale(y).orient(d=>d.type==='buy'?'up':'down').on('mouseenter',d=>{reading.textContent=(d.type==='buy'?'Buy':'Sell')+' mark '+chartDate(d.date)+' at '+chartNumber(d.price,2)}).on('mouseout',()=>{reading.textContent=''});
  const ann=(axis,orient,t)=>plots.axisannotation().axis(axis).orient(orient).format(v=>chartNumber(v,2)).translate(t||[0,0]);
  const timeAnn=plots.axisannotation().axis(xAxis).orient('bottom').format(chartDate).width(78).translate([0,mainH]);
  const crosshair=plots.crosshair().xScale(x).yScale(y).xAnnotation(timeAnn).yAnnotation([ann(yAxis,'left'),ann(yAxisRight,'right',[innerW,0])]).on('move',onMove).on('out',()=>{reading.textContent='Move the pointer over the chart to read values.'});
  const main=g.append('g').attr('class','main');
  main.append('g').attr('class','grid');main.append('g').attr('class','x axis').attr('transform','translate(0,'+mainH+')');main.append('g').attr('class','y axis');main.append('g').attr('class','y axis right').attr('transform','translate('+innerW+',0)');
  const clipped=main.append('g').attr('clip-path','url(#'+clipId+')');
  if(volumeInMain)clipped.append('g').attr('class','volume');
  clipped.append('g').attr('class',state.plot==='close'?'close':state.plot);
  const olist=Object.keys(overlayPlots).map(k=>({k,cls:k.startsWith('sma')?'sma '+k:k.startsWith('ema')?'ema '+k:k==='atrstop'?'atrtrailingstop':k}));
  for(const o of olist)clipped.append('g').attr('class','indicator '+o.cls);
  clipped.append('g').attr('class','supstance');clipped.append('g').attr('class','trendline');clipped.append('g').attr('class','tradearrow');
  main.append('text').attr('class','title').attr('x',6).attr('y',12).text((ylabel||'Price')+' · '+(state.plot==='heikinashi'?'Heikin-Ashi':state.plot)+' bars'+(state.log?' · log':''));
  main.append('g').attr('class','crosshair');
  const panelDefs={volume:{title:panelNames.volume,plot:()=>plots.volume().accessor(accessor),scale:(d,sc)=>sc.domain(techan.scale.plot.volume(d,accessor.v).domain()),data:()=>data},
   macd:{plot:()=>plots.macd(),scale:(d,sc)=>sc.domain(techan.scale.plot.macd(d).domain())},rsi:{plot:()=>plots.rsi(),scale:(d,sc)=>sc.domain(techan.scale.plot.rsi(d).domain())},
   atr:{plot:()=>plots.atr(),scale:(d,sc)=>sc.domain(techan.scale.plot.atr(d).domain())},stochastic:{plot:()=>plots.stochastic(),scale:(d,sc)=>sc.domain(techan.scale.plot.stochastic(d).domain())},
   williams:{plot:()=>plots.williams(),scale:(d,sc)=>sc.domain(techan.scale.plot.williams(d).domain())},aroon:{plot:()=>plots.aroon(),scale:(d,sc)=>sc.domain(techan.scale.plot.aroon(d).domain())},adx:{plot:()=>plots.adx(),scale:(d,sc)=>sc.domain(techan.scale.plot.adx(d).domain())}};
  const panelState=[];
  panels.forEach((k,i)=>{const top=mainH+gap+i*(panelH+gap),def=panelDefs[k],sc=D3.scaleLinear().range([panelH,0]),pd=def.data?def.data():computed[k];if(!pd||!pd.length)return;
   const plot=def.plot().xScale(x).yScale(sc),pg=g.append('g').attr('class','panel '+k).attr('transform','translate(0,'+top+')');
   const cid=clipId+'-'+k;defs.append('clipPath').attr('id',cid).append('rect').attr('width',innerW).attr('height',panelH);
   pg.append('text').attr('class','title').attr('x',6).attr('y',-10).text(panelNames[k]);pg.append('g').attr('class','grid');
   pg.append('g').attr('clip-path','url(#'+cid+')').append('g').attr('class','indicator '+k);pg.append('g').attr('class','y axis');pg.append('g').attr('class','x axis').attr('transform','translate(0,'+panelH+')');
   const ch=plots.crosshair().xScale(x).yScale(sc).xAnnotation(plots.axisannotation().axis(D3.axisBottom(x)).orient('bottom').format(chartDate).width(78).translate([0,panelH])).yAnnotation(plots.axisannotation().axis(D3.axisLeft(sc)).orient('left').format(v=>k==='volume'?chartVolume(v):chartNumber(v,2))).on('move',onMove).on('out',()=>{reading.textContent='Move the pointer over the chart to read values.'});
   pg.append('g').attr('class','crosshair');panelState.push({k,sc,plot,pg,pd,def,ch})});
  function render(){
   const dom0=x.domain(),d0=dom0[0],d1=dom0[dom0.length-1],vis=data.filter(d=>d.date>=d0&&d.date<=d1),base=vis.length?vis:data;
   const dom=techan.scale.plot.ohlc(base,accessor).domain();
   for(const k of ['bollinger','ichimoku','atrstop'])if(computed[k]&&state.overlays.has(k)){const rows=computed[k].filter(r=>r.date>=d0&&r.date<=d1),vals=rows.flatMap(r=>k==='bollinger'?[r.upperBand,r.lowerBand]:k==='ichimoku'?[r.tenkanSen,r.kijunSen,r.senkouSpanA,r.senkouSpanB,r.chikouSpan]:[r.up,r.down]).filter(v=>v!=null&&isFinite(v));if(vals.length){dom[0]=Math.min(dom[0],D3.min(vals));dom[1]=Math.max(dom[1],D3.max(vals))}}
   if(state.log)dom[0]=Math.max(dom[0],1e-6);y.domain(dom);
   main.select('g.x.axis').call(xAxis);main.select('g.y.axis').call(yAxis);main.select('g.y.axis.right').call(yAxisRight);main.select('g.grid').call(D3.axisLeft(y).ticks(7).tickSize(-innerW).tickFormat(''));
   if(volumeInMain){yVolume.domain(techan.scale.plot.volume(base,accessor.v).domain());main.select('g.volume').datum(data).call(plots.volume().accessor(accessor).xScale(x).yScale(yVolume))}
   main.select('g.'+(state.plot==='close'?'close':state.plot)).datum(data).call(price);
   for(const o of olist)main.select('g.indicator.'+o.cls.split(' ').join('.')).datum(computed[o.k]).call(overlayPlots[o.k]);
   main.select('g.supstance').datum(state.levels).call(supstance).call(supstance.drag);
   main.select('g.trendline').datum(state.pending?state.trendlines.concat([state.pending]):state.trendlines).call(trendline).call(trendline.drag);
   main.select('g.tradearrow').datum(state.trades).call(tradearrow);main.select('g.crosshair').call(crosshair);
   for(const p of panelState){const pv=p.pd.filter(d=>d.date>=d0&&d.date<=d1);p.def.scale(pv.length?pv:p.pd,p.sc);p.pg.select('g.indicator.'+p.k).datum(p.pd).call(p.plot);p.pg.select('g.y.axis').call(D3.axisLeft(p.sc).ticks(3).tickFormat(p.k==='volume'?chartVolume:chartFormat));p.pg.select('g.x.axis').call(D3.axisBottom(x).tickFormat(''));p.pg.select('g.grid').call(D3.axisLeft(p.sc).ticks(3).tickSize(-innerW).tickFormat(''));p.pg.select('g.crosshair').call(p.ch)}
  }
  render();
  const zoom=D3.zoom().scaleExtent([1,Math.max(2,data.length/12)]).on('zoom',()=>{state.zoomTransform=D3.event.transform;x.zoomable().domain(D3.event.transform.rescaleX(zoomableInit).domain());render()}).on('end',()=>chartTrack('chart_zoom',{k:Math.round((state.zoomTransform||{k:1}).k*100)/100,bars:x.domain().length}));
  const pane=main.select('g.crosshair').style('cursor',state.drawMode?'crosshair':'move');pane.call(zoom).on('dblclick.zoom',null);if(state.zoomTransform)pane.call(zoom.transform,state.zoomTransform);
  pane.on('click',()=>{if(!state.drawMode)return;const m=D3.mouse(main.node()),date=x.invert(m[0]),value=y.invert(m[1]);if(!date)return;
   if(state.drawMode==='trendline'){if(!state.pending)state.pending={start:{date,value},end:{date,value}};else{state.pending.end={date,value};state.trendlines.push(state.pending);state.pending=null;chartTrack('chart_trendline',{n:state.trendlines.length})}}
   else if(state.drawMode==='level'){state.levels.push({start:data[0].date,end:data[data.length-1].date,value});chartTrack('chart_level',{n:state.levels.length})}
   else{state.trades.push({date,type:state.drawMode,price:value});chartTrack('chart_trade',{type:state.drawMode})}
   render()}).on('mousemove.pending',()=>{if(state.pending){const m=D3.mouse(main.node());state.pending.end={date:x.invert(m[0])||state.pending.end.date,value:y.invert(m[1])};main.select('g.trendline').datum(state.trendlines.concat([state.pending])).call(trendline)}});
  function onMove(coords){const d=data.find(b=>+b.date===+coords.x);if(!d)return;const i=data.indexOf(d);
   const parts=[chartDate(d.date)+'  O '+chartNumber(d.open,2)+'  H '+chartNumber(d.high,2)+'  L '+chartNumber(d.low,2)+'  C '+chartNumber(d.close,2)+(hasVolume?'  V '+chartVolume(d.volume):'')+(i>0?'  Δ '+D3.format('+.2%')(d.close/data[i-1].close-1):'')];
   const at=(rows,f)=>{const r=rows&&rows.find(r=>+r.date===+d.date);return r?f(r):null};const line=[];
   for(const k of state.overlays){const v=k.startsWith('sma')||k.startsWith('ema')||k==='vwap'?at(computed[k],r=>k.toUpperCase()+' '+chartNumber(r.value,2)):k==='bollinger'?at(computed[k],r=>'BB '+chartNumber(r.lowerBand,2)+' / '+chartNumber(r.middleBand,2)+' / '+chartNumber(r.upperBand,2)):k==='ichimoku'?at(computed[k],r=>'Ichimoku T '+(r.tenkanSen==null?'–':chartNumber(r.tenkanSen,2))+' K '+(r.kijunSen==null?'–':chartNumber(r.kijunSen,2))):k==='atrstop'?at(computed[k],r=>'ATR stop '+chartNumber(r.up,2)+' / '+chartNumber(r.down,2)):null;if(v)line.push(v)}
   for(const k of panels){const v=k==='macd'?at(computed[k],r=>'MACD '+chartNumber(r.macd,2)+' sig '+chartNumber(r.signal,2)+' hist '+chartNumber(r.difference,2)):k==='rsi'?at(computed[k],r=>'RSI '+chartNumber(r.rsi,2)):k==='atr'?at(computed[k],r=>'ATR '+chartNumber(r.value,2)):k==='stochastic'?at(computed[k],r=>'%K '+chartNumber(r.stochasticK,2)+' %D '+chartNumber(r.stochasticD,2)):k==='williams'?at(computed[k],r=>'%R '+chartNumber(r.williams,2)):k==='aroon'?at(computed[k],r=>'Aroon ↑ '+chartNumber(r.up,2)+' ↓ '+chartNumber(r.down,2)):k==='adx'?at(computed[k],r=>'ADX '+chartNumber(r.adx,2)+' +DI '+chartNumber(r.plusDi,2)+' −DI '+chartNumber(r.minusDi,2)):null;if(v)line.push(v)}
   reading.textContent=parts[0]+(line.length?'\n'+line.join('   '):'')}
  legend.replaceChildren();const sw=(c,t)=>{const s=chartNode('span',null,legend);const i=document.createElement('i');i.style.background=c;s.append(i,' '+t)};sw('#217169','up bar');sw('#b7362c','down bar');for(const o of olist)sw(overlayColours[o.k]||'#172d31',overlayNames[o.k]);if(panels.length)chartNode('span','Panels: '+panels.map(p=>panelNames[p]).join(', '),legend);
 }
 chartPainters.set(figure,paint);paint();
 if(series&&series.length)renderChart(series,{xlabel,ylabel:studies||'Study',parent,height:200});
 return figure;
}
