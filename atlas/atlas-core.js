/* Atlas runtime: plotting library, module registry, controls, router, contents, timeline. */
(function(){
'use strict';
const Atlas = window.Atlas = { modules: [], pillars: [], _byId: {} };

/* ---------- theme tokens ---------- */
function tok(name){ return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
Atlas.colors = function(){
  return { fg:tok('--fg'), muted:tok('--muted'), faint:tok('--faint'), line:tok('--line'), line2:tok('--line2'),
    accent:tok('--accent'), surface:tok('--surface'), good:tok('--good'), crit:tok('--crit'),
    s:[tok('--s1'),tok('--s2'),tok('--s3'),tok('--s4'),tok('--s5'),tok('--s6'),tok('--s7'),tok('--s8')] };
};
function alpha(hex,a){ const h=hex.replace('#',''); const n=parseInt(h.length===3?h.split('').map(c=>c+c).join(''):h,16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`; }
Atlas.alpha = alpha;

/* ---------- math helpers ---------- */
const M = Atlas.math = {
  clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  lerp:(a,b,t)=>a+(b-a)*t,
  range:(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1)),
  normPdf:(x,m=0,s=1)=>Math.exp(-0.5*((x-m)/s)**2)/(s*Math.sqrt(2*Math.PI)),
  normCdf:(x)=>{ const t=1/(1+0.2316419*Math.abs(x)); const d=0.3989423*Math.exp(-x*x/2);
    let p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274)))); return x>0?1-p:p; },
  normInv:(p)=>{ // Acklam
    const a=[-3.969683028665376e+01,2.209460984245205e+02,-2.759285104469687e+02,1.383577518672690e+02,-3.066479806614716e+01,2.506628277459239e+00];
    const b=[-5.447609879822406e+01,1.615858368580409e+02,-1.556989798598866e+02,6.680131188771972e+01,-1.328068155288572e+01];
    const c=[-7.784894002430293e-03,-3.223964580411365e-01,-2.400758277161838e+00,-2.549732539343734e+00,4.374664141464968e+00,2.938163982698783e+00];
    const d=[7.784695709041462e-03,3.224671290700398e-01,2.445134137142996e+00,3.754408661907416e+00];
    const pl=0.02425, ph=1-pl; let q,r;
    if(p<pl){ q=Math.sqrt(-2*Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    if(p<=ph){ q=p-0.5; r=q*q; return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1); }
    q=Math.sqrt(-2*Math.log(1-p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  },
  rng:(seed)=>{ let s=seed>>>0; return ()=>{ s+=0x6D2B79F5; let t=s; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; },
  gauss:(rand)=>{ let u=0,v=0; while(u===0)u=rand(); while(v===0)v=rand(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); },
  fmt:(x,d=2)=>Number.isFinite(x)?x.toFixed(d):'–',
  pct:(x,d=1)=>Number.isFinite(x)?(100*x).toFixed(d)+'%':'–',
};
function niceTicks(min,max,n){ const span=max-min; if(!(span>0))return [min]; const raw=span/n; const mag=Math.pow(10,Math.floor(Math.log10(raw)));
  const r=raw/mag; const step=(r<1.5?1:r<3?2:r<7?5:10)*mag; const t=[]; for(let v=Math.ceil(min/step)*step; v<=max+1e-9; v+=step) t.push(Math.abs(v)<1e-12?0:v); return t; }

/* ---------- Plot: canvas drawing in data coordinates ---------- */
class Plot {
  constructor(canvas, opts={}){
    this.c=canvas; this.ctx=canvas.getContext('2d'); this.h=opts.h||340; this.mouse=null; this.m={l:50,r:16,t:14,b:38};
    this.onmove=null;
    const mv=(e)=>{ const r=this.c.getBoundingClientRect(); const x=(e.clientX-r.left), y=(e.clientY-r.top);
      this.mouse = (x>=this.m.l && x<=this.W-this.m.r && y>=this.m.t && y<=this.H-this.m.b) ? {px:x,py:y,x:this.ix(x),y:this.iy(y)} : null; Atlas.redraw(); };
    canvas.addEventListener('pointermove',mv); canvas.addEventListener('pointerdown',mv);
    canvas.addEventListener('pointerleave',()=>{ this.mouse=null; Atlas.redraw(); });
  }
  begin(f){ // f: {x:[a,b], y:[c,d], xl, yl, xfmt, yfmt, square}
    const dpr=window.devicePixelRatio||1; const W=this.c.clientWidth||600; const H=this.h;
    if(this.c.width!==Math.round(W*dpr)||this.c.height!==Math.round(H*dpr)){ this.c.width=Math.round(W*dpr); this.c.height=Math.round(H*dpr); this.c.style.height=H+'px'; }
    this.W=W; this.H=H; const ctx=this.ctx; ctx.setTransform(dpr,0,0,dpr,0,0);
    this.k=Atlas.colors(); this.f=f; this.x0=f.x[0]; this.x1=f.x[1]; this.y0=f.y[0]; this.y1=f.y[1];
    ctx.clearRect(0,0,W,H); ctx.font='12px '+tok('--mono'); ctx.lineJoin='round'; ctx.lineCap='round';
    return this;
  }
  px(x){ return this.m.l+(x-this.x0)/(this.x1-this.x0)*(this.W-this.m.l-this.m.r); }
  py(y){ return this.H-this.m.b-(y-this.y0)/(this.y1-this.y0)*(this.H-this.m.t-this.m.b); }
  ix(px){ return this.x0+(px-this.m.l)/(this.W-this.m.l-this.m.r)*(this.x1-this.x0); }
  iy(py){ return this.y0+(this.H-this.m.b-py)/(this.H-this.m.t-this.m.b)*(this.y1-this.y0); }
  clip(fn){ const c=this.ctx; c.save(); c.beginPath(); c.rect(this.m.l,this.m.t,this.W-this.m.l-this.m.r,this.H-this.m.t-this.m.b); c.clip(); fn(); c.restore(); }
  axes(o={}){ const c=this.ctx,k=this.k,f=this.f; const xt=o.xticks||niceTicks(this.x0,this.x1,o.nx||6), yt=o.yticks||niceTicks(this.y0,this.y1,o.ny||5);
    c.strokeStyle=k.line2; c.lineWidth=1;
    if(!o.nogrid){ yt.forEach(v=>{ const y=this.py(v); c.beginPath(); c.moveTo(this.m.l,y); c.lineTo(this.W-this.m.r,y); c.stroke(); }); 
      xt.forEach(v=>{ const x=this.px(v); c.beginPath(); c.moveTo(x,this.m.t); c.lineTo(x,this.H-this.m.b); c.stroke(); }); }
    c.strokeStyle=k.line; c.beginPath(); c.moveTo(this.m.l,this.m.t); c.lineTo(this.m.l,this.H-this.m.b); c.lineTo(this.W-this.m.r,this.H-this.m.b); c.stroke();
    c.fillStyle=k.muted; c.font='11px '+tok('--mono'); c.textAlign='center'; c.textBaseline='top';
    xt.forEach(v=>c.fillText((f.xfmt||(x=>+x.toFixed(6)))(v), this.px(v), this.H-this.m.b+5));
    c.textAlign='right'; c.textBaseline='middle';
    yt.forEach(v=>c.fillText((f.yfmt||(y=>+y.toFixed(6)))(v), this.m.l-6, this.py(v)));
    c.fillStyle=k.fg; c.font='12px '+tok('--sans');
    if(f.xl){ c.textAlign='right'; c.textBaseline='bottom'; c.fillText(f.xl, this.W-this.m.r, this.H-this.m.b-4); }
    if(f.yl){ c.textAlign='left'; c.textBaseline='top'; c.fillText(f.yl, this.m.l+6, this.m.t+2); }
    return this; }
  line(pts,o={}){ const c=this.ctx; c.save(); c.strokeStyle=o.color||this.k.s[0]; c.lineWidth=o.width||2; if(o.dash)c.setLineDash(o.dash); if(o.alpha!=null)c.globalAlpha=o.alpha;
    this.clip(()=>{ c.beginPath(); let started=false; for(const p of pts){ const x=this.px(p[0]), y=this.py(p[1]); if(!Number.isFinite(x)||!Number.isFinite(y)){started=false;continue;} if(!started){c.moveTo(x,y);started=true;} else c.lineTo(x,y);} c.stroke(); }); c.restore(); return this; }
  fn(g,o={}){ const n=o.n||200; const a=o.from??this.x0, b=o.to??this.x1; return this.line(M.range(a,b,n).map(x=>[x,g(x)]),o); }
  area(pts,o={}){ const c=this.ctx; const base=o.base??0; c.save(); c.fillStyle=alpha(o.color||this.k.s[0],o.alpha??0.18);
    this.clip(()=>{ c.beginPath(); c.moveTo(this.px(pts[0][0]),this.py(base)); pts.forEach(p=>c.lineTo(this.px(p[0]),this.py(p[1]))); c.lineTo(this.px(pts[pts.length-1][0]),this.py(base)); c.closePath(); c.fill(); }); c.restore(); return this; }
  poly(pts,o={}){ const c=this.ctx; c.save(); this.clip(()=>{ c.beginPath(); pts.forEach((p,i)=>i?c.lineTo(this.px(p[0]),this.py(p[1])):c.moveTo(this.px(p[0]),this.py(p[1]))); c.closePath();
    if(o.fill){ c.fillStyle=alpha(o.fill,o.alpha??0.15); c.fill(); } if(o.stroke){ c.strokeStyle=o.stroke; c.lineWidth=o.width||1.5; if(o.dash)c.setLineDash(o.dash); c.stroke(); } }); c.restore(); return this; }
  dot(x,y,o={}){ const c=this.ctx; const px=this.px(x),py=this.py(y); if(!Number.isFinite(px)||!Number.isFinite(py))return this; c.save(); c.beginPath(); c.arc(px,py,o.r||5,0,Math.PI*2);
    c.fillStyle=o.color||this.k.s[0]; if(o.alpha!=null)c.globalAlpha=o.alpha; c.fill(); if(o.ring!==false){ c.strokeStyle=this.k.surface; c.lineWidth=2; c.stroke(); }
    if(o.label){ c.globalAlpha=1; c.fillStyle=o.labelColor||this.k.fg; c.font=(o.font||'12px '+tok('--sans')); c.textAlign=o.align||'left'; c.textBaseline=o.baseline||'bottom'; c.fillText(o.label, px+(o.dx??8), py+(o.dy??-6)); }
    c.restore(); return this; }
  text(x,y,s,o={}){ const c=this.ctx; c.save(); c.fillStyle=o.color||this.k.fg; c.font=o.font||('12px '+tok('--sans')); c.textAlign=o.align||'left'; c.textBaseline=o.baseline||'middle';
    const px=(o.px??this.px(x))+(o.dx||0), py=(o.py??this.py(y))+(o.dy||0);
    if(o.bg!==false){ const w=c.measureText(s).width; const h=14; let bx=px; if(c.textAlign==='center')bx=px-w/2; else if(c.textAlign==='right')bx=px-w; let by=py-h/2; if(c.textBaseline==='bottom')by=py-h; else if(c.textBaseline==='top')by=py;
      c.fillStyle=alpha(this.k.surface,0.85); c.fillRect(bx-3,by-1,w+6,h+2); c.fillStyle=o.color||this.k.fg; }
    c.fillText(s,px,py); c.restore(); return this; }
  vline(x,o={}){ return this.line([[x,this.y0],[x,this.y1]],Object.assign({width:1,color:this.k.faint,dash:[4,4]},o)); }
  hline(y,o={}){ return this.line([[this.x0,y],[this.x1,y]],Object.assign({width:1,color:this.k.faint,dash:[4,4]},o)); }
  arrow(x0,y0,x1,y1,o={}){ const c=this.ctx; const ax=this.px(x0),ay=this.py(y0),bx=this.px(x1),by=this.py(y1); c.save(); c.strokeStyle=o.color||this.k.fg; c.fillStyle=c.strokeStyle; c.lineWidth=o.width||1.5; if(o.dash)c.setLineDash(o.dash);
    c.beginPath(); c.moveTo(ax,ay); c.lineTo(bx,by); c.stroke(); const ang=Math.atan2(by-ay,bx-ax); const s=o.head||7; c.setLineDash([]); c.beginPath(); c.moveTo(bx,by); c.lineTo(bx-s*Math.cos(ang-0.45),by-s*Math.sin(ang-0.45)); c.lineTo(bx-s*Math.cos(ang+0.45),by-s*Math.sin(ang+0.45)); c.closePath(); c.fill(); c.restore(); return this; }
  bars(items,o={}){ // items: [{x, y, color, label}] ; width in data units
    const w=o.w||0.6; items.forEach(it=>{ const c=this.ctx; const x0=this.px(it.x-w/2), x1=this.px(it.x+w/2), y0=this.py(0), y1=this.py(it.y); c.save(); c.fillStyle=it.color||this.k.s[0];
      const top=Math.min(y0,y1), h=Math.abs(y0-y1); c.beginPath(); c.roundRect(x0+1, top, x1-x0-2, h, it.y>=0?[4,4,0,0]:[0,0,4,4]); c.fill(); c.restore(); }); return this; }
  tooltip(lines,o={}){ if(!this.mouse)return this; const c=this.ctx; const px=this.mouse.px, py=this.mouse.py; c.save(); c.font='12px '+tok('--mono'); const w=Math.max(...lines.map(l=>c.measureText(l).width))+16; const h=lines.length*16+10;
    let bx=px+12, by=py-h-8; if(bx+w>this.W-4)bx=px-w-12; if(by<4)by=py+12; c.fillStyle=alpha(this.k.surface,0.96); c.strokeStyle=this.k.line; c.lineWidth=1; c.beginPath(); c.roundRect(bx,by,w,h,6); c.fill(); c.stroke();
    c.fillStyle=this.k.fg; c.textAlign='left'; c.textBaseline='top'; lines.forEach((l,i)=>c.fillText(l,bx+8,by+6+i*16)); c.restore(); return this; }
  crosshair(){ if(!this.mouse)return this; const c=this.ctx; c.save(); c.strokeStyle=this.k.faint; c.setLineDash([3,3]); c.lineWidth=1; c.beginPath(); c.moveTo(this.mouse.px,this.m.t); c.lineTo(this.mouse.px,this.H-this.m.b); c.stroke(); c.restore(); return this; }
}
Atlas.Plot=Plot;

/* ---------- registry ---------- */
Atlas.pillar=function(id,name,blurb){ Atlas.pillars.push({id,name,blurb}); };
Atlas.register=function(m){ Atlas.modules.push(m); Atlas._byId[m.id]=m; };
Atlas.html = (s)=>s; // marker for readability

/* ---------- state & rendering ---------- */
let cur=null, plots={}, params={}, raf=0, t0=0, seed=1, playing=true, extra={};
Atlas.redraw=function(){ if(cur&&!raf) raf=requestAnimationFrame(frame); };
function frame(ts){ raf=0; if(!cur)return; const t=Math.max(0,(ts-t0)/1000); try{ cur.draw({p:params, plot:(id)=>plots[id||'main'], t, seed, extra, playing, k:Atlas.colors(), M}); }catch(e){ console.error(e); }
  if(cur.animate && playing) raf=requestAnimationFrame(frame); }

function esc(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function sorted(){ return Atlas.modules.slice().sort((a,b)=>Atlas.pillars.findIndex(p=>p.id===a.pillar)-Atlas.pillars.findIndex(p=>p.id===b.pillar)||a.year-b.year); }

function buildToc(active){ const el=document.getElementById('toc'); const mods=sorted(); el.innerHTML=Atlas.pillars.map((p,i)=>{
  const items=mods.filter(m=>m.pillar===p.id); return `<div class="pillar"><h2><span class="n">${['I','II','III','IV','V','VI','VII','VIII'][i]}</span>${esc(p.name)}</h2><ol>`+
    items.map(m=>`<li><a href="#${m.id}" class="${m.id===active?'on':''}"><span class="y">${m.year}</span><span>${esc(m.title)}</span></a></li>`).join('')+`</ol></div>`; }).join(''); }

function ctl(def){ const v=params[def.k]; if(def.type==='select'){ return `<div class="ctl"><label for="c_${def.k}">${def.label}</label><select id="c_${def.k}" data-k="${def.k}">${def.options.map(o=>`<option value="${o[0]}" ${String(o[0])===String(v)?'selected':''}>${o[1]}</option>`).join('')}</select></div>`; }
  if(def.type==='check'){ return `<div class="ctl"><label class="chk" for="c_${def.k}"><input type="checkbox" id="c_${def.k}" data-k="${def.k}" ${v?'checked':''}> ${def.label}</label></div>`; }
  const f=def.fmt||((x)=>M.fmt(x,def.d??2)); return `<div class="ctl"><label for="c_${def.k}"><span>${def.label}</span><output id="o_${def.k}">${f(v)}</output></label><input type="range" id="c_${def.k}" data-k="${def.k}" min="${def.min}" max="${def.max}" step="${def.step}" value="${v}"></div>`; }

function renderModule(m){ cur=m; plots={}; params={}; extra={}; playing=true; (m.params||[]).forEach(d=>params[d.k]=d.v);
  const mods=sorted(); const i=mods.indexOf(m); const prev=mods[i-1], next=mods[i+1]; const pi=Atlas.pillars.findIndex(p=>p.id===m.pillar); const pillar=Atlas.pillars[pi];
  const view=document.getElementById('view');
  view.innerHTML=`<div class="crumb"><span class="n">${['I','II','III','IV','V','VI','VII','VIII'][pi]}</span><span>${esc(pillar.name)}</span><span class="n">${m.year}</span></div>
  <h1 class="title">${esc(m.title)}</h1><p class="byline"><b>${esc(m.who)}</b>${m.sub?' · '+esc(m.sub):''}</p>
  <div class="grid2"><div>
    <div class="card"><div class="controls">${(m.params||[]).map(ctl).join('')}</div>
    ${m.buttons||m.animate?`<div class="btnrow">${m.animate?'<button type="button" id="playBtn">Pause</button>':''}${m.reseed?'<button type="button" id="seedBtn">New random draw</button>':''}${(m.buttons||[]).map(b=>`<button type="button" data-b="${b.id}">${esc(b.label)}</button>`).join('')}</div>`:''}
    <div class="plots">${(m.plots||[{id:'main'}]).map(p=>`<div class="plot"><h4>${esc(p.title||'')}${p.sub?`<small>${esc(p.sub)}</small>`:''}</h4><canvas id="cv_${p.id}" role="img" aria-label="${esc(p.title||m.title)}"></canvas>${p.legend?`<div class="legend">${p.legend.map(l=>`<span><i class="${l.dot?'dot':''}" style="background:var(--${l.c})"></i>${esc(l.t)}</span>`).join('')}</div>`:''}</div>`).join('')}</div></div></div>
    <div><div class="statement"><h3>Analytic statement</h3>${m.statement}</div><div class="insight"><h3>Geometric reading</h3>${m.insight||''}</div></div></div>
  <div class="refs"><h3>Primary sources</h3><ol>${(m.refs||[]).map(r=>`<li><b>${esc(r.a)}</b> (${r.y}). ${esc(r.t)}. <i>${esc(r.j)}</i>.</li>`).join('')}</ol></div>
  <div class="pager">${prev?`<a href="#${prev.id}"><small>Previous</small>${esc(prev.title)}</a>`:'<span></span>'}${next?`<a href="#${next.id}" style="text-align:right"><small>Next</small>${esc(next.title)}</a>`:''}</div>`;
  (m.plots||[{id:'main'}]).forEach(p=>{ plots[p.id]=new Plot(document.getElementById('cv_'+p.id),{h:p.h||340}); });
  view.querySelectorAll('input[type=range]').forEach(inp=>inp.addEventListener('input',()=>{ const k=inp.dataset.k; params[k]=parseFloat(inp.value); const d=m.params.find(x=>x.k===k); const f=d.fmt||((x)=>M.fmt(x,d.d??2)); document.getElementById('o_'+k).textContent=f(params[k]); Atlas.redraw(); }));
  view.querySelectorAll('select').forEach(s=>s.addEventListener('change',()=>{ params[s.dataset.k]=isNaN(+s.value)?s.value:+s.value; Atlas.redraw(); }));
  view.querySelectorAll('input[type=checkbox]').forEach(s=>s.addEventListener('change',()=>{ params[s.dataset.k]=s.checked; Atlas.redraw(); }));
  const pb=document.getElementById('playBtn'); if(pb) pb.addEventListener('click',()=>{ playing=!playing; pb.textContent=playing?'Pause':'Play'; if(playing){ t0=performance.now()-(extra._tpause||0)*1000; } else extra._tpause=(performance.now()-t0)/1000; Atlas.redraw(); });
  const sb=document.getElementById('seedBtn'); if(sb) sb.addEventListener('click',()=>{ seed=(seed*7919+13)%100000; t0=performance.now(); Atlas.redraw(); });
  view.querySelectorAll('[data-b]').forEach(b=>b.addEventListener('click',()=>{ if(m.onButton) m.onButton(b.dataset.b,{p:params,extra}); t0=performance.now(); Atlas.redraw(); }));
  t0=performance.now(); Atlas.redraw(); window.scrollTo(0,0); }

function renderHome(){ cur=null; plots={}; const mods=sorted(); const view=document.getElementById('view');
  view.innerHTML=`<div class="crumb"><span>Encyclopedic atlas</span><span class="n">${mods.length} theories · ${Atlas.pillars.length} pillars</span></div>
  <h1 class="title">The corpus of financial economic theory, drawn</h1>
  <div class="lede"><p>Each entry states a dominant theory analytically, then renders it as a geometric model you can move. The order is encyclopedic: seven pillars, from the choice of a single investor to the behaviour of a whole market and the machines that now trade in it, with entries in chronological order inside each pillar.</p>
  <p>The timeline below places every entry by year and pillar. Click a point to open it, or use the contents on the left. Sliders change parameters live; animated entries can be paused.</p></div>
  <div class="plot" style="margin-top:18px"><h4>Chronology of the corpus<small>1900 to the present, by pillar</small></h4><canvas id="cv_timeline" role="img" aria-label="Timeline of theories by pillar"></canvas></div>
  <div class="home-grid">${Atlas.pillars.map((p,i)=>`<div class="card"><h3><span class="n">${['I','II','III','IV','V','VI','VII','VIII'][i]}</span>${esc(p.name)}</h3><p>${esc(p.blurb)}</p>${mods.filter(m=>m.pillar===p.id).map(m=>`<a href="#${m.id}"><span class="y">${m.year}</span>${esc(m.title)}</a>`).join('')}</div>`).join('')}</div>
  <p class="note" style="margin-top:22px">Conventions: <var>E</var>[·] is expectation, <var>σ</var> standard deviation, <var>r<sub>f</sub></var> the risk-free rate, <var>β</var> a regression slope on a factor. Simulations use seeded random draws so a chart is reproducible until you ask for a new draw. All figures are illustrative parameterisations, not market data.</p>`;
  const cv=document.getElementById('cv_timeline'); const P=new Plot(cv,{h:Math.max(260, 40+Atlas.pillars.length*34)}); P.m={l:14,r:16,t:10,b:30};
  const years=mods.map(m=>m.year); const x0=1900, x1=2030; const rows=Atlas.pillars.length; let hits=[];
  function draw(){ P.begin({x:[x0,x1],y:[rows,-0.2],xfmt:v=>v}); const c=P.ctx,k=P.k; hits=[];
    c.strokeStyle=k.line2; niceTicks(x0,x1,13).forEach(v=>{ c.beginPath(); c.moveTo(P.px(v),P.m.t); c.lineTo(P.px(v),P.H-P.m.b); c.stroke(); }); c.fillStyle=k.muted; c.font='11px '+tok('--mono'); c.textAlign='center'; c.textBaseline='top'; niceTicks(x0,x1,13).forEach(v=>c.fillText(v,P.px(v),P.H-P.m.b+6));
    Atlas.pillars.forEach((p,i)=>{ const y=P.py(i+0.5); c.strokeStyle=k.line; c.beginPath(); c.moveTo(P.m.l,y); c.lineTo(P.W-P.m.r,y); c.stroke(); c.fillStyle=k.muted; c.font='11px '+tok('--sans'); c.textAlign='left'; c.textBaseline='bottom'; c.fillText(['I','II','III','IV','V','VI','VII','VIII'][i]+'  '+p.name, P.m.l+2, y-7); });
    const col=i=>k.s[[0,1,2,6,4,5,3,7][i%8]]; const hover=P.mouse; let near=null, nd=1e9;
    mods.forEach(m=>{ const i=Atlas.pillars.findIndex(p=>p.id===m.pillar); const px=P.px(m.year), py=P.py(i+0.5); hits.push({m,px,py}); if(hover){ const d=Math.hypot(hover.px-px,hover.py-py); if(d<nd){nd=d;near={m,px,py};} } });
    hits.forEach(h=>{ const i=Atlas.pillars.findIndex(p=>p.id===h.m.pillar); const on=near&&near.m===h.m&&nd<18; c.beginPath(); c.arc(h.px,h.py,on?8:6,0,Math.PI*2); c.fillStyle=col(i); c.fill(); c.strokeStyle=k.surface; c.lineWidth=2; c.stroke(); });
    if(near&&nd<18){ P.tooltip([near.m.year+'  '+near.m.title, near.m.who]); cv.style.cursor='pointer'; } else cv.style.cursor='default'; }
  Atlas.redraw=function(){ if(cur) { if(!raf) raf=requestAnimationFrame(frame); } else requestAnimationFrame(draw); };
  cv.addEventListener('click',()=>{ if(!P.mouse)return; let best=null,bd=18; hits.forEach(h=>{ const d=Math.hypot(P.mouse.px-h.px,P.mouse.py-h.py); if(d<bd){bd=d;best=h;} }); if(best) location.hash=best.m.id; });
  draw(); window.scrollTo(0,0); }

function route(){ const id=(location.hash||'#home').slice(1); const rail=document.getElementById('rail'); rail.classList.remove('open'); document.getElementById('menuBtn').setAttribute('aria-expanded','false');
  if(raf){ cancelAnimationFrame(raf); raf=0; } const m=Atlas._byId[id]; buildToc(m?m.id:null); if(m) renderModule(m); else renderHome(); }

Atlas.start=function(){ window.addEventListener('hashchange',route); const btn=document.getElementById('menuBtn'); const rail=document.getElementById('rail');
  btn.addEventListener('click',()=>{ const o=rail.classList.toggle('open'); btn.setAttribute('aria-expanded',String(o)); });
  document.addEventListener('click',(e)=>{ if(rail.classList.contains('open') && !rail.contains(e.target) && e.target!==btn){ rail.classList.remove('open'); btn.setAttribute('aria-expanded','false'); } });
  new ResizeObserver(()=>Atlas.redraw()).observe(document.getElementById('main'));
  const mq=window.matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change',()=>Atlas.redraw()); new MutationObserver(()=>Atlas.redraw()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  document.addEventListener('keydown',(e)=>{ if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return; const mods=sorted(); const i=cur?mods.indexOf(cur):-1; if(e.key==='ArrowRight'&&i<mods.length-1) location.hash=mods[i+1].id; if(e.key==='ArrowLeft'&&i>0) location.hash=mods[i-1].id; });
  route(); };
})();
