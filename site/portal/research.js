(function(){"use strict";let s=window.Atlas={modules:[],pillars:[],_byId:{}};function e(m){return getComputedStyle(document.documentElement).getPropertyValue(m).trim()}s.colors=function(){return{fg:e("--fg"),muted:e("--muted"),faint:e("--faint"),line:e("--line"),line2:e("--line2"),accent:e("--accent"),surface:e("--surface"),good:e("--good"),crit:e("--crit"),s:[e("--s1"),e("--s2"),e("--s3"),e("--s4"),e("--s5"),e("--s6"),e("--s7"),e("--s8")]}};function t(m,b){let g=m.replace("#",""),_=parseInt(g.length===3?g.split("").map(M=>M+M).join(""):g,16);return`rgba(${_>>16&255},${_>>8&255},${_&255},${b})`}s.alpha=t;let n=s.math={clamp:(m,b,g)=>Math.max(b,Math.min(g,m)),lerp:(m,b,g)=>m+(b-m)*g,range:(m,b,g)=>Array.from({length:g},(_,M)=>m+(b-m)*M/(g-1)),normPdf:(m,b=0,g=1)=>Math.exp(-.5*((m-b)/g)**2)/(g*Math.sqrt(2*Math.PI)),normCdf:m=>{let b=1/(1+.2316419*Math.abs(m)),_=.3989423*Math.exp(-m*m/2)*b*(.3193815+b*(-.3565638+b*(1.781478+b*(-1.821256+b*1.330274))));return m>0?1-_:_},normInv:m=>{let b=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.357751867269,-30.66479806614716,2.506628277459239],g=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572],_=[-.007784894002430293,-.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783],M=[.007784695709041462,.3224671290700398,2.445134137142996,3.754408661907416],S=.02425,I=1-S,C,L;return m<S?(C=Math.sqrt(-2*Math.log(m)),(((((_[0]*C+_[1])*C+_[2])*C+_[3])*C+_[4])*C+_[5])/((((M[0]*C+M[1])*C+M[2])*C+M[3])*C+1)):m<=I?(C=m-.5,L=C*C,(((((b[0]*L+b[1])*L+b[2])*L+b[3])*L+b[4])*L+b[5])*C/(((((g[0]*L+g[1])*L+g[2])*L+g[3])*L+g[4])*L+1)):(C=Math.sqrt(-2*Math.log(1-m)),-(((((_[0]*C+_[1])*C+_[2])*C+_[3])*C+_[4])*C+_[5])/((((M[0]*C+M[1])*C+M[2])*C+M[3])*C+1))},rng:m=>{let b=m>>>0;return()=>{b+=1831565813;let g=b;return g=Math.imul(g^g>>>15,g|1),g^=g+Math.imul(g^g>>>7,g|61),((g^g>>>14)>>>0)/4294967296}},gauss:m=>{let b=0,g=0;for(;b===0;)b=m();for(;g===0;)g=m();return Math.sqrt(-2*Math.log(b))*Math.cos(2*Math.PI*g)},fmt:(m,b=2)=>Number.isFinite(m)?m.toFixed(b):"\u2013",pct:(m,b=1)=>Number.isFinite(m)?(100*m).toFixed(b)+"%":"\u2013"};function i(m,b,g){let _=b-m;if(!(_>0))return[m];let M=_/g,S=Math.pow(10,Math.floor(Math.log10(M))),I=M/S,C=(I<1.5?1:I<3?2:I<7?5:10)*S,L=[];for(let k=Math.ceil(m/C)*C;k<=b+1e-9;k+=C)L.push(Math.abs(k)<1e-12?0:k);return L}class a{constructor(b,g={}){this.c=b,this.ctx=b.getContext("2d"),this.h=g.h||340,this.mouse=null,this.m={l:50,r:16,t:14,b:38},this.onmove=null;let _=M=>{let S=this.c.getBoundingClientRect(),I=M.clientX-S.left,C=M.clientY-S.top;this.mouse=I>=this.m.l&&I<=this.W-this.m.r&&C>=this.m.t&&C<=this.H-this.m.b?{px:I,py:C,x:this.ix(I),y:this.iy(C)}:null,s.redraw()};b.addEventListener("pointermove",_),b.addEventListener("pointerdown",_),b.addEventListener("pointerleave",()=>{this.mouse=null,s.redraw()})}begin(b){let g=window.devicePixelRatio||1,_=this.c.clientWidth||600,M=this.h;(this.c.width!==Math.round(_*g)||this.c.height!==Math.round(M*g))&&(this.c.width=Math.round(_*g),this.c.height=Math.round(M*g),this.c.style.height=M+"px"),this.W=_,this.H=M;let S=this.ctx;return S.setTransform(g,0,0,g,0,0),this.k=s.colors(),this.f=b,this.x0=b.x[0],this.x1=b.x[1],this.y0=b.y[0],this.y1=b.y[1],S.clearRect(0,0,_,M),S.font="12px "+e("--mono"),S.lineJoin="round",S.lineCap="round",this}px(b){return this.m.l+(b-this.x0)/(this.x1-this.x0)*(this.W-this.m.l-this.m.r)}py(b){return this.H-this.m.b-(b-this.y0)/(this.y1-this.y0)*(this.H-this.m.t-this.m.b)}ix(b){return this.x0+(b-this.m.l)/(this.W-this.m.l-this.m.r)*(this.x1-this.x0)}iy(b){return this.y0+(this.H-this.m.b-b)/(this.H-this.m.t-this.m.b)*(this.y1-this.y0)}clip(b){let g=this.ctx;g.save(),g.beginPath(),g.rect(this.m.l,this.m.t,this.W-this.m.l-this.m.r,this.H-this.m.t-this.m.b),g.clip(),b(),g.restore()}axes(b={}){let g=this.ctx,_=this.k,M=this.f,S=b.xticks||i(this.x0,this.x1,b.nx||6),I=b.yticks||i(this.y0,this.y1,b.ny||5);return g.strokeStyle=_.line2,g.lineWidth=1,b.nogrid||(I.forEach(C=>{let L=this.py(C);g.beginPath(),g.moveTo(this.m.l,L),g.lineTo(this.W-this.m.r,L),g.stroke()}),S.forEach(C=>{let L=this.px(C);g.beginPath(),g.moveTo(L,this.m.t),g.lineTo(L,this.H-this.m.b),g.stroke()})),g.strokeStyle=_.line,g.beginPath(),g.moveTo(this.m.l,this.m.t),g.lineTo(this.m.l,this.H-this.m.b),g.lineTo(this.W-this.m.r,this.H-this.m.b),g.stroke(),g.fillStyle=_.muted,g.font="11px "+e("--mono"),g.textAlign="center",g.textBaseline="top",S.forEach(C=>g.fillText((M.xfmt||(L=>+L.toFixed(6)))(C),this.px(C),this.H-this.m.b+5)),g.textAlign="right",g.textBaseline="middle",I.forEach(C=>g.fillText((M.yfmt||(L=>+L.toFixed(6)))(C),this.m.l-6,this.py(C))),g.fillStyle=_.fg,g.font="12px "+e("--sans"),M.xl&&(g.textAlign="right",g.textBaseline="bottom",g.fillText(M.xl,this.W-this.m.r,this.H-this.m.b-4)),M.yl&&(g.textAlign="left",g.textBaseline="top",g.fillText(M.yl,this.m.l+6,this.m.t+2)),this}line(b,g={}){let _=this.ctx;return _.save(),_.strokeStyle=g.color||this.k.s[0],_.lineWidth=g.width||2,g.dash&&_.setLineDash(g.dash),g.alpha!=null&&(_.globalAlpha=g.alpha),this.clip(()=>{_.beginPath();let M=!1;for(let S of b){let I=this.px(S[0]),C=this.py(S[1]);if(!Number.isFinite(I)||!Number.isFinite(C)){M=!1;continue}M?_.lineTo(I,C):(_.moveTo(I,C),M=!0)}_.stroke()}),_.restore(),this}fn(b,g={}){let _=g.n||200,M=g.from??this.x0,S=g.to??this.x1;return this.line(n.range(M,S,_).map(I=>[I,b(I)]),g)}area(b,g={}){let _=this.ctx,M=g.base??0;return _.save(),_.fillStyle=t(g.color||this.k.s[0],g.alpha??.18),this.clip(()=>{_.beginPath(),_.moveTo(this.px(b[0][0]),this.py(M)),b.forEach(S=>_.lineTo(this.px(S[0]),this.py(S[1]))),_.lineTo(this.px(b[b.length-1][0]),this.py(M)),_.closePath(),_.fill()}),_.restore(),this}poly(b,g={}){let _=this.ctx;return _.save(),this.clip(()=>{_.beginPath(),b.forEach((M,S)=>S?_.lineTo(this.px(M[0]),this.py(M[1])):_.moveTo(this.px(M[0]),this.py(M[1]))),_.closePath(),g.fill&&(_.fillStyle=t(g.fill,g.alpha??.15),_.fill()),g.stroke&&(_.strokeStyle=g.stroke,_.lineWidth=g.width||1.5,g.dash&&_.setLineDash(g.dash),_.stroke())}),_.restore(),this}dot(b,g,_={}){let M=this.ctx,S=this.px(b),I=this.py(g);return!Number.isFinite(S)||!Number.isFinite(I)?this:(M.save(),M.beginPath(),M.arc(S,I,_.r||5,0,Math.PI*2),M.fillStyle=_.color||this.k.s[0],_.alpha!=null&&(M.globalAlpha=_.alpha),M.fill(),_.ring!==!1&&(M.strokeStyle=this.k.surface,M.lineWidth=2,M.stroke()),_.label&&(M.globalAlpha=1,M.fillStyle=_.labelColor||this.k.fg,M.font=_.font||"12px "+e("--sans"),M.textAlign=_.align||"left",M.textBaseline=_.baseline||"bottom",M.fillText(_.label,S+(_.dx??8),I+(_.dy??-6))),M.restore(),this)}text(b,g,_,M={}){let S=this.ctx;S.save(),S.fillStyle=M.color||this.k.fg,S.font=M.font||"12px "+e("--sans"),S.textAlign=M.align||"left",S.textBaseline=M.baseline||"middle";let I=(M.px??this.px(b))+(M.dx||0),C=(M.py??this.py(g))+(M.dy||0);if(M.bg!==!1){let L=S.measureText(_).width,k=14,F=I;S.textAlign==="center"?F=I-L/2:S.textAlign==="right"&&(F=I-L);let V=C-k/2;S.textBaseline==="bottom"?V=C-k:S.textBaseline==="top"&&(V=C),S.fillStyle=t(this.k.surface,.85),S.fillRect(F-3,V-1,L+6,k+2),S.fillStyle=M.color||this.k.fg}return S.fillText(_,I,C),S.restore(),this}vline(b,g={}){return this.line([[b,this.y0],[b,this.y1]],Object.assign({width:1,color:this.k.faint,dash:[4,4]},g))}hline(b,g={}){return this.line([[this.x0,b],[this.x1,b]],Object.assign({width:1,color:this.k.faint,dash:[4,4]},g))}arrow(b,g,_,M,S={}){let I=this.ctx,C=this.px(b),L=this.py(g),k=this.px(_),F=this.py(M);I.save(),I.strokeStyle=S.color||this.k.fg,I.fillStyle=I.strokeStyle,I.lineWidth=S.width||1.5,S.dash&&I.setLineDash(S.dash),I.beginPath(),I.moveTo(C,L),I.lineTo(k,F),I.stroke();let V=Math.atan2(F-L,k-C),D=S.head||7;return I.setLineDash([]),I.beginPath(),I.moveTo(k,F),I.lineTo(k-D*Math.cos(V-.45),F-D*Math.sin(V-.45)),I.lineTo(k-D*Math.cos(V+.45),F-D*Math.sin(V+.45)),I.closePath(),I.fill(),I.restore(),this}bars(b,g={}){let _=g.w||.6;return b.forEach(M=>{let S=this.ctx,I=this.px(M.x-_/2),C=this.px(M.x+_/2),L=this.py(0),k=this.py(M.y);S.save(),S.fillStyle=M.color||this.k.s[0];let F=Math.min(L,k),V=Math.abs(L-k);S.beginPath(),S.roundRect(I+1,F,C-I-2,V,M.y>=0?[4,4,0,0]:[0,0,4,4]),S.fill(),S.restore()}),this}tooltip(b,g={}){if(!this.mouse)return this;let _=this.ctx,M=this.mouse.px,S=this.mouse.py;_.save(),_.font="12px "+e("--mono");let I=Math.max(...b.map(F=>_.measureText(F).width))+16,C=b.length*16+10,L=M+12,k=S-C-8;return L+I>this.W-4&&(L=M-I-12),k<4&&(k=S+12),_.fillStyle=t(this.k.surface,.96),_.strokeStyle=this.k.line,_.lineWidth=1,_.beginPath(),_.roundRect(L,k,I,C,6),_.fill(),_.stroke(),_.fillStyle=this.k.fg,_.textAlign="left",_.textBaseline="top",b.forEach((F,V)=>_.fillText(F,L+8,k+6+V*16)),_.restore(),this}crosshair(){if(!this.mouse)return this;let b=this.ctx;return b.save(),b.strokeStyle=this.k.faint,b.setLineDash([3,3]),b.lineWidth=1,b.beginPath(),b.moveTo(this.mouse.px,this.m.t),b.lineTo(this.mouse.px,this.H-this.m.b),b.stroke(),b.restore(),this}}s.Plot=a;let l=["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII"];s.roman=l,s.niceTicks=i,s.pillar=function(m,b,g,_){s.pillars.push({id:m,name:b,blurb:g,group:_||"Theory"})},s.register=function(m){s.modules.push(m),s._byId[m.id]=m},s.html=m=>m,s.homeHooks=[];let r=null,c={},o={},h=0,d=0,f=1,u=!0,p={};s.current=()=>r,s.redraw=function(){r&&!h&&(h=requestAnimationFrame(x))};function x(m){if(h=0,!r)return;let b=Math.max(0,(m-d)/1e3);try{r.draw({p:o,plot:g=>c[g||"main"],t:b,seed:f,extra:p,playing:u,k:s.colors(),M:n})}catch(g){console.error(g)}r.animate&&u&&(h=requestAnimationFrame(x))}function y(m){return String(m).replace(/[&<>"]/g,b=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[b])}s.esc=y;function v(){return s.modules.slice().sort((m,b)=>s.pillars.findIndex(g=>g.id===m.pillar)-s.pillars.findIndex(g=>g.id===b.pillar)||(m.order??m.year)-(b.order??b.year))}s.sorted=v;function R(m){let b=[],g=_=>{let M=s._byId[_];M&&M!==m&&!b.includes(M)&&b.push(M)};return(m.related||[]).forEach(g),s.modules.forEach(_=>{(_.related||[]).includes(m.id)&&g(_.id)}),b}s.connections=R;function T(m){let b=document.getElementById("toc"),g=v(),_=null;b.innerHTML=s.pillars.map((M,S)=>{let I=g.filter(L=>L.pillar===M.id),C=M.group!==_&&s.pillars.some(L=>L.group!==s.pillars[0].group)?`<div class="group">${y(M.group)}</div>`:"";return _=M.group,C+`<div class="pillar"><h2><span class="n">${l[S]}</span>${y(M.name)}</h2><ol>`+I.map(L=>`<li><a href="#${L.id}" class="${L.id===m?"on":""}"${L.id===m?' aria-current="page"':""}><span class="y">${L.year}</span><span>${y(L.title)}</span></a></li>`).join("")+"</ol></div>"}).join("")}function P(m){let b=o[m.k];if(m.type==="select")return`<div class="ctl"><label for="c_${m.k}">${m.label}</label><select id="c_${m.k}" data-k="${m.k}">${m.options.map(_=>`<option value="${_[0]}" ${String(_[0])===String(b)?"selected":""}>${_[1]}</option>`).join("")}</select></div>`;if(m.type==="check")return`<div class="ctl"><label class="chk" for="c_${m.k}"><input type="checkbox" id="c_${m.k}" data-k="${m.k}" ${b?"checked":""}> ${m.label}</label></div>`;let g=m.fmt||(_=>n.fmt(_,m.d??2));return`<div class="ctl"><label for="c_${m.k}"><span>${m.label}</span><output id="o_${m.k}">${g(b)}</output></label><input type="range" id="c_${m.k}" data-k="${m.k}" min="${m.min}" max="${m.max}" step="${m.step}" value="${b}"></div>`}function E(m){r=m,c={},o={},p={},u=!0,(m.params||[]).forEach(N=>o[N.k]=N.v);let b=v(),g=b.indexOf(m),_=b[g-1],M=b[g+1],S=s.pillars.findIndex(N=>N.id===m.pillar),I=s.pillars[S],C=document.getElementById("view"),L=Object.assign({statement:"Analytic statement",insight:"Geometric reading",refs:"Primary sources"},m.labels||{}),k=R(m),F=N=>`<div class="plot"><h4>${y(N.title||"")}${N.sub?`<small>${y(N.sub)}</small>`:""}</h4><canvas id="cv_${N.id}" role="img" aria-label="${y(N.title||m.title)}"></canvas>${N.legend?`<div class="legend">${N.legend.map(G=>`<span><i class="${G.dot?"dot":""}" style="background:var(--${G.c})"></i>${y(G.t)}</span>`).join("")}</div>`:""}</div>`;C.innerHTML=`<div class="crumb"><span class="n">${l[S]}</span><span>${y(I.name)}</span><span class="n">${m.year}</span>${I.group!=="Theory"?`<span class="tag">${y(I.group)}</span>`:""}</div>
  <h1 class="title">${y(m.title)}</h1><p class="byline"><b>${y(m.who)}</b>${m.sub?" \xB7 "+y(m.sub):""}</p>
  ${k.length?`<nav class="related" aria-label="Connected entries"><span>Connected</span>${k.map(N=>`<a href="#${N.id}" data-group="${y((s.pillars.find(G=>G.id===N.pillar)||{}).group||"")}"><b>${y(N.sym||"")}</b>${y(N.title)}</a>`).join("")}</nav>`:""}
  <div class="grid2"><div>
    <div class="card">${m.panel||""}${(m.params||[]).length?`<div class="controls">${(m.params||[]).map(P).join("")}</div>`:""}
    ${m.buttons||m.animate||m.reseed?`<div class="btnrow">${m.animate?'<button type="button" id="playBtn">Pause</button>':""}${m.reseed?'<button type="button" id="seedBtn">New random draw</button>':""}${(m.buttons||[]).map(N=>`<button type="button" data-b="${N.id}">${y(N.label)}</button>`).join("")}</div>`:""}
    <div class="plots">${(m.plots||[{id:"main"}]).filter(N=>!N.wide).map(F).join("")}</div>${m.after||""}</div></div>
    <div><div class="statement"><h3>${y(L.statement)}</h3>${m.statement}</div><div class="insight"><h3>${y(L.insight)}</h3>${m.insight||""}</div>${m.aside||""}</div></div>
  ${(m.plots||[]).some(N=>N.wide)||m.wide?`<section class="wide">${m.wideTitle?`<h3 class="sect">${y(m.wideTitle)}</h3>`:""}${m.wideHead||""}<div class="plots">${(m.plots||[]).filter(N=>N.wide).map(F).join("")}</div>${m.wide||""}</section>`:""}
  <div class="refs"><h3>${y(L.refs)}</h3><ol>${(m.refs||[]).map(N=>`<li><b>${y(N.a)}</b> (${N.y}). ${y(N.t)}. <i>${y(N.j)}</i>.</li>`).join("")}</ol></div>
  <div class="pager">${_?`<a href="#${_.id}"><small>Previous</small>${y(_.title)}</a>`:"<span></span>"}${M?`<a href="#${M.id}" style="text-align:right"><small>Next</small>${y(M.title)}</a>`:""}</div>`,(m.plots||[{id:"main"}]).forEach(N=>{c[N.id]=new a(document.getElementById("cv_"+N.id),{h:N.h||340})}),C.querySelectorAll(".controls input[type=range]").forEach(N=>N.addEventListener("input",()=>{let G=N.dataset.k;o[G]=parseFloat(N.value);let Q=m.params.find(me=>me.k===G),ie=Q.fmt||(me=>n.fmt(me,Q.d??2));document.getElementById("o_"+G).textContent=ie(o[G]),s.redraw()})),C.querySelectorAll(".controls select[data-k]").forEach(N=>N.addEventListener("change",()=>{o[N.dataset.k]=isNaN(+N.value)?N.value:+N.value,s.redraw()})),C.querySelectorAll(".controls input[type=checkbox][data-k]").forEach(N=>N.addEventListener("change",()=>{o[N.dataset.k]=N.checked,s.redraw()})),m.mount&&m.mount({view:C,params:o,extra:p,redraw:s.redraw});let V=document.getElementById("playBtn");V&&V.addEventListener("click",()=>{u=!u,V.textContent=u?"Pause":"Play",u?d=performance.now()-(p._tpause||0)*1e3:p._tpause=(performance.now()-d)/1e3,s.redraw()});let D=document.getElementById("seedBtn");D&&D.addEventListener("click",()=>{f=(f*7919+13)%1e5,d=performance.now(),s.redraw()}),C.querySelectorAll("[data-b]").forEach(N=>N.addEventListener("click",()=>{m.onButton&&m.onButton(N.dataset.b,{p:o,extra:p}),d=performance.now(),s.redraw()})),d=performance.now(),s.redraw(),window.scrollTo(0,0)}function w(){r=null,c={};let m=v(),b=document.getElementById("view"),g=Object.assign({crumb:"Encyclopedic atlas",title:"The corpus of financial economic theory, drawn",lede:`<p>Each entry states a dominant theory analytically, then renders it as a geometric model you can move. The order is encyclopedic: seven pillars, from the choice of a single investor to the behaviour of a whole market and the machines that now trade in it, with entries in chronological order inside each pillar.</p>
  <p>The timeline below places every entry by year and pillar. Click a point to open it, or use the contents on the left. Sliders change parameters live; animated entries can be paused.</p>`,note:"Conventions: <var>E</var>[\xB7] is expectation, <var>\u03C3</var> standard deviation, <var>r<sub>f</sub></var> the risk-free rate, <var>\u03B2</var> a regression slope on a factor. Simulations use seeded random draws so a chart is reproducible until you ask for a new draw. All figures are illustrative parameterisations, not market data."},s.homeText||{});b.innerHTML=`<div class="crumb"><span>${y(g.crumb)}</span><span class="n">${m.length} entries \xB7 ${s.pillars.length} pillars</span></div>
  <h1 class="title">${y(g.title)}</h1>
  <div class="lede">${g.lede}</div><div id="homeHooks"></div>
  <div class="plot" style="margin-top:18px"><h4>Chronology of the corpus<small>1900 to the present, by pillar</small></h4><canvas id="cv_timeline" role="img" aria-label="Timeline of entries by pillar"></canvas></div>
  <div class="home-grid">${s.pillars.map((D,N)=>`<div class="card" data-group="${y(D.group)}"><h3><span class="n">${l[N]}</span>${y(D.name)}</h3><p>${y(D.blurb)}</p>${m.filter(G=>G.pillar===D.id).map(G=>`<a href="#${G.id}"><span class="y">${G.year}</span>${y(G.title)}</a>`).join("")}</div>`).join("")}</div>
  <p class="note" style="margin-top:22px">${g.note}</p>${g.after||""}`;let _=document.getElementById("homeHooks");s.homeHooks.forEach(D=>{try{D(_)}catch(N){console.error(N)}});let M=document.getElementById("cv_timeline"),S=new a(M,{h:Math.max(260,40+s.pillars.length*34)});S.m={l:14,r:16,t:10,b:30};let I=m.map(D=>D.year),C=1900,L=2030,k=s.pillars.length,F=[];function V(){S.begin({x:[C,L],y:[k,-.2],xfmt:Z=>Z});let D=S.ctx,N=S.k;F=[],D.strokeStyle=N.line2,i(C,L,13).forEach(Z=>{D.beginPath(),D.moveTo(S.px(Z),S.m.t),D.lineTo(S.px(Z),S.H-S.m.b),D.stroke()}),D.fillStyle=N.muted,D.font="11px "+e("--mono"),D.textAlign="center",D.textBaseline="top",i(C,L,13).forEach(Z=>D.fillText(Z,S.px(Z),S.H-S.m.b+6)),s.pillars.forEach((Z,j)=>{let xe=S.py(j+.5);D.strokeStyle=N.line,D.beginPath(),D.moveTo(S.m.l,xe),D.lineTo(S.W-S.m.r,xe),D.stroke(),D.fillStyle=N.muted,D.font="11px "+e("--sans"),D.textAlign="left",D.textBaseline="bottom",D.fillText(l[j]+"  "+Z.name,S.m.l+2,xe-7)});let G=Z=>N.s[[0,1,2,6,4,5,3,7][Z%8]],Q=S.mouse,ie=null,me=1e9;m.forEach(Z=>{let j=s.pillars.findIndex(gt=>gt.id===Z.pillar),xe=S.px(Z.year),Te=S.py(j+.5);if(F.push({m:Z,px:xe,py:Te}),Q){let gt=Math.hypot(Q.px-xe,Q.py-Te);gt<me&&(me=gt,ie={m:Z,px:xe,py:Te})}}),F.forEach(Z=>{let j=s.pillars.findIndex(Te=>Te.id===Z.m.pillar),xe=ie&&ie.m===Z.m&&me<18;D.beginPath(),D.arc(Z.px,Z.py,xe?8:6,0,Math.PI*2),D.fillStyle=G(j),D.fill(),D.strokeStyle=N.surface,D.lineWidth=2,D.stroke()}),ie&&me<18?(S.tooltip([ie.m.year+"  "+ie.m.title,ie.m.who]),M.style.cursor="pointer"):M.style.cursor="default"}s.redraw=function(){r?h||(h=requestAnimationFrame(x)):requestAnimationFrame(V)},M.addEventListener("click",()=>{if(!S.mouse)return;let D=null,N=18;F.forEach(G=>{let Q=Math.hypot(S.mouse.px-G.px,S.mouse.py-G.py);Q<N&&(N=Q,D=G)}),D&&(location.hash=D.m.id)}),V(),window.scrollTo(0,0)}function A(){let m=(location.hash||"#home").slice(1);document.getElementById("rail").classList.remove("open"),document.getElementById("menuBtn").setAttribute("aria-expanded","false"),h&&(cancelAnimationFrame(h),h=0),r&&r.unmount&&r.unmount(),s.onLeave&&s.onLeave();let g=s._byId[m];T(g?g.id:null),g?E(g):w(),document.title=(g?g.title+" | ":"")+(s.siteTitle||document.title.split(" | ").pop())}s.start=function(){window.addEventListener("hashchange",A);let m=document.getElementById("menuBtn"),b=document.getElementById("rail");m.addEventListener("click",()=>{let _=b.classList.toggle("open");m.setAttribute("aria-expanded",String(_))}),document.addEventListener("click",_=>{b.classList.contains("open")&&!b.contains(_.target)&&_.target!==m&&(b.classList.remove("open"),m.setAttribute("aria-expanded","false"))}),new ResizeObserver(()=>s.redraw()).observe(document.getElementById("main")),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>s.redraw()),new MutationObserver(()=>s.redraw()).observe(document.documentElement,{attributes:!0,attributeFilter:["data-theme"]}),s.siteTitle||(s.siteTitle=document.title),document.addEventListener("keydown",_=>{if(/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(_.target.tagName)||_.target.isContentEditable)return;let M=v(),S=r?M.indexOf(r):-1;_.key==="ArrowRight"&&S<M.length-1&&(location.hash=M[S+1].id),_.key==="ArrowLeft"&&S>0&&(location.hash=M[S-1].id)}),A()}})();(function(){"use strict";let s=window.Atlas,e=s.math;s.pillar("port","Portfolio choice","How one investor should hold risk: mean-variance, growth-optimal betting, separation, and the utility foundations."),s.pillar("eq","Equilibrium asset pricing","What returns must be when everyone optimises: CAPM, arbitrage pricing, the stochastic discount factor, and empirical factors."),s.pillar("eff","Market efficiency and valuation","Prices as forecasts: the random walk, capital structure irrelevance, and dividend-based value."),s.pillar("der","No-arbitrage, derivatives and term structure","Prices by replication: duration, Black-Scholes-Merton, binomial trees, hedging error, the smile, and interest-rate dynamics."),s.pillar("beh","Information and behaviour","Why prices deviate: costly information in equilibrium and the psychology of gains and losses."),s.pillar("mic","Microstructure and execution","How trades move prices: informed trading, adverse-selection spreads, optimal execution, and market making."),s.pillar("algo","Quantitative and algorithmic trading","The working methods of systematic trading: Bayesian allocation, tail risk, mean-reversion arbitrage, and the limits of backtests."),e.inv=function(r){let c=r.length,o=r.map((h,d)=>h.concat(Array.from({length:c},(f,u)=>d===u?1:0)));for(let h=0;h<c;h++){let d=h;for(let u=h+1;u<c;u++)Math.abs(o[u][h])>Math.abs(o[d][h])&&(d=u);[o[h],o[d]]=[o[d],o[h]];let f=o[h][h];if(Math.abs(f)<1e-14)return null;for(let u=0;u<2*c;u++)o[h][u]/=f;for(let u=0;u<c;u++)if(u!==h){let p=o[u][h];for(let x=0;x<2*c;x++)o[u][x]-=p*o[h][x]}}return o.map(h=>h.slice(c))},e.mv=(r,c)=>r.map(o=>o.reduce((h,d,f)=>h+d*c[f],0)),e.dot=(r,c)=>r.reduce((o,h,d)=>o+h*c[d],0),e.mm=(r,c)=>r.map(o=>c[0].map((h,d)=>o.reduce((f,u,p)=>f+u*c[p][d],0))),e.T=r=>r[0].map((c,o)=>r.map(h=>h[o])),e.cov=(r,c)=>r.map((o,h)=>r.map((d,f)=>o*d*(h===f?1:c[h][f])));let t=[.05,.09,.13],n=[.1,.18,.28];function i(r,c){let o=e.inv(c),h=r.map(()=>1),d=e.dot(h,e.mv(o,h)),f=e.dot(h,e.mv(o,r)),u=e.dot(r,e.mv(o,r)),p=d*u-f*f;return{a:d,b:f,c:u,d:p,Si:o,sigma:x=>Math.sqrt(Math.max(0,(d*x*x-2*f*x+u)/p)),mvp:{mu:f/d,sigma:Math.sqrt(1/d)},w:x=>e.mv(o,h.map((v,R)=>v*(u-f*x)+r[R]*(d*x-f))).map(v=>v/p),tangency:x=>{let y=r.map(w=>w-x),v=e.mv(o,y),R=v.reduce((w,A)=>w+A,0),T=v.map(w=>w/R),P=e.dot(T,r),E=e.dot(T,e.mv(c,T));return{w:T,mu:P,sigma:Math.sqrt(E)}}}}function a(r){return[[1,r.r12,r.r13],[r.r12,1,r.r23],[r.r13,r.r23,1]]}function l(r,c,o){let h=e.rng(c),d=[];for(let f=0;f<r;f++){let u;if(o)u=[h()*2.4-.7,h()*2.4-.7],u.push(1-u[0]-u[1]);else{let p=h(),x=h(),y=Math.min(p,x),v=Math.max(p,x);u=[y,v-y,1-v]}d.push(u)}return d}s.register({id:"markowitz",pillar:"port",year:1952,title:"Mean-variance portfolio selection",who:"Harry Markowitz",sub:"The efficient frontier",params:[{k:"r12",label:"Correlation \u03C1\u2081\u2082",min:-.95,max:.95,step:.05,v:.2},{k:"r13",label:"Correlation \u03C1\u2081\u2083",min:-.95,max:.95,step:.05,v:.1},{k:"r23",label:"Correlation \u03C1\u2082\u2083",min:-.95,max:.95,step:.05,v:.5},{k:"shorts",label:"Allow short sales in the cloud",type:"check",v:!1}],reseed:!0,plots:[{id:"main",h:380,title:"Feasible set and efficient frontier",sub:"three risky assets",legend:[{c:"s1",t:"Analytic frontier (unconstrained)"},{c:"s2",t:"Random portfolios",dot:!0},{c:"s7",t:"Minimum-variance portfolio",dot:!0}]}],statement:`<p>An investor who cares only about the mean and variance of portfolio return chooses weights <var>w</var> (summing to one) to minimise variance for each target mean. With expected returns <var>\u03BC</var> and covariance matrix <var>\u03A3</var>:</p>
 <div class="eq">min<sub><var>w</var></sub> <var>w</var>\u2032<var>\u03A3w</var> <span class="op">subject to</span> <var>w</var>\u2032<var>\u03BC</var> = <var>m</var>, <var>w</var>\u2032<b>1</b> = 1</div>
 <p>The solution traces a hyperbola in (<var>\u03C3</var>, <var>m</var>) space. Writing <var>a</var> = <b>1</b>\u2032<var>\u03A3</var><sup>\u22121</sup><b>1</b>, <var>b</var> = <b>1</b>\u2032<var>\u03A3</var><sup>\u22121</sup><var>\u03BC</var>, <var>c</var> = <var>\u03BC</var>\u2032<var>\u03A3</var><sup>\u22121</sup><var>\u03BC</var>, <var>d</var> = <var>ac</var> \u2212 <var>b</var>\xB2:</p>
 <div class="eq"><var>\u03C3</var>\xB2(<var>m</var>) = <span class="frac"><span><var>a m</var>\xB2 \u2212 2<var>b m</var> + <var>c</var></span><span><var>d</var></span></span></div>
 <p>The minimum-variance portfolio sits at <var>m</var> = <var>b</var>/<var>a</var> with <var>\u03C3</var>\xB2 = 1/<var>a</var>. Every frontier portfolio is a combination of two frontier portfolios (two-fund theorem).</p>`,insight:"<p>Diversification is the geometry of the covariance matrix. Lower the correlations and the frontier bends left: the same expected return becomes available at lower risk. The cloud of random portfolios never crosses the analytic curve, which is the boundary of the feasible set.</p><p>Hover the frontier to read the weights that produce each point. Only the upper arm is efficient: for every point on the lower arm there is a portfolio with the same risk and a higher mean directly above it.</p>",refs:[{a:"Markowitz, H.",y:1952,t:"Portfolio Selection",j:"Journal of Finance 7(1), 77\u201391"},{a:"Merton, R. C.",y:1972,t:"An Analytic Derivation of the Efficient Portfolio Frontier",j:"Journal of Financial and Quantitative Analysis 7(4), 1851\u20131872"}],draw({p:r,plot:c,seed:o,k:h}){let d=c(),f=e.cov(n,a(r)),u=i(t,f);if(!u.Si)return;d.begin({x:[0,.4],y:[0,.2],xl:"\u03C3 (standard deviation of return)",yl:"E[r]",xfmt:x=>e.pct(x,0),yfmt:x=>e.pct(x,0)}).axes(),l(900,o,r.shorts).forEach(x=>{let y=e.dot(x,t),v=Math.sqrt(Math.max(0,e.dot(x,e.mv(f,x))));d.dot(v,y,{color:h.s[1],r:2.2,alpha:.5,ring:!1})});let p=e.range(-.05,.3,180);if(d.line(p.filter(x=>x>=u.mvp.mu).map(x=>[u.sigma(x),x]),{color:h.s[0],width:2.5}),d.line(p.filter(x=>x<=u.mvp.mu).map(x=>[u.sigma(x),x]),{color:h.s[0],width:1.5,dash:[5,4]}),t.forEach((x,y)=>d.dot(n[y],x,{color:h.fg,r:4,label:"Asset "+(y+1)})),d.dot(u.mvp.sigma,u.mvp.mu,{color:h.s[6],r:6,label:"MVP  \u03C3="+e.pct(u.mvp.sigma)+", m="+e.pct(u.mvp.mu),align:"left",dx:10}),d.mouse){let x=d.mouse.y,y=u.w(x),v=u.sigma(x);d.dot(v,x,{color:h.s[0],r:5}),d.tooltip(["m = "+e.pct(x)+"   \u03C3 = "+e.pct(v),"w\u2081 "+e.fmt(y[0]),"w\u2082 "+e.fmt(y[1]),"w\u2083 "+e.fmt(y[2])])}}}),s.register({id:"kelly",pillar:"port",year:1956,title:"Growth-optimal betting (Kelly criterion)",who:"John L. Kelly Jr.",sub:"Maximising the expected log of wealth",params:[{k:"p",label:"Win probability p",min:.3,max:.9,step:.01,v:.55},{k:"b",label:"Net odds b (win b per 1 staked)",min:.5,max:3,step:.1,v:1,d:1},{k:"n",label:"Number of bets",min:50,max:600,step:10,v:300,d:0}],animate:!0,reseed:!0,plots:[{id:"main",h:280,title:"Expected log growth per bet, g(f)",legend:[{c:"s1",t:"g(f)"},{c:"s7",t:"Kelly fraction f*",dot:!0},{c:"crit",t:"Ruin region g < 0"}]},{id:"paths",h:300,title:"Simulated wealth, same coin tosses",sub:"log scale",legend:[{c:"s1",t:"f* (Kelly)"},{c:"s3",t:"\xBD f*"},{c:"s2",t:"2 f* (over-betting)"}]}],statement:`<p>A bettor who stakes a fraction <var>f</var> of wealth on a repeated favourable bet (win probability <var>p</var>, net odds <var>b</var>) sees wealth compound as a product of random factors. The quantity that governs long-run wealth is the expected logarithm:</p>
 <div class="eq"><var>g</var>(<var>f</var>) = <var>p</var> ln(1 + <var>b f</var>) + (1 \u2212 <var>p</var>) ln(1 \u2212 <var>f</var>)</div>
 <p>Maximising gives the Kelly fraction</p>
 <div class="eq"><var>f</var>* = <span class="frac"><span><var>p</var>(<var>b</var> + 1) \u2212 1</span><span><var>b</var></span></span> = <var>p</var> \u2212 <span class="frac"><span>1 \u2212 <var>p</var></span><span><var>b</var></span></span></div>
 <p>By the law of large numbers, (1/<var>n</var>) ln <var>W<sub>n</sub></var> \u2192 <var>g</var>(<var>f</var>): the Kelly bettor's wealth eventually exceeds that of any other fixed-fraction strategy with probability one. Betting more than 2<var>f</var>* makes <var>g</var> negative and ruin certain.</p>`,insight:"<p>The growth curve is concave with a single peak. Its asymmetry is the practical lesson: betting half of Kelly gives up only a quarter of the growth rate while cutting variance roughly in half, whereas betting twice Kelly gives zero growth. Watch the three wealth paths, which share the same coin tosses: the over-bettor is the most volatile and ends lowest.</p><p>For continuous returns the same logic yields <var>f</var>* \u2248 <var>\u03BC</var>/<var>\u03C3</var>\xB2, the bridge to mean-variance and to leverage choice in systematic trading.</p>",refs:[{a:"Kelly, J. L.",y:1956,t:"A New Interpretation of Information Rate",j:"Bell System Technical Journal 35(4), 917\u2013926"},{a:"Thorp, E. O.",y:1971,t:"Portfolio Choice and the Kelly Criterion",j:"Proceedings of the Business and Economics Section of the American Statistical Association"},{a:"Breiman, L.",y:1961,t:"Optimal Gambling Systems for Favorable Games",j:"Fourth Berkeley Symposium on Mathematical Statistics and Probability"}],draw({p:r,plot:c,t:o,seed:h,k:d}){let f=g=>r.p*Math.log(1+r.b*g)+(1-r.p)*Math.log(1-g),u=(r.p*(r.b+1)-1)/r.b,p=c("main");p.begin({x:[0,1],y:[-.3,.12],xl:"fraction of wealth staked, f",yl:"g(f) per bet",yfmt:g=>g.toFixed(2)}).axes(),p.hline(0,{color:d.faint});let x=e.range(0,.995,300).find(g=>g>Math.max(u,0)&&f(g)<0);if(x!=null&&p.area([[x,0],[.995,0]].map(g=>g),{color:d.crit,base:-.3,alpha:.08}),p.fn(f,{to:.995,color:d.s[0],width:2.5}),u>0?(p.vline(u,{color:d.s[6]}),p.dot(u,f(u),{color:d.s[6],r:6,label:"f* = "+e.fmt(u)+",  g = "+e.fmt(f(u),3)}),p.dot(u/2,f(u/2),{color:d.s[2],r:5}),2*u<1&&p.dot(2*u,f(2*u),{color:d.s[1],r:5,label:"2f*",dy:14,baseline:"top"})):p.text(.5,.05,"Unfavourable bet: f* \u2264 0, do not play",{align:"center",color:d.crit}),p.mouse){let g=e.clamp(p.mouse.x,0,.99);p.dot(g,f(g),{color:d.fg,r:4}),p.tooltip(["f = "+e.fmt(g),"g = "+e.fmt(f(g),4)])}let y=c("paths"),v=Math.round(r.n),R=e.rng(h),T=Array.from({length:v},()=>R()<r.p),P=[u,u/2,2*u].map(g=>e.clamp(g,0,.99)),E=[d.s[0],d.s[2],d.s[1]],w=Math.min(v,Math.floor(o*60)+1),A=P.map(g=>{let _=1,M=[[0,0]];for(let S=0;S<w;S++)_*=T[S]?1+r.b*g:1-g,M.push([S+1,Math.log10(Math.max(_,1e-9))]);return M}),m=Math.min(-1,...A.map(g=>g[g.length-1][1]))-.5,b=Math.max(1,...A.map(g=>Math.max(...g.map(_=>_[1]))))+.5;y.begin({x:[0,v],y:[m,b],xl:"bet number",yl:"wealth (log\u2081\u2080)",yfmt:g=>g.toFixed(0),xfmt:g=>g.toFixed(0)}).axes(),y.hline(0,{color:d.faint}),A.forEach((g,_)=>{y.line(g,{color:E[_],width:_===0?2.5:1.8});let M=g[g.length-1];y.dot(M[0],M[1],{color:E[_],r:4})}),y.text(v*.02,b-.3,"Expected slope of Kelly path: "+e.fmt(f(P[0])/Math.LN10,4)+" per bet",{color:d.muted})}}),s.register({id:"tobin",pillar:"port",year:1958,title:"Separation theorem and the capital allocation line",who:"James Tobin",sub:"A risk-free asset turns the frontier into a line",params:[{k:"rf",label:"Risk-free rate r_f",min:0,max:.06,step:.0025,v:.02,fmt:r=>e.pct(r)},{k:"rho",label:"Common correlation \u03C1",min:-.3,max:.9,step:.05,v:.3},{k:"gamma",label:"Investor risk aversion \u03B3",min:1,max:12,step:.5,v:4,d:1}],plots:[{id:"main",h:380,title:"Capital allocation line and tangency portfolio",legend:[{c:"s1",t:"Risky frontier"},{c:"s2",t:"Capital allocation line"},{c:"s7",t:"Tangency portfolio T",dot:!0},{c:"s3",t:"Investor optimum and indifference curve",dot:!0}]},{id:"w",h:200,title:"Tangency portfolio weights"}],statement:`<p>Add a riskless asset paying <var>r<sub>f</sub></var>. Mixing it with any risky portfolio gives a straight line in (<var>\u03C3</var>, <var>m</var>) space. The best line is tangent to the risky frontier at the portfolio with maximal Sharpe ratio:</p>
 <div class="eq"><var>w<sub>T</sub></var> \u221D <var>\u03A3</var><sup>\u22121</sup>(<var>\u03BC</var> \u2212 <var>r<sub>f</sub></var><b>1</b>), <span class="op"></span> slope = <span class="frac"><span><var>m<sub>T</sub></var> \u2212 <var>r<sub>f</sub></var></span><span><var>\u03C3<sub>T</sub></var></span></span></div>
 <p>Every mean-variance investor holds the same risky portfolio <var>T</var> and differs only in how much of it to hold. With utility <var>U</var> = <var>m</var> \u2212 \xBD<var>\u03B3\u03C3</var>\xB2, the fraction placed in <var>T</var> is</p>
 <div class="eq"><var>y</var>* = <span class="frac"><span><var>m<sub>T</sub></var> \u2212 <var>r<sub>f</sub></var></span><span><var>\u03B3 \u03C3<sub>T</sub></var>\xB2</span></span></div>
 <p>Portfolio choice separates into two problems: find the tangency portfolio (needs no preferences) and choose the point on the line (needs only risk aversion).</p>`,insight:"<p>The riskless asset is a point on the vertical axis; from it the investor can see the whole frontier and picks the steepest line of sight. Raise <var>r<sub>f</sub></var> and the tangency point slides up the frontier toward the riskier assets. A low-risk-aversion investor goes past <var>T</var> along the same line by borrowing. This line, with the market as <var>T</var>, becomes the capital market line of the CAPM.</p>",refs:[{a:"Tobin, J.",y:1958,t:"Liquidity Preference as Behavior Towards Risk",j:"Review of Economic Studies 25(2), 65\u201386"}],draw({p:r,plot:c,k:o}){let h=[[1,r.rho,r.rho],[r.rho,1,r.rho],[r.rho,r.rho,1]],d=e.cov(n,h),f=i(t,d);if(!f.Si)return;let u=f.tangency(r.rf),p=c("main");p.begin({x:[0,.4],y:[0,.2],xl:"\u03C3",yl:"E[r]",xfmt:m=>e.pct(m,0),yfmt:m=>e.pct(m,0)}).axes();let x=e.range(-.05,.3,180);p.line(x.map(m=>[f.sigma(m),m]),{color:o.s[0],width:2});let y=(u.mu-r.rf)/u.sigma;p.line([[0,r.rf],[.4,r.rf+y*.4]],{color:o.s[1],width:2}),t.forEach((m,b)=>p.dot(n[b],m,{color:o.fg,r:3.5,label:"A"+(b+1)})),p.dot(0,r.rf,{color:o.s[1],r:5,label:"r_f",dx:8,dy:4}),p.dot(u.sigma,u.mu,{color:o.s[6],r:6,label:"T  Sharpe "+e.fmt(y),dy:-8});let v=(u.mu-r.rf)/(r.gamma*u.sigma*u.sigma),R=v*u.sigma,T=r.rf+v*(u.mu-r.rf),P=T-.5*r.gamma*R*R;if(p.fn(m=>P+.5*r.gamma*m*m,{color:o.s[2],width:1.5,dash:[5,4]}),p.dot(R,T,{color:o.s[2],r:6,label:"Investor: y* = "+e.fmt(v)+(v>1?" (borrows)":" in T"),dy:14,baseline:"top"}),p.mouse){let m=Math.max(0,p.mouse.x);p.tooltip(["CAL at \u03C3 = "+e.pct(m)+":  E[r] = "+e.pct(r.rf+y*m),"fraction in T: "+e.fmt(m/u.sigma)])}let E=c("w"),w=Math.min(-.2,...u.w)-.1,A=Math.max(1,...u.w)+.1;E.begin({x:[.3,3.7],y:[w,A],xfmt:m=>"A"+m,yfmt:m=>m.toFixed(1),xl:"",yl:"weight"}).axes({xticks:[1,2,3]}),E.hline(0,{color:o.faint,dash:[]}),E.bars(u.w.map((m,b)=>({x:b+1,y:m,color:o.s[6]}))),u.w.forEach((m,b)=>E.text(b+1,m,e.fmt(m),{align:"center",baseline:m>=0?"bottom":"top",dy:m>=0?-4:4}))}}),s.register({id:"eu",pillar:"port",year:1964,title:"Expected utility and the measure of risk aversion",who:"von Neumann & Morgenstern; Kenneth Arrow; John Pratt",sub:"Concavity, certainty equivalents and the Arrow-Pratt coefficient",params:[{k:"g",label:"Relative risk aversion \u03B3 (CRRA)",min:0,max:8,step:.25,v:2},{k:"p",label:"Probability of the good outcome",min:.05,max:.95,step:.05,v:.5},{k:"spread",label:"Gamble spread (\xB1 around 100)",min:5,max:80,step:5,v:40,d:0}],plots:[{id:"main",h:380,title:"Utility of wealth and a fair gamble",legend:[{c:"s1",t:"u(c), CRRA"},{c:"s2",t:"Chord: expected utility of the gamble"},{c:"s7",t:"Certainty equivalent",dot:!0}]}],statement:`<p>Preferences over lotteries that satisfy completeness, transitivity, continuity and independence are represented by the expectation of a utility function: lottery <var>L</var> is preferred to <var>L\u2032</var> iff <var>E</var>[<var>u</var>(<var>L</var>)] &gt; <var>E</var>[<var>u</var>(<var>L\u2032</var>)]. Risk aversion is concavity of <var>u</var>. Arrow and Pratt measured it locally by</p>
 <div class="eq"><var>A</var>(<var>c</var>) = \u2212<span class="frac"><span><var>u</var>\u2033(<var>c</var>)</span><span><var>u</var>\u2032(<var>c</var>)</span></span>, <span class="op"></span> <var>R</var>(<var>c</var>) = <var>c A</var>(<var>c</var>)</div>
 <p>The constant-relative-risk-aversion family is <var>u</var>(<var>c</var>) = <var>c</var><sup>1\u2212<var>\u03B3</var></sup>/(1 \u2212 <var>\u03B3</var>), with <var>u</var> = ln <var>c</var> at <var>\u03B3</var> = 1. For a small gamble with variance <var>\u03C3</var>\xB2 the risk premium an investor will pay to avoid it is approximately</p>
 <div class="eq"><var>\u03C0</var> \u2248 \xBD <var>A</var>(<var>c</var>) <var>\u03C3</var>\xB2</div>`,insight:"<p>The gamble is two points on the curve; its expected utility is the point on the chord between them at the probability <var>p</var>. Project that chord point horizontally back to the curve and you reach the certainty equivalent: the sure amount worth exactly as much as the gamble. The horizontal gap between the gamble's mean and the certainty equivalent is the risk premium. More curvature (higher <var>\u03B3</var>) pushes the chord further below the curve and widens the gap. At <var>\u03B3</var> = 0 the curve is straight and the premium vanishes.</p>",refs:[{a:"von Neumann, J. & Morgenstern, O.",y:1944,t:"Theory of Games and Economic Behavior",j:"Princeton University Press"},{a:"Pratt, J. W.",y:1964,t:"Risk Aversion in the Small and in the Large",j:"Econometrica 32(1\u20132), 122\u2013136"},{a:"Arrow, K. J.",y:1965,t:"Aspects of the Theory of Risk-Bearing",j:"Yrj\xF6 Jahnsson Lectures, Helsinki"}],draw({p:r,plot:c,k:o}){let h=r.g,d=A=>Math.abs(h-1)<1e-9?Math.log(A):(Math.pow(A,1-h)-1)/(1-h),f=A=>Math.abs(h-1)<1e-9?Math.exp(A):Math.pow(1+(1-h)*A,1/(1-h)),u=100-r.spread,p=100+r.spread,x=r.p*d(p)+(1-r.p)*d(u),y=r.p*p+(1-r.p)*u,v=f(x),R=[20,180],T=[d(20),d(180)],P=(T[1]-T[0])*.08,E=c();E.begin({x:R,y:[T[0]-P,T[1]+P],xl:"wealth c",yl:"u(c)",yfmt:A=>A.toFixed(h>3?4:2)}).axes(),E.fn(d,{from:20,to:180,color:o.s[0],width:2.5}),E.line([[u,d(u)],[p,d(p)]],{color:o.s[1],width:1.8}),E.dot(u,d(u),{color:o.fg,r:4,label:"c\u2081 = "+u,dy:14,baseline:"top"}),E.dot(p,d(p),{color:o.fg,r:4,label:"c\u2082 = "+p}),E.line([[y,E.y0],[y,x]],{color:o.faint,width:1,dash:[3,3]}),E.line([[v,E.y0],[v,x]],{color:o.s[6],width:1,dash:[3,3]}),E.line([[E.x0,x],[y,x]],{color:o.faint,width:1,dash:[3,3]}),E.dot(y,x,{color:o.s[1],r:5,label:"E[u] at mean "+e.fmt(y,0),dy:14,baseline:"top"}),E.dot(v,x,{color:o.s[6],r:6,label:"CE = "+e.fmt(v,1),dy:-8,align:"right",dx:-8}),h>.01&&E.arrow(v,x+P*.6,y,x+P*.6,{color:o.muted,width:1.2}),E.text((v+y)/2,x+P*.6,"risk premium "+e.fmt(y-v,1),{align:"center",baseline:"bottom",dy:-6,color:o.muted});let w=r.p*(1-r.p)*(p-u)**2;E.text(R[0]+4,T[1]+P*.2,"Arrow-Pratt approx: \xBD\xB7(\u03B3/c)\xB7\u03C3\xB2 = "+e.fmt(.5*h/y*w,1)+"   exact premium "+e.fmt(y-v,1),{color:o.muted,baseline:"top",dy:0,px:E.m.l+6,py:E.m.t+22})}})})();(function(){"use strict";let s=window.Atlas,e=s.math;s.register({id:"capm",pillar:"eq",year:1964,title:"Capital asset pricing model",who:"William Sharpe; John Lintner; Jan Mossin",sub:"The security market line",params:[{k:"rf",label:"Risk-free rate r_f",min:0,max:.06,step:.0025,v:.02,fmt:t=>e.pct(t)},{k:"prem",label:"Market premium E[r_m] \u2212 r_f",min:.01,max:.1,step:.005,v:.06,fmt:t=>e.pct(t)},{k:"sm",label:"Market volatility \u03C3_m",min:.08,max:.3,step:.01,v:.16,fmt:t=>e.pct(t,0)},{k:"alpha",label:"Dispersion of mispricing \u03B1",min:0,max:.04,step:.0025,v:0,fmt:t=>e.pct(t)}],reseed:!0,plots:[{id:"main",h:340,title:"Security market line",sub:"expected return against beta",legend:[{c:"s1",t:"SML: r_f + \u03B2(E[r_m] \u2212 r_f)"},{c:"s2",t:"Assets",dot:!0},{c:"s7",t:"Market portfolio",dot:!0}]},{id:"cml",h:320,title:"Capital market line",sub:"the same assets in mean-standard deviation space",legend:[{c:"s1",t:"CML"},{c:"s2",t:"Assets with idiosyncratic risk",dot:!0}]}],statement:`<p>If all investors hold mean-variance efficient portfolios of the same assets with the same beliefs and can borrow and lend at <var>r<sub>f</sub></var>, the tangency portfolio must be the market portfolio. Each asset's expected excess return is then proportional to its covariance with the market:</p>
 <div class="eq"><var>E</var>[<var>r<sub>i</sub></var>] \u2212 <var>r<sub>f</sub></var> = <var>\u03B2<sub>i</sub></var> (<var>E</var>[<var>r<sub>m</sub></var>] \u2212 <var>r<sub>f</sub></var>), <span class="op"></span> <var>\u03B2<sub>i</sub></var> = <span class="frac"><span>Cov(<var>r<sub>i</sub></var>, <var>r<sub>m</sub></var>)</span><span>Var(<var>r<sub>m</sub></var>)</span></span></div>
 <p>Only systematic risk is priced. Total variance decomposes as <var>\u03C3<sub>i</sub></var>\xB2 = <var>\u03B2<sub>i</sub></var>\xB2<var>\u03C3<sub>m</sub></var>\xB2 + <var>\u03C3<sub>\u03B5</sub></var>\xB2, and the idiosyncratic part <var>\u03C3<sub>\u03B5</sub></var>\xB2 earns nothing because it can be diversified away. An asset's deviation from the line, <var>\u03B1<sub>i</sub></var>, is the pricing error Jensen later used to measure performance.</p>`,insight:"<p>The same assets appear on both charts. In beta space they lie on a line; in standard-deviation space they lie strictly below the capital market line, because their total risk includes a diversifiable component that the market does not pay for. The horizontal distance from an asset to the CML is its idiosyncratic risk. Raise the mispricing slider to see alphas appear as vertical distances from the SML.</p>",refs:[{a:"Sharpe, W. F.",y:1964,t:"Capital Asset Prices: A Theory of Market Equilibrium under Conditions of Risk",j:"Journal of Finance 19(3), 425\u2013442"},{a:"Lintner, J.",y:1965,t:"The Valuation of Risk Assets and the Selection of Risky Investments in Stock Portfolios and Capital Budgets",j:"Review of Economics and Statistics 47(1), 13\u201337"},{a:"Mossin, J.",y:1966,t:"Equilibrium in a Capital Asset Market",j:"Econometrica 34(4), 768\u2013783"}],draw({p:t,plot:n,seed:i,k:a}){let l=e.rng(i),r=Array.from({length:12},(u,p)=>({b:.3+1.6*l(),a:t.alpha*e.gauss(l),se:.08+.2*l(),name:"A"+(p+1)})),c=n("main");c.begin({x:[0,2.2],y:[0,.22],xl:"\u03B2",yl:"E[r]",yfmt:u=>e.pct(u,0),xfmt:u=>u.toFixed(1)}).axes(),c.line([[0,t.rf],[2.2,t.rf+2.2*t.prem]],{color:a.s[0],width:2.5}),c.dot(0,t.rf,{color:a.s[0],r:4,label:"r_f",dx:8,dy:4}),c.dot(1,t.rf+t.prem,{color:a.s[6],r:6,label:"M",dy:-8});let o=null,h=1e9;r.forEach(u=>{let p=t.rf+u.b*t.prem+u.a;if(c.dot(u.b,p,{color:a.s[1],r:4.5}),u.a&&c.line([[u.b,t.rf+u.b*t.prem],[u.b,p]],{color:a.s[1],width:1,dash:[2,3]}),c.mouse){let x=Math.hypot(c.px(u.b)-c.mouse.px,c.py(p)-c.mouse.py);x<h&&(h=x,o={a:u,e:p})}}),o&&h<18&&c.tooltip([o.a.name+"  \u03B2 = "+e.fmt(o.a.b),"E[r] = "+e.pct(o.e),"\u03B1 = "+e.pct(o.a.a)]);let d=n("cml"),f=t.prem/t.sm;d.begin({x:[0,.6],y:[0,.22],xl:"\u03C3",yl:"E[r]",yfmt:u=>e.pct(u,0),xfmt:u=>e.pct(u,0)}).axes(),d.line([[0,t.rf],[.6,t.rf+f*.6]],{color:a.s[0],width:2.5}),d.dot(t.sm,t.rf+t.prem,{color:a.s[6],r:6,label:"M"}),r.forEach(u=>{let p=t.rf+u.b*t.prem+u.a,x=Math.sqrt((u.b*t.sm)**2+u.se**2);d.line([[u.b*t.sm,p],[x,p]],{color:a.s[1],width:1,dash:[2,3]}),d.dot(x,p,{color:a.s[1],r:4.5})}),d.text(.02,.2,"Dashed segment = idiosyncratic risk \u03C3_\u03B5, unrewarded",{color:a.muted})}}),s.register({id:"apt",pillar:"eq",year:1976,title:"Arbitrage pricing theory",who:"Stephen Ross",sub:"Expected returns lie on a plane spanned by factor loadings",params:[{k:"l1",label:"Factor 1 premium \u03BB\u2081",min:0,max:.1,step:.005,v:.05,fmt:t=>e.pct(t)},{k:"l2",label:"Factor 2 premium \u03BB\u2082",min:-.06,max:.06,step:.005,v:.03,fmt:t=>e.pct(t)},{k:"mis",label:"Mispricing of asset 1",min:-.05,max:.05,step:.005,v:.03,fmt:t=>e.pct(t)},{k:"rot",label:"Rotate view",min:0,max:360,step:5,v:35,d:0}],reseed:!0,plots:[{id:"main",h:420,title:"The pricing plane E[r] = r_f + \u03B2\u2081\u03BB\u2081 + \u03B2\u2082\u03BB\u2082",sub:"orthographic projection",legend:[{c:"s1",t:"Pricing plane"},{c:"s2",t:"Correctly priced assets",dot:!0},{c:"s8",t:"Mispriced asset and its arbitrage distance",dot:!0}]}],statement:`<p>Suppose returns are generated by a linear factor structure with <var>K</var> factors and idiosyncratic noise,</p>
 <div class="eq"><var>r<sub>i</sub></var> = <var>E</var>[<var>r<sub>i</sub></var>] + <var>\u03B2<sub>i</sub></var><sub>1</sub><var>f</var><sub>1</sub> + \u2026 + <var>\u03B2<sub>iK</sub></var><var>f<sub>K</sub></var> + <var>\u03B5<sub>i</sub></var></div>
 <p>In a large market, a well-diversified portfolio can be built with any desired loadings and no idiosyncratic risk. If expected returns did not satisfy</p>
 <div class="eq"><var>E</var>[<var>r<sub>i</sub></var>] = <var>r<sub>f</sub></var> + <var>\u03B2<sub>i</sub></var><sub>1</sub><var>\u03BB</var><sub>1</sub> + \u2026 + <var>\u03B2<sub>iK</sub></var><var>\u03BB<sub>K</sub></var></div>
 <p>then a zero-cost, zero-loading portfolio with positive expected return would exist: an arbitrage. Unlike the CAPM, the APT needs no assumption about investors' utility or the market portfolio; the factor premia <var>\u03BB<sub>k</sub></var> are whatever the market sets.</p>`,insight:"<p>With two factors the pricing relation is a plane over the loading space. Each asset is a point; a correctly priced asset sits on the plane. The red stem is the mispricing <var>\u03B1</var> of asset 1. The arbitrage that eliminates it is a long position in the asset combined with short positions in diversified portfolios that reproduce its two loadings, leaving zero exposure and a sure profit equal to the stem. Rotate the view to see the plane edge-on, where it collapses to the security market line of the CAPM when <var>\u03BB</var>\u2082 = 0.</p>",refs:[{a:"Ross, S. A.",y:1976,t:"The Arbitrage Theory of Capital Asset Pricing",j:"Journal of Economic Theory 13(3), 341\u2013360"},{a:"Huberman, G.",y:1982,t:"A Simple Approach to Arbitrage Pricing Theory",j:"Journal of Economic Theory 28(1), 183\u2013191"}],draw({p:t,plot:n,seed:i,k:a}){let l=n(),r=.02,c=t.rot*Math.PI/180,o=.5,h=(E,w,A)=>{let m=E*Math.cos(c)-w*Math.sin(c),b=E*Math.sin(c)+w*Math.cos(c);return[m,A*7+-b*Math.sin(o)]};l.m={l:14,r:14,t:10,b:12},l.begin({x:[-2.6,2.6],y:[-1.6,2.2]});let d=l.ctx;d.strokeStyle=a.line,d.lineWidth=1,d.strokeRect(l.m.l,l.m.t,l.W-l.m.l-l.m.r,l.H-l.m.t-l.m.b);let f=(E,w)=>r+E*t.l1+w*t.l2,u=[0,2],p=[-1,1];for(let E=0;E<=8;E++){let w=u[0]+(u[1]-u[0])*E/8;l.line([h(w,p[0],f(w,p[0])),h(w,p[1],f(w,p[1]))],{color:a.s[0],width:1,alpha:.55});let A=p[0]+(p[1]-p[0])*E/8;l.line([h(u[0],A,f(u[0],A)),h(u[1],A,f(u[1],A))],{color:a.s[0],width:1,alpha:.55})}l.poly([h(u[0],p[0],f(u[0],p[0])),h(u[1],p[0],f(u[1],p[0])),h(u[1],p[1],f(u[1],p[1])),h(u[0],p[1],f(u[0],p[1]))],{fill:a.s[0],alpha:.1});let x=h(0,0,0);l.arrow(x[0],x[1],...h(2.2,0,0),{color:a.muted}),l.arrow(x[0],x[1],...h(0,1.2,0),{color:a.muted}),l.arrow(x[0],x[1],...h(0,0,.2),{color:a.muted});let y=h(2.3,0,0),v=h(0,1.3,0),R=h(0,0,.21);l.text(y[0],y[1],"\u03B2\u2081",{color:a.muted}),l.text(v[0],v[1],"\u03B2\u2082",{color:a.muted}),l.text(R[0],R[1],"E[r]",{color:a.muted,baseline:"bottom"}),[[u[0],p[0]],[u[1],p[0]],[u[1],p[1]],[u[0],p[1]]].reduce((E,w,A,m)=>{let b=m[(A+1)%4];return l.line([h(w[0],w[1],0),h(b[0],b[1],0)],{color:a.line,width:1,dash:[3,3]}),w},null);let T=e.rng(i),P=Array.from({length:9},(E,w)=>({b1:.3+1.5*T(),b2:-.8+1.6*T()}));P[0].mis=t.mis,P.forEach((E,w)=>{let A=f(E.b1,E.b2)+(E.mis||0),m=h(E.b1,E.b2,A),b=h(E.b1,E.b2,f(E.b1,E.b2)),g=h(E.b1,E.b2,0);l.line([g,b],{color:a.faint,width:1,dash:[2,3]}),E.mis&&(l.line([b,m],{color:a.s[7],width:2.5}),l.dot(b[0],b[1],{color:a.s[0],r:3})),l.dot(m[0],m[1],{color:E.mis?a.s[7]:a.s[1],r:5,label:w===0?"asset 1: \u03B1 = "+e.pct(E.mis||0):void 0})}),l.text(0,0,"\u03BB\u2081 = "+e.pct(t.l1)+"   \u03BB\u2082 = "+e.pct(t.l2)+"   r_f = "+e.pct(r),{px:l.m.l+8,py:l.m.t+12,color:a.muted})}}),s.register({id:"sdf",pillar:"eq",year:1991,title:"Stochastic discount factor and the Hansen-Jagannathan bound",who:"Robert Lucas; Rajnish Mehra & Edward Prescott; Lars Hansen & Ravi Jagannathan",sub:"All asset pricing in one equation, and the equity premium puzzle",params:[{k:"sr",label:"Equity Sharpe ratio (annual)",min:.1,max:.7,step:.05,v:.4},{k:"sc",label:"Consumption growth volatility \u03C3_c",min:.005,max:.06,step:.0025,v:.015,fmt:t=>e.pct(t)},{k:"g",label:"Risk aversion \u03B3",min:.5,max:60,step:.5,v:5,d:1}],plots:[{id:"main",h:340,title:"Hansen-Jagannathan bound in (E[m], \u03C3(m)) space",legend:[{c:"s1",t:"Bound: \u03C3(m) \u2265 SR \xB7 E[m]"},{c:"s7",t:"Power-utility discount factor",dot:!0}]},{id:"gam",h:260,title:"Risk aversion needed to satisfy the bound",sub:"\u03B3* = \u221Aln(1 + SR\xB2) / \u03C3_c"}],statement:`<p>In any economy without arbitrage there is a positive random variable <var>m</var>, the stochastic discount factor, such that every gross return satisfies</p>
 <div class="eq">1 = <var>E</var>[<var>m R<sub>i</sub></var>] <span class="op">,</span> <var>E</var>[<var>R<sub>i</sub></var>] \u2212 <var>R<sub>f</sub></var> = \u2212<var>R<sub>f</sub></var> Cov(<var>m</var>, <var>R<sub>i</sub></var>)</div>
 <p>In Lucas's representative-agent economy <var>m</var> = <var>\u03B2 u</var>\u2032(<var>c<sub>t+1</sub></var>)/<var>u</var>\u2032(<var>c<sub>t</sub></var>). Because a correlation cannot exceed one, the pricing equation implies the Hansen-Jagannathan bound on the volatility of any admissible <var>m</var>:</p>
 <div class="eq"><span class="frac"><span><var>\u03C3</var>(<var>m</var>)</span><span><var>E</var>[<var>m</var>]</span></span> \u2265 <span class="frac"><span>|<var>E</var>[<var>R<sub>i</sub></var>] \u2212 <var>R<sub>f</sub></var>|</span><span><var>\u03C3</var>(<var>R<sub>i</sub></var>)</span></span> = Sharpe ratio</div>
 <p>With power utility and lognormal consumption growth, <var>\u03C3</var>(<var>m</var>)/<var>E</var>[<var>m</var>] = \u221A(exp(<var>\u03B3</var>\xB2<var>\u03C3<sub>c</sub></var>\xB2) \u2212 1) \u2248 <var>\u03B3\u03C3<sub>c</sub></var>. Mehra and Prescott observed that with <var>\u03C3<sub>c</sub></var> near 1 to 2 percent, matching the historical equity Sharpe ratio requires <var>\u03B3</var> of 20 or more: the equity premium puzzle.</p>`,insight:"<p>The bound is a cone with its vertex at the origin. Every candidate discount factor is a point; a model that is to price equities must place its point inside the cone. The power-utility point moves outward along a ray as <var>\u03B3</var> rises, because higher curvature makes marginal utility more volatile. With smooth consumption the ray is nearly flat, and only an implausibly large <var>\u03B3</var> reaches the cone. The lower panel inverts the question: the curve shows the <var>\u03B3</var> required for each level of consumption volatility.</p>",refs:[{a:"Lucas, R. E.",y:1978,t:"Asset Prices in an Exchange Economy",j:"Econometrica 46(6), 1429\u20131445"},{a:"Mehra, R. & Prescott, E. C.",y:1985,t:"The Equity Premium: A Puzzle",j:"Journal of Monetary Economics 15(2), 145\u2013161"},{a:"Hansen, L. P. & Jagannathan, R.",y:1991,t:"Implications of Security Market Data for Models of Dynamic Economies",j:"Journal of Political Economy 99(2), 225\u2013262"},{a:"Cochrane, J. H.",y:2005,t:"Asset Pricing (revised edition)",j:"Princeton University Press"}],draw({p:t,plot:n,k:i}){let r=.98*Math.exp(-t.g*.018+.5*t.g*t.g*t.sc*t.sc),c=Math.sqrt(Math.exp(t.g*t.g*t.sc*t.sc)-1),o=c*r,h=n("main");h.begin({x:[.8,1.1],y:[0,.6],xl:"E[m]",yl:"\u03C3(m)",xfmt:u=>u.toFixed(2),yfmt:u=>u.toFixed(2)}).axes(),h.area([[.8,.8*t.sr],[1.1,1.1*t.sr]],{color:i.s[0],base:.6,alpha:.08}),h.line([[0,0],[1.2,1.2*t.sr]],{color:i.s[0],width:2.5}),h.text(1.09,1.09*t.sr,"admissible region above",{align:"right",baseline:"bottom",dy:-6,color:i.s[0]}),h.dot(r,o,{color:i.s[6],r:6,label:"\u03B3 = "+t.g+":  \u03C3(m)/E[m] = "+e.fmt(c,3)+(c>=t.sr?"  \u2713 inside":"  \u2717 outside"),dx:10}),h.line([[r,0],[r,o]],{color:i.faint,width:1,dash:[3,3]});let d=n("gam"),f=u=>Math.sqrt(Math.log(1+t.sr*t.sr))/u;d.begin({x:[.005,.06],y:[0,80],xl:"\u03C3_c",yl:"\u03B3*",xfmt:u=>e.pct(u,1),yfmt:u=>u.toFixed(0)}).axes(),d.fn(f,{from:.005,to:.06,color:i.s[0],width:2.5}),d.hline(10,{color:i.faint}),d.text(.058,10,"\u03B3 \u2248 10: upper range of experimental estimates",{align:"right",baseline:"bottom",dy:-4,color:i.muted}),d.dot(t.sc,Math.min(f(t.sc),80),{color:i.s[6],r:6,label:"needed \u03B3* = "+e.fmt(f(t.sc),1)+" at \u03C3_c = "+e.pct(t.sc)}),d.dot(t.sc,Math.min(t.g,80),{color:i.s[1],r:5,label:"current \u03B3 = "+t.g,dy:14,baseline:"top"})}}),s.register({id:"ff3",pillar:"eq",year:1993,title:"Multifactor models: the Fama-French three factors",who:"Eugene Fama & Kenneth French",sub:"Size and value as priced sources of risk",params:[{k:"b",label:"Market loading b",min:0,max:2,step:.05,v:1},{k:"s",label:"Size loading s (SMB)",min:-1,max:1.5,step:.05,v:.6},{k:"h",label:"Value loading h (HML)",min:-1,max:1.5,step:.05,v:.4},{k:"pm",label:"Market premium",min:.02,max:.1,step:.005,v:.06,fmt:t=>e.pct(t)},{k:"ps",label:"SMB premium",min:-.02,max:.06,step:.005,v:.025,fmt:t=>e.pct(t)},{k:"ph",label:"HML premium",min:-.02,max:.06,step:.005,v:.04,fmt:t=>e.pct(t)}],plots:[{id:"main",h:300,title:"Expected return built from factor exposures",sub:"r_f = 2%"},{id:"plane",h:340,title:"Loading space (s, h) with iso-expected-return lines",sub:"market loading held at b",legend:[{c:"s1",t:"Iso-E[r] lines"},{c:"s7",t:"This asset",dot:!0}]}],statement:`<p>Empirically, average returns on small stocks and on high book-to-market (value) stocks exceed what their market betas predict. Fama and French proposed a three-factor model in which the extra factors are the returns on zero-cost portfolios: SMB (small minus big) and HML (high minus low book-to-market):</p>
 <div class="eq"><var>E</var>[<var>r<sub>i</sub></var>] \u2212 <var>r<sub>f</sub></var> = <var>b<sub>i</sub></var> (<var>E</var>[<var>r<sub>m</sub></var>] \u2212 <var>r<sub>f</sub></var>) + <var>s<sub>i</sub></var> <var>E</var>[SMB] + <var>h<sub>i</sub></var> <var>E</var>[HML]</div>
 <p>Loadings are estimated by time-series regression of excess returns on the factor returns; the intercept <var>\u03B1<sub>i</sub></var> is the pricing error. The model is an APT with three named factors. Later extensions add momentum (Carhart, 1997) and profitability and investment (Fama and French, 2015).</p>`,insight:"<p>The top chart stacks each factor's contribution to expected return like a ledger. The bottom chart shows the loading plane with the market exposure fixed: expected return is linear in (<var>s</var>, <var>h</var>), so the iso-return lines are parallel, with slope \u2212<var>E</var>[SMB]/<var>E</var>[HML]. Moving the asset toward the small-value corner raises its expected return without any change in market beta, which the CAPM alone cannot explain.</p>",refs:[{a:"Fama, E. F. & French, K. R.",y:1993,t:"Common Risk Factors in the Returns on Stocks and Bonds",j:"Journal of Financial Economics 33(1), 3\u201356"},{a:"Fama, E. F. & French, K. R.",y:1992,t:"The Cross-Section of Expected Stock Returns",j:"Journal of Finance 47(2), 427\u2013465"},{a:"Carhart, M. M.",y:1997,t:"On Persistence in Mutual Fund Performance",j:"Journal of Finance 52(1), 57\u201382"}],draw({p:t,plot:n,k:i}){let l=[["r_f",.02,i.faint],["b\xB7MKT",t.b*t.pm,i.s[0]],["s\xB7SMB",t.s*t.ps,i.s[2]],["h\xB7HML",t.h*t.ph,i.s[1]]],r=l.reduce((p,x)=>p+x[1],0),c=n("main"),o=Math.min(0,...l.map(p=>p[1]))-.02,h=Math.max(r,.02+Math.max(0,t.b*t.pm))+.04;c.begin({x:[.4,5.6],y:[o,h],yfmt:p=>e.pct(p,0),xfmt:p=>["","r_f","MKT","SMB","HML","E[r]"][p]||""}).axes({xticks:[1,2,3,4,5]});let d=0;l.forEach((p,x)=>{let y=d,v=d+p[1],R=c.ctx;R.save(),R.fillStyle=p[2];let T=c.px(x+1-.32),P=c.px(x+1+.32);R.beginPath(),R.roundRect(T,Math.min(c.py(y),c.py(v)),P-T,Math.abs(c.py(y)-c.py(v))+.5,3),R.fill(),R.restore(),c.text(x+1,Math.max(y,v),(p[1]>=0?"+":"")+e.pct(p[1]),{align:"center",baseline:"bottom",dy:-4}),x<l.length-1&&c.line([[x+1+.32,v],[x+2-.32,v]],{color:i.faint,width:1,dash:[2,3]}),d=v}),c.bars([{x:5,y:r,color:i.s[6]}],{w:.64}),c.text(5,r,e.pct(r),{align:"center",baseline:"bottom",dy:-4});let f=n("plane");f.begin({x:[-1,1.5],y:[-1,1.5],xl:"s (size loading)",yl:"h (value loading)",xfmt:p=>p.toFixed(1),yfmt:p=>p.toFixed(1)}).axes(),f.hline(0,{color:i.line}),f.vline(0,{color:i.line});let u=.02+t.b*t.pm;for(let p=-.04;p<=.2;p+=.02)if(Math.abs(t.ph)<1e-6){if(Math.abs(t.ps)>1e-6){let x=(p-u)/t.ps;f.vline(x,{color:i.s[0],dash:[],width:1})}}else{f.fn(v=>(p-u-v*t.ps)/t.ph,{from:-1,to:1.5,color:i.s[0],width:1,alpha:.7});let x=1.45,y=(p-u-x*t.ps)/t.ph;y>-1&&y<1.5&&f.text(x,y,e.pct(p,0),{align:"right",color:i.s[0],bg:!0})}f.text(1.45,1.45,"small value",{align:"right",color:i.muted}),f.text(-.95,-.95,"big growth",{color:i.muted}),f.dot(t.s,t.h,{color:i.s[6],r:7,label:"E[r] = "+e.pct(r)})}})})();(function(){"use strict";let s=window.Atlas,e=s.math;s.register({id:"emh",pillar:"eff",year:1970,title:"Random walks and the efficient market hypothesis",who:"Louis Bachelier; Paul Samuelson; Eugene Fama",sub:"Prices as martingales with respect to available information",params:[{k:"mu",label:"Drift \u03BC (annual)",min:-.1,max:.2,step:.01,v:.07,fmt:t=>e.pct(t,0)},{k:"sig",label:"Volatility \u03C3 (annual)",min:.05,max:.6,step:.01,v:.2,fmt:t=>e.pct(t,0)},{k:"phi",label:"Return autocorrelation \u03C6 (0 = efficient)",min:-.6,max:.6,step:.05,v:0},{k:"np",label:"Paths shown",min:1,max:30,step:1,v:12,d:0}],animate:!0,reseed:!0,plots:[{id:"main",h:300,title:"Geometric Brownian motion with the lognormal 5-95% cone",legend:[{c:"s1",t:"Sample paths"},{c:"s2",t:"E[S_t]"},{c:"s3",t:"5th and 95th percentiles"}]},{id:"acf",h:240,title:"Autocorrelation of daily returns from one long simulated path",sub:"bands at \xB12/\u221An",legend:[{c:"s1",t:"Sample autocorrelation"},{c:"s2",t:"Theoretical \u03C6^k"}]}],statement:`<p>Bachelier modelled speculative prices as Brownian motion. Samuelson proved that if prices are the expected discounted value of future payoffs under available information, then properly anticipated prices fluctuate randomly: discounted prices are martingales,</p>
 <div class="eq"><var>E</var>[<var>P<sub>t</sub></var><sub>+1</sub> | <var>I<sub>t</sub></var>] = (1 + <var>r</var>) <var>P<sub>t</sub></var></div>
 <p>Fama organised the evidence into weak, semi-strong and strong forms according to whether <var>I<sub>t</sub></var> contains past prices, all public information or all information. The working model for prices became geometric Brownian motion,</p>
 <div class="eq">d<var>S</var> = <var>\u03BCS</var> d<var>t</var> + <var>\u03C3S</var> d<var>W</var>, <span class="op"></span> ln <var>S<sub>t</sub></var> ~ Normal( ln <var>S</var><sub>0</sub> + (<var>\u03BC</var> \u2212 \xBD<var>\u03C3</var>\xB2)<var>t</var>, <var>\u03C3</var>\xB2<var>t</var> )</div>
 <p>whose returns are serially uncorrelated. Any autocorrelation in returns is a departure from the weak form that a trading rule could in principle exploit.</p>`,insight:"<p>The cone widens as \u221A<var>t</var>: uncertainty grows, but more slowly than time. Drift bends the cone upward but cannot be seen in a single path over a short horizon, which is why return forecasting is hard. The lower chart is the efficiency test in miniature: with <var>\u03C6</var> = 0 the sample autocorrelations are noise inside the bands; move <var>\u03C6</var> away from zero and a predictable pattern emerges that momentum or reversal strategies would trade.</p>",refs:[{a:"Bachelier, L.",y:1900,t:"Th\xE9orie de la sp\xE9culation",j:"Annales scientifiques de l'\xC9cole Normale Sup\xE9rieure 17, 21\u201386"},{a:"Samuelson, P. A.",y:1965,t:"Proof that Properly Anticipated Prices Fluctuate Randomly",j:"Industrial Management Review 6(2), 41\u201349"},{a:"Fama, E. F.",y:1970,t:"Efficient Capital Markets: A Review of Theory and Empirical Work",j:"Journal of Finance 25(2), 383\u2013417"}],draw({p:t,plot:n,t:i,seed:a,k:l}){let o=.003968253968253968,h=e.rng(a),d=Math.round(t.np),f=t.sig*Math.sqrt(o)*Math.sqrt(1-t.phi*t.phi),u=Array.from({length:d},()=>{let A=100,m=0,b=[[0,A]];for(let g=1;g<=756;g++)m=t.phi*m+f*e.gauss(h),A*=Math.exp((t.mu-.5*t.sig*t.sig)*o+m),b.push([g*o,A]);return b}),p=Math.min(757,Math.floor(i*200)+2),x=n("main");x.begin({x:[0,3],y:[20,260],xl:"years",yl:"price",xfmt:A=>A.toFixed(1),yfmt:A=>A.toFixed(0)}).axes();let y=(A,m)=>100*Math.exp((t.mu-.5*t.sig*t.sig)*A+m*t.sig*Math.sqrt(A));x.fn(A=>y(A,1.645),{from:0,to:3,color:l.s[2],width:1.5,dash:[5,4]}),x.fn(A=>y(A,-1.645),{from:0,to:3,color:l.s[2],width:1.5,dash:[5,4]}),x.fn(A=>100*Math.exp(t.mu*A),{from:0,to:3,color:l.s[1],width:2}),u.forEach(A=>x.line(A.slice(0,p),{color:l.s[0],width:1,alpha:.65}));let v=[];{let A=0,m=e.rng(a+99);for(let b=0;b<4e3;b++)A=t.phi*A+f*e.gauss(m),v.push(A)}let R=v.reduce((A,m)=>A+m,0)/v.length,T=v.reduce((A,m)=>A+(m-R)**2,0),P=[];for(let A=1;A<=20;A++){let m=0;for(let b=A;b<v.length;b++)m+=(v[b]-R)*(v[b-A]-R);P.push(m/T)}let E=n("acf");E.begin({x:[0,21],y:[-.7,.7],xl:"lag (days)",yl:"autocorrelation",xfmt:A=>A.toFixed(0),yfmt:A=>A.toFixed(1)}).axes();let w=2/Math.sqrt(v.length);E.hline(w,{color:l.faint}),E.hline(-w,{color:l.faint}),E.hline(0,{color:l.fg,dash:[],width:1}),E.bars(P.map((A,m)=>({x:m+1,y:A,color:l.s[0]})),{w:.55}),E.line(P.map((A,m)=>[m+1,Math.pow(t.phi,m+1)]),{color:l.s[1],width:1.5,dash:[4,3]})}}),s.register({id:"mm",pillar:"eff",year:1958,title:"Capital structure irrelevance",who:"Franco Modigliani & Merton Miller",sub:"Firm value does not depend on how it is financed, absent taxes and frictions",params:[{k:"r0",label:"Unlevered cost of capital r\u2080",min:.04,max:.2,step:.005,v:.1,fmt:t=>e.pct(t,1)},{k:"rd",label:"Cost of debt r_D",min:.01,max:.1,step:.005,v:.05,fmt:t=>e.pct(t,1)},{k:"tax",label:"Corporate tax rate \u03C4",min:0,max:.5,step:.05,v:0,fmt:t=>e.pct(t,0)},{k:"DE",label:"Leverage D/E (highlighted)",min:0,max:3,step:.1,v:1,d:1}],plots:[{id:"main",h:320,title:"Costs of capital against leverage",legend:[{c:"s1",t:"Cost of equity r_E"},{c:"s2",t:"Cost of debt r_D"},{c:"s3",t:"Weighted average cost of capital"}]},{id:"val",h:200,title:"Firm value: V_L = V_U + \u03C4D , V_U = 1000 and D = V_U\xB7(D/E)/(1 + D/E)"}],statement:`<p>Proposition I: in a frictionless market with no taxes, the value of a firm is independent of its debt-equity mix, <var>V<sub>L</sub></var> = <var>V<sub>U</sub></var>, because any investor can undo or replicate corporate leverage at home. Proposition II follows by rearranging the weighted average cost of capital:</p>
 <div class="eq"><var>r<sub>E</sub></var> = <var>r</var><sub>0</sub> + (<var>r</var><sub>0</sub> \u2212 <var>r<sub>D</sub></var>) <span class="frac"><span><var>D</var></span><span><var>E</var></span></span></div>
 <p>Cheaper debt does not lower the average cost of capital: it raises the required return on equity by exactly enough to leave the average unchanged. With a corporate tax at rate <var>\u03C4</var>, interest deductibility creates a tax shield and</p>
 <div class="eq"><var>V<sub>L</sub></var> = <var>V<sub>U</sub></var> + <var>\u03C4 D</var>, <span class="op"></span> WACC = <var>r</var><sub>0</sub> (1 \u2212 <var>\u03C4</var> <span class="frac"><span><var>D</var></span><span><var>V</var></span></span>)</div>`,insight:"<p>The straight rising line for <var>r<sub>E</sub></var> is the whole argument: leverage adds financial risk to the equity holder, who demands compensation in proportion to <var>D</var>/<var>E</var>. The weighted average stays flat at <var>r</var>\u2080, so there is no free lunch from mixing cheap debt with expensive equity. Introduce a tax rate and the WACC line tilts down while the value bar grows by the shield. Everything after Modigliani and Miller (bankruptcy costs, agency costs, pecking order) is a reason for the flat line to bend.</p>",refs:[{a:"Modigliani, F. & Miller, M. H.",y:1958,t:"The Cost of Capital, Corporation Finance and the Theory of Investment",j:"American Economic Review 48(3), 261\u2013297"},{a:"Modigliani, F. & Miller, M. H.",y:1963,t:"Corporate Income Taxes and the Cost of Capital: A Correction",j:"American Economic Review 53(3), 433\u2013443"}],draw({p:t,plot:n,k:i}){let a=p=>t.r0+(t.r0-t.rd)*(1-t.tax)*p,l=p=>{let x=p/(1+p);return a(p)*(1-x)+t.rd*(1-t.tax)*x},r=n("main");r.begin({x:[0,3],y:[0,.5],xl:"D/E",yl:"cost of capital",xfmt:p=>p.toFixed(1),yfmt:p=>e.pct(p,0)}).axes(),r.fn(a,{from:0,to:3,color:i.s[0],width:2.5}),r.hline(t.rd,{color:i.s[1],dash:[],width:2}),r.fn(l,{from:0,to:3,color:i.s[2],width:2.5}),r.vline(t.DE,{color:i.faint}),r.dot(t.DE,a(t.DE),{color:i.s[0],r:5,label:"r_E = "+e.pct(a(t.DE))}),r.dot(t.DE,l(t.DE),{color:i.s[2],r:5,label:"WACC = "+e.pct(l(t.DE)),dy:14,baseline:"top"});let c=n("val"),o=1e3,h=t.DE*o/(1+t.DE),d=o+t.tax*h;c.m={l:70,r:16,t:10,b:30},c.begin({x:[0,1400],y:[0,2],xfmt:p=>p.toFixed(0),yfmt:p=>["","Unlevered","Levered"][p]||""}).axes({yticks:[.5,1.5],nogrid:!0});let f=c.ctx,u=(p,x,y,v)=>{f.save(),f.fillStyle=v,f.fillRect(c.px(x)+1,c.py(p+.3),c.px(y)-c.px(x)-2,c.py(p-.3)-c.py(p+.3)),f.restore()};u(.5,0,o,i.s[0]),u(1.5,0,o,i.s[0]),t.tax>0&&u(1.5,o,d,i.s[2]),c.text(o,.5,"V_U = "+o,{dx:6}),c.text(d,1.5,"V_L = "+e.fmt(d,0)+(t.tax>0?"  (shield \u03C4D = "+e.fmt(t.tax*h,0)+")":""),{dx:6})}}),s.register({id:"gordon",pillar:"eff",year:1959,title:"Dividend discount model and the Gordon growth formula",who:"John Burr Williams; Myron Gordon & Eli Shapiro",sub:"Value as the present value of a growing stream",params:[{k:"D",label:"Next dividend D\u2081",min:1,max:10,step:.25,v:4},{k:"r",label:"Required return r",min:.03,max:.2,step:.005,v:.09,fmt:t=>e.pct(t,1)},{k:"g",label:"Growth g",min:-.05,max:.19,step:.005,v:.04,fmt:t=>e.pct(t,1)}],plots:[{id:"main",h:300,title:"Price as a function of growth: the hyperbola P = D\u2081/(r \u2212 g)",legend:[{c:"s1",t:"P(g)"},{c:"s7",t:"Current parameters",dot:!0}]},{id:"pv",h:240,title:"Present value of each year's dividend; the bars sum to the price"}],statement:`<p>Williams defined investment value as the present worth of all future dividends. If dividends grow at a constant rate <var>g</var> &lt; <var>r</var>,</p>
 <div class="eq"><var>P</var><sub>0</sub> = <span class="sum">\u03A3</span><sub><var>t</var>=1</sub><sup>\u221E</sup> <span class="frac"><span><var>D</var><sub>1</sub>(1 + <var>g</var>)<sup><var>t</var>\u22121</sup></span><span>(1 + <var>r</var>)<sup><var>t</var></sup></span></span> = <span class="frac"><span><var>D</var><sub>1</sub></span><span><var>r</var> \u2212 <var>g</var></span></span></div>
 <p>Equivalently <var>r</var> = <var>D</var><sub>1</sub>/<var>P</var><sub>0</sub> + <var>g</var>: expected return is dividend yield plus growth. The formula is the terminal-value engine inside almost every discounted cash flow valuation and the reason small changes in long-run growth or discount rates move prices so much.</p>`,insight:"<p>The hyperbola has a vertical asymptote at <var>g</var> = <var>r</var>. Away from it the price is insensitive to growth; near it the price explodes. Markets priced for high growth therefore live on the steep part of the curve, where a small revision to <var>g</var> or <var>r</var> changes value drastically. The bars show the same price built term by term: each year's dividend is larger than the last but discounted more heavily, and the sum converges only because discounting wins.</p>",refs:[{a:"Williams, J. B.",y:1938,t:"The Theory of Investment Value",j:"Harvard University Press"},{a:"Gordon, M. J. & Shapiro, E.",y:1956,t:"Capital Equipment Analysis: The Required Rate of Profit",j:"Management Science 3(1), 102\u2013110"},{a:"Gordon, M. J.",y:1959,t:"Dividends, Earnings, and Stock Prices",j:"Review of Economics and Statistics 41(2), 99\u2013105"}],draw({p:t,plot:n,k:i}){let a=d=>t.D/(t.r-d),l=n("main");l.begin({x:[-.06,.2],y:[0,Math.min(600,Math.max(120,a(t.g)*1.4))],xl:"growth g",yl:"price",xfmt:d=>e.pct(d,0),yfmt:d=>d.toFixed(0)}).axes(),l.vline(t.r,{color:i.s[1]}),l.text(t.r,l.y1*.95,"g = r: no finite value",{align:"right",dx:-6,color:i.s[1]}),l.fn(d=>d<t.r-5e-4?a(d):NaN,{from:-.06,to:.2,n:600,color:i.s[0],width:2.5}),t.g<t.r?l.dot(t.g,a(t.g),{color:i.s[6],r:6,label:"P = "+e.fmt(a(t.g),1)+"   yield D\u2081/P = "+e.pct(t.D/a(t.g))}):l.text(0,l.y1*.5,"g \u2265 r: the series diverges",{color:i.crit}),l.mouse&&l.mouse.x<t.r&&l.tooltip(["g = "+e.pct(l.mouse.x),"P = "+e.fmt(a(l.mouse.x),1)]);let r=n("pv"),c=40,o=Array.from({length:c},(d,f)=>t.D*Math.pow(1+t.g,f)/Math.pow(1+t.r,f+1));r.begin({x:[0,c+1],y:[0,Math.max(...o)*1.2],xl:"year",yl:"PV of dividend",xfmt:d=>d.toFixed(0),yfmt:d=>d.toFixed(1)}).axes(),r.bars(o.map((d,f)=>({x:f+1,y:d,color:i.s[0]})),{w:.7});let h=o.reduce((d,f)=>d+f,0);r.text(c,Math.max(...o)*1.1,"first 40 years sum to "+e.fmt(h,1)+(t.g<t.r?" of "+e.fmt(a(t.g),1):""),{align:"right",color:i.muted})}}),s.register({id:"prospect",pillar:"beh",year:1979,title:"Prospect theory",who:"Daniel Kahneman & Amos Tversky",sub:"Reference dependence, loss aversion and probability weighting",params:[{k:"a",label:"Curvature for gains \u03B1",min:.2,max:1,step:.02,v:.88},{k:"b",label:"Curvature for losses \u03B2",min:.2,max:1,step:.02,v:.88},{k:"lam",label:"Loss aversion \u03BB",min:1,max:4,step:.05,v:2.25},{k:"gam",label:"Probability weighting \u03B3",min:.3,max:1,step:.01,v:.61}],plots:[{id:"main",h:320,title:"Value function v(x) around the reference point",legend:[{c:"s1",t:"v(x)"},{c:"s2",t:"Linear value for comparison"}]},{id:"w",h:300,title:"Probability weighting function w(p)",legend:[{c:"s1",t:"w(p)"},{c:"s2",t:"w(p) = p (expected utility)"}]}],statement:`<p>Choices under risk are described by an S-shaped value function defined on gains and losses relative to a reference point, together with a weighting function applied to probabilities. In the 1992 cumulative version:</p>
 <div class="eq"><var>v</var>(<var>x</var>) = <var>x</var><sup><var>\u03B1</var></sup> for <var>x</var> \u2265 0, <span class="op"></span> <var>v</var>(<var>x</var>) = \u2212<var>\u03BB</var>(\u2212<var>x</var>)<sup><var>\u03B2</var></sup> for <var>x</var> &lt; 0</div>
 <div class="eq"><var>w</var>(<var>p</var>) = <span class="frac"><span><var>p</var><sup><var>\u03B3</var></sup></span><span>(<var>p</var><sup><var>\u03B3</var></sup> + (1 \u2212 <var>p</var>)<sup><var>\u03B3</var></sup>)<sup>1/<var>\u03B3</var></sup></span></span></div>
 <p>Estimated parameters were <var>\u03B1</var> = <var>\u03B2</var> \u2248 0.88, <var>\u03BB</var> \u2248 2.25, <var>\u03B3</var> \u2248 0.61. The value function is concave for gains and convex for losses (risk seeking after losses), steeper for losses (loss aversion), and the weighting function overweights small probabilities and underweights large ones.</p>`,insight:"<p>Three geometric facts carry the theory. The kink at the origin, with slope ratio <var>\u03BB</var>, is loss aversion: a loss hurts about twice as much as the same gain pleases. The two curvatures produce the fourfold pattern of risk attitudes. The inverse-S weighting curve crosses the diagonal once; its steep ends explain why lottery tickets and insurance are both bought. In asset pricing these shapes motivate the disposition effect, the equity premium under narrow framing (Benartzi and Thaler) and the pricing of skewness.</p>",refs:[{a:"Kahneman, D. & Tversky, A.",y:1979,t:"Prospect Theory: An Analysis of Decision under Risk",j:"Econometrica 47(2), 263\u2013291"},{a:"Tversky, A. & Kahneman, D.",y:1992,t:"Advances in Prospect Theory: Cumulative Representation of Uncertainty",j:"Journal of Risk and Uncertainty 5(4), 297\u2013323"},{a:"Barberis, N.",y:2013,t:"Thirty Years of Prospect Theory in Economics: A Review and Assessment",j:"Journal of Economic Perspectives 27(1), 173\u2013196"}],draw({p:t,plot:n,k:i}){let a=o=>o>=0?Math.pow(o,t.a):-t.lam*Math.pow(-o,t.b),l=n("main");l.begin({x:[-100,100],y:[-250,120],xl:"gain or loss x",yl:"v(x)",xfmt:o=>o.toFixed(0),yfmt:o=>o.toFixed(0)}).axes(),l.hline(0,{color:i.line,dash:[]}),l.vline(0,{color:i.line,dash:[]}),l.line([[-100,-100],[100,100]],{color:i.s[1],width:1.5,dash:[5,4]}),l.fn(a,{from:-100,to:100,n:400,color:i.s[0],width:2.5}),l.dot(50,a(50),{color:i.s[0],r:5,label:"v(50) = "+e.fmt(a(50),1)}),l.dot(-50,a(-50),{color:i.s[0],r:5,label:"v(\u221250) = "+e.fmt(a(-50),1),dy:14,baseline:"top"}),l.text(-95,100,"ratio |v(\u221250)|/v(50) = "+e.fmt(-a(-50)/a(50),2),{color:i.muted});let r=o=>Math.pow(o,t.gam)/Math.pow(Math.pow(o,t.gam)+Math.pow(1-o,t.gam),1/t.gam),c=n("w");c.begin({x:[0,1],y:[0,1],xl:"probability p",yl:"decision weight w(p)",xfmt:o=>o.toFixed(1),yfmt:o=>o.toFixed(1)}).axes(),c.line([[0,0],[1,1]],{color:i.s[1],width:1.5,dash:[5,4]}),c.fn(r,{from:0,to:1,n:300,color:i.s[0],width:2.5}),[.01,.1,.5,.9,.99].forEach(o=>c.dot(o,r(o),{color:i.s[0],r:4,label:o+" \u2192 "+e.fmt(r(o),3),dy:o<.5?-6:12,baseline:o<.5?"bottom":"top",align:o<.5?"left":"right",dx:o<.5?8:-8}))}}),s.register({id:"gs",pillar:"beh",year:1980,title:"The impossibility of informationally efficient markets",who:"Sanford Grossman & Joseph Stiglitz",sub:"Costly information and the equilibrium degree of inefficiency",params:[{k:"c",label:"Cost of information c",min:.005,max:.3,step:.005,v:.05,d:3},{k:"a",label:"Risk aversion a",min:.5,max:5,step:.1,v:2,d:1},{k:"sx",label:"Supply noise \u03C3_x",min:.2,max:3,step:.1,v:1,d:1},{k:"se",label:"Residual uncertainty \u03C3_\u03B5",min:.2,max:2,step:.1,v:.8,d:1}],plots:[{id:"main",h:340,title:"Value of becoming informed against the fraction already informed",legend:[{c:"s1",t:"Gain from information G(\u03BB)"},{c:"s2",t:"Cost c"},{c:"s7",t:"Equilibrium \u03BB*",dot:!0}]}],statement:`<p>The risky payoff is <var>u</var> = <var>\u03B8</var> + <var>\u03B5</var>. A fraction <var>\u03BB</var> of traders pay <var>c</var> to observe <var>\u03B8</var>; the rest infer it from the price, which is a noisy signal <var>w<sub>\u03BB</sub></var> = <var>\u03B8</var> + (<var>a\u03C3<sub>\u03B5</sub></var>\xB2/<var>\u03BB</var>) <var>x</var> because of random supply <var>x</var>. With exponential utility the certainty-equivalent value of information is</p>
 <div class="eq"><var>G</var>(<var>\u03BB</var>) = <span class="frac"><span>1</span><span>2<var>a</var></span></span> ln <span class="frac"><span>Var(<var>u</var> | price)</span><span>Var(<var>u</var> | <var>\u03B8</var>)</span></span> = <span class="frac"><span>1</span><span>2<var>a</var></span></span> ln ( 1 + <span class="frac"><span>Var(<var>\u03B8</var> | <var>w<sub>\u03BB</sub></var>)</span><span><var>\u03C3<sub>\u03B5</sub></var>\xB2</span></span> )</div>
 <p>which falls as <var>\u03BB</var> rises, because a price set by more informed traders reveals more. Equilibrium requires <var>G</var>(<var>\u03BB</var>*) = <var>c</var>. If the price were fully revealing, <var>G</var> would be zero, nobody would pay for information, and the price could not be revealing: perfectly efficient markets are self-defeating.</p>`,insight:"<p>The curve is the demand for information and the flat line its price. Where they cross, the market is exactly as inefficient as it needs to be to pay the informed for their effort. Cheaper information or noisier supply shifts the crossing right, toward a more informative price. If cost exceeds the gain even at <var>\u03BB</var> = 0, nobody becomes informed and the price carries no information at all. This is the equilibrium account of why active management exists and why it earns, on average, only its costs.</p>",refs:[{a:"Grossman, S. J. & Stiglitz, J. E.",y:1980,t:"On the Impossibility of Informationally Efficient Markets",j:"American Economic Review 70(3), 393\u2013408"},{a:"Grossman, S. J.",y:1976,t:"On the Efficiency of Competitive Stock Markets Where Trades Have Diverse Information",j:"Journal of Finance 31(2), 573\u2013585"}],draw({p:t,plot:n,k:i}){let l=u=>{let p=(t.a*t.se*t.se/u)**2*t.sx*t.sx;return 1*p/(1+p)},r=u=>Math.log(1+l(u)/(t.se*t.se))/(2*t.a),c=n("main"),o=Math.max(r(.02)*1.1,t.c*1.3);c.begin({x:[0,1],y:[0,o],xl:"fraction informed \u03BB",yl:"certainty equivalent",xfmt:u=>u.toFixed(1),yfmt:u=>u.toFixed(3)}).axes(),c.hline(t.c,{color:i.s[1],dash:[],width:2}),c.fn(r,{from:.005,to:1,n:400,color:i.s[0],width:2.5});let h=.005,d=1,f=null;if(r(h)>t.c&&r(d)<t.c){for(let u=0;u<60;u++){let p=(h+d)/2;r(p)>t.c?h=p:d=p}f=(h+d)/2}if(f!=null?(c.vline(f,{color:i.s[6]}),c.dot(f,t.c,{color:i.s[6],r:6,label:"\u03BB* = "+e.fmt(f,3)+"   price informativeness "+e.pct(1-l(f)/1,0)})):c.text(.5,o*.9,r(.005)<=t.c?"Cost exceeds any gain: \u03BB* = 0, price is uninformative":"Gain exceeds cost for all \u03BB: everyone becomes informed",{align:"center",color:i.crit}),c.mouse){let u=e.clamp(c.mouse.x,.005,1);c.tooltip(["\u03BB = "+e.fmt(u,3),"G(\u03BB) = "+e.fmt(r(u),4)])}}})})();(function(){"use strict";let s=window.Atlas,e=s.math,t=e.normCdf,n=r=>e.normPdf(r);function i(r,c,o,h,d,f=!0){if(d<=0)return Math.max(f?r-c:c-r,0);let u=(Math.log(r/c)+(o+.5*h*h)*d)/(h*Math.sqrt(d)),p=u-h*Math.sqrt(d),x=r*t(u)-c*Math.exp(-o*d)*t(p);return f?x:x-r+c*Math.exp(-o*d)}function a(r,c,o,h,d,f=!0){if(d<=0)return f?r>c?1:0:r<c?-1:0;let u=(Math.log(r/c)+(o+.5*h*h)*d)/(h*Math.sqrt(d));return f?t(u):t(u)-1}function l(r,c,o,h,d){if(d<=0)return 0;let f=(Math.log(r/c)+(o+.5*h*h)*d)/(h*Math.sqrt(d));return n(f)/(r*h*Math.sqrt(d))}s.bs={bs:i,delta:a,gamma:l},s.register({id:"duration",pillar:"der",year:1938,title:"Duration and convexity of a bond",who:"Frederick Macaulay; later Fisher & Weil",sub:"Price sensitivity as the centre of mass of cash flows",params:[{k:"c",label:"Coupon rate",min:0,max:.12,step:.005,v:.05,fmt:r=>e.pct(r)},{k:"T",label:"Maturity (years)",min:1,max:30,step:1,v:10,d:0},{k:"y",label:"Yield y\u2080",min:.005,max:.15,step:.0025,v:.05,fmt:r=>e.pct(r)}],plots:[{id:"main",h:340,title:"Price-yield curve with duration and convexity approximations",legend:[{c:"s1",t:"Exact price P(y)"},{c:"s2",t:"Duration (tangent) approximation"},{c:"s3",t:"Duration + convexity"}]},{id:"cf",h:220,title:"Present value of each cash flow; the fulcrum is the Macaulay duration"}],statement:`<p>A bond paying coupon <var>c</var> annually on face 100 for <var>T</var> years has price</p>
 <div class="eq"><var>P</var>(<var>y</var>) = <span class="sum">\u03A3</span><sub><var>t</var>=1</sub><sup><var>T</var></sup> <span class="frac"><span><var>CF<sub>t</sub></var></span><span>(1 + <var>y</var>)<sup><var>t</var></sup></span></span></div>
 <p>Macaulay duration is the present-value-weighted average time to payment, <var>D</var> = \u03A3 <var>t</var>\xB7PV<sub><var>t</var></sub>/<var>P</var>. Modified duration <var>D<sub>m</sub></var> = <var>D</var>/(1 + <var>y</var>) is the elasticity of price to yield, and convexity <var>C</var> = \u03A3 <var>t</var>(<var>t</var>+1)PV<sub><var>t</var></sub>/(<var>P</var>(1+<var>y</var>)\xB2) the curvature. A second-order expansion gives</p>
 <div class="eq"><span class="frac"><span>\u0394<var>P</var></span><span><var>P</var></span></span> \u2248 \u2212<var>D<sub>m</sub></var> \u0394<var>y</var> + \xBD <var>C</var> (\u0394<var>y</var>)\xB2</div>`,insight:"<p>Duration is a tangent line and convexity its correction. The exact price curve is convex, so the tangent underestimates price for any move in yield: convexity is valuable to the holder, and more so for long maturities and low coupons. The lower panel shows why duration is a time: if the cash flows were weights on a beam placed at their payment dates, with masses equal to present values, the beam would balance at <var>D</var>. A zero-coupon bond has all its mass at maturity, so <var>D</var> = <var>T</var>.</p>",refs:[{a:"Macaulay, F. R.",y:1938,t:"Some Theoretical Problems Suggested by the Movements of Interest Rates, Bond Yields and Stock Prices in the United States since 1856",j:"National Bureau of Economic Research"},{a:"Fisher, L. & Weil, R. L.",y:1971,t:"Coping with the Risk of Interest-Rate Fluctuations: Returns to Bondholders from Naive and Optimal Strategies",j:"Journal of Business 44(4), 408\u2013431"}],draw({p:r,plot:c,k:o}){let h=Math.round(r.T),d=m=>100*r.c+(m===h?100:0),f=m=>{let b=0;for(let g=1;g<=h;g++)b+=d(g)/Math.pow(1+m,g);return b},u=f(r.y),p=0,x=0;for(let m=1;m<=h;m++){let b=d(m)/Math.pow(1+r.y,m);p+=m*b,x+=m*(m+1)*b}p/=u;let y=p/(1+r.y);x/=u*(1+r.y)**2;let v=c("main"),R=[0,.16];if(v.begin({x:R,y:[0,Math.max(f(0)*1.05,120)],xl:"yield y",yl:"price",xfmt:m=>e.pct(m,0),yfmt:m=>m.toFixed(0)}).axes(),v.fn(f,{from:1e-4,to:.16,color:o.s[0],width:2.5}),v.fn(m=>u*(1-y*(m-r.y)),{color:o.s[1],width:1.5,dash:[5,4]}),v.fn(m=>u*(1-y*(m-r.y)+.5*x*(m-r.y)**2),{color:o.s[2],width:1.5,dash:[2,3]}),v.dot(r.y,u,{color:o.s[0],r:6,label:"P = "+e.fmt(u,1)+"   D = "+e.fmt(p,2)+"y   D_mod = "+e.fmt(y,2)+"   C = "+e.fmt(x,1)}),v.mouse){let m=v.mouse.x;v.tooltip(["y = "+e.pct(m),"exact      "+e.fmt(f(m),2),"duration   "+e.fmt(u*(1-y*(m-r.y)),2),"dur+conv   "+e.fmt(u*(1-y*(m-r.y)+.5*x*(m-r.y)**2),2)])}let T=c("cf"),P=[];for(let m=1;m<=h;m++)P.push(d(m)/Math.pow(1+r.y,m));T.begin({x:[0,h+1],y:[0,Math.max(...P)*1.25],xl:"years",yl:"PV of cash flow",xfmt:m=>m.toFixed(0),yfmt:m=>m.toFixed(0)}).axes(),T.bars(P.map((m,b)=>({x:b+1,y:m,color:o.s[0]})),{w:Math.min(.7,.9)}),T.hline(0,{color:o.fg,dash:[],width:2});let E=T.ctx,w=T.px(p),A=T.py(0);E.save(),E.fillStyle=o.s[6],E.beginPath(),E.moveTo(w,A+2),E.lineTo(w-9,A+18),E.lineTo(w+9,A+18),E.closePath(),E.fill(),E.restore(),T.text(p,0,"D = "+e.fmt(p,2),{align:"center",baseline:"top",dy:20,color:o.s[6]})}}),s.register({id:"bsm",pillar:"der",year:1973,title:"Black-Scholes-Merton option pricing",who:"Fischer Black; Myron Scholes; Robert Merton",sub:"The price of a replicable claim",params:[{k:"K",label:"Strike K",min:60,max:140,step:1,v:100,d:0},{k:"sig",label:"Volatility \u03C3",min:.05,max:.8,step:.01,v:.25,fmt:r=>e.pct(r,0)},{k:"T",label:"Time to expiry T (years)",min:.02,max:2,step:.02,v:.5},{k:"r",label:"Rate r",min:0,max:.1,step:.005,v:.03,fmt:r=>e.pct(r,1)},{k:"S0",label:"Spot S\u2080 (for the tangent)",min:60,max:140,step:1,v:100,d:0},{k:"type",label:"Option",type:"select",options:[["call","Call"],["put","Put"]],v:"call"}],plots:[{id:"main",h:340,title:"Option value against the underlying",legend:[{c:"s1",t:"BSM value today"},{c:"s2",t:"Payoff at expiry"},{c:"s7",t:"Tangent at S\u2080: slope = \u0394"}]},{id:"greeks",h:240,title:"Delta and gamma against the underlying",legend:[{c:"s1",t:"\u0394 (left scale)"},{c:"s3",t:"\u0393 \xD7 100 (same scale)"}]}],statement:`<p>If the underlying follows geometric Brownian motion d<var>S</var> = <var>\u03BCS</var>d<var>t</var> + <var>\u03C3S</var>d<var>W</var> and trading is continuous and frictionless, a portfolio of the stock and a riskless bond can replicate any European claim. Absence of arbitrage forces the claim's value <var>V</var>(<var>S</var>, <var>t</var>) to satisfy</p>
 <div class="eq">\u2202<sub><var>t</var></sub><var>V</var> + \xBD<var>\u03C3</var>\xB2<var>S</var>\xB2\u2202<sub><var>SS</var></sub><var>V</var> + <var>rS</var>\u2202<sub><var>S</var></sub><var>V</var> \u2212 <var>rV</var> = 0</div>
 <p>in which the drift <var>\u03BC</var> does not appear. For a call with strike <var>K</var> and maturity <var>T</var>:</p>
 <div class="eq"><var>C</var> = <var>S</var> \u03A6(<var>d</var><sub>1</sub>) \u2212 <var>K e</var><sup>\u2212<var>rT</var></sup> \u03A6(<var>d</var><sub>2</sub>), <span class="op"></span> <var>d</var><sub>1,2</sub> = <span class="frac"><span>ln(<var>S</var>/<var>K</var>) + (<var>r</var> \xB1 \xBD<var>\u03C3</var>\xB2)<var>T</var></span><span><var>\u03C3</var>\u221A<var>T</var></span></span></div>
 <p>The replicating position in stock is \u0394 = \u2202<var>V</var>/\u2202<var>S</var> = \u03A6(<var>d</var><sub>1</sub>); its rate of change \u0393 measures how often the hedge must be adjusted.</p>`,insight:"<p>The value curve is a smoothed payoff: time and volatility round off the kink at the strike. Delta is the slope of this curve, so the tangent at <var>S</var>\u2080 is the replicating portfolio: hold \u0394 shares and borrow the intercept. Gamma is the curvature, concentrated near the strike and growing as expiry approaches, which is where replication is hardest. Drag <var>T</var> toward zero and the curve collapses onto the payoff while gamma spikes at the strike.</p>",refs:[{a:"Black, F. & Scholes, M.",y:1973,t:"The Pricing of Options and Corporate Liabilities",j:"Journal of Political Economy 81(3), 637\u2013654"},{a:"Merton, R. C.",y:1973,t:"Theory of Rational Option Pricing",j:"Bell Journal of Economics and Management Science 4(1), 141\u2013183"}],draw({p:r,plot:c,k:o}){let h=r.type==="call",d=v=>i(v,r.K,r.r,r.sig,r.T,h),f=v=>Math.max(h?v-r.K:r.K-v,0),u=c("main");u.begin({x:[50,150],y:[0,60],xl:"underlying price S",yl:"option value",xfmt:v=>v.toFixed(0),yfmt:v=>v.toFixed(0)}).axes(),u.fn(f,{from:50,to:150,color:o.s[1],width:1.5,dash:[5,4]}),u.fn(d,{from:50,to:150,color:o.s[0],width:2.5});let p=a(r.S0,r.K,r.r,r.sig,r.T,h),x=d(r.S0);if(u.line([[50,x+p*(50-r.S0)],[150,x+p*(150-r.S0)]],{color:o.s[6],width:1.5}),u.dot(r.S0,x,{color:o.s[6],r:6,label:"V = "+e.fmt(x)+"   \u0394 = "+e.fmt(p,3)+"   \u0393 = "+e.fmt(l(r.S0,r.K,r.r,r.sig,r.T),4)}),u.mouse){let v=u.mouse.x;u.tooltip(["S = "+e.fmt(v,1),"value "+e.fmt(d(v)),"payoff "+e.fmt(f(v)),"\u0394 "+e.fmt(a(v,r.K,r.r,r.sig,r.T,h),3)])}let y=c("greeks");y.begin({x:[50,150],y:[h?0:-1,h?1:0],xl:"S",yl:"",xfmt:v=>v.toFixed(0),yfmt:v=>v.toFixed(2)}).axes(),y.fn(v=>a(v,r.K,r.r,r.sig,r.T,h),{from:50,to:150,color:o.s[0],width:2.5}),y.fn(v=>(h?0:-1)+100*l(v,r.K,r.r,r.sig,r.T),{from:50,to:150,color:o.s[2],width:2}),y.vline(r.K,{color:o.faint}),y.text(r.K,h?.95:-.05,"K",{align:"center",color:o.muted})}}),s.register({id:"vasicek",pillar:"der",year:1977,title:"Equilibrium term structure: the Vasicek model",who:"Old\u0159ich Va\u0161\xED\u010Dek",sub:"A mean-reverting short rate and the yield curves it implies",params:[{k:"kappa",label:"Mean-reversion speed \u03BA",min:.05,max:2,step:.05,v:.4},{k:"theta",label:"Long-run mean \u03B8",min:.01,max:.1,step:.0025,v:.05,fmt:r=>e.pct(r)},{k:"sig",label:"Rate volatility \u03C3",min:.001,max:.03,step:.001,v:.01,fmt:r=>e.pct(r,1)},{k:"r0",label:"Current short rate r\u2080",min:0,max:.12,step:.0025,v:.02,fmt:r=>e.pct(r)}],animate:!0,reseed:!0,plots:[{id:"main",h:280,title:"Short-rate paths dr = \u03BA(\u03B8 \u2212 r)dt + \u03C3 dW",legend:[{c:"s1",t:"Simulated paths"},{c:"s2",t:"Expected path E[r_t]"},{c:"s7",t:"Long-run mean \u03B8"}]},{id:"yc",h:280,title:"Zero-coupon yield curve implied by r\u2080",legend:[{c:"s1",t:"y(\u03C4) = \u2212ln P(\u03C4)/\u03C4"}]}],statement:`<p>Va\u0161\xED\u010Dek modelled the instantaneous rate as an Ornstein-Uhlenbeck process,</p>
 <div class="eq">d<var>r<sub>t</sub></var> = <var>\u03BA</var>(<var>\u03B8</var> \u2212 <var>r<sub>t</sub></var>) d<var>t</var> + <var>\u03C3</var> d<var>W<sub>t</sub></var></div>
 <p>Under the risk-neutral measure (market price of risk absorbed into <var>\u03B8</var>) the price of a zero-coupon bond with time to maturity <var>\u03C4</var> is exponential-affine in the current rate:</p>
 <div class="eq"><var>P</var>(<var>\u03C4</var>) = <var>A</var>(<var>\u03C4</var>) <var>e</var><sup>\u2212<var>B</var>(<var>\u03C4</var>)<var>r</var></sup>, <span class="op"></span> <var>B</var> = <span class="frac"><span>1 \u2212 <var>e</var><sup>\u2212<var>\u03BA\u03C4</var></sup></span><span><var>\u03BA</var></span></span>, <span class="op"></span> ln <var>A</var> = (<var>\u03B8</var> \u2212 <span class="frac"><span><var>\u03C3</var>\xB2</span><span>2<var>\u03BA</var>\xB2</span></span>)(<var>B</var> \u2212 <var>\u03C4</var>) \u2212 <span class="frac"><span><var>\u03C3</var>\xB2<var>B</var>\xB2</span><span>4<var>\u03BA</var></span></span></div>
 <p>Yields <var>y</var>(<var>\u03C4</var>) = \u2212ln <var>P</var>/<var>\u03C4</var> are linear in <var>r</var>, so the whole curve moves with one factor. Cox, Ingersoll and Ross (1985) replaced <var>\u03C3</var> by <var>\u03C3</var>\u221A<var>r</var> to keep rates positive.</p>`,insight:"<p>The upper panel shows the pull toward <var>\u03B8</var>: the expected path decays exponentially at rate <var>\u03BA</var>, and the cloud of paths settles to a band of width <var>\u03C3</var>/\u221A(2<var>\u03BA</var>). The lower panel is the geometry of the term structure. When <var>r</var>\u2080 is below <var>\u03B8</var> the curve rises toward the long rate; above it the curve inverts. The long end is anchored at <var>\u03B8</var> \u2212 <var>\u03C3</var>\xB2/(2<var>\u03BA</var>\xB2), lower than <var>\u03B8</var>, because convexity of the exponential makes volatility itself worth something to bondholders.</p>",refs:[{a:"Vasicek, O.",y:1977,t:"An Equilibrium Characterization of the Term Structure",j:"Journal of Financial Economics 5(2), 177\u2013188"},{a:"Cox, J. C., Ingersoll, J. E. & Ross, S. A.",y:1985,t:"A Theory of the Term Structure of Interest Rates",j:"Econometrica 53(2), 385\u2013407"}],draw({p:r,plot:c,t:o,seed:h,k:d}){let x=e.rng(h),y=Array.from({length:8},()=>{let m=r.r0,b=[[0,m]];for(let g=1;g<=400;g++)m+=r.kappa*(r.theta-m)*.025+r.sig*Math.sqrt(.025)*e.gauss(x),b.push([g*.025,m]);return b}),v=Math.min(401,Math.floor(o*120)+2),R=c("main");R.begin({x:[0,10],y:[-.02,.14],xl:"years",yl:"short rate",xfmt:m=>m.toFixed(0),yfmt:m=>e.pct(m,0)}).axes(),R.hline(r.theta,{color:d.s[6],dash:[6,4],width:1.5}),y.forEach(m=>R.line(m.slice(0,v),{color:d.s[0],width:1.2,alpha:.7})),R.fn(m=>r.theta+(r.r0-r.theta)*Math.exp(-r.kappa*m),{from:0,to:10,color:d.s[1],width:2.5}),R.text(10-.1,r.theta,"\u03B8   stationary sd "+e.pct(r.sig/Math.sqrt(2*r.kappa),2),{align:"right",baseline:"bottom",dy:-4,color:d.s[6]});let T=m=>(1-Math.exp(-r.kappa*m))/r.kappa,P=m=>(r.theta-r.sig*r.sig/(2*r.kappa*r.kappa))*(T(m)-m)-r.sig*r.sig*T(m)**2/(4*r.kappa),E=m=>-(P(m)-T(m)*r.r0)/m,w=c("yc");w.begin({x:[0,30],y:[-.02,.14],xl:"maturity \u03C4 (years)",yl:"yield",xfmt:m=>m.toFixed(0),yfmt:m=>e.pct(m,0)}).axes();let A=r.theta-r.sig*r.sig/(2*r.kappa*r.kappa);if(w.hline(A,{color:d.s[6]}),w.text(29.5,A,"y(\u221E) = \u03B8 \u2212 \u03C3\xB2/2\u03BA\xB2 = "+e.pct(A),{align:"right",baseline:"bottom",dy:-4,color:d.s[6]}),w.fn(E,{from:.05,to:30,color:d.s[0],width:2.5}),w.dot(.05,r.r0,{color:d.s[0],r:5,label:"r\u2080"}),w.mouse){let m=Math.max(.05,w.mouse.x);w.tooltip(["\u03C4 = "+e.fmt(m,1)+"y","yield "+e.pct(E(m)),"price "+e.fmt(Math.exp(P(m)-T(m)*r.r0),4)])}}}),s.register({id:"crr",pillar:"der",year:1979,title:"Binomial trees and risk-neutral valuation",who:"John Cox, Stephen Ross & Mark Rubinstein; Harrison & Kreps",sub:"Pricing by backward induction under the martingale measure",params:[{k:"n",label:"Steps N",min:1,max:7,step:1,v:4,d:0},{k:"sig",label:"Volatility \u03C3",min:.1,max:.6,step:.01,v:.3,fmt:r=>e.pct(r,0)},{k:"r",label:"Rate r",min:0,max:.1,step:.005,v:.04,fmt:r=>e.pct(r,1)},{k:"K",label:"Strike K",min:70,max:130,step:1,v:100,d:0},{k:"T",label:"Expiry T (years)",min:.25,max:2,step:.25,v:1}],plots:[{id:"main",h:420,title:"Recombining tree: stock price above, call value below each node",legend:[{c:"s1",t:"Stock price"},{c:"s2",t:"Call value"}]},{id:"q",h:140,title:"The risk-neutral probability is a position on a lever"}],statement:`<p>Let the stock move up by <var>u</var> or down by <var>d</var> each period with <var>u</var> = <var>e</var><sup><var>\u03C3</var>\u221A\u0394<var>t</var></sup>, <var>d</var> = 1/<var>u</var>. A claim paying <var>V<sub>u</sub></var> or <var>V<sub>d</sub></var> is replicated by \u0394 shares and a bond, which fixes its price without reference to the real probability of an up move:</p>
 <div class="eq"><var>V</var> = <var>e</var><sup>\u2212<var>r</var>\u0394<var>t</var></sup> [ <var>q V<sub>u</sub></var> + (1 \u2212 <var>q</var>) <var>V<sub>d</sub></var> ], <span class="op"></span> <var>q</var> = <span class="frac"><span><var>e</var><sup><var>r</var>\u0394<var>t</var></sup> \u2212 <var>d</var></span><span><var>u</var> \u2212 <var>d</var></span></span></div>
 <p><var>q</var> is the unique probability under which the discounted stock is a martingale. Harrison and Kreps showed this is general: no arbitrage is equivalent to the existence of such an equivalent martingale measure, and completeness to its uniqueness. As <var>N</var> \u2192 \u221E the tree price converges to Black-Scholes-Merton.</p>`,insight:"<p>The tree is a lattice because <var>ud</var> = 1; prices recombine and the number of nodes grows linearly. Valuation runs right to left: terminal payoffs are known, and each earlier node is the discounted <var>q</var>-weighted average of its two successors. The lever below shows what <var>q</var> is: the forward price <var>e</var><sup><var>r</var>\u0394<var>t</var></sup> must be the <var>q</var>-weighted average of <var>u</var> and <var>d</var>, so <var>q</var> is where the fulcrum must sit for the lever to balance.</p>",refs:[{a:"Cox, J. C., Ross, S. A. & Rubinstein, M.",y:1979,t:"Option Pricing: A Simplified Approach",j:"Journal of Financial Economics 7(3), 229\u2013263"},{a:"Harrison, J. M. & Kreps, D. M.",y:1979,t:"Martingales and Arbitrage in Multiperiod Securities Markets",j:"Journal of Economic Theory 20(3), 381\u2013408"}],draw({p:r,plot:c,k:o}){let h=Math.round(r.n),d=r.T/h,f=Math.exp(r.sig*Math.sqrt(d)),u=1/f,p=Math.exp(r.r*d),x=(p-u)/(f-u),y=100,v=(M,S)=>y*Math.pow(f,S)*Math.pow(u,M-S),R=[];for(let M=h;M>=0;M--){R[M]=[];for(let S=0;S<=M;S++)R[M][S]=M===h?Math.max(v(M,S)-r.K,0):(x*R[M+1][S+1]+(1-x)*R[M+1][S])/p}let T=c("main");T.m={l:14,r:14,t:14,b:14},T.begin({x:[-.4,h+.9],y:[-h-1,h+1]});let P=T.ctx;P.strokeStyle=o.line,P.strokeRect(T.m.l,T.m.t,T.W-T.m.l-T.m.r,T.H-T.m.t-T.m.b);let E=(M,S)=>2*S-M;for(let M=0;M<h;M++)for(let S=0;S<=M;S++)T.line([[M,E(M,S)],[M+1,E(M+1,S+1)]],{color:o.line,width:1}),T.line([[M,E(M,S)],[M+1,E(M+1,S)]],{color:o.line,width:1});let w=h>=6;for(let M=0;M<=h;M++)for(let S=0;S<=M;S++)T.dot(M,E(M,S),{color:o.s[0],r:w?3:4,ring:!1}),T.text(M,E(M,S),e.fmt(v(M,S),w?0:1),{color:o.s[0],align:"center",baseline:"bottom",dy:-5,font:(w?"10px ":"11.5px ")+"IBM Plex Mono, monospace"}),T.text(M,E(M,S),e.fmt(R[M][S],w?1:2),{color:o.s[1],align:"center",baseline:"top",dy:5,font:(w?"10px ":"11.5px ")+"IBM Plex Mono, monospace"});let A=i(y,r.K,r.r,r.sig,r.T,!0);T.text(0,0,"u = "+e.fmt(f,4)+"  d = "+e.fmt(u,4)+"  q = "+e.fmt(x,4)+"   tree price "+e.fmt(R[0][0],3)+"   BSM "+e.fmt(A,3),{px:T.m.l+8,py:T.m.t+12,color:o.muted});let m=c("q");m.m={l:30,r:30,t:10,b:34},m.begin({x:[u-(f-u)*.15,f+(f-u)*.15],y:[0,1],xfmt:M=>M.toFixed(3)}).axes({yticks:[],nogrid:!0,nx:4}),m.line([[u,.45],[f,.45]],{color:o.fg,width:3}),m.dot(u,.45,{color:o.s[1],r:6,label:"d",dy:-10,align:"center",dx:0}),m.dot(f,.45,{color:o.s[0],r:6,label:"u",dy:-10,align:"center",dx:0});let b=m.ctx,g=m.px(p),_=m.py(.45);b.save(),b.fillStyle=o.s[6],b.beginPath(),b.moveTo(g,_+4),b.lineTo(g-9,_+20),b.lineTo(g+9,_+20),b.closePath(),b.fill(),b.restore(),m.text(p,.45,"e^{r\u0394t}   q = "+e.fmt(x,3)+" = (e^{r\u0394t} \u2212 d)/(u \u2212 d)",{align:"center",baseline:"top",dy:22,color:o.s[6]})}}),s.register({id:"hedge",pillar:"der",year:1998,title:"Delta hedging and the robustness of Black-Scholes",who:"El Karoui, Jeanblanc-Picqu\xE9 & Shreve",sub:"Replication error when realised volatility differs from the hedging volatility",params:[{k:"si",label:"Implied (hedging) volatility \u03C3_h",min:.1,max:.6,step:.01,v:.25,fmt:r=>e.pct(r,0)},{k:"sr",label:"Realised volatility \u03C3_r",min:.1,max:.6,step:.01,v:.35,fmt:r=>e.pct(r,0)},{k:"steps",label:"Rebalancing steps",min:10,max:500,step:10,v:120,d:0}],animate:!0,reseed:!0,plots:[{id:"main",h:260,title:"Stock path and the hedge ratio \u0394",legend:[{c:"s1",t:"Stock price"},{c:"s7",t:"Strike"}]},{id:"pnl",h:280,title:"Cumulative profit of a short call, delta-hedged at \u03C3_h",legend:[{c:"s2",t:"Realised hedging P&L"},{c:"s3",t:"Theory: \xBD\u222B\u0393 S\xB2(\u03C3_h\xB2 \u2212 \u03C3_r\xB2)dt"}]}],statement:`<p>Sell a call for its Black-Scholes value at volatility <var>\u03C3<sub>h</sub></var> and hedge it continuously with \u0394 computed at the same <var>\u03C3<sub>h</sub></var>, while the stock actually moves with volatility <var>\u03C3<sub>r</sub></var>. It\xF4's lemma applied to the pricing function <var>V</var>(<var>S</var>, <var>t</var>; <var>\u03C3<sub>h</sub></var>) gives the hedger's terminal profit exactly:</p>
 <div class="eq">P&amp;L<sub><var>T</var></sub> = \xBD \u222B<sub>0</sub><sup><var>T</var></sup> <var>e</var><sup><var>r</var>(<var>T</var>\u2212<var>t</var>)</sup> \u0393<sub><var>t</var></sub> <var>S<sub>t</sub></var>\xB2 (<var>\u03C3<sub>h</sub></var>\xB2 \u2212 <var>\u03C3<sub>r</sub></var>\xB2) d<var>t</var></div>
 <p>The sign of the profit depends only on the sign of <var>\u03C3<sub>h</sub></var> \u2212 <var>\u03C3<sub>r</sub></var>, but its size is path-dependent through \u0393: the option's gamma is largest when the stock is near the strike close to expiry. With discrete rebalancing an additional zero-mean error appears whose standard deviation falls like 1/\u221A<var>N</var>.</p>`,insight:"<p>The hedger is short gamma: each rebalancing buys after a rise and sells after a fall, losing a small amount proportional to the squared move. The premium collected compensates for moves of size <var>\u03C3<sub>h</sub></var>; if the market moves more than that, the hedger loses, and the loss accrues fastest when the path hugs the strike. The theory line integrates gamma along the realised path with the volatility gap, and the realised P&L fluctuates around it by the discretisation error. Set the two volatilities equal to see pure discretisation noise.</p>",refs:[{a:"El Karoui, N., Jeanblanc-Picqu\xE9, M. & Shreve, S. E.",y:1998,t:"Robustness of the Black and Scholes Formula",j:"Mathematical Finance 8(2), 93\u2013126"},{a:"Boyle, P. P. & Emanuel, D.",y:1980,t:"Discretely Adjusted Option Hedges",j:"Journal of Financial Economics 8(3), 259\u2013282"}],draw({p:r,plot:c,t:o,seed:h,k:d}){let y=Math.round(r.steps),v=.5/y,R=e.rng(h),T=[100];for(let D=1;D<=y;D++)T.push(T[D-1]*Math.exp(-.5*r.sr*r.sr*v+r.sr*Math.sqrt(v)*e.gauss(R)));let P=i(100,100,.02,r.si,.5,!0),E=a(100,100,.02,r.si,.5,!0);P-=E*100;let w=[[0,0]],A=[[0,0]],m=0;for(let D=1;D<=y;D++){let N=.5-D*v;P*=Math.exp(.02*v);let G=l(T[D-1],100,.02,r.si,.5-(D-1)*v);m+=.5*Math.exp(.02*N)*G*T[D-1]**2*(r.si*r.si-r.sr*r.sr)*v;let Q=N>0?a(T[D],100,.02,r.si,N,!0):T[D]>100?1:0,ie=P+E*T[D]-(N>0?i(T[D],100,.02,r.si,N,!0):Math.max(T[D]-100,0));w.push([D*v,ie]),A.push([D*v,m*Math.exp(-.02*N)]),P-=(Q-E)*T[D],E=Q}let b=Math.min(y+1,Math.floor(o*y/5)+2),g=c("main"),_=Math.min(...T)*.95,M=Math.max(...T)*1.05;g.begin({x:[0,.5],y:[_,M],xl:"years",yl:"S",xfmt:D=>D.toFixed(2),yfmt:D=>D.toFixed(0)}).axes(),g.hline(100,{color:d.s[6]}),g.line(T.slice(0,b).map((D,N)=>[N*v,D]),{color:d.s[0],width:2});let S=b-1,I=.5-S*v,C=I>1e-4?a(T[S],100,.02,r.si,I,!0):T[S]>100?1:0;g.dot(S*v,T[S],{color:d.s[0],r:5,label:"\u0394 = "+e.fmt(C,3)});let L=c("pnl"),k=w.concat(A).map(D=>D[1]),F=Math.min(-1,...k),V=Math.max(1,...k);L.begin({x:[0,.5],y:[F*1.15,V*1.15],xl:"years",yl:"P&L per option",xfmt:D=>D.toFixed(2),yfmt:D=>D.toFixed(1)}).axes(),L.hline(0,{color:d.faint,dash:[]}),L.line(A.slice(0,b),{color:d.s[2],width:2,dash:[5,4]}),L.line(w.slice(0,b),{color:d.s[1],width:2.2}),L.dot(w[S][0],w[S][1],{color:d.s[1],r:5,label:"P&L "+e.fmt(w[S][1])}),L.text(.01,V*1.05,(r.si>r.sr?"\u03C3_h > \u03C3_r: hedger gains":r.si<r.sr?"\u03C3_h < \u03C3_r: hedger loses":"\u03C3_h = \u03C3_r: pure discretisation error")+"   premium sold "+e.fmt(i(100,100,.02,r.si,.5,!0)),{color:d.muted})}}),s.register({id:"smile",pillar:"der",year:1994,title:"The volatility smile and the implied distribution",who:"Bruno Dupire; Emanuel Derman & Iraj Kani; Breeden & Litzenberger",sub:"What a strike-dependent implied volatility says about the market's density",params:[{k:"atm",label:"At-the-money volatility",min:.1,max:.5,step:.01,v:.22,fmt:r=>e.pct(r,0)},{k:"skew",label:"Skew \u03C1 (negative = put skew)",min:-.9,max:.9,step:.05,v:-.6},{k:"curv",label:"Curvature b",min:0,max:.6,step:.02,v:.25},{k:"T",label:"Maturity T (years)",min:.1,max:2,step:.1,v:.5}],plots:[{id:"main",h:280,title:"Implied volatility across strikes (SVI parameterisation)",legend:[{c:"s1",t:"\u03C3_imp(K)"},{c:"s2",t:"Flat Black-Scholes volatility"}]},{id:"dens",h:300,title:"Risk-neutral density recovered from call prices: f(K) = e^{rT} \u2202\xB2C/\u2202K\xB2",legend:[{c:"s1",t:"Implied by the smile"},{c:"s2",t:"Lognormal (flat volatility)"}]}],statement:`<p>Black-Scholes assumes one volatility for all strikes; markets quote a different implied volatility <var>\u03C3</var><sub>imp</sub>(<var>K</var>, <var>T</var>) for each. Breeden and Litzenberger showed that call prices across strikes reveal the entire risk-neutral density of the terminal price:</p>
 <div class="eq"><var>f</var>(<var>K</var>) = <var>e</var><sup><var>rT</var></sup> <span class="frac"><span>\u2202\xB2<var>C</var></span><span>\u2202<var>K</var>\xB2</span></span></div>
 <p>Dupire and Derman-Kani then built local-volatility models that reproduce any arbitrage-free smile exactly. A common arbitrage-aware parameterisation of total implied variance in log-moneyness <var>k</var> = ln(<var>K</var>/<var>F</var>) is Gatheral's SVI:</p>
 <div class="eq"><var>\u03C3</var>\xB2<var>T</var> = <var>a</var> + <var>b</var> [ <var>\u03C1</var>(<var>k</var> \u2212 <var>m</var>) + \u221A((<var>k</var> \u2212 <var>m</var>)\xB2 + <var>s</var>\xB2) ]</div>
 <p>A negative <var>\u03C1</var> raises out-of-the-money put volatilities: the market pays more for crash protection than the lognormal would.</p>`,insight:"<p>The smile is the market's correction to the lognormal. Read the lower chart: a downward-sloping smile pushes probability mass into the left tail and thins the right, while curvature fattens both tails and sharpens the peak. The density is computed here exactly as a trader would, by differencing Black-Scholes prices at neighbouring strikes with the smile's volatility at each strike. After October 1987 equity index smiles have never been flat.</p>",refs:[{a:"Breeden, D. T. & Litzenberger, R. H.",y:1978,t:"Prices of State-Contingent Claims Implicit in Option Prices",j:"Journal of Business 51(4), 621\u2013651"},{a:"Dupire, B.",y:1994,t:"Pricing with a Smile",j:"Risk 7(1), 18\u201320"},{a:"Derman, E. & Kani, I.",y:1994,t:"Riding on a Smile",j:"Risk 7(2), 32\u201339"},{a:"Gatheral, J.",y:2004,t:"A Parsimonious Arbitrage-Free Implied Volatility Parameterization",j:"Global Derivatives & Risk Management, Madrid"}],draw({p:r,plot:c,k:o}){let f=r.T,u=100*Math.exp(.02*f),p=.15,x=0,y=r.atm*r.atm*f-r.curv*p,v=M=>Math.max(1e-6,y+r.curv*(r.skew*(M-x)+Math.sqrt((M-x)**2+p*p))),R=M=>Math.sqrt(v(Math.log(M/u))/f),T=c("main");if(T.begin({x:[60,140],y:[0,.7],xl:"strike K",yl:"implied volatility",xfmt:M=>M.toFixed(0),yfmt:M=>e.pct(M,0)}).axes(),T.hline(r.atm,{color:o.s[1],dash:[5,4],width:1.5}),T.fn(R,{from:60,to:140,color:o.s[0],width:2.5}),T.vline(u,{color:o.faint}),T.text(u,.66,"forward",{align:"center",color:o.muted}),T.mouse){let M=T.mouse.x;T.tooltip(["K = "+e.fmt(M,1),"\u03C3_imp = "+e.pct(R(M))])}let P=c("dens"),E=.5,w=(M,S)=>Math.exp(.02*f)*(i(100,M+E,.02,S(M+E),f)-2*i(100,M,.02,S(M),f)+i(100,M-E,.02,S(M-E),f))/(E*E),A=()=>r.atm,m=e.range(40,180,281),b=m.map(M=>[M,Math.max(0,w(M,R))]),g=m.map(M=>[M,Math.max(0,w(M,A))]),_=Math.max(...b.map(M=>M[1]),...g.map(M=>M[1]))*1.15;P.begin({x:[40,180],y:[0,_],xl:"terminal price",yl:"density",xfmt:M=>M.toFixed(0),yfmt:M=>M.toFixed(3)}).axes(),P.area(b,{color:o.s[0],alpha:.12}),P.line(g,{color:o.s[1],width:1.8,dash:[5,4]}),P.line(b,{color:o.s[0],width:2.5}),P.vline(u,{color:o.faint})}})})();(function(){"use strict";let s=window.Atlas,e=s.math;s.register({id:"kyle",pillar:"mic",year:1985,title:"Informed trading and price impact",who:"Albert S. Kyle",sub:"A single insider, noise traders and a market maker who sets \u03BB",params:[{k:"sv",label:"Uncertainty about value \u03C3_v",min:.2,max:3,step:.1,v:1,d:1},{k:"su",label:"Noise trading \u03C3_u",min:.2,max:3,step:.1,v:1,d:1}],reseed:!0,plots:[{id:"main",h:340,title:"Pricing rule p = p\u2080 + \u03BB(x + u) and simulated auctions",legend:[{c:"s1",t:"Market maker's pricing rule, slope \u03BB"},{c:"s2",t:"Auctions (order flow, price)",dot:!0}]},{id:"lam",h:240,title:"Price impact \u03BB and insider profit as noise trading varies",legend:[{c:"s1",t:"\u03BB = \u03C3_v / 2\u03C3_u"},{c:"s3",t:"Expected insider profit = \u03C3_v \u03C3_u / 2"}]}],statement:`<p>An insider knows the liquidation value <var>v</var> ~ N(<var>p</var><sub>0</sub>, <var>\u03C3<sub>v</sub></var>\xB2) and submits order <var>x</var>; noise traders submit <var>u</var> ~ N(0, <var>\u03C3<sub>u</sub></var>\xB2). A competitive market maker sees only total flow <var>y</var> = <var>x</var> + <var>u</var> and sets <var>p</var> = <var>E</var>[<var>v</var> | <var>y</var>]. The unique linear equilibrium is</p>
 <div class="eq"><var>x</var> = <var>\u03B2</var>(<var>v</var> \u2212 <var>p</var><sub>0</sub>), <span class="op"></span> <var>p</var> = <var>p</var><sub>0</sub> + <var>\u03BB y</var>, <span class="op"></span> <var>\u03BB</var> = <span class="frac"><span><var>\u03C3<sub>v</sub></var></span><span>2<var>\u03C3<sub>u</sub></var></span></span>, <span class="op"></span> <var>\u03B2</var> = <span class="frac"><span><var>\u03C3<sub>u</sub></var></span><span><var>\u03C3<sub>v</sub></var></span></span></div>
 <p>The insider trades to the point where the price impact of a larger order offsets the extra profit; the market maker's slope <var>\u03BB</var> is the inverse of market depth. Half of the insider's information is impounded into the price in a single auction, and the insider's expected profit, <var>\u03C3<sub>v</sub>\u03C3<sub>u</sub></var>/2, is paid entirely by the noise traders.</p>`,insight:"<p>Liquidity is a slope. The steeper the pricing rule, the more each unit of order flow moves the price and the more cautiously the insider trades. Noise traders provide camouflage: more <var>\u03C3<sub>u</sub></var> flattens the line, deepens the market, and paradoxically raises the insider's profit because the insider can trade more aggressively without being detected. The scatter shows realised auctions: prices fall on the line by construction, while the insider's order is hidden inside each point's horizontal position.</p>",refs:[{a:"Kyle, A. S.",y:1985,t:"Continuous Auctions and Insider Trading",j:"Econometrica 53(6), 1315\u20131335"},{a:"Back, K.",y:1992,t:"Insider Trading in Continuous Time",j:"Review of Financial Studies 5(3), 387\u2013409"}],draw({p:t,plot:n,seed:i,k:a}){let l=t.sv/(2*t.su),r=t.su/t.sv,c=n("main");c.begin({x:[-6,6],y:[-4,4],xl:"order flow y = x + u",yl:"price \u2212 p\u2080",xfmt:d=>d.toFixed(0),yfmt:d=>d.toFixed(1)}).axes(),c.hline(0,{color:a.line,dash:[]}),c.vline(0,{color:a.line,dash:[]});let o=e.rng(i);for(let d=0;d<120;d++){let f=t.sv*e.gauss(o),u=t.su*e.gauss(o),p=r*f,x=p+u;c.dot(x,l*x,{color:a.s[1],r:3,alpha:.6,ring:!1})}c.line([[-6,-6*l],[6,6*l]],{color:a.s[0],width:2.5}),c.text(-5.8,3.6,"\u03BB = "+e.fmt(l,3)+"   \u03B2 = "+e.fmt(r,3)+"   depth 1/\u03BB = "+e.fmt(1/l,2),{color:a.muted});let h=n("lam");h.begin({x:[.2,3],y:[0,Math.max(2.5,t.sv/.4)],xl:"noise trading \u03C3_u",yl:"",xfmt:d=>d.toFixed(1),yfmt:d=>d.toFixed(1)}).axes(),h.fn(d=>t.sv/(2*d),{from:.2,to:3,color:a.s[0],width:2.5}),h.fn(d=>t.sv*d/2,{from:.2,to:3,color:a.s[2],width:2.5}),h.dot(t.su,l,{color:a.s[0],r:5,label:"\u03BB"}),h.dot(t.su,t.sv*t.su/2,{color:a.s[2],r:5,label:"profit "+e.fmt(t.sv*t.su/2,2),dy:14,baseline:"top"})}}),s.register({id:"gm",pillar:"mic",year:1985,title:"Bid-ask spreads from adverse selection",who:"Lawrence Glosten & Paul Milgrom",sub:"Quotes as conditional expectations, updated trade by trade",params:[{k:"mu",label:"Fraction of informed traders \u03BC",min:0,max:.9,step:.02,v:.3},{k:"d0",label:"Prior probability of high value \u03B4\u2080",min:.05,max:.95,step:.05,v:.5},{k:"speed",label:"Trades per second (animation)",min:1,max:20,step:1,v:6,d:0}],animate:!0,reseed:!0,plots:[{id:"main",h:260,title:"Spread against the share of informed traders (prior \u03B4\u2080)",legend:[{c:"s1",t:"Ask = E[V | buy]"},{c:"s2",t:"Bid = E[V | sell]"}]},{id:"seq",h:300,title:"A sequence of trades: quotes converge on the true value",sub:"V_H = 100, V_L = 0; true value drawn at random",legend:[{c:"s1",t:"Ask"},{c:"s2",t:"Bid"},{c:"s7",t:"True value"}]}],statement:`<p>The asset is worth <var>V<sub>H</sub></var> with probability <var>\u03B4</var> or <var>V<sub>L</sub></var> otherwise. A fraction <var>\u03BC</var> of arriving traders know the value and trade in its direction; the rest buy or sell at random. A competitive dealer who earns zero expected profit on each trade must quote</p>
 <div class="eq">Ask = <var>E</var>[<var>V</var> | buy], <span class="op"></span> Bid = <var>E</var>[<var>V</var> | sell]</div>
 <p>By Bayes' rule, with <var>P</var>(buy | <var>H</var>) = <var>\u03BC</var> + (1 \u2212 <var>\u03BC</var>)/2 and <var>P</var>(buy | <var>L</var>) = (1 \u2212 <var>\u03BC</var>)/2,</p>
 <div class="eq"><var>P</var>(<var>H</var> | buy) = <span class="frac"><span><var>\u03B4</var> (1 + <var>\u03BC</var>)</span><span><var>\u03B4</var>(1 + <var>\u03BC</var>) + (1 \u2212 <var>\u03B4</var>)(1 \u2212 <var>\u03BC</var>)</span></span></div>
 <p>The spread exists even with a risk-neutral dealer and no order-processing cost: it is the price of trading against someone who may know more. After each trade the dealer updates <var>\u03B4</var> and the quotes converge to the true value.</p>`,insight:"<p>The spread is widest when the dealer is most uncertain (<var>\u03B4</var> near one half) and grows linearly in the informed share. The lower panel runs the market: each buy nudges both quotes up, each sell down, and informed trades accumulate in one direction until the quotes pin the truth. Uninformed traders pay the spread; informed traders earn it until the information is in the price. Price discovery is Bayesian learning from order flow.</p>",refs:[{a:"Glosten, L. R. & Milgrom, P. R.",y:1985,t:"Bid, Ask and Transaction Prices in a Specialist Market with Heterogeneously Informed Traders",j:"Journal of Financial Economics 14(1), 71\u2013100"},{a:"Easley, D. & O'Hara, M.",y:1987,t:"Price, Trade Size, and Information in Securities Markets",j:"Journal of Financial Economics 19(1), 69\u201390"}],draw({p:t,plot:n,t:i,seed:a,k:l}){let o=w=>w+(1-w)/2,h=w=>(1-w)/2,d=(w,A)=>{let m=w*o(A),b=(1-w)*h(A);return(m*100+b*0)/(m+b)},f=(w,A)=>{let m=w*h(A),b=(1-w)*o(A);return(m*100+b*0)/(m+b)},u=n("main");u.begin({x:[0,.9],y:[0,100],xl:"informed fraction \u03BC",yl:"quote",xfmt:w=>w.toFixed(1),yfmt:w=>w.toFixed(0)}).axes(),u.fn(w=>d(t.d0,w),{from:0,to:.9,color:l.s[0],width:2.5}),u.fn(w=>f(t.d0,w),{from:0,to:.9,color:l.s[1],width:2.5}),u.vline(t.mu,{color:l.faint}),u.text(t.mu,d(t.d0,t.mu),"spread "+e.fmt(d(t.d0,t.mu)-f(t.d0,t.mu),1),{dx:8,baseline:"bottom",dy:-4});let p=e.rng(a),x=p()<t.d0,y=80,v=t.d0,R=[{d:v,a:d(v,t.mu),b:f(v,t.mu)}];for(let w=1;w<=y;w++){let m=p()<t.mu?x:p()<.5,b=m?o(t.mu):h(t.mu),g=m?h(t.mu):o(t.mu);v=v*b/(v*b+(1-v)*g),R.push({d:v,a:d(v,t.mu),b:f(v,t.mu),buy:m})}let T=Math.min(y+1,Math.floor(i*t.speed)+1),P=n("seq");P.begin({x:[0,y],y:[-5,105],xl:"trade number",yl:"price",xfmt:w=>w.toFixed(0),yfmt:w=>w.toFixed(0)}).axes(),P.hline(x?100:0,{color:l.s[6],dash:[6,4],width:1.5}),P.line(R.slice(0,T).map((w,A)=>[A,w.a]),{color:l.s[0],width:2}),P.line(R.slice(0,T).map((w,A)=>[A,w.b]),{color:l.s[1],width:2}),R.slice(1,T).forEach((w,A)=>P.dot(A+1,w.buy?w.a:w.b,{color:w.buy?l.s[0]:l.s[1],r:2.5,ring:!1}));let E=R[T-1];P.text(1,100,"\u03B4 after "+(T-1)+" trades: "+e.fmt(E.d,3)+"   spread "+e.fmt(E.a-E.b,1),{color:l.muted})}}),s.register({id:"ac",pillar:"mic",year:2e3,title:"Optimal execution of portfolio transactions",who:"Robert Almgren & Neil Chriss",sub:"Trading off market impact against timing risk",params:[{k:"loglam",label:"Risk aversion \u03BB (log\u2081\u2080)",min:-8.5,max:-4.5,step:.1,v:-6.6,fmt:t=>"1e"+t.toFixed(1)},{k:"eta",label:"Temporary impact \u03B7 (\xD710\u207B\u2076)",min:.5,max:8,step:.25,v:2.5},{k:"sigma",label:"Daily volatility \u03C3 ($/share)",min:.2,max:3,step:.05,v:.95},{k:"N",label:"Trading periods N (over T = 5 days)",min:2,max:40,step:1,v:10,d:0}],plots:[{id:"main",h:300,title:"Holdings trajectory x(t) for X = 10\u2076 shares",legend:[{c:"s2",t:"Naive linear (\u03BB = 0)"},{c:"s1",t:"Optimal for chosen \u03BB"},{c:"s3",t:"Very risk-averse (\u03BB large)"}]},{id:"front",h:300,title:"Efficient frontier of execution: expected cost against variance",legend:[{c:"s1",t:"Frontier traced by \u03BB"},{c:"s7",t:"Chosen strategy",dot:!0}]}],statement:`<p>Sell <var>X</var> shares over <var>N</var> periods of length <var>\u03C4</var>, holding <var>x<sub>k</sub></var> after period <var>k</var>. Price follows an arithmetic random walk with volatility <var>\u03C3</var>, plus permanent impact <var>\u03B3</var> per share and temporary impact <var>\u03B7</var> per share per unit of trading rate. The implementation shortfall has mean and variance</p>
 <div class="eq"><var>E</var>[<var>C</var>] = \xBD<var>\u03B3X</var>\xB2 + <var>\u03B5</var>\u03A3|<var>n<sub>k</sub></var>| + <span class="frac"><span><var>\u03B7\u0303</var></span><span><var>\u03C4</var></span></span> \u03A3 <var>n<sub>k</sub></var>\xB2, <span class="op"></span> Var[<var>C</var>] = <var>\u03C3</var>\xB2<var>\u03C4</var> \u03A3 <var>x<sub>k</sub></var>\xB2</div>
 <p>Minimising <var>E</var>[<var>C</var>] + <var>\u03BB</var> Var[<var>C</var>] gives the hyperbolic-sine trajectory</p>
 <div class="eq"><var>x<sub>k</sub></var> = <var>X</var> <span class="frac"><span>sinh(<var>\u03BA</var>(<var>T</var> \u2212 <var>t<sub>k</sub></var>))</span><span>sinh(<var>\u03BAT</var>)</span></span>, <span class="op"></span> <var>\u03BA</var>\xB2 \u2248 <span class="frac"><span><var>\u03BB\u03C3</var>\xB2</span><span><var>\u03B7</var></span></span></div>
 <p>A risk-neutral trader (<var>\u03BB</var> = 0) sells linearly to minimise impact; a risk-averse trader front-loads to shorten exposure to price moves.</p>`,insight:"<p>Execution has its own efficient frontier, in direct analogy with Markowitz. Slow trading sits at the low-cost, high-variance end; immediate liquidation at the opposite corner. The trajectory's curvature <var>\u03BA</var> is the single number that encodes the trader's urgency. This paper defined the cost model that execution algorithms (VWAP, implementation-shortfall schedules) are now benchmarked against.</p>",refs:[{a:"Almgren, R. & Chriss, N.",y:2e3,t:"Optimal Execution of Portfolio Transactions",j:"Journal of Risk 3(2), 5\u201339"},{a:"Bertsimas, D. & Lo, A. W.",y:1998,t:"Optimal Control of Execution Costs",j:"Journal of Financial Markets 1(1), 1\u201350"},{a:"Perold, A. F.",y:1988,t:"The Implementation Shortfall: Paper versus Reality",j:"Journal of Portfolio Management 14(3), 4\u20139"}],draw({p:t,plot:n,k:i}){let r=Math.round(t.N),c=5/r,o=t.eta*1e-6,h=25e-8,d=.0625,f=t.sigma,u=o-.5*h*c,p=_=>{if(_<=0)return Array.from({length:r+1},(I,C)=>1e6*(1-C/r));let M=_*f*f/u,S=Math.acosh(M*c*c/2+1)/c;return Array.from({length:r+1},(I,C)=>1e6*Math.sinh(S*(5-C*c))/Math.sinh(S*5))},x=_=>{let M=.5*h*1e6*1e6,S=0;for(let I=1;I<=r;I++){let C=_[I-1]-_[I];M+=d*Math.abs(C)+u/c*C*C,S+=f*f*c*_[I]*_[I]}return{E:M,V:S}},y=Math.pow(10,t.loglam),v=[p(0),p(y),p(3e-5)],R=[i.s[1],i.s[0],i.s[2]],T=n("main");T.begin({x:[0,5],y:[0,1.05],xl:"days",yl:"fraction of X still held",xfmt:_=>_.toFixed(0),yfmt:_=>_.toFixed(2)}).axes(),v.forEach((_,M)=>T.line(_.map((S,I)=>[I*c,S/1e6]),{color:R[M],width:M===1?2.8:1.6,dash:M===1?[]:[5,4]}));let P=x(v[1]);T.text(5*.98,.95,"E[cost] $"+e.fmt(P.E/1e3,0)+"k   sd $"+e.fmt(Math.sqrt(P.V)/1e3,0)+"k",{align:"right",color:i.muted});let E=n("front"),w=e.range(-9,-4,80).map(_=>{let M=x(p(Math.pow(10,_)));return[M.V/1e12,M.E/1e6]}),A=x(p(0));w.unshift([A.V/1e12,A.E/1e6]);let m=Math.max(...w.map(_=>_[0]))*1.05,b=Math.max(...w.map(_=>_[1]))*1.1,g=Math.min(...w.map(_=>_[1]))*.9;E.begin({x:[0,m],y:[g,b],xl:"variance of cost ($\xB2, \xD710\xB9\xB2)",yl:"expected cost ($ millions)",xfmt:_=>_.toFixed(1),yfmt:_=>_.toFixed(2)}).axes(),E.line(w,{color:i.s[0],width:2.5}),E.dot(P.V/1e12,P.E/1e6,{color:i.s[6],r:6,label:"\u03BB = 1e"+t.loglam.toFixed(1)}),E.dot(A.V/1e12,A.E/1e6,{color:i.s[1],r:5,label:"linear",dy:14,baseline:"top"})}}),s.register({id:"as",pillar:"mic",year:2008,title:"Inventory-based market making",who:"Marco Avellaneda & Sasha Stoikov",sub:"Reservation price and optimal spread for a dealer with inventory risk",params:[{k:"gamma",label:"Risk aversion \u03B3",min:.01,max:1,step:.01,v:.1},{k:"kk",label:"Order-arrival decay k",min:.5,max:5,step:.1,v:1.5,d:1},{k:"sig",label:"Mid-price volatility \u03C3",min:.5,max:4,step:.1,v:2,d:1},{k:"Aint",label:"Arrival intensity A",min:20,max:300,step:10,v:140,d:0}],animate:!0,reseed:!0,plots:[{id:"main",h:220,title:"Quotes as a function of inventory q (mid = 100, \u03C4 = T \u2212 t = 1)",legend:[{c:"s1",t:"Ask"},{c:"s2",t:"Bid"},{c:"s7",t:"Reservation price r(q)"}]},{id:"sim",h:260,title:"Simulated session: mid price with the dealer's quotes",legend:[{c:"fg",t:"Mid"},{c:"s1",t:"Ask"},{c:"s2",t:"Bid"}]},{id:"inv",h:160,title:"Dealer inventory and cumulative profit"}],statement:`<p>A dealer quotes bid and ask around a mid price <var>s</var> that follows a Brownian motion with volatility <var>\u03C3</var>. Orders arrive at a quote <var>\u03B4</var> away from mid at rate <var>\u03BB</var>(<var>\u03B4</var>) = <var>A e</var><sup>\u2212<var>k\u03B4</var></sup>. With exponential utility over terminal wealth, the dealer's indifference (reservation) price and optimal total spread are</p>
 <div class="eq"><var>r</var>(<var>s</var>, <var>q</var>, <var>t</var>) = <var>s</var> \u2212 <var>q \u03B3 \u03C3</var>\xB2 (<var>T</var> \u2212 <var>t</var>)</div>
 <div class="eq"><var>\u03B4<sup>a</sup></var> + <var>\u03B4<sup>b</sup></var> = <var>\u03B3\u03C3</var>\xB2(<var>T</var> \u2212 <var>t</var>) + <span class="frac"><span>2</span><span><var>\u03B3</var></span></span> ln ( 1 + <span class="frac"><span><var>\u03B3</var></span><span><var>k</var></span></span> )</div>
 <p>Quotes are centred on the reservation price, not the mid: a long dealer (<var>q</var> &gt; 0) shades both quotes down to attract buyers and shed inventory. The spread widens with volatility, risk aversion and remaining time, and narrows when orders are plentiful (small <var>k</var>).</p>`,insight:"<p>The upper chart is the dealer's policy: two parallel lines sloping down in inventory, with a constant gap. Inventory acts like a thermostat, skewing quotes until trades bring <var>q</var> back toward zero. The simulation shows the policy at work: the dealer earns the spread on round trips and is exposed to mid-price moves in proportion to the inventory held. This model is the template for most quantitative market-making systems, which add order-book signals and inventory limits on top of it.</p>",refs:[{a:"Avellaneda, M. & Stoikov, S.",y:2008,t:"High-Frequency Trading in a Limit Order Book",j:"Quantitative Finance 8(3), 217\u2013224"},{a:"Ho, T. & Stoll, H. R.",y:1981,t:"Optimal Dealer Pricing under Transactions and Return Uncertainty",j:"Journal of Financial Economics 9(1), 47\u201373"},{a:"Gu\xE9ant, O., Lehalle, C.-A. & Fernandez-Tapia, J.",y:2013,t:"Dealing with the Inventory Risk: A Solution to the Market Making Problem",j:"Mathematics and Financial Economics 7(4), 477\u2013507"}],draw({p:t,plot:n,t:i,seed:a,k:l}){let r=t.gamma,c=t.kk,o=t.sig,h=F=>r*o*o*F+2/r*Math.log(1+r/c),d=(F,V,D)=>F-V*r*o*o*D,f=n("main");f.begin({x:[-10,10],y:[100-10*r*o*o-h(1),100+10*r*o*o+h(1)],xl:"inventory q",yl:"price",xfmt:F=>F.toFixed(0),yfmt:F=>F.toFixed(1)}).axes(),f.hline(100,{color:l.line,dash:[]}),f.fn(F=>d(100,F,1),{from:-10,to:10,color:l.s[6],width:1.5,dash:[4,4]}),f.fn(F=>d(100,F,1)+h(1)/2,{from:-10,to:10,color:l.s[0],width:2.5}),f.fn(F=>d(100,F,1)-h(1)/2,{from:-10,to:10,color:l.s[1],width:2.5}),f.text(-9.8,f.y1-(f.y1-f.y0)*.08,"spread = "+e.fmt(h(1),3),{color:l.muted});let u=1,p=600,x=u/p,y=e.rng(a),v=100,R=0,T=0,P=[[0,v]],E=[],w=[],A=[[0,0]],m=[[0,0]];for(let F=1;F<=p;F++){let V=u-(F-1)*x,D=d(v,R,V),N=h(V),G=D+N/2,Q=D-N/2;E.push([(F-1)*x,G]),w.push([(F-1)*x,Q]);let ie=Math.max(G-v,0),me=Math.max(v-Q,0);y()<t.Aint*Math.exp(-c*ie)*x&&(R-=1,T+=G),y()<t.Aint*Math.exp(-c*me)*x&&(R+=1,T-=Q),v+=o*Math.sqrt(x)*e.gauss(y),P.push([F*x,v]),A.push([F*x,R]),m.push([F*x,T+R*v])}let b=Math.min(p+1,Math.floor(i*150)+2),g=n("sim"),_=P.slice(0,b).map(F=>F[1]),M=Math.min(..._)-3,S=Math.max(..._)+3;g.begin({x:[0,u],y:[M,S],xl:"time",yl:"price",xfmt:F=>F.toFixed(1),yfmt:F=>F.toFixed(0)}).axes(),g.line(E.slice(0,b-1),{color:l.s[0],width:1}),g.line(w.slice(0,b-1),{color:l.s[1],width:1}),g.line(P.slice(0,b),{color:l.fg,width:1.5});let I=n("inv"),C=A.map(F=>F[1]),L=Math.max(5,...C.map(Math.abs));I.begin({x:[0,u],y:[-L,L],xl:"time",yl:"inventory q",xfmt:F=>F.toFixed(1),yfmt:F=>F.toFixed(0)}).axes(),I.hline(0,{color:l.line,dash:[]}),I.area(A.slice(0,b),{color:l.s[6],alpha:.2}),I.line(A.slice(0,b),{color:l.s[6],width:1.5});let k=m[b-1];I.text(u*.98,L*.8,"mark-to-market P&L: "+e.fmt(k[1],1)+"   trades so far: "+A.slice(1,b).reduce((F,V,D)=>F+Math.abs(V[1]-A[D][1]),0),{align:"right",color:l.muted})}})})();(function(){"use strict";let s=window.Atlas,e=s.math;function t(a){let r=[.9999999999998099,676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-.13857109526572012,9984369578019572e-21,15056327351493116e-23];if(a<.5)return Math.log(Math.PI/Math.sin(Math.PI*a))-t(1-a);a-=1;let c=r[0],o=a+7+.5;for(let h=1;h<9;h++)c+=r[h]/(a+h);return .5*Math.log(2*Math.PI)+(a+.5)*Math.log(o)-o+Math.log(c)}function n(a,l){return Math.exp(t((l+1)/2)-t(l/2))/Math.sqrt(l*Math.PI)*Math.pow(1+a*a/l,-(l+1)/2)}function i(a,l){let r=h=>{let f=(0-h)/400,u=0;for(let p=0;p<=400;p++){let x=h+p*f;u+=n(x,l)*(p===0||p===400?1:p%2?4:2)}return .5-u*f/3},c=-60,o=0;for(let h=0;h<60;h++){let d=(c+o)/2;r(d)<a?c=d:o=d}return(c+o)/2}s.register({id:"bl",pillar:"algo",year:1992,title:"Black-Litterman: Bayesian blending of equilibrium and views",who:"Fischer Black & Robert Litterman",sub:"Market-implied returns as the prior, investor views as data",params:[{k:"Q",label:"View: asset 1 outperforms asset 2 by Q",min:-.06,max:.08,step:.005,v:.03,fmt:a=>e.pct(a)},{k:"conf",label:"Confidence in the view",min:.05,max:.95,step:.05,v:.5},{k:"tau",label:"Prior uncertainty \u03C4",min:.01,max:.2,step:.01,v:.05},{k:"dlt",label:"Risk aversion \u03B4",min:1,max:5,step:.25,v:2.5}],plots:[{id:"main",h:280,title:"Expected returns: equilibrium prior against posterior",legend:[{c:"s1",t:"Prior \u03C0 = \u03B4\u03A3w_mkt"},{c:"s2",t:"Posterior E[r]"}]},{id:"w",h:240,title:"Unconstrained optimal weights w* = (\u03B4\u03A3)\u207B\xB9E[r]",legend:[{c:"s1",t:"Market weights"},{c:"s2",t:"Posterior weights"}]}],statement:`<p>Mean-variance optimisation with sample means produces extreme, unstable portfolios. Black and Litterman start from the returns implied by market-capitalisation weights in a CAPM equilibrium,</p>
 <div class="eq"><var>\u03C0</var> = <var>\u03B4 \u03A3 w</var><sub>mkt</sub></div>
 <p>and treat them as a prior with covariance <var>\u03C4\u03A3</var>. Investor views are stated as <var>P \u03BC</var> = <var>Q</var> + <var>\u03B5</var>, <var>\u03B5</var> ~ N(0, <var>\u03A9</var>). The posterior mean is the precision-weighted average</p>
 <div class="eq"><var>E</var>[<var>\u03BC</var>] = [ (<var>\u03C4\u03A3</var>)<sup>\u22121</sup> + <var>P</var>\u2032<var>\u03A9</var><sup>\u22121</sup><var>P</var> ]<sup>\u22121</sup> [ (<var>\u03C4\u03A3</var>)<sup>\u22121</sup><var>\u03C0</var> + <var>P</var>\u2032<var>\u03A9</var><sup>\u22121</sup><var>Q</var> ]</div>
 <p>With no views the optimiser returns the market portfolio; each view tilts the portfolio only along the assets it mentions, by an amount scaled by its confidence.</p>`,insight:"<p>The geometry is a weighted average in return space. The prior anchors expected returns at the market's implied values; a view pulls the two assets it names apart along the direction <var>P</var>, and the posterior lands between the prior and the view in proportion to their precisions. Because the covariance matrix is used consistently, correlated assets move together and the weights change smoothly instead of flipping to corner solutions. Slide confidence to zero and the posterior returns to the prior.</p>",refs:[{a:"Black, F. & Litterman, R.",y:1992,t:"Global Portfolio Optimization",j:"Financial Analysts Journal 48(5), 28\u201343"},{a:"He, G. & Litterman, R.",y:1999,t:"The Intuition Behind Black-Litterman Model Portfolios",j:"Goldman Sachs Investment Management Research"},{a:"Idzorek, T.",y:2005,t:"A Step-by-Step Guide to the Black-Litterman Model",j:"Zephyr Associates working paper"}],draw({p:a,plot:l,k:r}){let c=[.15,.2,.1],o=[[1,.5,.2],[.5,1,.1],[.2,.1,1]],h=e.cov(c,o),d=[.5,.3,.2],f=e.mv(h,d).map(C=>C*a.dlt),u=[[1,-1,0]],p=h.map(C=>C.map(L=>L*a.tau)),x=e.mm(e.mm(u,p),e.T(u))[0][0],y=(1/a.conf-1)*x,v=e.inv(p),R=e.mm(e.T(u),u).map(C=>C.map(L=>L/y)),T=v.map((C,L)=>C.map((k,F)=>k+R[L][F])),P=e.inv(T),E=e.mv(v,f).map((C,L)=>C+u[0][L]*a.Q/y),w=e.mv(P,E),A=e.inv(h),m=e.mv(A,w).map(C=>C/a.dlt),b=l("main"),g=Math.max(...f,...w)*1.3,_=Math.min(0,...w)-.01;b.begin({x:[.4,3.6],y:[_,g],yfmt:C=>e.pct(C,1),xfmt:C=>["","Asset 1","Asset 2","Asset 3"][C]||""}).axes({xticks:[1,2,3]}),b.hline(0,{color:r.fg,dash:[],width:1}),b.bars(f.map((C,L)=>({x:L+1-.17,y:C,color:r.s[0]})),{w:.3}),b.bars(w.map((C,L)=>({x:L+1+.17,y:C,color:r.s[1]})),{w:.3}),f.forEach((C,L)=>b.text(L+1-.17,C,e.pct(C,1),{align:"center",baseline:"bottom",dy:-3,font:"11px IBM Plex Mono, monospace"})),w.forEach((C,L)=>b.text(L+1+.17,C,e.pct(C,1),{align:"center",baseline:"bottom",dy:-3,font:"11px IBM Plex Mono, monospace"})),b.text(.5,g*.95,"view spread implied by prior: "+e.pct(f[0]-f[1],1)+"   view Q: "+e.pct(a.Q,1)+"   posterior: "+e.pct(w[0]-w[1],1),{color:r.muted});let M=l("w"),S=Math.min(0,...m)-.1,I=Math.max(1,...m)+.1;M.begin({x:[.4,3.6],y:[S,I],yfmt:C=>C.toFixed(1),xfmt:C=>["","Asset 1","Asset 2","Asset 3"][C]||""}).axes({xticks:[1,2,3]}),M.hline(0,{color:r.fg,dash:[],width:1}),M.bars(d.map((C,L)=>({x:L+1-.17,y:C,color:r.s[0]})),{w:.3}),M.bars(m.map((C,L)=>({x:L+1+.17,y:C,color:r.s[1]})),{w:.3}),m.forEach((C,L)=>M.text(L+1+.17,C,e.fmt(C),{align:"center",baseline:C>=0?"bottom":"top",dy:C>=0?-3:3,font:"11px IBM Plex Mono, monospace"}))}}),s.register({id:"var",pillar:"algo",year:1999,title:"Value at risk, expected shortfall and coherent risk measures",who:"J.P. Morgan RiskMetrics; Artzner, Delbaen, Eber & Heath",sub:"Tail quantiles under thin and fat tails",params:[{k:"alpha",label:"Tail probability \u03B1",min:.001,max:.1,step:.001,v:.01,d:3},{k:"nu",label:"Student-t degrees of freedom \u03BD",min:2.5,max:30,step:.5,v:4,d:1},{k:"sig",label:"Daily volatility \u03C3",min:.005,max:.04,step:.001,v:.015,fmt:a=>e.pct(a,1)}],plots:[{id:"main",h:320,title:"Return density with VaR and ES (loss tail shaded)",legend:[{c:"s1",t:"Normal"},{c:"s2",t:"Student-t scaled to the same \u03C3"}]},{id:"curve",h:260,title:"VaR and ES against the tail probability",legend:[{c:"s1",t:"Normal VaR / ES"},{c:"s2",t:"Student-t VaR / ES"}]}],statement:`<p>Value at risk at level <var>\u03B1</var> is the loss quantile: the loss exceeded with probability <var>\u03B1</var> over the horizon,</p>
 <div class="eq">VaR<sub><var>\u03B1</var></sub> = \u2212<var>F</var><sup>\u22121</sup>(<var>\u03B1</var>)</div>
 <p>Artzner and co-authors showed VaR is not coherent: it can fail subadditivity, so diversification can appear to increase risk. Expected shortfall, the mean loss conditional on exceeding VaR, is coherent:</p>
 <div class="eq">ES<sub><var>\u03B1</var></sub> = <var>E</var>[ \u2212<var>R</var> | \u2212<var>R</var> \u2265 VaR<sub><var>\u03B1</var></sub> ] = <span class="frac"><span>1</span><span><var>\u03B1</var></span></span> \u222B<sub>0</sub><sup><var>\u03B1</var></sup> VaR<sub><var>u</var></sub> d<var>u</var></div>
 <p>For a normal return, VaR = <var>\u03C3</var>\u03A6<sup>\u22121</sup>(1\u2212<var>\u03B1</var>) and ES = <var>\u03C3\u03C6</var>(\u03A6<sup>\u22121</sup>(<var>\u03B1</var>))/<var>\u03B1</var>. For a Student-<var>t</var> with <var>\u03BD</var> degrees of freedom the tails decay as a power, and the ES/VaR ratio stays well above one even deep in the tail. The Basel III framework replaced 99% VaR with 97.5% ES for market risk.</p>`,insight:"<p>The two densities share the same standard deviation, yet their tails differ by a factor that grows without bound as <var>\u03B1</var> shrinks. VaR is a single point on the tail; ES is the centre of mass of everything beyond it. On the lower chart the gap between the normal and the <var>t</var> curves widens to the left: a model calibrated on volatility alone understates exactly the losses that matter. The statistical argument for ES is that it sees the shape of the tail; VaR only sees where it starts.</p>",refs:[{a:"J.P. Morgan / Reuters",y:1996,t:"RiskMetrics Technical Document (4th ed.)",j:"New York"},{a:"Artzner, P., Delbaen, F., Eber, J.-M. & Heath, D.",y:1999,t:"Coherent Measures of Risk",j:"Mathematical Finance 9(3), 203\u2013228"},{a:"Acerbi, C. & Tasche, D.",y:2002,t:"On the Coherence of Expected Shortfall",j:"Journal of Banking & Finance 26(7), 1487\u20131503"}],draw({p:a,plot:l,k:r}){let c=a.sig,o=a.nu,h=Math.sqrt((o-2)/o),d=_=>e.normPdf(_,0,c),f=_=>n(_/(c*h),o)/(c*h),u=e.normInv(a.alpha),p=-u*c,x=c*e.normPdf(u)/a.alpha,y=i(a.alpha,o),v=-y*c*h,R=c*h*n(y,o)*(o+y*y)/((o-1)*a.alpha),T=l("main"),P=-6*c;T.begin({x:[P,4*c],y:[0,Math.max(d(0),f(0))*1.15],xl:"daily return",yl:"density",xfmt:_=>e.pct(_,0),yfmt:_=>_.toFixed(0)}).axes(),T.area(e.range(P,-p,80).map(_=>[_,d(_)]),{color:r.s[0],alpha:.25}),T.area(e.range(P,-v,80).map(_=>[_,f(_)]),{color:r.s[1],alpha:.25}),T.fn(d,{from:P,to:4*c,color:r.s[0],width:2.2}),T.fn(f,{from:P,to:4*c,color:r.s[1],width:2.2}),T.vline(-p,{color:r.s[0],dash:[]}),T.vline(-x,{color:r.s[0]}),T.vline(-v,{color:r.s[1],dash:[]}),T.vline(-R,{color:r.s[1]}),T.text(-p,T.y1*.9,"VaR_N "+e.pct(p),{color:r.s[0],align:"left",dx:4}),T.text(-x,T.y1*.78,"ES_N "+e.pct(x),{color:r.s[0],align:"right",dx:-4}),T.text(-v,T.y1*.62,"VaR_t "+e.pct(v),{color:r.s[1],align:"left",dx:4}),T.text(-R,T.y1*.5,"ES_t "+e.pct(R),{color:r.s[1],align:"right",dx:-4});let E=l("curve"),w=e.range(.001,.1,60),A=w.map(_=>[_,-e.normInv(_)*c]),m=w.map(_=>[_,c*e.normPdf(e.normInv(_))/_]),b=w.map(_=>{let M=i(_,o);return[_,-M*c*h]}),g=w.map(_=>{let M=i(_,o);return[_,c*h*n(M,o)*(o+M*M)/((o-1)*_)]});E.begin({x:[0,.1],y:[0,Math.max(...g.map(_=>_[1]))*1.1],xl:"tail probability \u03B1",yl:"loss",xfmt:_=>e.pct(_,0),yfmt:_=>e.pct(_,0)}).axes(),E.line(A,{color:r.s[0],width:2}),E.line(m,{color:r.s[0],width:2,dash:[5,4]}),E.line(b,{color:r.s[1],width:2}),E.line(g,{color:r.s[1],width:2,dash:[5,4]}),E.vline(a.alpha,{color:r.faint}),E.text(.098,E.y1*.93,"solid: VaR   dashed: ES",{align:"right",color:r.muted})}}),s.register({id:"pairs",pillar:"algo",year:2006,title:"Statistical arbitrage: mean reversion of a spread",who:"Gatev, Goetzmann & Rouwenhorst; Vidyamurthy",sub:"An Ornstein-Uhlenbeck spread traded with entry and exit bands",params:[{k:"theta",label:"Mean-reversion speed \u03B8 (per day)",min:.005,max:.3,step:.005,v:.05,d:3},{k:"sig",label:"Spread volatility \u03C3 (per \u221Aday)",min:.2,max:3,step:.1,v:1,d:1},{k:"z",label:"Entry threshold (in stationary sd)",min:.5,max:3,step:.1,v:1.5,d:1},{k:"cost",label:"Round-trip cost",min:0,max:1,step:.05,v:.2}],animate:!0,reseed:!0,plots:[{id:"main",h:300,title:"Spread X_t with entry bands; shaded where a position is held",legend:[{c:"s1",t:"Spread"},{c:"s2",t:"Entry bands \xB1z\xB7\u03C3_\u221E"},{c:"s3",t:"Short spread"},{c:"s7",t:"Long spread"}]},{id:"pnl",h:220,title:"Cumulative profit of the band strategy"}],statement:`<p>Two securities whose prices share a common stochastic trend have a stationary spread (cointegration). Model it as an Ornstein-Uhlenbeck process,</p>
 <div class="eq">d<var>X<sub>t</sub></var> = <var>\u03B8</var>(<var>\u03BC</var> \u2212 <var>X<sub>t</sub></var>) d<var>t</var> + <var>\u03C3</var> d<var>W<sub>t</sub></var></div>
 <p>which has half-life ln 2 / <var>\u03B8</var> and stationary standard deviation <var>\u03C3</var><sub>\u221E</sub> = <var>\u03C3</var>/\u221A(2<var>\u03B8</var>). The classical rule sells the spread when it exceeds <var>\u03BC</var> + <var>z\u03C3</var><sub>\u221E</sub>, buys it below <var>\u03BC</var> \u2212 <var>z\u03C3</var><sub>\u221E</sub>, and closes at <var>\u03BC</var>. Gatev and co-authors documented that such pairs, selected by minimum distance, earned about eleven percent a year in US equities over 1962 to 2002, with profits declining in later years.</p>`,insight:"<p>Mean reversion is the pull of the drift term, visible as the spread repeatedly returning to its centre line. The bands convert that pull into a rule, and the trade-off is visible in the lower chart: wide bands trade rarely but with a large expected move per trade; narrow bands trade often and are eaten by costs. Slow reversion (small <var>\u03B8</var>) means long holding periods and a wider stationary band, so the same <var>z</var> implies a larger absolute threshold. The risk the chart cannot show is the break of cointegration, when the spread stops reverting at all.</p>",refs:[{a:"Gatev, E., Goetzmann, W. N. & Rouwenhorst, K. G.",y:2006,t:"Pairs Trading: Performance of a Relative-Value Arbitrage Rule",j:"Review of Financial Studies 19(3), 797\u2013827"},{a:"Vidyamurthy, G.",y:2004,t:"Pairs Trading: Quantitative Methods and Analysis",j:"Wiley"},{a:"Engle, R. F. & Granger, C. W. J.",y:1987,t:"Co-integration and Error Correction: Representation, Estimation, and Testing",j:"Econometrica 55(2), 251\u2013276"}],draw({p:a,plot:l,t:r,seed:c,k:o}){let f=a.sig/Math.sqrt(2*a.theta),u=a.z*f,p=e.rng(c),x=[0];for(let S=1;S<=500;S++)x.push(x[S-1]+a.theta*(0-x[S-1])+a.sig*e.gauss(p));let y=0,v=0,R=[0],T=[0];for(let S=1;S<=500;S++)v+=y*(x[S]-x[S-1]),y===0?x[S]>0+u?(y=-1,v-=a.cost/2):x[S]<0-u&&(y=1,v-=a.cost/2):(y===-1&&x[S]<=0||y===1&&x[S]>=0)&&(y=0,v-=a.cost/2),R.push(y),T.push(v);let P=Math.min(501,Math.floor(r*120)+2),E=l("main"),w=Math.max(u*1.6,...x.map(Math.abs))*1.1;E.begin({x:[0,500],y:[-w,w],xl:"days",yl:"spread",xfmt:S=>S.toFixed(0),yfmt:S=>S.toFixed(1)}).axes(),E.hline(0,{color:o.fg,dash:[],width:1}),E.hline(u,{color:o.s[1],dash:[6,4],width:1.5}),E.hline(-u,{color:o.s[1],dash:[6,4],width:1.5});let A=0;for(let S=1;S<P;S++)(R[S]!==R[S-1]||S===P-1)&&(R[S-1]!==0&&E.poly([[A,-w],[S,-w],[S,w],[A,w]],{fill:R[S-1]<0?o.s[2]:o.s[6],alpha:.12}),A=S);E.line(x.slice(0,P).map((S,I)=>[I,S]),{color:o.s[0],width:1.6}),E.text(2,w*.9,"half-life "+e.fmt(Math.LN2/a.theta,1)+" days   \u03C3_\u221E = "+e.fmt(f,2)+"   band \xB1"+e.fmt(u,2),{color:o.muted});let m=l("pnl"),b=T.slice(0,P),g=Math.min(-1,...T),_=Math.max(1,...T);m.begin({x:[0,500],y:[g*1.1,_*1.1],xl:"days",yl:"P&L",xfmt:S=>S.toFixed(0),yfmt:S=>S.toFixed(0)}).axes(),m.hline(0,{color:o.faint,dash:[]}),m.area(b.map((S,I)=>[I,S]),{color:o.s[0],alpha:.15}),m.line(b.map((S,I)=>[I,S]),{color:o.s[0],width:2});let M=R.slice(1,P).reduce((S,I,C)=>S+(I!==R[C]&&I!==0?1:0),0);m.text(500*.98,_,"trades: "+M+"   P&L "+e.fmt(b[b.length-1],1),{align:"right",baseline:"top",color:o.muted})}}),s.register({id:"overfit",pillar:"algo",year:2014,title:"Backtest overfitting and the multiple-testing problem",who:"Bailey, Borwein, L\xF3pez de Prado & Zhu; Harvey, Liu & Zhu",sub:"Why the best of many strategies looks good by chance",params:[{k:"logN",label:"Number of strategies tried N (log\u2081\u2080)",min:0,max:4,step:.1,v:2,fmt:a=>Math.round(Math.pow(10,a)).toString()},{k:"T",label:"Backtest length T (years)",min:1,max:30,step:1,v:5,d:0}],reseed:!0,plots:[{id:"main",h:300,title:"Expected maximum Sharpe ratio among N strategies with zero true skill",legend:[{c:"s1",t:"E[max SR] \u2248 \u03C3_SR [(1\u2212\u03B3)\u03A6\u207B\xB9(1\u22121/N) + \u03B3\u03A6\u207B\xB9(1\u22121/(Ne))]"},{c:"s8",t:"Harvey-Liu-Zhu hurdle t = 3, i.e. SR = 3/\u221AT"}]},{id:"hist",h:260,title:"Simulated Sharpe ratios of N random strategies over T years",sub:"true Sharpe = 0; best one marked"}],statement:`<p>A backtested Sharpe ratio over <var>T</var> years has standard error <var>\u03C3</var><sub>SR</sub> \u2248 \u221A((1 + \xBDSR\xB2)/<var>T</var>). If a researcher tries <var>N</var> independent configurations with no true skill and reports the best, the expected best in-sample Sharpe ratio is</p>
 <div class="eq"><var>E</var>[max SR] \u2248 <var>\u03C3</var><sub>SR</sub> [ (1 \u2212 <var>\u03B3</var>) \u03A6<sup>\u22121</sup>(1 \u2212 1/<var>N</var>) + <var>\u03B3</var> \u03A6<sup>\u22121</sup>(1 \u2212 1/(<var>N e</var>)) ], <span class="op"></span> <var>\u03B3</var> \u2248 0.5772</div>
 <p>which grows like \u221A(2 ln <var>N</var>). Harvey, Liu and Zhu argued that, given the hundreds of factors tested in the literature, a new finding should clear a <var>t</var>-statistic of about 3 rather than 2. L\xF3pez de Prado's deflated Sharpe ratio applies the same correction to strategy selection. The practical defences are out-of-sample holdouts, combinatorial purged cross-validation, and recording every trial.</p>`,insight:"<p>The curve is the price of search. Try ten strategies over five years and the best will show a Sharpe ratio near one with no skill at all; try a thousand and it approaches two. The hurdle line is what a result must clear to be distinguishable from this selection effect, and it falls only slowly as the sample lengthens. The histogram is the same fact seen from inside: the distribution of outcomes is centred on zero, and the strategy that gets written up is simply its right-most member.</p>",refs:[{a:"Bailey, D. H., Borwein, J. M., L\xF3pez de Prado, M. & Zhu, Q. J.",y:2014,t:"Pseudo-Mathematics and Financial Charlatanism: The Effects of Backtest Overfitting on Out-of-Sample Performance",j:"Notices of the AMS 61(5), 458\u2013471"},{a:"Harvey, C. R., Liu, Y. & Zhu, H.",y:2016,t:"\u2026 and the Cross-Section of Expected Returns",j:"Review of Financial Studies 29(1), 5\u201368"},{a:"L\xF3pez de Prado, M.",y:2018,t:"Advances in Financial Machine Learning",j:"Wiley"}],draw({p:a,plot:l,seed:r,k:c}){let o=.5772156649,h=Math.round(a.T),d=1/Math.sqrt(h),f=b=>b<=1?0:d*((1-o)*e.normInv(1-1/b)+o*e.normInv(1-1/(b*Math.E))),u=Math.max(1,Math.round(Math.pow(10,a.logN))),p=l("main");p.begin({x:[0,4],y:[0,Math.max(2.5,f(1e4)*1.1)],xl:"strategies tried N",yl:"Sharpe ratio (annual)",xfmt:b=>Math.round(Math.pow(10,b)).toString(),yfmt:b=>b.toFixed(1)}).axes({xticks:[0,1,2,3,4]}),p.hline(3/Math.sqrt(h),{color:c.s[7],dash:[],width:1.5}),p.fn(b=>f(Math.pow(10,b)),{from:.01,to:4,n:300,color:c.s[0],width:2.5}),p.dot(a.logN,f(u),{color:c.s[0],r:6,label:"N = "+u+":  E[max SR] = "+e.fmt(f(u))}),p.text(3.95,3/Math.sqrt(h),"hurdle "+e.fmt(3/Math.sqrt(h)),{align:"right",baseline:"bottom",dy:-4,color:c.s[7]});let x=e.rng(r),y=Math.min(u,5e3),v=[];for(let b=0;b<y;b++){let g=0,_=0,M=12*h;for(let C=0;C<M;C++){let L=e.gauss(x);g+=L,_+=L*L}let S=g/M,I=Math.sqrt(_/M-S*S);v.push(S/I*Math.sqrt(12))}let R=l("hist"),T=40,P=-3,E=3.5,w=new Array(T).fill(0);v.forEach(b=>{let g=Math.floor((b-P)/(E-P)*T);g>=0&&g<T&&w[g]++});let A=Math.max(...v),m=(E-P)/T;R.begin({x:[P,E],y:[0,Math.max(...w)*1.2],xl:"in-sample Sharpe ratio",yl:"count",xfmt:b=>b.toFixed(0),yfmt:b=>b.toFixed(0)}).axes(),R.bars(w.map((b,g)=>({x:P+(g+.5)*m,y:b,color:c.s[0]})),{w:m*.9}),R.vline(A,{color:c.s[7],dash:[]}),R.text(A,Math.max(...w)*1.1,"best of "+y+": SR "+e.fmt(A),{align:"right",dx:-6,color:c.s[7]})}})})();var Xe=s=>s.reduce((e,t)=>e+t,0),Ye=s=>Xe(s)/s.length;function Re(s,e){if(!s)throw Error(e)}function Ae(s){return Re(Number.isFinite(s),"Enter finite numeric inputs."),s}function Se(s,e=1){return Re(Array.isArray(s)&&s.length>=e,"Too few observations."),s.map(Ae)}function rt(s,e){return e===0?null:s/e}function pn(s){return Se(s).reduce((e,t)=>(Re(t>=-1,"A simple return cannot be below \u2212100%."),e*(1+t)),1)-1}function vt(s){return Se(s,2),Math.sqrt(Xe(s.map(e=>(e-Ye(s))**2))/(s.length-1))}var ui=[.02,-.01,.035],is={before:ui,after:[.01,-.022,.018]},yt=[];function de(s,e,t,n,i,a,l,r,c=!1){yt.push({group:s,symbol:e,title:t,slug:n,method:i,limits:a,input:l,run:r}),c&&yt.push({group:s,symbol:e+"\u2032",title:t+" (CIZ)",slug:n+"-ciz",method:i,limits:a+" Use CIZ total returns for the same frequency. Check dividend timing and delisting treatment before comparing series across formats.",input:l,run:r})}de(0,"Cr","Compound returns","compound-returns","Multiply one plus each successive simple return, then subtract one. Enter decimal returns in time order.","Missing periods require an explicit decision. A total loss reduces terminal wealth to zero.",{returns:ui},s=>({cumulativeReturn:pn(s.returns)}));de(0,"MB","Market-to-book","market-book-mb-ratio","Divide total market value of common equity by common book equity at the selected observation.","Align currencies and share classes. A nonpositive book value makes the multiple economically difficult to interpret.",{marketEquity:240,bookEquity:120},s=>({multiple:rt(Ae(s.marketEquity),Ae(s.bookEquity))}),!0);de(0,"PE","Price\u2013earnings ratios","research-application-price-earnings-pe-ratio","Compare price to trailing EPS, forecast EPS and average real annual EPS over ten years. Supply real price and EPS on a common purchasing-power basis.","Forecast vintage and stock-split basis matter. Zero denominators are undefined.",{price:90,trailingEPS:5,forwardEPS:6,realPrice:90,realEPS:[3,3,4,4,4,5,5,5,6,6]},s=>{let e=Se(s.realEPS,10);return Re(e.length===10,"Provide ten annual observations."),{trailing:rt(Ae(s.price),Ae(s.trailingEPS)),forward:rt(s.price,Ae(s.forwardEPS)),cyclicallyAdjusted:rt(Ae(s.realPrice),Ye(e))}});de(0,"Fy","Fiscal year-end returns and volatility","stock-return-volatility-and-compound-returns-and-after-fiscal-year-ends","Partition ordered trading-period returns around the fiscal endpoint. Compound each window and calculate its sample standard deviation.","Use equal observation frequencies. Volatility here is per period. The reporting date can differ from the public announcement date.",is,s=>Object.fromEntries(["before","after"].map(e=>[e,{return:pn(s[e]),volatility:vt(s[e])}])),!0);de(0,"QZ","Tobin\u2019s Q, distress and age","tobins-q-altman-z-score-and-companys-age","Compute an approximate Q using market equity plus book liabilities over assets, the original five-term Altman Z for public manufacturers, and years since first observation.","The Q numerator is a book-value approximation. Database age can understate corporate age.",{assets:100,marketEquity:85,liabilities:55,workingCapital:12,retainedEarnings:20,ebit:8,sales:110,firstYear:1998,year:2024},s=>(Object.values(s).forEach(Ae),Re(s.assets>0&&s.liabilities>0&&s.year>=s.firstYear,"Check assets, liabilities and dates."),{approxQ:(s.marketEquity+s.liabilities)/s.assets,altmanZ:(1.2*s.workingCapital+1.4*s.retainedEarnings+3.3*s.ebit+s.sales)/s.assets+.6*s.marketEquity/s.liabilities,observedAge:s.year-s.firstYear}));var di={observed:[.02,-.01,.03],expected:[.009,-.012,.008]};function mn(s){let e=Se(s.observed),t=Se(s.expected);Re(e.length===t.length,"Expected and observed windows must align.");let n=e.map((i,a)=>i-t[a]);return{abnormal:n,CAR:Xe(n)}}de(1,"Ar","Event study","event-study-research-application","Subtract each expected return from the observed return on the same trading date. Sum abnormal returns across the event window.","Supply expected returns estimated outside the event window. A single CAR does not establish significance.",di,mn,!0);de(1,"\u0394C","Advanced event studies","eventus-faq-advanced","Compare mean CARs across two independent event groups and calculate the Welch standard error of their difference.","Inputs are event-level CARs calculated using a chosen market or factor benchmark. Overlapping events can violate independence.",{groupA:[.02,.04,-.01],groupB:[.01,-.03,.02]},s=>{let e=Se(s.groupA,2),t=Se(s.groupB,2);return{meanDifference:Ye(e)-Ye(t),standardError:Math.sqrt(vt(e)**2/e.length+vt(t)**2/t.length)}},!0);de(1,"Ev","EVENTUS quick guide","wrds-eventus-sas-quick-guide","Choose inclusive trading-day offsets relative to day zero to study window sensitivity.","This interactive illustration uses prepared expected returns. The source guide documents the SAS statements.",{...di,start:-1,end:1,firstDay:-1},s=>{let e=mn(s).abnormal;return Re([s.start,s.end,s.firstDay].every(Number.isInteger)&&s.start>=s.firstDay&&s.end>=s.start&&s.end<s.firstDay+e.length,"Window is outside the data."),{windowCAR:Xe(e.slice(s.start-s.firstDay,s.end-s.firstDay+1))}});de(2,"Su","Standardized earnings surprises","calculating-standardized-earnings-surprises","Scale a seasonal EPS change, net of its historical mean change, by the sample standard deviation of past seasonal changes.","Use split-adjusted EPS and strictly prior history. Other definitions use analyst forecasts or price scaling.",{eps:1.4,priorYearEPS:1.2,priorChanges:[.05,.08,-.01,.12,.03,.14,.01,.06]},s=>{let e=Se(s.priorChanges,2);return{SUE:rt(Ae(s.eps)-Ae(s.priorYearEPS)-Ye(e),vt(e))}});var xt={scores:[1,3,6,9],forwardReturns:[.01,.02,-.01,.04]};function _t(s,e){let t=Se(s,2),n=Se(e,2);Re(t.length===n.length,"Each firm needs a score and subsequent return.");let i=t.map((o,h)=>[o,h]).sort((o,h)=>o[0]-h[0]),a=Math.max(1,Math.floor(t.length/3));Re(i[a-1][0]!==i[a][0]&&i.at(-a)[0]!==i.at(-a-1)[0],"Tied scores cross a group boundary.");let l=o=>Ye(o.map(h=>n[h[1]])),r=l(i.slice(0,a)),c=l(i.slice(-a));return{low:r,high:c,highMinusLow:c-r}}var bt="Single formation cohort, equal weights, illustrative outer thirds. Empirical replication requires historical constituents, dated signals and repeated formation dates.";de(2,"Mo","Momentum strategies","replicating-momentum-strategies-jegadeesh-and-titman-jf-1993","Rank firms by compounded formation-window returns. Compare subsequent returns of high and low portfolios.",bt,{history:[[.02,.01,.03],[-.01,.01,.01],[.04,.03,.01],[.01,.01,.02]],forwardReturns:xt.forwardReturns},s=>_t(s.history.map(pn),s.forwardReturns),!0);de(2,"Sz","Portfolios by size","portfolio-construction-and-benchmarks","Rank firms by formation-date market capitalization and compare equal-weight returns across the extremes.",bt,{marketCap:[20,45,90,200],forwardReturns:xt.forwardReturns},s=>_t(s.marketCap,s.forwardReturns));de(2,"Gi","Governance portfolios","portfolios-gompers-ishii-metrick-governance-index","Rank firms by their published governance index. Compare low-index and high-index portfolios.",bt+" The democracy\u2013dictatorship direction is low minus high.",xt,s=>{let e=_t(s.scores,s.forwardReturns);return{...e,lowMinusHigh:-e.highMinusLow}},!0);de(2,"Pd","Post-earnings announcement drift","post-earnings-announcement-drift","Sort firms by announcement-date earnings surprise. Compare subsequent benchmark-adjusted holding-period returns.",bt+" Enter subsequent abnormal returns and exclude information unavailable on the announcement date.",{surprises:[-.8,-.1,.3,1.2],abnormalReturns:xt.forwardReturns},s=>_t(s.surprises,s.abnormalReturns),!0);de(2,"Bm","Characteristic benchmarks","characteristic-based-benchmarks-daniel-grinblatt-titman-and-wermers-1997","Subtract each holding\u2019s matched size, book-to-market and momentum portfolio return. Aggregate using beginning weights.","Supply preassigned characteristic benchmarks. This step measures selection performance conditional on those assignments.",{weights:[.4,.6],returns:[.02,.04],matchedReturns:[.01,.03]},s=>{let e=Se(s.weights),t=mn({observed:s.returns,expected:s.matchedReturns}).abnormal;return Re(e.length===t.length&&Math.abs(Xe(e)-1)<1e-8,"Weights must align and sum to one."),{selectionReturn:Xe(t.map((n,i)=>n*e[i]))}},!0);var H={Cr:{name:"01_published_market_benchmark",note:"CRSP published monthly value- and equal-weight total-return indices, compounded by calendar year. Check month count for partial years.",columns:["yr","months","value_weight_return","equal_weight_return","first_month","last_month"],rows:[[1926,12,.09848796952928199,.0002118152012068736,"1926-01-30","1926-12-31"],[1927,12,.32871858304223095,.31170751151421844,"1927-01-31","1927-12-31"],[1928,12,.391395293363522,.42778917569314184,"1928-01-31","1928-12-31"],[1929,12,-.1509547955010198,-.327871571505926,"1929-01-31","1929-12-31"],[1930,12,-.28900443186816516,-.37443159563294764,"1930-01-31","1930-12-31"],[1931,12,-.44387856546072796,-.45119365165673636,"1931-01-31","1931-12-31"],[1932,12,-.07944852561152925,.11475998760517293,"1932-01-30","1932-12-31"],[1933,12,.5741291615131703,1.3918898430176379,"1933-01-31","1933-12-30"],[1934,12,.03184827956284794,.1925672601090395,"1934-01-31","1934-12-31"],[1935,12,.45448572454822034,.6136659150012109,"1935-01-31","1935-12-31"],[1936,12,.32315237744961983,.5177145635422852,"1936-01-31","1936-12-31"],[1937,12,-.3460430632734793,-.4585243333359136,"1937-01-30","1937-12-31"],[1938,12,.28436110975982015,.36462139877048666,"1938-01-31","1938-12-31"],[1939,12,.018433899775454538,.04081762861380068,"1939-01-31","1939-12-30"],[1940,12,-.07510523337242755,-.07589108694855116,"1940-01-31","1940-12-31"],[1941,12,-.10038639937000056,-.08315452347192967,"1941-01-31","1941-12-31"],[1942,12,.16721956924816495,.3435558195441346,"1942-01-31","1942-12-31"],[1943,12,.2796856301707924,.6170085797411615,"1943-01-30","1943-12-31"],[1944,12,.2136390385053251,.40580234284584693,"1944-01-31","1944-12-30"],[1945,12,.39059479763415333,.6253192022380638,"1945-01-31","1945-12-31"],[1946,12,-.06421198897275009,-.09775186548198062,"1946-01-31","1946-12-31"],[1947,12,.03293275136301406,-.0012437538672140493,"1947-01-31","1947-12-31"],[1948,12,.02131349220537455,-.022898434885561373,"1948-01-31","1948-12-31"],[1949,12,.20109455603482576,.21261061438976805,"1949-01-31","1949-12-31"],[1950,12,.3047344111678105,.36924038186633407,"1950-01-31","1950-12-30"],[1951,12,.20944068838825855,.16047710261363193,"1951-01-31","1951-12-31"],[1952,12,.13332261705233198,.09808256040421022,"1952-01-31","1952-12-31"],[1953,12,.003842407855630626,-.028634637961110602,"1953-01-30","1953-12-31"],[1954,12,.504122369491499,.570171164754846,"1954-01-29","1954-12-31"],[1955,12,.25413446883382823,.2032248857043499,"1955-01-31","1955-12-30"],[1956,12,.08581801655242757,.06837511909235443,"1956-01-31","1956-12-31"],[1957,12,-.10348309277505338,-.14292620291467256,"1957-01-31","1957-12-31"],[1958,12,.44775932964162535,.5985500003727859,"1958-01-31","1958-12-31"],[1959,12,.12646245154844954,.15591615949947607,"1959-01-30","1959-12-31"],[1960,12,.01208791974820443,-.01511382909695065,"1960-01-29","1960-12-30"],[1961,12,.26960537444428634,.293863409744887,"1961-01-31","1961-12-29"],[1962,12,-.1031209244564705,-.1655781721914393,"1962-01-31","1962-12-31"],[1963,12,.2088767674965554,.1583116245416914,"1963-01-31","1963-12-31"],[1964,12,.16303683701951419,.18218117263040676,"1964-01-31","1964-12-31"],[1965,12,.1438590872410376,.3557405424260109,"1965-01-29","1965-12-31"],[1966,12,-.0868886448551786,-.06387888236512343,"1966-01-31","1966-12-30"],[1967,12,.285665790242191,.7742877115749806,"1967-01-31","1967-12-29"],[1968,12,.14168781000421113,.41807773114974417,"1968-01-31","1968-12-31"],[1969,12,-.10835976826606647,-.2542986900426332,"1969-01-31","1969-12-31"],[1970,12,.0007324187958709282,-.10916810765985561,"1970-01-30","1970-12-31"],[1971,12,.16198815594893992,.20377784271533977,"1971-01-29","1971-12-31"],[1972,12,.1734055655940927,.05587581158263553,"1972-01-31","1972-12-29"],[1973,12,-.18749585227045049,-.3558595382519388,"1973-01-31","1973-12-31"],[1974,12,-.2794149869063224,-.2609521063453076,"1974-01-31","1974-12-31"],[1975,12,.373579118106279,.6414958368183559,"1975-01-31","1975-12-31"],[1976,12,.2678024201069489,.48984583156546435,"1976-01-30","1976-12-31"],[1977,12,-.029694978592825605,.23726796341999845,"1977-01-31","1977-12-30"],[1978,12,.08545985058518239,.26541340416762754,"1978-01-31","1978-12-29"],[1979,12,.24414510262898156,.4149636701533053,"1979-01-31","1979-12-31"],[1980,12,.3323950438460923,.43107705127602997,"1980-01-31","1980-12-31"],[1981,12,-.03987585500236485,-.001283907219384394,"1981-01-30","1981-12-31"],[1982,12,.20422123762142724,.24999449183201333,"1982-01-29","1982-12-31"],[1983,12,.2264687317952727,.3715512019982884,"1983-01-31","1983-12-30"],[1984,12,.03164305325901359,-.11415791584819567,"1984-01-31","1984-12-31"],[1985,12,.3141158449212335,.25508870023042235,"1985-01-31","1985-12-31"],[1986,12,.15562897462935693,.07859258359612388,"1986-01-31","1986-12-31"],[1987,12,.018313879130062112,-.08474306067995506,"1987-01-30","1987-12-31"],[1988,12,.17555047351294487,.1883372432874762,"1988-01-29","1988-12-30"],[1989,12,.2843297247842442,.11830730097688408,"1989-01-31","1989-12-29"],[1990,12,-.060817370249518395,-.21607521803504656,"1990-01-31","1990-12-31"],[1991,12,.33645928615364196,.5156279811674747,"1991-01-31","1991-12-31"],[1992,12,.09062972685466571,.2685115886146181,"1992-01-31","1992-12-31"],[1993,12,.11586113364584509,.268878491334117,"1993-01-29","1993-12-31"],[1994,12,-.007461588938641154,-.050918972331716265,"1994-01-31","1994-12-30"],[1995,12,.3566239774103445,.30219677851189064,"1995-01-31","1995-12-29"],[1996,12,.21172712226107152,.179109043271879,"1996-01-31","1996-12-31"],[1997,12,.3034444333335547,.20167507566786327,"1997-01-31","1997-12-31"],[1998,12,.2224461397673461,-.029127094490710524,"1998-01-30","1998-12-31"],[1999,12,.2527219394056001,.337520456095433,"1999-01-29","1999-12-31"],[2e3,12,-.11159733848312713,-.11118931711342277,"2000-01-31","2000-12-29"],[2001,12,-.11269489060010124,.2210190089603062,"2001-01-31","2001-12-31"],[2002,12,-.20833908997103381,-.10911086970350363,"2002-01-31","2002-12-31"],[2003,12,.3314178842476111,.7260476105453704,"2003-01-31","2003-12-31"],[2004,12,.12991181046844616,.2174521559641656,"2004-01-30","2004-12-31"],[2005,12,.07304138294328978,.055822858901594205,"2005-01-31","2005-12-30"],[2006,12,.1622208464199009,.187485926768848,"2006-01-31","2006-12-29"],[2007,12,.07267893197167631,-.0319816824849957,"2007-01-31","2007-12-31"],[2008,12,-.38240448907153857,-.4319712543678411,"2008-01-31","2008-12-31"],[2009,12,.3132803423555012,.6435090997495092,"2009-01-30","2009-12-31"],[2010,12,.17704984255053247,.2522592378547335,"2010-01-29","2010-12-31"],[2011,12,-.011063856217650932,-.08987966364550291,"2011-01-31","2011-12-30"],[2012,12,.15778428507178094,.16789604647910694,"2012-01-31","2012-12-31"],[2013,12,.3045531855516755,.30879687909569586,"2013-01-31","2013-12-31"],[2014,12,.10485755810165695,.028956684435799778,"2014-01-31","2014-12-31"],[2015,12,-.016734014611757667,-.06864751323342251,"2015-01-30","2015-12-31"],[2016,12,.12656536712119612,.15981309441434402,"2016-01-29","2016-12-30"],[2017,12,.20636068878591166,.1583372099720923,"2017-01-31","2017-12-29"],[2018,12,-.06308888511694853,-.13075645533634128,"2018-01-31","2018-12-31"],[2019,12,.2930949379827218,.2166770439889139,"2019-01-31","2019-12-31"],[2020,12,.20736490193692003,.251913882205283,"2020-01-31","2020-12-31"],[2021,12,.23102817749163432,.14062562323450686,"2021-01-29","2021-12-31"],[2022,12,-.19476375791916187,-.236420036979756,"2022-01-31","2022-12-30"],[2023,12,.24407540430334812,.11078185740512073,"2023-01-31","2023-12-29"],[2024,12,.22211505511335958,.10350545959198729,"2024-01-31","2024-12-31"]],query_sha256:"489f1010357d25fd89c37367166919f9a5ed9ef81b54a7d8b5512166f6329bbd",retrieved:"2026-11-30T02:31:08.188306+00:00"},Ar:{name:"refresh_02_event_legacy",note:"First linked fourth-quarter earnings release in 2024. Market-model OLS uses trading days \u2212150 through \u221221, minimum 100 observations. The event date rolls to the next trading day. Both formats use CRSP\u2019s published legacy value-weight index. Complete 11-session event windows required.",columns:["firms","mean_car_3","mean_car_11","median_car_3"],rows:[[5064,.0032731046068960597,.0032428421076344588,-.002732310651890525]],query_sha256:"da87c2765660b5ce43bcd0d5ccc9dc56b32fea5bcf848ec9e7097e49f8d5884e",retrieved:"2026-11-30T02:45:33.394182+00:00"},\u0394C:{name:"refresh_05_groups_legacy",note:"2024 earnings releases. Compare three-session mean abnormal returns by pre-event beta, below one versus at least one. Standard errors are within-group and assume independent events.",columns:["cohort","n","mean_car3","standard_error"],rows:[["beta < 1",2187,.00197796343504068,.002669416961622643],["beta >= 1",2877,.004257627979453473,.0029489972642746183]],query_sha256:"72edc29361bd2daac38fe6c14169ac87eea1113b0c414338043b953b71086b12",retrieved:"2026-11-30T02:45:57.701246+00:00"},MB:{name:"refresh_03_mb_legacy",note:"December 2024 market equity summed across share classes within PERMCO, divided by positive common equity at the latest 2024 fiscal endpoint. Descriptive retrospective ratio.",columns:["firms","median_market_to_book"],rows:[[4636,1.7132502751928849]],query_sha256:"148abd460ffc35b9b3585922ed0077ae9ba4d7a8d44a0e50ba13679f54b1968b",retrieved:"2026-11-30T02:45:37.418061+00:00"},Fy:{name:"refresh_06_fiscal_legacy",note:"Fourth fiscal quarters ending in 2024. Compare 20 trading sessions before and after the endpoint, excluding the endpoint. Each side requires 20 returns. Daily volatility is the sample standard deviation.",columns:["period","firms","mean_compound","mean_daily_sd"],rows:[["after",945,.0577162759296111,.03788611652877473],["before",5077,-.012058892956943845,.041497617032379364]],query_sha256:"e0715cb370d22a73062ee7390ec12217dec936f516a3047d9a39cd927903720a",retrieved:"2026-11-30T02:46:12.794671+00:00"},Gi:{name:"04_gim_legacy",note:"January 2006 return for the published 2006 G-index vintage (Metrick, Yale SOM). Contemporaneous unique ticker matches. Beginning-cap weights. Democracy G \u2264 5 and dictatorship G \u2265 14. One holding month.",columns:["democracy_n","dictatorship_n","democracy_return","dictatorship_return"],rows:[[134,73,.03429605947094883,.03914104696127618]],query_sha256:"bb8c52e971910a596b189d2c71de09326d2c10af7e07ce70cff96f612bc51505",retrieved:"2026-11-30T02:34:12.507482+00:00"},Pd:{name:"refresh_07_pead_legacy",note:"2024 quarterly EPS releases. Classify surprises using the last available positive-dispersion I/B/E/S consensus within 90 days before release. Match contemporaneous CUSIPs and sum market-adjusted returns on the next 20 trading days. Same-day reaction excluded.",columns:["signal","events","mean_car20"],rows:[["negative",4515,-.03779883964562569],["positive",8201,.00481680477990489],["zero",680,-.025880125]],query_sha256:"783fcfb265987d69fa2c969e4a2c413fe6e949ecd3f8c09b2162f2169b678b2d",retrieved:"2026-11-30T02:47:13.566503+00:00"},Bm:{name:"refresh_08_characteristics_legacy",note:"July 2024 benchmark returns from 125 nested portfolios formed in June. Sort by size, prior fiscal-year common book equity over December security capitalization, then 11-month momentum skipping June. Use beginning-cap weights. This adaptation uses full-sample quintiles and unadjusted book-to-market. The original DGTW industry adjustment and NYSE breakpoints differ.",columns:["size_bin","bm_bin","momentum_bin","securities","value_weight_return"],rows:[[1,1,1,27,.06327240292545117],[1,1,2,27,.1572656602840602],[1,1,3,26,-.027853856898248232],[1,1,4,25,.05017667647407455],[1,1,5,26,-.01052618946589904],[1,2,1,27,-.007712930728724726],[1,2,2,27,.0809527571945293],[1,2,3,27,.03571909771989445],[1,2,4,26,.11675084695530501],[1,2,5,26,-.005915515707205119],[1,3,1,27,.1321210722679833],[1,3,2,27,.14838546047223702],[1,3,3,27,.011161323316780564],[1,3,4,26,-.002318318905254739],[1,3,5,25,.04510059486096185],[1,4,1,26,.05576254665823519],[1,4,2,25,-.015584879916426366],[1,4,3,27,.2324303763068382],[1,4,4,25,.06228261458179464],[1,4,5,26,-.002557096939142602],[1,5,1,26,-.039450730750954455],[1,5,2,27,-.05106347009741099],[1,5,3,25,-.06903699696657559],[1,5,4,26,.05786398296122267],[1,5,5,26,-.0030296252708102715],[2,1,1,27,.08844222274852212],[2,1,2,27,.12811265288367193],[2,1,3,27,.06236807538853977],[2,1,4,26,.04630829308330308],[2,1,5,26,.042753818837479765],[2,2,1,27,.0859682342825858],[2,2,2,27,.1006798560540058],[2,2,3,27,.17005999173322597],[2,2,4,26,.09111062338909563],[2,2,5,25,.19375061339626157],[2,3,1,27,.10715299880196033],[2,3,2,27,.14666173515122527],[2,3,3,27,.12235000182501773],[2,3,4,25,.17319401618878857],[2,3,5,26,.1299616163154922],[2,4,1,27,.13552064243703546],[2,4,2,27,.17821520081934888],[2,4,3,26,.09877287231886925],[2,4,4,26,.15892245303891775],[2,4,5,26,.15831022729301988],[2,5,1,27,.10915043365604128],[2,5,2,27,.1957644411628488],[2,5,3,26,.15944761681755804],[2,5,4,26,.14512147802658976],[2,5,5,26,.1575978473096541],[3,1,1,27,.17469042274743063],[3,1,2,27,.06380175385856167],[3,1,3,27,.11301188329100624],[3,1,4,26,.07631422706214136],[3,1,5,26,.13689697855496527],[3,2,1,27,.07533095795682403],[3,2,2,27,.09838500125362347],[3,2,3,27,.1154768802540196],[3,2,4,25,.0847288271815185],[3,2,5,25,.08857605915968476],[3,3,1,27,.13741438313912147],[3,3,2,27,.07458158019069631],[3,3,3,27,.12062557391706956],[3,3,4,26,.11636381170362463],[3,3,5,26,.10781491260376053],[3,4,1,27,.1157181670725662],[3,4,2,27,.1708186841902386],[3,4,3,27,.17981215626043354],[3,4,4,26,.15920038754176738],[3,4,5,25,.1174796682785466],[3,5,1,27,.20837144025805446],[3,5,2,27,.1420035310709503],[3,5,3,26,.16081278205288663],[3,5,4,25,.15746395454627468],[3,5,5,25,.1732558431922533],[4,1,1,27,.012269007016800233],[4,1,2,27,.03680835957392379],[4,1,3,27,.05222196227532495],[4,1,4,26,.11901170744467716],[4,1,5,26,.08697871899765154],[4,2,1,27,.04665889554154581],[4,2,2,27,.06589135211743291],[4,2,3,27,.06944596683266216],[4,2,4,26,.11541528326759257],[4,2,5,25,.05638043962497812],[4,3,1,27,.07156837912896427],[4,3,2,27,.09584473551214738],[4,3,3,27,.0916182320872839],[4,3,4,26,.09693507412586634],[4,3,5,26,.11085500029786644],[4,4,1,27,.12823529697206262],[4,4,2,27,.11494281436586798],[4,4,3,26,.08073563165148996],[4,4,4,26,.1248091458262126],[4,4,5,25,.09401404557946386],[4,5,1,27,.07652173645538854],[4,5,2,27,.11350462277765865],[4,5,3,25,.11543860829735435],[4,5,4,26,.14022256908559438],[4,5,5,26,.13455229700051866],[5,1,1,27,.056871888940056785],[5,1,2,27,.048812670527165945],[5,1,3,27,-.01876397906995375],[5,1,4,26,-.014543812126595416],[5,1,5,26,-.05499255441049416],[5,2,1,27,.021557196958107577],[5,2,2,27,.07073396442812976],[5,2,3,27,-.017741731418165752],[5,2,4,26,-.0038547026706195805],[5,2,5,26,-.044054356503056134],[5,3,1,27,.0649139174984931],[5,3,2,27,.06609338986678358],[5,3,3,27,.07046792861168855],[5,3,4,26,-.03481372096254046],[5,3,5,26,.059632704601458336],[5,4,1,27,.0541567984142764],[5,4,2,27,.03282242106227648],[5,4,3,26,.042588270703578866],[5,4,4,26,.05591803947175879],[5,4,5,26,-.000514495990641388],[5,5,1,27,.05881025507836559],[5,5,2,27,.06542472188246407],[5,5,3,26,.04918301708796925],[5,5,4,26,.06307980110690524],[5,5,5,25,.05796567211001963]],query_sha256:"74b67285d0f793c5ec85b20a2777736b8a81582d641290aa0aceec5949d5e0db",retrieved:"2026-11-30T02:47:24.103067+00:00"},"Ar\u2032":{name:"refresh_02_event_ciz",note:"First linked fourth-quarter earnings release in 2024. Market-model OLS uses trading days \u2212150 through \u221221, minimum 100 observations. The event date rolls to the next trading day. Both formats use CRSP\u2019s published legacy value-weight index. Complete 11-session event windows required.",columns:["firms","mean_car_3","mean_car_11","median_car_3"],rows:[[5064,.003273307220846876,.0032436152635138835,-.002732284906203911]],query_sha256:"3d86e66ab85e657287065e52cd17225d89913d3e23ce7116f82886a5c5a92b07",retrieved:"2026-11-30T02:45:22.281829+00:00"},"\u0394C\u2032":{name:"refresh_05_groups_ciz",note:"2024 earnings releases. Compare three-session mean abnormal returns by pre-event beta, below one versus at least one. Standard errors are within-group and assume independent events.",columns:["cohort","n","mean_car3","standard_error"],rows:[["beta < 1",2187,.001978504522353386,.0026694171500776537],["beta >= 1",2877,.004257573297178197,.002948997523094521]],query_sha256:"89ba6ee47780708f1c12efe2c96985a99119390731277770be1e6c15b5bfca36",retrieved:"2026-11-30T02:45:49.374528+00:00"},"MB\u2032":{name:"refresh_03_mb_ciz",note:"December 2025 market equity summed across share classes within PERMCO, divided by positive common equity at the latest 2025 fiscal endpoint. Descriptive retrospective ratio.",columns:["firms","median_market_to_book"],rows:[[4606,1.7388235894479789]],query_sha256:"8eb9f79fb3d0320ef88a5f811914c7d3f235ec5d2be2f1d933c06d2b3f9fb869",retrieved:"2026-11-30T02:45:36.075900+00:00"},"Fy\u2032":{name:"refresh_06_fiscal_ciz",note:"Fourth fiscal quarters ending in 2024. Compare 20 trading sessions before and after the endpoint, excluding the endpoint. Each side requires 20 returns. Daily volatility is the sample standard deviation.",columns:["period","firms","mean_compound","mean_daily_sd"],rows:[["after",945,.05771631237755793,.037886115242442765],["before",5077,-.012058812343482519,.041497613008634936]],query_sha256:"2345cc6c7cdaf50666161f801290f36d5240dc4ea9997cb6366cd0ac17ffb713",retrieved:"2026-11-30T02:46:05.230075+00:00"},"Gi\u2032":{name:"04_gim_ciz",note:"January 2006 return for the published 2006 G-index vintage (Metrick, Yale SOM). Contemporaneous unique ticker matches. Beginning-cap weights. Democracy G \u2264 5 and dictatorship G \u2265 14. One holding month.",columns:["democracy_n","dictatorship_n","democracy_return","dictatorship_return"],rows:[[134,73,.034293235661212416,.03912595421909371]],query_sha256:"92e0ca7165c07e413c90b6b4c76e17e7d230beeba432a616081d1da71c15e1f2",retrieved:"2026-11-30T02:34:10.680636+00:00"},"Pd\u2032":{name:"refresh_07_pead_ciz",note:"2024 quarterly EPS releases. Classify surprises using the last available positive-dispersion I/B/E/S consensus within 90 days before release. Match contemporaneous CUSIPs and sum market-adjusted returns on the next 20 trading days. Same-day reaction excluded.",columns:["signal","events","mean_car20"],rows:[["negative",4516,-.03814314747564216],["positive",8202,.004801640331626432],["zero",680,-.025880123529411766]],query_sha256:"9468dc1ee1ebfd58196306e6f218e303ace3b89369cf0c3da2df45cd7a12b655",retrieved:"2026-11-30T02:46:54.822805+00:00"},"Bm\u2032":{name:"refresh_08_characteristics_ciz",note:"July 2025 benchmark returns from 125 nested portfolios formed in June. Sort by size, prior fiscal-year common book equity over December security capitalization, then 11-month momentum skipping June. Use beginning-cap weights. This adaptation uses full-sample quintiles and unadjusted book-to-market. The original DGTW industry adjustment and NYSE breakpoints differ.",columns:["size_bin","bm_bin","momentum_bin","securities","value_weight_return"],rows:[[1,1,1,32,.09927403863096564],[1,1,2,32,.3652397632663747],[1,1,3,32,.06884994483031555],[1,1,4,32,-.007944082920573867],[1,1,5,32,.060164190236270024],[1,2,1,32,.4673246027273037],[1,2,2,32,-.000770658581839396],[1,2,3,32,.11474514488359651],[1,2,4,31,.09811509955533995],[1,2,5,32,-.0028573174832786726],[1,3,1,32,.36930755777289626],[1,3,2,32,.14564234118872427],[1,3,3,32,-.015230003797986828],[1,3,4,32,.05860355455133539],[1,3,5,32,.12699590338645195],[1,4,1,32,.14399878991862478],[1,4,2,32,.17593235390898965],[1,4,3,31,.11237955147817803],[1,4,4,32,.008918426592875525],[1,4,5,31,.023789805647087534],[1,5,1,31,.010212791664184132],[1,5,2,31,-.04953806404834868],[1,5,3,32,.047765245115048004],[1,5,4,32,.03961701096142648],[1,5,5,31,.02658961102223504],[2,1,1,32,.05839904619744986],[2,1,2,32,-.013902823356070316],[2,1,3,32,.008532232583896916],[2,1,4,32,.008780277679453989],[2,1,5,32,.017173575237183138],[2,2,1,32,.016737216397212006],[2,2,2,32,-.04684373638094265],[2,2,3,31,-.00030393929866865603],[2,2,4,32,.02773603408101604],[2,2,5,31,-.0021803263694168207],[2,3,1,32,.21165072617334416],[2,3,2,32,.04844405880633466],[2,3,3,32,.009029615459351048],[2,3,4,31,.000945030671533311],[2,3,5,28,.024928791990357056],[2,4,1,32,.11059510718818644],[2,4,2,32,.00019346532248029004],[2,4,3,32,-.005429757158910258],[2,4,4,32,.006140935245192387],[2,4,5,31,-.0062754645224156755],[2,5,1,32,.2112109936776116],[2,5,2,32,.0814290570005702],[2,5,3,32,-.03642245204929735],[2,5,4,31,.007875702316225497],[2,5,5,30,-.010089724340181712],[3,1,1,32,.018211943995974048],[3,1,2,32,.05603908857588457],[3,1,3,31,.011058504152160677],[3,1,4,31,.08866380628856049],[3,1,5,32,-.0012077195937351135],[3,2,1,32,.025655084380076614],[3,2,2,32,.06587311901640827],[3,2,3,32,.04885257691519641],[3,2,4,32,.013870141975755087],[3,2,5,32,-.0036795187679165386],[3,3,1,32,.03334279853842401],[3,3,2,32,.03742295248864436],[3,3,3,31,.0067524706793983084],[3,3,4,32,.006044179569313138],[3,3,5,30,.02864566846611924],[3,4,1,32,.06308067463318179],[3,4,2,32,.022089403437100703],[3,4,3,32,-.008121857235202814],[3,4,4,32,-.017916544403299445],[3,4,5,30,-.009976344599319509],[3,5,1,32,.04875270598839501],[3,5,2,32,.04296469125013058],[3,5,3,32,-.0003438685724511229],[3,5,4,32,-.006553435463855273],[3,5,5,31,.00247661469575974],[4,1,1,32,.013556281949539688],[4,1,2,32,.014438901291142744],[4,1,3,32,-.0008922679661976906],[4,1,4,32,.031186470000456507],[4,1,5,32,.045897358716102045],[4,2,1,32,.023883731587598336],[4,2,2,32,.018302191415098097],[4,2,3,32,.032727947875347795],[4,2,4,31,.022044039883834226],[4,2,5,31,-.003948890382761523],[4,3,1,32,.029420103090795176],[4,3,2,32,.0036189218332076554],[4,3,3,32,-.00011064382130988365],[4,3,4,32,.0026668129924922925],[4,3,5,31,.03136963475771038],[4,4,1,32,.041512954742464324],[4,4,2,32,-.003796426761578896],[4,4,3,32,-.006693808924851442],[4,4,4,32,.014465661820659944],[4,4,5,31,.002517672934709476],[4,5,1,32,.06082332261218825],[4,5,2,32,.0027927346099948544],[4,5,3,32,.03719263693331735],[4,5,4,32,-.0031703858296565817],[4,5,5,31,-.007067474162100496],[5,1,1,32,-.000459504674862681],[5,1,2,32,.07775688929098516],[5,1,3,32,.008360655303587662],[5,1,4,32,.01738220079839172],[5,1,5,32,.0032903072721381845],[5,2,1,32,-.033174616064319325],[5,2,2,32,.02775633086922614],[5,2,3,31,-.0026860750715017685],[5,2,4,32,.0242134020681902],[5,2,5,32,-.012960453700842848],[5,3,1,32,.06893145286711751],[5,3,2,32,.048260554691444954],[5,3,3,32,.043456306612993365],[5,3,4,32,-.014609916617511718],[5,3,5,31,.02393140467820276],[5,4,1,32,-.015659328982741916],[5,4,2,32,.004758412661396741],[5,4,3,32,.013985268980225752],[5,4,4,32,.021463408853286854],[5,4,5,31,.0473309915210383],[5,5,1,32,-.02959497839721965],[5,5,2,32,.0025966504667109752],[5,5,3,32,.006879091042078693],[5,5,4,32,-.0018508107882026198],[5,5,5,30,.006705977859715874]],query_sha256:"1d423d02cf1015ef21ebfb1f6f70af8aa1337025c0767cff37a72f4634d00f2f",retrieved:"2026-11-30T02:47:15.069778+00:00"},Ev:{name:"refresh_02_event_legacy",note:"Event-window sensitivity: compare the same eligible firms using [\u22121,+1] and [\u22125,+5] trading days. First linked fourth-quarter earnings release in 2024. Market-model OLS uses trading days \u2212150 through \u221221, minimum 100 observations. The event date rolls to the next trading day. Both formats use CRSP\u2019s published legacy value-weight index. Complete 11-session event windows required.",columns:["firms","mean_car_3","mean_car_11","median_car_3"],rows:[[5064,.0032731046068960597,.0032428421076344588,-.002732310651890525]],query_sha256:"da87c2765660b5ce43bcd0d5ccc9dc56b32fea5bcf848ec9e7097e49f8d5884e",retrieved:"2026-11-30T02:45:33.394182+00:00"},Mo:{name:"refresh_09_momentum_legacy",note:"July 2024 holding month. June formation with July 2023\u2013May 2024 returns. Rank by NYSE 30th and 70th percentiles. Compare equal-weight winner and loser returns.",columns:["losers","winners","loser_return","winner_return"],rows:[[1662,909,.0656416257521059,.0820738503850385]],query_sha256:"d56952080622f989518d246b8b74a5a9a19a464f57fa152a5883b50e25d994b4",retrieved:"2026-11-30T02:47:27.387474+00:00"},QZ:{name:"refresh_10_distress",note:"2026 US-incorporated manufacturers, selected using company-header SIC. Medians on complete five-component original Z-score cases. Age counts whole years since first Compustat observation.",columns:["complete_observations","median_z","median_q","median_observed_age_years"],rows:[[140,3.4480411830400644,2.3571394000580232,31]],query_sha256:"54887713d056eec9ae25588808d38356189717b913a803b4bddf01582fe5f400",retrieved:"2026-11-30T02:47:31.906906+00:00"},PE:{name:"refresh_11_forward_pe",note:"December 2024 positive, unadjusted I/B/E/S FY1 consensus median EPS matched to the contemporaneous raw CRSP closing price. CUSIP matches must identify exactly one security.",columns:["n","median_forward_pe"],rows:[[2613,17.716216216216214]],query_sha256:"423115276e608edee4d8446277ef0c54bc5d7b043294a6a1f9be4a062ec7d721",retrieved:"2026-11-30T02:47:36.499388+00:00"},Su:{name:"19_analyst_surprise",note:"2026 quarterly earnings announcements. The last consensus within 90 days before release is compared with reported EPS and scaled by positive analyst dispersion. Only same-currency releases with at least two estimates enter the sample.",columns:["announcement_month","events","median_scaled_surprise","latest_announcement"],rows:[[1,576,1.0000000000000009,"2026-01-30"],[2,1940,.7207792207792212,"2026-02-28"],[3,989,0,"2026-03-31"],[4,1188,1.000000000000004,"2026-04-30"],[5,2149,.48760330578512384,"2026-05-29"],[6,162,.999999999999998,"2026-06-30"],[7,1236,1.4,"2026-07-31"],[8,2029,.5000000000000004,"2026-08-20"]],query_sha256:"49f73d7b8c16d96d452dda31138d486f66e856ce01480c07ed6bc8f4beb77830",retrieved:"2026-11-30T02:47:43.223799+00:00"},PE2026:{name:"20_ibes_forward_2026",note:"2026 I/B/E/S forward P/E. Unadjusted positive FY1 median EPS and positive USD price from the same ticker and statistical snapshot.",columns:["statpers","firms","median_forward_pe"],rows:[["2026-01-15",588,19.410364872444035],["2026-02-19",1819,16.403361344537817],["2026-03-19",2786,15.625752204345059],["2026-04-16",2784,16.253237290252738],["2026-05-14",2830,15.690909700791629],["2026-06-18",2898,15.965468619880385],["2026-07-16",2818,16.29620765832106],["2026-08-20",2884,16.633838383838384]],query_sha256:"0e34d26beb418d32aa65792a850c0bb8180d68b86132742608a3b67df01701c8",retrieved:"2026-11-30T02:48:09.315109+00:00"},Cr2026:{name:"21_compustat_monthly_2026",note:"2026 Compustat monthly total returns, US-incorporated common issues on NYSE, AMEX and Nasdaq. Prior-month capitalization weights and equal weights. Includes completed calendar months.",columns:["holding_month","securities","cap_weight_return","equal_weight_return"],rows:[["2026-01-31",3906,.014381415484808292,.041000410906298],["2026-02-28",3895,-.006631724577393076,-.006126881386392812],["2026-03-31",3895,-.048882073672030964,-.04663954685494223],["2026-04-30",3890,.1033382060894366,.08954283881748072],["2026-05-31",3887,.05146532344376599,.04432463596604065],["2026-06-30",3886,-.005665577469202337,.027886697375193],["2026-07-31",3890,-.01180514183579725,-.04015401568123393],["2026-08-31",3881,.03087816659895612,.035442002061324404],["2026-09-30",3880,-.007959679965638887,-.05892709381443299],["2026-10-31",3878,-.008901042357468608,-.03737063047962867]],query_sha256:"b1f3c6f625928ccfcc2416b313d5512217a6e0f5ed37e2afeb96f05aead5695d",retrieved:"2026-11-30T02:48:11.897564+00:00"},Sz2026:{name:"22_compustat_sorts_2026",note:"2026 Compustat comparison series. Monthly equal-weight returns using prior NYSE 30th and 70th percentile cutoffs. Size uses previous-month capitalization. Momentum compounds eleven complete months, skipping the most recent month.",columns:["holding_month","small_return","large_return","loser_return","winner_return"],rows:[["2026-01-31",.04678961204481793,.026800799392097265,.052266729655172414,.035977557951482476],["2026-02-28",-.01815229242212924,.024767109589041096,-.03618980674631061,.016265986026200874],["2026-03-31",-.04706215923862581,-.055829923664122136,-.058218959854014596,-.042744835732430146],["2026-04-30",.09311325842178127,.06951782795698924,.07870699854333577,.12643824725738398],["2026-05-31",.05895215097856477,.028872947209653093,.06633435428571428,.038515402643171805],["2026-06-30",.019240254410399258,.015945171641791045,.0029064405444126076,.04607489186923722],["2026-07-31",-.06616408732394366,-.008625562130177514,-.03821820537010159,-.06955994174757281],["2026-08-31",.05073753675777568,.022569221212121213,.06166070936639118,.015216889253486464],["2026-09-30",-.06506008274565116,-.04263034947049924,-.08365868995342648,-.023904604589585172],["2026-10-31",-.08798231359545239,.029902394345238094,-.0804900498034076,-.023783465977605514]],query_sha256:"5a92aeac4dc8bb128a3748e621b5790c58c3db1c83b230832a195112a0f30b4a",retrieved:"2026-11-30T02:48:23.134128+00:00"},Mo2026:{name:"22_compustat_sorts_2026",note:"2026 Compustat comparison series. Monthly equal-weight returns using prior NYSE 30th and 70th percentile cutoffs. Size uses previous-month capitalization. Momentum compounds eleven complete months, skipping the most recent month.",columns:["holding_month","small_return","large_return","loser_return","winner_return"],rows:[["2026-01-31",.04678961204481793,.026800799392097265,.052266729655172414,.035977557951482476],["2026-02-28",-.01815229242212924,.024767109589041096,-.03618980674631061,.016265986026200874],["2026-03-31",-.04706215923862581,-.055829923664122136,-.058218959854014596,-.042744835732430146],["2026-04-30",.09311325842178127,.06951782795698924,.07870699854333577,.12643824725738398],["2026-05-31",.05895215097856477,.028872947209653093,.06633435428571428,.038515402643171805],["2026-06-30",.019240254410399258,.015945171641791045,.0029064405444126076,.04607489186923722],["2026-07-31",-.06616408732394366,-.008625562130177514,-.03821820537010159,-.06955994174757281],["2026-08-31",.05073753675777568,.022569221212121213,.06166070936639118,.015216889253486464],["2026-09-30",-.06506008274565116,-.04263034947049924,-.08365868995342648,-.023904604589585172],["2026-10-31",-.08798231359545239,.029902394345238094,-.0804900498034076,-.023783465977605514]],query_sha256:"5a92aeac4dc8bb128a3748e621b5790c58c3db1c83b230832a195112a0f30b4a",retrieved:"2026-11-30T02:48:23.134128+00:00"},"Mo\u20322026":{name:"22_compustat_sorts_2026",note:"2026 Compustat comparison series. Monthly equal-weight returns using prior NYSE 30th and 70th percentile cutoffs. Size uses previous-month capitalization. Momentum compounds eleven complete months, skipping the most recent month.",columns:["holding_month","small_return","large_return","loser_return","winner_return"],rows:[["2026-01-31",.04678961204481793,.026800799392097265,.052266729655172414,.035977557951482476],["2026-02-28",-.01815229242212924,.024767109589041096,-.03618980674631061,.016265986026200874],["2026-03-31",-.04706215923862581,-.055829923664122136,-.058218959854014596,-.042744835732430146],["2026-04-30",.09311325842178127,.06951782795698924,.07870699854333577,.12643824725738398],["2026-05-31",.05895215097856477,.028872947209653093,.06633435428571428,.038515402643171805],["2026-06-30",.019240254410399258,.015945171641791045,.0029064405444126076,.04607489186923722],["2026-07-31",-.06616408732394366,-.008625562130177514,-.03821820537010159,-.06955994174757281],["2026-08-31",.05073753675777568,.022569221212121213,.06166070936639118,.015216889253486464],["2026-09-30",-.06506008274565116,-.04263034947049924,-.08365868995342648,-.023904604589585172],["2026-10-31",-.08798231359545239,.029902394345238094,-.0804900498034076,-.023783465977605514]],query_sha256:"5a92aeac4dc8bb128a3748e621b5790c58c3db1c83b230832a195112a0f30b4a",retrieved:"2026-11-30T02:48:23.134128+00:00"}};var Ie={MB:[["1961",1.4189596327250333,2],["1962",1.7086322713412623,590],["1963",1.940866962506294,473],["1964",1.9431465947648479,548],["1965",1.9812105757616427,776],["1966",1.491386500059038,1670],["1967",1.9385756326647599,1908],["1968",2.3276014079928196,2408],["1969",1.6211420617440493,2694],["1970",1.3399058701282307,3169],["1971",1.5040517311942374,3493],["1972",1.3813421465594178,3792],["1973",.8529852763396332,3879],["1974",.555741790343933,3920],["1975",.7507655827266759,3866],["1976",.8905315170141459,3831],["1977",.9117611138251099,3789],["1978",.9110041621695386,3994],["1979",.9639028138322291,4354],["1980",1.112545982522815,4544],["1981",1.0858407308693414,5085],["1982",1.1548347114715698,5043],["1983",1.5804969972514482,5400],["1984",1.3879195678777907,5444],["1985",1.5827012522613606,5382],["1986",1.7189547472855584,5612],["1987",1.507711104981879,5791],["1988",1.536185656416729,5546],["1989",1.6211050767352049,5352],["1990",1.2985309575466344,5286],["1991",1.6503007408125656,5391],["1992",1.8079620584834615,5706],["1993",1.8984133654448576,6774],["1994",1.7080573868217175,7190],["1995",1.9065406134378322,7734],["1996",2.0583211699320723,8323],["1997",2.2869607367910807,8277],["1998",1.8230523794698756,8020],["1999",1.8925997073064271,8164],["2000",1.5785876401324788,7972],["2001",1.6540387435020216,7273],["2002",1.4417540756009535,6838],["2003",2.0831712368237807,6631],["2004",2.2509015276769815,6589],["2005",2.2139102366114956,6423],["2006",2.258243515840737,6317],["2007",1.9833456310810464,6254],["2008",1.1982789455025937,5806],["2009",1.5423832143629395,5568],["2010",1.6911731390521267,5560],[2011,1.5051667630615,5497],[2012,1.6239181778969936,5444],[2013,2.0507038878571855,5545],[2014,2.035270844784138,5642],[2015,1.8292360276160475,5466],[2016,2.0116540147084505,5262],[2017,2.0931670020242406,5218],[2018,1.7118421725239616,5217],[2019,1.846668104588741,5168],[2020,2.169376947040498,5415],[2021,2.1973246952018535,5897],[2022,1.5992629638905393,5721],[2023,1.6919488463048293,5494],[2024,1.757522309397984,5368],[2025,1.8478365358112625,5284],[2026,2.3745796863067614,369]],PE:[["1962",19.877674251798563,115],["1963",19.938055881077734,123],["1964",20.65216110559006,135],["1965",17.698019801980198,196],["1966",14.608679347826087,219],["1967",15.977907635701275,1810],["1968",20.22057959411765,2399],["1969",15.022421524663677,2603],["1970",14.319535051741674,2760],["1971",15.923554732484076,3077],["1972",13.638606806277057,3464],["1973",7.8125,3572],["1974",5.403645135416666,3369],["1975",7.249607777429467,3236],["1976",7.910389154193086,3320],["1977",7.672072978044598,3348],["1978",7.233796296296296,3549],["1979",7.231699665789474,3728],["1980",8.82541710069234,3774],["1981",8.560044533919811,3978],["1982",11.127823194236347,3682],["1983",13.141025012820513,3945],["1984",11.374223602484472,3951],["1985",14.444444444444445,3625],["1986",15.678340960471434,3676],["1987",13.5333315,3804],["1988",12.833714438439152,3672],["1989",13.736298951951817,3522],["1990",12.61444397993311,3440],["1991",17.135293131780635,3502],["1992",17.224995420406668,3808],["1993",16.927445493356643,4752],["1994",14.915347810084652,5224],["1995",16.22340425531915,5509],["1996",17.36111111111111,5801],["1997",19.508402045698922,5748],["1998",17.02898550724638,5394],["1999",15.171252927400467,5288],["2000",14.008620689655173,4839],["2001",17.178451178451176,4126],["2002",15.272108843537415,4263],["2003",19.398496240601503,4439],["2004",19.845454545454544,4655],["2005",19.17844112769486,4582],["2006",19.2094304960196,4570],["2007",18.224066390041493,4295],["2008",13.578616352201257,3447],["2009",17.211115253793825,3356],["2010",16.995750708215297,3858],[2011,15.474178403755868,3835],[2012,16.02314814814815,3739],[2013,19.6555481678487,3740],[2014,19.922535211267604,3805],[2015,18.70436983746336,3528],[2016,20.666666666666668,3457],[2017,21.10266149333016,3454],[2018,16.47826086956522,3439],[2019,18.8458858971945,3248],[2020,19.867215041128084,2896],[2021,15.912564575645757,3496],[2022,14.250740682987681,3236],[2023,16.643391521197007,3169],[2024,18.062652563059398,3161],[2025,18.378682249567568,3128],[2026,19.988398196101087,242]],QZ:[["1960",1.2599578991213634,7],["1961",1.564718440602945,102],["1962",1.2852595085822163,678],["1963",1.312520438836546,749],["1964",1.3445966317948597,847],["1965",1.33514336440086,1131],["1966",1.1883031170483462,1895],["1967",1.4052135834768529,2045],["1968",1.5874998302213539,2529],["1969",1.2324442446456787,2770],["1970",1.0974866761017164,3177],["1971",1.1846322537490406,3512],["1972",1.125394021701887,3808],["1973",.9292407472169197,3891],["1974",.8243530011229516,3943],["1975",.8971723248637247,3888],["1976",.9505926487854743,3868],["1977",.9597721838335973,3832],["1978",.9717720120740746,4052],["1979",.9867665801625765,4420],["1980",1.0388074297673144,4649],["1981",1.0350795930925383,5250],["1982",1.06134595293842,5244],["1983",1.256000429080962,5589],["1984",1.1700550376332357,5643],["1985",1.2461669672966826,5637],["1986",1.289306654065899,5892],["1987",1.2035513764791115,6091],["1988",1.2055137627403414,5874],["1989",1.2364942702088808,5694],["1990",1.1192796933769928,5653],["1991",1.2469349802797998,5747],["1992",1.3186454516610806,6022],["1993",1.3676986004795104,7044],["1994",1.2784327220086633,7451],["1995",1.3612060508680683,8157],["1996",1.4415366938900895,8786],["1997",1.4925959986784978,8844],["1998",1.2831911382004173,8732],["1999",1.3398676426351148,8991],["2000",1.219968580617037,8861],["2001",1.262030202146962,8363],["2002",1.1579012585268567,7894],["2003",1.4636019089515044,7540],["2004",1.5583386744965482,7408],["2005",1.5657298093417944,7191],["2006",1.5898800786485803,7048],["2007",1.47853403022449,6918],["2008",1.0939891557112829,6554],["2009",1.2731786702923378,6292],["2010",1.3647722975426906,6218],[2011,1.254460681216028,6167],[2012,1.3133600882089072,6177],[2013,1.525517414795599,6313],[2014,1.510451886329357,6395],[2015,1.3984990440195955,6233],[2016,1.4591409406680254,6007],[2017,1.5040572830526595,5891],[2018,1.3331715564954372,5853],[2019,1.3815100717124196,5789],[2020,1.554852320007869,6038],[2021,1.5723248836953791,6472],[2022,1.2743661153573083,6408],[2023,1.340746705515787,6235],[2024,1.3707707939218907,6111],[2025,1.4050171358381691,5936],[2026,1.6780947375225708,398]],Su:[[1974,-.03624860181397796,878],[1975,-.49247658935673067,3546],[1976,.2867619576157018,4188],[1977,.07708696126811468,5347],[1978,.10669984210173725,5884],[1979,.24844135990884975,6698],[1980,-.33075799440479164,7423],[1981,.021608374900376277,7269],[1982,-.3052188742298027,7018],[1983,.1865968767601247,6657],[1984,.29805508975357997,6477],[1985,-.2922277649420865,6545],[1986,-.026792180633214938,7697],[1987,.18612436849515762,8128],[1988,.11593053671198666,7812],[1989,-.16670217523788988,7650],[1990,-.12700878548973885,8259],[1991,-.08701731456818576,8870],[1992,.13220892223194222,9240],[1993,.06265076122350191,9464],[1994,.030790089649253474,9817],[1995,-.007224090514537099,10533],[1996,-.01501215908323651,11333],[1997,.06702851604908952,12707],[1998,-.04936928098820646,13825],[1999,-.011585466772798075,14705],[2e3,.01675014685157406,16069],[2001,-.17809875714170545,17712],[2002,.1475277487856377,20265],[2003,.016876829640537185,24814],[2004,-.07238453535171602,24406],[2005,-.09347206743788669,23512],[2006,-.07577543459989344,22528],[2007,-.09046443336972554,22001],[2008,-.15693023256484429,21382],[2009,-.1315921826546532,20888],[2010,.22664635735389244,20959],[2011,-.05249179718547693,20342],[2012,-.18414179462172534,19415],[2013,-.05807555031107444,19180],[2014,-.014611571866646588,19216],[2015,-.07094860148093715,19428],[2016,-.01720837680061121,19232],[2017,.029645091116936115,19336],[2018,.04979237488181518,19146],[2019,-.11836113379501745,18535],[2020,-.14198586546376998,18250],[2021,.2632181123155746,18373],[2022,-.1796412344579392,18117],[2023,-.12808960759679777,18353],[2024,.024583112584873095,19385],[2025,.001212225058827181,19352],[2026,.026788936836084704,17526]]};var We={Sz:[[196103,.171348,.07989,1,1],[196104,-.002398,.041898,1,1],[196105,-.074519,-.017241,1,1],[196106,-.056299,-.007366750000000003,4,4],[196107,.020644499999999996,.0637655,4,4],[196108,-.003738749999999999,.06719075000000001,4,4],[196109,-.04624871428571429,-.004682857142857142,7,7],[196110,-.02023542857142857,.031151142857142856,7,7],[196111,.06859014285714285,.06587685714285714,7,7],[196112,.006485468354430379,-.011290615384615387,79,78],[196201,-.02229655696202532,-.046153,79,78],[196202,.016250303797468352,.015915822784810123,79,79],[196203,.0009421749999999993,.0005581250000000008,80,80],[196204,-.07175413750000001,-.06328376250000001,80,80],[196205,-.1030270875,-.0927842625,80,80],[196206,-.08761945000000002,-.089155425,80,80],[196207,.06714779012345677,.06790933333333334,81,81],[196208,.05127059139784948,.018771853658536578,93,82],[196209,-.0659738085106383,-.04791672289156627,94,83],[196210,-.022868553191489366,.004502481927710845,94,83],[196211,.14826023404255323,.11218969879518073,94,83],[196212,-.012686326530612245,.0075103333333333315,98,87],[196301,.07240498000000001,.04858320454545455,100,88],[196302,-.018061400000000002,-.02436754545454545,100,88],[196303,.01625476,.033418136363636365,100,88],[196304,.029143509999999997,.04304727272727272,100,88],[196305,.02796036,.021962659090909095,100,88],[196306,-.007269534653465347,-.021646965909090907,101,88],[196307,-.011940396039603963,.008457303370786517,101,89],[196308,.044456910891089114,.06895489887640449,101,89],[196309,-.01690271568627451,-.018004988888888893,102,90],[196310,.018714627450980393,.024242600000000003,102,90],[196311,.001254950980392156,-.007457633333333333,102,90],[196312,.01101451886792453,.0243738064516129,106,93],[196401,.02796671698113207,.01531859574468085,106,94],[196402,.034452113207547166,.021300340425531916,106,94],[196403,.032656190476190484,.019175663157894738,105,95],[196404,-.01561672380952381,.003748895833333333,105,96],[196405,.017685216981132075,.013753670103092783,106,97],[196406,.03347061682242991,.015962010309278348,107,97],[196407,.01714688679245283,.021867659793814435,106,97],[196408,-.0007341308411214965,-.011433371134020617,107,97],[196409,.03147299074074074,.030775081632653065,108,98],[196410,.019545869158878505,.007663591836734693,107,98],[196411,.011685425925925927,.0081894693877551,108,98],[196412,.00022592372881355922,-.0015117619047619042,118,105],[196501,.0596455593220339,.04781290476190477,118,105],[196502,.04044568644067797,.016718628571428574,118,105],[196503,.005405941176470588,-.014287924528301887,119,106],[196504,.04542163333333334,.027482317757009343,120,107],[196505,.0024200166666666655,-.0033046915887850466,120,107],[196506,-.08246045833333332,-.04698049532710281,120,107],[196507,.029212655737704922,.012132431192660552,122,109],[196508,.05953159836065574,.030397559633027524,122,109],[196509,.0454955035971223,.02906681415929204,139,113],[196510,.06491590714285714,.02481138053097345,140,113],[196511,.043508542857142854,.005554805309734514,140,113],[196512,.046386705555555546,.016030878048780485,180,123],[196601,.055752305555555555,.013991201612903226,180,124],[196602,.034027060439560435,-.015791032258064518,182,124],[196603,-.010246501792114697,-.009041857142857145,279,140],[196604,.055148917562724005,.019819649999999998,279,140],[196605,-.09800194604316545,-.04974642553191489,278,141],[196606,-.001001845117845118,-.008248867132867132,297,143],[196607,-.016543194630872483,-.01420904895104895,298,143],[196608,-.10922511258278146,-.07742343356643358,302,143],[196609,-.020636723270440253,-.008476013698630139,318,146],[196610,-.04162481132075471,.04850512328767123,318,146],[196611,.04859059247648903,.025466075342465748,319,146],[196612,.014327305295950154,.00992939864864865,321,148],[196701,.2056984811320755,.0749383288590604,318,149],[196702,.0506716375,.0037239054054054054,320,148],[196703,.06950966457680251,.04605737583892617,319,149],[196704,.046008659375,.03851071140939598,320,149],[196705,.0015926211180124221,-.04473303333333334,322,150],[196706,.11034741975308641,.014155092715231792,324,151],[196707,.09825034556574923,.045686154362416104,327,149],[196708,.008625506097560976,-.010467311258278147,328,151],[196709,.07160590303030302,.022388198675496688,330,151],[196710,-.010899435435435435,-.03867813071895425,333,153],[196711,-.0012005164179104489,.0016985454545454548,335,154],[196712,.10037632571428572,.03314610191082802,350,157],[196801,.04102321082621083,-.05594528481012658,351,158],[196802,-.06616766011235954,-.03156658860759494,356,158],[196803,-.01760708100558659,.007161132075471698,358,159],[196804,.16380466483516484,.0878617701863354,364,161],[196805,.10522074794520549,.02238633333333333,365,162],[196806,.019675829268292686,.016706660493827165,369,162],[196807,-.028778898907103823,-.025249319018404905,366,163],[196808,.028239834688346892,.014696134146341465,369,164],[196809,.07359823924731182,.04164706024096385,372,166],[196810,.005592822580645164,.01167229518072289,372,166],[196811,.07585867553191489,.06813152095808382,376,167],[196812,.014486471204188485,-.034099898809523806,382,168],[196901,-.007097184210526314,-.0018897455621301779,380,169],[196902,-.09064203403141363,-.05801797633136096,382,169],[196903,.024480350383631718,.024387400000000004,391,170],[196904,.005616007692307693,.019882023255813955,390,172],[196905,.0019007073791348598,-.0022166936416184975,393,173],[196906,-.11708474619289339,-.0650160965909091,394,176],[196907,-.09842780148883375,-.05743476271186441,403,177],[196908,.04443433578431373,.04742097740112994,408,177],[196909,-.028371242647058825,-.023564141242937854,408,177],[196910,.1059731824817518,.07263718539325843,411,178],[196911,-.061704917475728156,-.03213589385474861,412,179],[196912,-.07749847710843373,-.013545961111111107,415,180],[197001,-.02635131116389549,-.08161544751381215,421,181],[197002,.037457610849056605,.07364619337016574,424,181],[197003,-.029023412177985947,-.007220420765027324,427,183],[197004,-.1739246797235023,-.09805196195652174,434,184],[197005,-.09139537070938217,-.062827131147541,437,183],[197006,-.0886080702947846,-.044788369565217395,441,184],[197007,.05101676363636364,.07031006486486487,440,185],[197008,.06541693679458238,.04692809139784947,443,186],[197009,.15471123991031388,.032967475935828876,446,187],[197010,-.07922846188340808,-.016249508021390375,446,187],[197011,-.01667682182628062,.05931140641711229,449,187],[197012,.08491245594713656,.06434994736842105,454,190],[197101,.16073350657894736,.04579180423280424,456,189],[197102,.06235467973856209,.017682794736842106,459,190],[197103,.061024494600431974,.041944226315789465,463,190],[197104,.020444694623655914,.03678669109947644,465,191],[197105,-.05393123010752687,-.03254689528795812,465,191],[197106,-.01663352878464819,.006648917098445597,469,193],[197107,-.06527338559322034,-.040411917525773194,472,194],[197108,.0396095,.043347646153846155,478,195],[197109,-.0024180501043841287,-.00871534693877551,479,196],[197110,-.05709997083333333,-.04326691370558376,480,197],[197111,-.04437482365145228,-.0015214771573604064,482,197],[197112,.12315606543967281,.0893090696517413,489,201],[197201,.14493761914460285,.02112961881188119,491,202],[197202,.04943921951219513,.03095866995073892,492,203],[197203,-.002566368951612901,.006238813725490196,496,204],[197204,.007778434869739478,.010488639024390246,499,205],[197205,-.030421748502994016,.01848911219512195,501,205],[197206,-.0350553126252505,-.027484970873786402,499,206],[197207,-.03639437274549098,-.004675331707317074,499,205],[197208,.0005357584158415852,.04397424637681159,505,207],[197209,-.03794544444444444,-.017114605769230767,504,208],[197210,-.018307609561752987,.021396574162679427,502,209],[197211,.04686466932270916,.05177317703349282,502,209],[197212,-.0257060315581854,-.00027231428571428525,507,210],[197301,-.03312678343949045,-.04689355357142856,628,224],[197302,-.07416462679425838,-.03863242982456141,627,228],[197303,-.030334176656151422,-.007918359649122807,634,228],[197304,-.072678584375,-.04907481659388647,640,229],[197305,-.0952028847352025,-.009335043668122269,642,229],[197306,-.03904556782334384,-.013944534482758621,634,232],[197307,.1483227025316456,.062244828326180265,632,233],[197308,-.05974504739336492,-.02133194017094017,633,234],[197309,.09786143485086342,.07559045064377683,637,233],[197310,.008604750390015601,-.009444935064935064,641,231],[197311,-.20036140595611288,-.12827914163090126,638,233],[197312,-.05649330577223089,.018756629787234042,641,235],[197401,.18466821874999997,.008826246808510638,640,235],[197402,.0024489781931464165,.008523755364806868,642,233],[197403,.011422703416149066,-.027246051502145926,644,233],[197404,-.052178345256609644,-.04967703004291845,643,233],[197405,-.07431843653250775,-.046819021186440685,646,236],[197406,-.02945246604938272,-.036337597457627116,648,236],[197407,-.046569705882352944,-.07427846808510638,646,235],[197408,-.07625844615384615,-.09962460944206011,650,233],[197409,-.08298738871951221,-.10162451063829787,656,235],[197410,.0797202251148545,.18819616810344827,653,232],[197411,-.058154001531393565,-.026344636752136753,653,234],[197412,-.087341856071964,-.024892495762711866,667,236],[197501,.37188184474885844,.14328547899159666,657,238],[197502,.04570324164133738,.056102107296137335,658,233],[197503,.10773939339339339,.03150289743589744,666,234],[197504,.0361413328313253,.04757425847457627,664,236],[197505,.08377114135338348,.05398586864406779,665,236],[197506,.1033237149321267,.06841635021097048,663,237],[197507,-.00577903903903904,-.0653729659574468,666,235],[197508,-.06526139608433736,-.02062330508474576,664,236],[197509,-.040491396396396394,-.04173695726495727,666,234],[197510,.009388383458646614,.06034496186440678,665,236],[197511,.020572772795216743,.03304928813559322,669,236],[197512,-.007882844213649853,-.006510970588235293,674,238],[197601,.2590393722304284,.1262256833333333,677,240],[197602,.13826946277372265,-.0004367076271186446,685,236],[197603,.02076968436578171,.018823834745762713,678,236],[197604,-.02384392105263158,-.010355924050632915,684,237],[197605,-.028104724743777454,-.009699303797468353,683,237],[197606,.023475179300291544,.05581096624472573,686,237],[197607,.0069274818049490546,-.00763246186440678,687,236],[197608,-.02432087627365357,-.0036585732217573226,687,239],[197609,.021401557803468207,.021983066945606693,692,239],[197610,-.028628139568345326,-.023460283333333335,695,240],[197611,.025371771345875545,.008129439834024896,691,241],[197612,.1195362725968436,.06453399586776859,697,242],[197701,.05379395520231214,-.051395390041493766,692,241],[197702,-.009263775539568345,-.022748979253112027,695,241],[197703,.014338126618705038,-.009926715481171546,695,239],[197704,.013391995702005732,.009009285714285714,698,238],[197705,.004236193641618497,-.009970454166666668,692,240],[197706,.06836958092485548,.0475122520661157,692,242],[197707,.006997333333333334,-.01733015,699,240],[197708,-.01831405157593123,-.01382153941908714,698,241],[197709,.007529583333333334,-.006425716049382716,696,243],[197710,-.02690650722543353,-.04138626229508195,692,244],[197711,.09415669868995631,.04345267901234568,687,243],[197712,.016404338571428572,-.0007373606557377048,700,244],[197801,-.005396472383720933,-.05882295081967213,688,244],[197802,.028231233576642333,-.017229999999999995,685,245],[197803,.08883235578330892,.040476461538461544,683,247],[197804,.09218323211678832,.08816233870967742,685,248],[197805,.07282541434846267,.022870684000000002,683,250],[197806,-.003469141007194246,-.009375342741935485,695,248],[197807,.05861417774566474,.059082661354581685,692,251],[197808,.1165633782234957,.029788016064257024,698,249],[197809,-.0005057563739376777,-.01556880321285141,706,249],[197810,-.22338914387464387,-.10732056972111555,702,251],[197811,.06745490764790765,.024901533864541827,693,251],[197812,-.0028809416785206265,.009005873015873016,703,252],[197901,.11595710227272725,.04920057707509881,704,253],[197902,-.025261267983074757,-.037992392857142857,709,252],[197903,.09144046514935988,.061865354330708666,703,254],[197904,.02949300988700565,-.004336640316205532,708,253],[197905,-.009743198863636364,-.010559933333333334,704,255],[197906,.056840403927068725,.05276523735408559,713,257],[197907,.019841071428571427,.019487980468750003,714,256],[197908,.08809137746478873,.06183691828793774,710,257],[197909,-.010767279661016947,-.0027769922178988334,708,257],[197910,-.10481190267983075,-.07600797276264591,709,257],[197911,.0716191983002833,.061995811538461544,706,260],[197912,.07385440452616691,.029197280303030308,707,264],[198001,.11273495211267608,.05036171535580525,710,267],[198002,-.021944587323943655,-.03073988345864662,710,266],[198003,-.172515609375,-.08997751685393257,704,267],[198004,.059245048295454524,.05200407865168539,704,267],[198005,.072172328125,.06392103370786517,704,267],[198006,.03685765254237289,.030342794776119404,708,268],[198007,.11333228471248245,.0803065,713,268],[198008,.08592182937062938,.010988276119402987,715,268],[198009,.04048288403819918,.02534649814126394,733,269],[198010,.04462618741450069,.011742891791044778,731,268],[198011,.04649878925619834,.09032884014869888,726,269],[198012,-.03892221362229102,-.008527160447761192,969,268],[198101,.016963490256410255,-.04188936630036629,975,273],[198102,.005562747692307692,.016313722627737226,975,274],[198103,.09193532933579335,.06210029710144928,1084,276],[198104,.05523202638762511,-.007377344202898555,1099,276],[198105,.04273177186654644,.014198223826714802,1109,277],[198106,-.0015297256778309424,-.019791074999999998,1254,280],[198107,-.023960246835443035,-.00972661921708185,1264,281],[198108,-.0876776737089202,-.05650674642857143,1278,280],[198109,-.10013792034757421,-.055017046263345186,1381,281],[198110,.08831245863570389,.06569141549295775,1378,284],[198111,.027388446518305822,.04050000706713781,1393,283],[198112,-.015621685342019544,-.02990941924398625,1535,291],[198201,-.00944379794079794,-.021068486301369864,1554,292],[198202,-.041216067992302756,-.04093083561643835,1559,292],[198203,-.008741264499681326,-.00920592857142857,1569,294],[198204,.06294310120177103,.04792710169491525,1581,295],[198205,-.01437093694267516,-.04255355932203391,1570,295],[198206,-.029958626429479045,-.01592617288135593,1574,295],[198207,-.012243699745547076,-.025239909090909087,1572,297],[198208,.05225273127753302,.13484612709030097,1589,299],[198209,.04378845517241379,.009106923076923078,1595,299],[198210,.14836715630885128,.13303122818791946,1593,298],[198211,.12243910081402633,.04923409698996655,1597,299],[198212,.033326547503045076,.01102563422818792,1642,298],[198301,.11888061716372489,.034646715719063546,1643,299],[198302,.07330408843125379,.03202062207357859,1651,299],[198303,.054726368955223884,.03464198671096346,1675,301],[198304,.08971425814091179,.06344713157894737,1689,304],[198305,.11596773848878394,.014159781758957653,1694,307],[198306,.05372659438924605,.029382849673202614,1711,306],[198307,-.020984131382673552,-.03531820064724919,1743,309],[198308,-.039037225154407634,.002955201277955272,1781,313],[198309,.0058898654684095865,.022407977707006373,1836,314],[198310,-.05786253246753247,-.01962295846645367,1848,313],[198311,.03858842255005268,.030908064516129034,1898,310],[198312,-.016394800000000005,-.013990727564102565,1950,312],[198401,.01287878592964824,-.016359958730158733,1990,315],[198402,-.0606280850642928,-.04907667619047619,2022,315],[198403,.008923711603273952,.022224388012618296,2077,317],[198404,-.018827612440191387,-.0005862601880877741,2090,319],[198405,-.0493919159943047,-.05797096845425868,2107,317],[198406,.01856847583294228,.028868548286604363,2131,321],[198407,-.050383307159353345,-.01446629938271605,2165,324],[198408,.10454441556064073,.11430078461538462,2185,325],[198409,-.002328591594335314,-.0012118389057750758,2189,329],[198410,-.019506619025944475,.013837386018237082,2197,329],[198411,-.03484925531914895,-.004333242331288343,2209,326],[198412,.009712546600630347,.032767938837920486,2221,327],[198501,.154559798379838,.0768206758409786,2222,327],[198502,.05345205568028737,.019380018181818184,2227,330],[198503,-.01158145327942498,.0044928878787878785,2226,330],[198504,-.013386978494623659,-.0011396737804878058,2232,328],[198505,.02461939839213936,.07090819277108433,2239,332],[198506,.0035570547884187084,.02176470870870871,2245,333],[198507,.03279581401498457,-.011416680597014926,2269,335],[198508,.0002265599647266322,-.005305435820895523,2268,335],[198509,-.05474632895888013,-.04570881791044776,2286,335],[198510,.022380146765089013,.053426471810089034,2303,337],[198511,.06262238809831826,.0747174970414201,2319,338],[198512,.04004359735832978,.041715624633431085,2347,341],[198601,.050068646562631804,.023029136231884056,2371,345],[198602,.06408110384128324,.08616865706051874,2369,347],[198603,.052861082641196,.05471129682997118,2408,347],[198604,.02649760430463576,-.018267258522727273,2416,352],[198605,.04043372247237003,.05436363352272728,2443,352],[198606,.012093083467094704,.013408456582633054,2492,357],[198607,-.08357496642969983,-.05379645054945054,2532,364],[198608,.012553916407465006,.0716938602739726,2572,365],[198609,-.058884458460365864,-.08966239344262296,2624,366],[198610,.02604888792779241,.06663463760217983,2659,367],[198611,-.0027519624447717257,.012306297002724797,2716,367],[198612,-.03440666424154237,-.03526318378378378,2749,370],[198701,.12519206478167502,.1331265695187166,2794,374],[198702,.08841906666666667,.04799657559681697,2820,377],[198703,.03625134703196347,.013186039370078739,2847,381],[198704,-.01969924143894846,-.02341074015748032,2891,381],[198705,.002214460061707233,.002819106770833333,2917,384],[198706,.02129460969820278,.04701255324675325,2949,385],[198707,.0296270736421193,.046855928020565554,3001,389],[198708,.017895782465392217,.036499433673469396,3034,392],[198709,-.011810296706879688,-.017304348484848485,3067,396],[198710,-.295262090529695,-.22460951889168762,3115,397],[198711,-.058506802247191014,-.07151626329113925,3115,395],[198712,.034639330786373775,.08278935264483628,3141,397],[198801,.08848485668789809,.044184963054187176,3140,406],[198802,.07219647323135756,.05211342997542997,3138,407],[198803,.04770888160810383,-.022523221130221132,3159,407],[198804,.01860532994923858,.003022290953545232,3152,409],[198805,-.02179159657469077,.0024399564164648913,3153,413],[198806,.05334135921717172,.05793869417475729,3168,412],[198807,.0015869999999999999,-.011544980676328502,3188,414],[198808,-.02222031345613487,-.02331408788598575,3203,421],[198809,.02050574565756824,.042752011904761904,3224,420],[198810,-.016910063895781643,.013550477434679334,3224,421],[198811,-.03805369327602089,-.021344644549763037,3257,422],[198812,.03238712103480136,.01887408076009501,3247,421],[198901,.06386421797615408,.06765453349282297,3271,418],[198902,.006727458881076126,-.014483992840095468,3271,419],[198903,.02372550867579909,.0255081682464455,3285,422],[198904,.03437376057213931,.049981774818401936,3216,413],[198905,.03410085448340056,.04521168446601942,3223,412],[198906,-.010713027941633034,-.002048929782082325,3221,413],[198907,.02519348949969117,.08256834688995214,3238,418],[198908,.023513643920595535,.0266321514423077,3224,416],[198909,.006248829253176326,-.007301631578947369,3227,418],[198910,-.056878574835268286,-.03501623261390887,3187,417],[198911,-.00962417757009346,.016909014251781474,3210,421],[198912,-.017690243066375816,.02033045933014354,3209,418],[199001,-.04621100310366233,-.07268301184834124,3222,422],[199002,.021969616651133887,.016576542168674702,3219,415],[199003,.027377846296870154,.02054781145584726,3227,419],[199004,-.0211432533291059,-.03592937264150943,3154,424],[199005,.04585589357053683,.09510905035971223,3204,417],[199006,.0111757558393024,-.008515819905213268,3211,422],[199007,-.03130790074211503,-.017768491803278687,3234,427],[199008,-.12116067252543943,-.09330613286713285,3243,429],[199009,-.08453534269836366,-.06588302369668246,3239,422],[199010,-.06346092201412343,-.01954816121495327,3257,428],[199011,.03256243311708372,.08650882175925927,3237,432],[199012,-.009951487751937986,.03768899771167048,3225,437],[199101,.11096309819201995,.05819731177829099,3208,433],[199102,.16226055534825873,.07352255606407324,3216,437],[199103,.09784978216283405,.03098899084668192,3218,437],[199104,.03394930440291416,.008092163636363635,3157,440],[199105,.03137784304511278,.04854364943820225,3192,445],[199106,-.03847952377991918,-.051251216517857134,3217,448],[199107,.02932417747858017,.04702268,3268,450],[199108,.029759742979242988,.026177150442477874,3276,452],[199109,.012057120073327222,-.010348980176211454,3273,454],[199110,.030892110770174903,.01751641098901099,3259,455],[199111,-.02361109137670197,-.03973197844827586,3305,464],[199112,.025826319976076553,.11513055769230769,3344,468],[199201,.21012335966487133,.001153985232067511,3342,474],[199202,.06552991827065442,.017372578059071737,3377,474],[199203,-.01559708611599297,-.027175650423728815,3414,472],[199204,-.04676438746355684,.016744584388185654,3430,474],[199205,.004235546435671683,.004668840764331209,3521,471],[199206,-.04795958979419227,-.01764337894736842,3547,475],[199207,.02518359021406728,.04348043958333333,3597,480],[199208,-.02609093272677144,-.02084532304526749,3627,486],[199209,.011733554678998911,.01843287885010267,3676,487],[199210,.0207740339951047,.020419824130879345,3677,489],[199211,.08692073497854076,.04385757926829268,3728,492],[199212,.04330521522029373,.020742613034623214,3745,491],[199301,.08333404945781536,.015737594377510038,3781,498],[199302,-.018253804450261778,.004984383697813121,3820,503],[199303,.026200158832644628,.028903013888888884,3872,504],[199304,-.016420886428019574,-.024499449704142015,3883,507],[199305,.03850700606366851,.0279331702970297,3958,505],[199306,.009905461538461535,.00689084765625,4004,512],[199307,.014072303921568625,.0014633112840466923,4080,514],[199308,.03619578262979136,.044945456813819576,4122,521],[199309,.03326604601006469,.0010825973025048177,4173,519],[199310,.050895932857142855,.009119392720306515,4200,522],[199311,-.02517766008462623,-.017461255639097742,4254,532],[199312,.0024841768236380435,.026730198487712662,4332,529],[199401,.05575938219302219,.028452131826742,4414,531],[199402,-.0062409312683698835,-.02076460223048327,4423,538],[199403,-.04224912877442274,-.04315031156716419,4504,536],[199404,-.020467764218540085,.00862493843283582,4466,536],[199405,-.0009648880300353354,.006808597014925375,4528,536],[199406,-.02784853476169655,-.031027763837638368,4574,542],[199407,.009057172026764515,.03158778427787934,4633,547],[199408,.035640289003658274,.046959184842883556,4647,541],[199409,.013782996567996572,-.02425360256410257,4662,546],[199410,-.00023660806174957097,.012300709090909094,4664,550],[199411,-.043197905290102395,-.03816062186379929,4688,558],[199412,-.023344758157389636,.009928528571428572,4689,560],[199501,.04086541475444993,.02475417605633803,4663,568],[199502,.026821011782347897,.04643319039145907,4668,562],[199503,.01587311203585147,.02680215425531915,4686,564],[199504,.026846620628986153,.015261469534050182,4547,558],[199505,.019890698936401125,.03418543783783783,4607,555],[199506,.05967830611805258,.029022364452423698,4642,557],[199507,.0630130055496265,.04236691943957969,4685,571],[199508,.04123816341829086,.015231880622837373,4669,578],[199509,.030586383340416492,.03087791156462585,4706,588],[199510,-.049437773974059115,-.01370079018612521,4703,591],[199511,.005043126458731169,.05083441778523489,4713,596],[199512,.004671389542209158,.008930551782682516,4762,589],[199601,.03557683813700919,.02698585950413223,4788,605],[199602,.04052113998323554,.017875427860696517,4772,603],[199603,.028920180133277792,.013947074750830568,4802,602],[199604,.07334852344578827,.023924816806722694,4713,595],[199605,.08619887313589583,.0189629632721202,4761,599],[199606,-.040150849095394736,-.010522785478547857,4864,606],[199607,-.09481426744891766,-.058491324058919804,4943,611],[199608,.04349790431668986,.03754375993377484,5027,604],[199609,.024240683197778213,.05360651307189543,5041,612],[199610,-.033511790831514184,.009035803889789302,5039,617],[199611,.013479588947471194,.06867554267310788,5121,621],[199612,-.008062808988764044,-.01641938019169329,5162,626],[199701,.07876268216300332,.04135348248407643,5141,628],[199702,-.0156562068696331,.0027996624405705233,5124,631],[199703,-.056113537076068205,-.042702936908517355,5219,634],[199704,-.039887572832710834,.03102560322580645,5087,620],[199705,.09036191741507223,.07300545941558442,5122,616],[199706,.044520356640625,.03476616826923078,5120,624],[199707,.0449058293774319,.08513115141955835,5140,634],[199708,.044876368288914656,-.02155801572327044,5178,636],[199709,.09425129402697496,.05387782334384859,5190,634],[199710,-.013594281359223295,-.03722642946708463,5150,638],[199711,-.03143957823654255,.02795290639625586,5183,641],[199712,-.04947502868068834,.024951922480620153,5230,645],[199801,.024386330376084862,-.010521175840978595,5185,654],[199802,.057763582383619866,.07947080213089802,5177,657],[199803,.05083895532118888,.04836779541984732,5215,655],[199804,.037366698486377393,.005280720496894409,4955,644],[199805,-.04563961367726456,-.03136179629629629,5001,648],[199806,-.043465014813351764,.02122234355828221,5063,652],[199807,-.05517054062561478,-.03883290490341753,5083,673],[199808,-.20840691767028632,-.15988367259259256,5065,675],[199809,.02864885457419481,.06784931784107946,5061,667],[199810,.022250375504439066,.07712345468277947,4956,662],[199811,.09514288979926258,.05325308689024391,4882,656],[199812,.008001975483066692,.056076104387291985,4813,661],[199901,.10135331199831009,.014634223042836042,4734,677],[199902,-.04376751471535982,-.03183792989985694,4655,699],[199903,-.02232565348032858,.03415895210449928,4626,689],[199904,.08839825446224253,.0836688838235294,4370,680],[199905,.041018081568274,-.010576946428571429,4438,672],[199906,.029912529817534488,.03958463582089552,4494,670],[199907,.02338381028016766,-.03514306367583213,4533,691],[199908,-.0357064468743097,-.020852842939481267,4527,694],[199909,-.019497089297584754,-.03265059148936171,4513,705],[199910,-.015147201339285717,.06515846935933148,4480,718],[199911,.1156872051983584,.04545656551724138,4386,725],[199912,.08313147083626142,.08615394757536042,4269,763],[200001,.09935065032135207,-.044376700757575764,4201,792],[200002,.1474139141536965,.06602681180811806,4112,813],[200003,-.006917754090108231,.021188152993348117,3973,902],[200004,-.10222727838258162,-.059457667087011355,3858,793],[200005,-.076885488183161,-.031535974462365585,4062,744],[200006,.08227552307692304,.040987264623955424,4160,718],[200007,-.018962299877300606,-.013004054232804232,4075,756],[200008,.05230207037840443,.09719417647058824,4149,748],[200009,-.04159316505791506,-.034436303547963204,4144,761],[200010,-.08068675697115382,-.022428553306342778,4160,741],[200011,-.13780816874699955,-.11210435244755244,4166,715],[200012,-.058042623537669626,.06284389639639641,4274,666],[200101,.3395215071646698,.03562410518292683,4257,656],[200102,-.07701727645215717,-.08867277627627626,4149,666],[200103,-.07588485583038868,-.0714778092948718,4245,624],[200104,.0712763787916771,.09681171524288106,3989,597],[200105,.09248058584600048,.011499256756756759,4013,592],[200106,.016542050775387687,-.013862567434210526,3998,608],[200107,-.025065753926701573,-.024031410509031202,4011,609],[200108,-.035963201000000014,-.05267145945945948,4e3,592],[200109,-.1297984326826827,-.12227099137931034,3996,580],[200110,.0934013937027708,.02866647619047619,3970,567],[200111,.07730465727459018,.08804752487135506,3904,583],[200112,.06995895333680917,.027598000000000008,3836,578],[200201,.03643996687697161,-.009195351819757367,3804,577],[200202,-.04546217385586533,-.022869473776223778,3802,572],[200203,.08607149868628482,.058555589511754075,3806,553],[200204,.008889345825296224,-.03317400542495479,3629,553],[200205,-.021454606690045862,-.010890877094972069,3707,537],[200206,-.06976301047542306,-.07631675842696628,3723,534],[200207,-.12057435640138407,-.09344107850467291,3757,535],[200208,-.0002759701853344074,.0029903933209647483,3723,539],[200209,-.08711936190992944,-.09749069387755102,3686,539],[200210,.04300062370005474,.061072299445471344,3654,541],[200211,.15052429255466374,.06845637316176471,3613,544],[200212,-.051691971724524076,-.04828669413919414,3572,546],[200301,.014562284755244759,-.01887825645756458,3575,542],[200302,-.026188711462450595,-.018638416666666664,3542,540],[200303,.012278009431266078,.004240959409594096,3499,542],[200304,.10821800391330527,.07967820037453181,3322,534],[200305,.1629819604197901,.0833802363977486,3335,533],[200306,.07403771664167916,.008577597014925371,3335,536],[200307,.08756308894230767,.02644198884758365,3328,538],[200308,.052092033030303034,.03724595176252318,3300,539],[200309,.04437998539701856,-.017396069724770643,3287,545],[200310,.08678189948059883,.07381307620817844,3273,538],[200311,.041976420746634026,.021406418348623855,3268,545],[200312,.03701154305853509,.03761914156079855,3263,551],[200401,.09141870980511571,.019438913443830575,3284,543],[200402,.00856929314057213,.019117160220994474,3251,543],[200403,.0014367038731320527,-.006911115027829313,3279,539],[200404,-.02916359675881792,-.019506325842696633,3147,534],[200405,-.008969163750000002,.01910679472693032,3200,531],[200406,.02210224775193798,.02387565298507463,3225,536],[200407,-.0705795221402214,-.04309742401500938,3252,533],[200408,-.017712377730582523,.0007656003752345218,3296,533],[200409,.04368033212341198,.032280140977443604,3306,532],[200410,.017199388149939543,.020593615094339626,3308,530],[200411,.09698946279987854,.05606623220973784,3293,534],[200412,.07080743808944326,.03746267984934087,3287,531],[200501,-.03831299056316591,-.02417061985018727,3285,534],[200502,.003868510547233261,.02344314393939394,3271,528],[200503,-.03534718223443222,-.009618115671641793,3276,536],[200504,-.06344450998751562,-.027038992438563326,3204,529],[200505,.04773630700123916,.04413171128107074,3228,523],[200506,.038478935056940604,.018876456603773583,3249,530],[200507,.07228925099479645,.048954683712121194,3267,528],[200508,-.010570912618392908,-.008179914933837426,3273,529],[200509,.004547541679389313,.011323047258979205,3275,529],[200510,-.03407376072303922,-.021628291984732827,3264,524],[200511,.03190261951518871,.04103934082397004,3259,534],[200512,.010904091497227354,.007282003724394786,3246,537],[200601,.08639984040904866,.03943894029850747,3227,536],[200602,.00766908330742928,-.0010053383742911158,3217,529],[200603,.046976830831769865,.01887368939393939,3198,528],[200604,.005992111753371866,.012886172480620154,3114,516],[200605,-.051213672594474444,-.03124915,3149,520],[200606,-.011937637081490843,.0017046328871892925,3166,523],[200607,-.03665674733542319,-.01458071730769231,3190,520],[200608,.020592811426787382,.0243303339731286,3203,521],[200609,.006351025913206371,.020959290630975142,3203,523],[200610,.051452426162972215,.037579192307692307,3203,520],[200611,.02533804319248826,.02725043869731801,3195,522],[200612,.018409768437499998,.007094425,3200,520],[200701,.02197308940293842,.026993136015325672,3199,522],[200702,.003331757851758794,-.004131601532567049,3184,522],[200703,-.0013852833333333333,.009547924271844659,3180,515],[200704,.01808675073218353,.04086175149105368,3073,503],[200705,.016532392616372394,.038325762000000006,3115,500],[200706,-.0035835332696593446,-.01865158217821782,3141,505],[200707,-.052957808935361214,-.03234971428571429,3156,511],[200708,-.017909448471478098,.005648994117647058,3173,510],[200709,.011823535748331743,.034317636893203884,3147,515],[200710,.007119495524296676,.021637317120622567,3128,514],[200711,-.09478787081339714,-.044946335305719926,3135,507],[200712,-.01723776101640399,-.008035598019801981,3109,505],[200801,-.04890259538313562,-.06025368359375,3119,512],[200802,-.02492220825335892,-.021727748514851482,3126,505],[200803,-.03385720950255102,-.016719328063241105,3136,506],[200804,.012487890999999997,.05967036746987952,3e3,498],[200805,.02960515611534637,.033374118473895584,3017,498],[200806,-.09556567958913187,-.08135124497991968,3018,498],[200807,.011962215882549218,-.020338202,2997,500],[200808,.022150728638184243,.011934386454183267,2996,502],[200809,-.11146118227593152,-.12730636454183267,2979,502],[200810,-.21458446286293048,-.2022507749003984,2962,502],[200811,-.15808727990264262,-.08483686390532544,2876,507],[200812,.02011566654829546,.028956765531062124,2816,499],[200901,-.016201223491610135,-.0711828202020202,2801,495],[200902,-.12427214152633467,-.09827507815631263,2791,499],[200903,.1456529981831395,.08959039520958084,2752,501],[200904,.24594457727975264,.12176205858585859,2588,495],[200905,.12453225260804765,.05031580777096114,2684,489],[200906,.05146460978342046,-.0026079898989898997,2678,495],[200907,.0880500558659218,.08162283669354839,2685,496],[200908,.0812207935796939,.036703022267206474,2679,494],[200909,.07636648666666666,.05053375862068965,2700,493],[200910,-.06987323390718561,-.032110672727272735,2672,495],[200911,.005262664173522812,.051276573440643854,2674,497],[200912,.06747866565923687,.043701374749499,2647,499],[201001,.0051196156744536545,-.03574290656063618,2654,503],[201002,.033710979397176655,.04366723320158103,2621,506],[201003,.07935760942889994,.06523444246031745,2609,504],[201004,.09315683629893239,.02733518562874251,2529,501],[201005,-.08544078815221655,-.0741543188118812,2549,505],[201006,-.08076899178403757,-.05824657338551858,2556,511],[201007,.047143886444007854,.07342383783783785,2545,518],[201008,-.07380171921568626,-.04500976608187134,2550,513],[201009,.10304959647058824,.10248294716242662,2550,511],[201010,.047952299960738125,.041309236328125006,2547,512],[201011,.017904617986470354,.015758192233009706,2513,515],[201012,.0907018642370845,.06615742248062015,2497,516],[201101,.019761497184231692,.020252551257253382,2486,517],[201102,.039431145090180364,.037869147001934236,2495,517],[201103,.007885570397111913,.011705812741312742,2493,518],[201104,.006506975344755535,.03205644554455446,2393,505],[201105,-.02469774937238494,-.005141415506958249,2390,503],[201106,-.031472025865665415,-.016910408284023667,2397,507],[201107,-.017408114297589358,-.032947489278752434,2406,513],[201108,-.1026708753117207,-.064052833984375,2406,512],[201109,-.10986827554438862,-.085304681640625,2388,512],[201110,.10743731572273882,.12272965490196078,2366,510],[201111,-.027582580932203386,-.0037722627450980386,2360,510],[201112,.0009889756618274967,-.003409191406250001,2342,512],[201201,.10624573347732182,.057545596039603956,2315,505],[201202,.04014896277056276,.0459743515625,2310,512],[201203,.039281164782608693,.023946401941747575,2300,515],[201204,-.012681006729475098,-.007396978303747534,2229,507],[201205,-.07092844409799554,-.06803559454191033,2245,513],[201206,.04261929464285715,.03147794777562863,2240,517],[201207,-.011833918091809182,777432432432441e-19,2222,518],[201208,.02492622881355932,.02951612524084778,2242,519],[201209,.04633645982142856,.024518352601156066,2240,519],[201210,-.02462766173171826,-.007923508704061897,2229,517],[201211,-.004969501788908765,.01301346138996139,2236,518],[201212,.02415706882591093,.020685282149712093,2223,521],[201301,.0753324814814815,.06677263495145633,2214,515],[201302,.00969759020852221,.012769477582846005,2206,513],[201303,.04282429859537834,.046532955684007705,2207,519],[201304,-.0033468863849765262,.014131085603112842,2130,514],[201305,.05452984483557202,.026417549707602336,2159,513],[201306,.005050189512419504,-.012020099029126215,2174,515],[201307,.07935876484123332,.06017274563106797,2173,515],[201308,-.018185129655172407,-.022160715116279067,2175,516],[201309,.06276700276370335,.043016011538461546,2171,520],[201310,.02053846907924874,.037265017307692314,2183,520],[201311,.04838577509124087,.02341095938104449,2192,517],[201312,.032357532723112134,.03285377220077221,2185,518],[201401,.018736071232876707,-.028460710424710427,2190,518],[201402,.043565068129858255,.055035043893129756,2187,524],[201403,.0012483816029143897,-.0025599351145038167,2196,524],[201404,-.055088778903731005,-.004201152215799615,2171,519],[201405,-.0083768821656051,.023074788349514555,2198,515],[201406,.05160918670886076,.029090996131528053,2212,517],[201407,-.052576997307001785,-.022636863198458573,2228,519],[201408,.03611204587973274,.04472792613636364,2245,528],[201409,-.049783660452729694,-.024064138576779026,2253,534],[201410,.019598809673085537,.0283460977443609,2233,532],[201411,-.01259892502258356,.028428029850746266,2214,536],[201412,.025490218453188596,.0014924429906542063,2211,535],[201501,-.03508626833712985,-.02401575461254612,2195,542],[201502,.06649833987226278,.06255556261682242,2192,535],[201503,-.0029486434108527116,-.005576752788104091,2193,538],[201504,.005548779015784582,.0007007893738140427,2154,527],[201505,.006211264073226545,.013070437262357416,2185,526],[201506,.0016101431192660544,-.01734100756143667,2180,529],[201507,-.048386840919540236,.009623985018726593,2175,534],[201508,-.03644663275547446,-.05540664760147601,2192,542],[201509,-.06472573801916934,-.03663080591497229,2191,541],[201510,.04176099263012437,.06987725139664804,2171,537],[201511,.030020291399817024,.003190638888888889,2186,540],[201512,-.04836859317343174,-.02663145504587155,2168,545],[201601,-.10549990553745928,-.06485384249084249,2149,546],[201602,-.004823452325035229,.010262280898876404,2129,534],[201603,.08245946280602638,.07454989849624061,2124,532],[201604,.049094310460652595,.013536986434108526,2084,516],[201605,-.003378943396226419,.017852048262548263,2120,518],[201606,-.0029134081728511003,.00037529750479846423,2129,521],[201607,.06182593155180499,.041479876923076926,2133,520],[201608,.02803105182072829,.006842013435700577,2142,521],[201609,.03322684035580525,.0035040210727969347,2136,522],[201610,-.06740150865699579,-.02030935589941973,2137,517],[201611,.08939633348902383,.05746443181818182,2141,528],[201612,.02376547368421052,.009723068441064638,2147,526],[201701,.014359816470588233,.026411195402298852,2125,522],[201702,.01487236308125881,.03450937022900763,2129,524],[201703,.007535162316089228,-.0005211453154875718,2107,523],[201704,-.004461121536217792,.010252792706333974,2057,521],[201705,-.03316267163461538,.01210470712909441,2080,519],[201706,.04689386941910706,.008078522988505747,2083,522],[201707,-.012450412970910823,.017787076045627376,2097,526],[201708,-.019196682358535427,-.002243335877862595,2103,524],[201709,.08959566172248803,.030725204545454545,2090,528],[201710,-.007818278044103549,.019646612595419846,2086,524],[201711,.03237452709832134,.0375073896353167,2085,521],[201712,.013830614093959736,.012912339694656489,2086,524],[201801,.025049389076848717,.05243648288973384,2069,526],[201802,-.041182268175252765,-.038842662878787876,2077,528],[201803,.015216575903614455,-.009255110486891385,2075,534],[201804,.010468833497053043,.0028387328244274803,2036,524],[201805,.05950282191780822,.017627566731141197,2044,517],[201806,.011800908345393152,.00680439923224568,2073,521],[201807,-.010947481552467657,.031026038240917785,2087,523],[201808,.032813390706495964,.02780521223709369,2109,523],[201809,-.019062994729276472,.0009567013232514175,2087,529],[201810,-.10724808089995212,-.08023828733459357,2089,529],[201811,-.020371546889952147,.024322904761904757,2090,525],[201812,-.14400051774428782,-.09741524385633271,2057,529],[201901,.16323620370370373,.09801403962264152,2052,530],[201902,.05382229883945841,.039616165427509294,2068,538],[201903,-.017393423133235723,.008083790566037736,2049,530],[201904,.014069922339889056,.0399099981060606,1983,528],[201905,-.0834083714001986,-.06554839508506616,2014,529],[201906,.03845221549155909,.0750630471698113,2014,530],[201907,-.02509869801980198,.013845470037453182,2020,534],[201908,-.05820418973105134,-.02947340934579439,2045,535],[201909,.022474744913151365,.01673116326530612,2015,539],[201910,-.011244898330058938,.014576669741697416,2036,542],[201911,.03469166929911154,.04314733951762523,2026,539],[201912,.06959176785714286,.022428205175600742,2016,541],[202001,-.004571931602596109,-.0076590971962616815,2003,535],[202002,-.06256796276067528,-.08196923163841807,2014,531],[202003,-.23934545020120715,-.1659258878504673,1988,535],[202004,.21774244415312002,.14118380514705886,1907,544],[202005,.08677610243145371,.07610802197802198,1933,546],[202006,.09831629160146065,.015316108303249096,1917,554],[202007,.03833681653746771,.05953094353369762,1935,549],[202008,.04421260478128179,.04281908718861209,1966,562],[202009,-.026130104303797468,-.015921289330922243,1975,553],[202010,.0030148482412060296,-.0038296565836298934,1990,562],[202011,.23406293346573986,.140468375,2014,560],[202012,.11832311160493827,.04470421708185054,2025,562],[202101,.1678718324297684,-.006101173758865248,2029,564],[202102,.10986803644314871,.04042711681415929,2058,565],[202103,.007547035305343513,.03469681184668989,2096,574],[202104,-.002667498097050425,.04616574652777778,2102,576],[202105,.017207735199632857,.008861641608391608,2179,572],[202106,.039561938793879384,.016832550699300702,2222,572],[202107,-.061155051971326174,.004333940374787054,2232,587],[202108,.027590620114185324,.026106920741989885,2277,593],[202109,-.025429262949956108,-.038739035117056855,2278,598],[202110,.005498646214099213,.06016690594059406,2298,606],[202111,-.06573827510729614,-.031526776143790854,2330,612],[202112,-.03501604109589041,.03704295230263159,2336,608],[202201,-.10512920639658847,-.0693420679933665,2345,603],[202202,-.01341946462063086,-.007287729235880402,2346,602],[202203,.024103013394725828,.019163388797364088,2389,607],[202204,-.13407082549767052,-.08174773288814692,2361,599],[202205,-.04207411813643926,.004883523809523809,2404,588],[202206,-.06274188760806917,-.09302803242320819,2429,586],[202207,.07251521846282372,.09443174450084604,2394,591],[202208,.010618208142916488,-.025049446519524614,2407,589],[202209,-.13073218833333333,-.09190561784511783,2400,594],[202210,.0468472617954071,.0896436409395973,2395,596],[202211,-.02534628984899329,.057515578680203044,2384,591],[202212,-.06905691030454736,-.053364134125636675,2397,589],[202301,.19933960547368423,.07784925084745761,2375,590],[202302,-.05224445031446541,-.028074094339622643,2385,583],[202303,-.09545501952638141,-.0025573760683760692,2407,585],[202304,-.027928413985413993,-.006328821731748725,2331,589],[202305,.009531150363092693,-.020716568728522334,2341,582],[202306,.04817578895547945,.07618073594548552,2336,587],[202307,.05270302978723403,.037561405821917804,2350,584],[202308,-.09054963351671605,-.029598334465195247,2363,589],[202309,-.08343165659574465,-.04625745094664372,2350,581],[202310,-.09823897183098591,-.0450036775862069,2343,580],[202311,.07846124413145537,.09445220415224913,2343,578],[202312,.12337605756929637,.07175111359724613,2345,581],[202401,-.04186896301075269,-.005624319516407601,2325,579],[202402,.05547467226528855,.053475812609457093,2322,571],[202403,.018491942857142857,.04542946666666666,2310,570],[202404,-.08099982516853933,-.05010794454382827,2225,559],[202405,.05310626899293285,.02577283393501805,2264,554],[202406,-.04853477920353982,-.0023242563176895294,2260,554],[202407,.08134605858854858,.036851937611408196,2253,561],[202408,-.048964624110320286,.02047277718360071,2248,561],[202409,-.007153054415700267,.02186828877005348,2242,561],[202410,.0031017536748329626,-.007259653024911034,2245,562],[202411,.0979174337188612,.08072002841918295,2248,563],[202412,.00017362650602409802,-.06289006071428571,2241,560],[202501,-.004000955696202534,.04597271657754011,2212,561],[202502,-.07915867179719331,-.021078438162544167,2209,566],[202503,-.11483972900590103,-.047347534759358295,2203,561],[202504,.0020285030444964877,-.011841394973070017,2135,557],[202505,.08032770060437007,.05510754611211574,2151,553],[202506,.0660799206864564,.04163373104693141,2156,554],[202507,.049332340306834026,.011091241502683364,2151,559],[202508,.07269633827618165,.019533091234347048,2158,559],[202509,.04886466837686568,.015702703374777978,2144,563],[202510,.014926515809344025,.0019205267857142867,2119,560],[202511,-.03664576445293835,.007643895575221238,2093,565],[202512,-.03454039,.0035184081996434955,2100,561]],"Mo\u2032":[[196202,-.010638,.047404,1,1],[196203,-.075269,.00431,1,1],[196204,-.116279,-.055794,1,1],[196205,-.1141185,-.102963,4,4],[196206,-.134659,-.08839025,4,4],[196207,.12066625,.023345499999999998,4,4],[196208,-.012715,.019947571428571426,7,7],[196209,-.08424042857142856,-.053822428571428584,7,7],[196210,.005556714285714284,-.047029571428571434,7,7],[196211,.16990416455696203,.10244562820512822,79,78],[196212,-.02141270886075949,.029989692307692304,79,78],[196301,.06770094936708862,.054369696202531646,79,79],[196302,-.0308479875,-.0135495625,80,80],[196303,.0202239,.0317102,80,80],[196304,.0444855375,.03790015,80,80],[196305,.024381637499999997,.027659100000000002,80,80],[196306,-.015394753086419752,-.00911437037037037,81,81],[196307,-.014714103448275865,-.00023902272727272788,87,88],[196308,.04633162068965518,.068896875,87,88],[196309,-.012946602272727276,-.026274295454545456,88,88],[196310,.008258920454545453,.042847022727272734,88,88],[196311,.007235666666666666,-.006518836956521739,90,92],[196312,.005919054945054943,.01980050537634408,91,93],[196401,.015081670329670333,.02546689010989011,91,91],[196402,.025612881720430112,.02951128260869565,93,92],[196403,.02021568131868132,.035148543478260866,91,92],[196404,-.008744225806451612,-.006944304347826087,93,92],[196405,.009875673913043477,.029867021739130434,92,92],[196406,.030502835164835165,.014623989130434783,91,92],[196407,.022291120879120878,.005496978494623656,91,93],[196408,.002360913978494624,-.009261638297872342,93,94],[196409,.039758537634408606,.02780095744680851,93,94],[196410,.02609629032258064,.00835163829787234,93,94],[196411,.0012475360824742265,.01325742268041237,97,97],[196412,.0043551020408163265,-.006987510416666665,98,96],[196501,.05997547422680413,.047657701030927827,97,97],[196502,.03598724242424243,.03879784693877551,99,98],[196503,-.0028067399999999985,.003423704081632652,100,98],[196504,.03579841,.048202404040404045,100,99],[196505,.0003107999999999989,.006310829999999998,100,100],[196506,-.059891591836734696,-.08599230097087379,98,103],[196507,.002201767676767678,.050610708737864066,99,103],[196508,.03796768,.06154164423076924,100,104],[196509,.02344977,.060098380952380945,100,105],[196510,.0276810101010101,.07011001923076923,99,104],[196511,.0029198703703703695,.07527926548672566,108,113],[196512,.021499712962962964,.026757207207207208,108,111],[196601,-.008462712962962962,.057288243243243234,108,111],[196602,-.030074354545454544,.03512317699115044,110,113],[196603,-.013176669724770643,-.011289008928571431,109,112],[196604,-.0029763545454545453,.06454474107142857,110,112],[196605,-.03884335398230088,-.09020288392857144,113,112],[196606,-.023741903508771933,.02499529203539823,114,113],[196607,.0027687217391304353,-.017526736842105265,115,114],[196608,-.07820238983050848,-.09123696774193549,118,124],[196609,.0003709663865546227,-.019980772357723577,119,123],[196610,.05688815833333334,-.024243432000000002,120,125],[196611,.016663340579710147,.08723072000000001,138,150],[196612,.021369640000000002,.028108704225352114,150,142],[196701,.16369936054421771,.11058794964028776,147,139],[196702,.028309619718309857,.02380934502923977,213,171],[196703,.062317857142857154,.0643944411764706,217,170],[196704,.032628072463768115,.06689125683060108,207,183],[196705,-.00587883644859813,-.023887854054054056,214,185],[196706,.053593139423076926,.11154263725490199,208,204],[196707,.08000111557788944,.07697717961165049,199,206],[196708,.0021776492146596865,.0004826441441441451,191,222],[196709,.031583434285714286,.057784525210084044,175,238],[196710,-.04902857647058824,.0009961618257261413,170,241],[196711,.010998956790123457,.008634804597701147,162,261],[196712,.04025550955414014,.10312213909774436,157,266],[196801,.0046587950310559,-.001045103846153846,161,260],[196802,-.024318903030303034,-.06697864772727272,165,264],[196803,-.013372922155688628,.0004102602230483268,167,269],[196804,.09887598265895953,.1666783768656717,173,268],[196805,.03291625568181819,.10848879704797049,176,271],[196806,.03854654166666667,.010104926470588235,168,272],[196807,-.03058716571428572,-.026083830258302586,175,271],[196808,.0141017182320442,.041277777777777774,181,270],[196809,.06740127777777778,.0755910037313433,180,268],[196810,.015292611398963731,.0066461015037593985,193,266],[196811,.08158298484848485,.0829230551470588,198,272],[196812,-.015743879396984926,-.004623555147058824,199,272],[196901,-.0011001249999999993,-.010815988549618322,224,262],[196902,-.07135782511210761,-.08627795094339621,223,265],[196903,.001601798165137615,.04985344363636363,218,275],[196904,.004371036036036037,.023808191881918815,222,271],[196905,-.011508550000000001,.006807070312500002,240,256],[196906,-.10553029411764707,-.10131035042735043,255,234],[196907,-.09755262781954888,-.08004409871244636,266,233],[196908,.04605708727272727,.06984422077922078,275,231],[196909,-.03853546666666668,-.007139642201834862,285,218],[196910,.11499830405405406,.07108549082568806,296,218],[196911,-.06682006462585034,-.02534122972972973,294,222],[196912,-.0905694090909091,-.015542772532188836,286,233],[197001,-.030460551495016617,-.06934443750000001,301,224],[197002,.04301962837837837,.05284469026548672,296,226],[197003,-.0270640409556314,-.02449439130434783,293,230],[197004,-.16537208306709267,-.14586651801801798,313,222],[197005,-.07830158333333333,-.07515533644859812,312,214],[197006,-.10842790361445785,-.021870739336492886,332,211],[197007,.07274746385542169,.062411038095238104,332,210],[197008,.08676775675675674,.03168742990654205,333,214],[197009,.1750621052631579,.05371955172413793,342,203],[197010,-.1003632645348837,-.003173381188118811,344,202],[197011,-.013271563218390806,.05060700956937799,348,209],[197012,.08187739999999999,.06904355868544601,345,213],[197101,.1729999654178674,.05471837619047619,347,210],[197102,.05700509756097562,.027208490476190474,369,210],[197103,.06352913333333333,.05283580090497739,345,221],[197104,.032465027108433735,.03622601176470589,332,255],[197105,-.04841812080536913,-.04173635,298,280],[197106,-.013432823321554769,.007008944649446495,283,271],[197107,-.04891387152777778,-.06926615384615384,288,273],[197108,.014203503521126759,.06533956428571429,284,280],[197109,-.02032231186440678,.013908710144927535,295,276],[197110,-.0597236495468278,-.047454473895582334,331,249],[197111,-.036937050632911396,-.020018240875912408,316,274],[197112,.11056441390728475,.11264165724381625,302,283],[197201,.11661783809523808,.08948673239436619,315,284],[197202,.03896620895522388,.05059192988929889,335,271],[197203,-.010915793103448276,.008890099315068496,319,292],[197204,-.007315243506493505,.02154688275862069,308,290],[197205,-.03033807570977918,.007195751700680274,317,294],[197206,-.037990939297124604,-.025654177419354832,313,310],[197207,-.036614356687898086,-.020659672185430463,314,302],[197208,.03210575415282392,.002249445182724252,301,301],[197209,-.03801755031446541,-.019446726666666664,318,300],[197210,-.017257334337349398,-.003901912891986063,332,287],[197211,.06747800000000001,.036245963210702344,323,299],[197212,-.040347388379204895,.015854538205980064,327,301],[197301,-.04703825142857143,-.04611771080139373,350,287],[197302,-.08475035400516795,-.06022571212121211,387,264],[197303,-.03444264322916667,-.004767943775100401,384,249],[197304,-.09581576884422112,-.04093396581196582,398,234],[197305,-.1069374707317073,-.01948591810344828,410,232],[197306,-.04761712189054726,-.01270676170212766,402,235],[197307,.17328893580246915,.038718883928571424,405,224],[197308,-.06748960620525059,-.017665447826086957,419,230],[197309,.10293365291262134,.08049897925311204,412,241],[197310,-.015009034653465342,.023025218106995888,404,243],[197311,-.22171383737864078,-.13742244,412,250],[197312,-.0770060045351474,.04278962797619047,441,336],[197401,.1816352229580574,.04585815264797508,453,321],[197402,.0025761535353535352,.009513707236842101,495,304],[197403,.01238515592515593,-.029901127725856694,481,321],[197404,-.06323985416666668,-.04436039449541285,480,327],[197405,-.06946939393939393,-.07426839759036145,462,332],[197406,-.0452418455882353,-.017055243553008595,408,349],[197407,-.05667987878787879,-.0431215635359116,396,362],[197408,-.09696581438515083,-.07165037283236994,431,346],[197409,-.09887417108433733,-.0744971225626741,415,359],[197410,.11505121014492753,.12848696875,414,384],[197411,-.0586386351039261,-.0275845,433,376],[197412,-.08283494343891402,-.041778032786885244,442,366],[197501,.38608304567307694,.2040659217603912,416,409],[197502,.046705463362068975,.0529156775147929,464,338],[197503,.10600671962616821,.06998722253521127,428,355],[197504,.029375486899563322,.05368334226190476,458,336],[197505,.07597368526785715,.08468033717579253,448,347],[197506,.09689288116591928,.07053804999999999,446,360],[197507,-.014262905405405405,-.038481948863636366,444,352],[197508,-.058611615212527966,-.04736462841530054,447,366],[197509,-.04671745803357315,-.03884166329113924,417,395],[197510,.01708781379310345,.03157021253405995,435,367],[197511,.03169709268292683,.0345122904040404,410,396],[197512,.002621146341463414,-.012738700748129673,410,401],[197601,.1812143073047859,.22894942105263158,397,399],[197602,.10763966008771927,.07683339686684074,456,383],[197603,.0006924704545454538,.036420498765432095,440,405],[197604,-.02228210714285714,-.023483247706422013,392,436],[197605,-.012671564903846154,-.03655745330296128,416,439],[197606,.041245241463414635,.03765785583524028,410,437],[197607,-.004274807785888077,.002080824096385544,411,415],[197608,-.021483176855895195,-.025837438320209974,458,381],[197609,.020330875576036866,.02599779652605459,434,403],[197610,-.023396066954643628,-.0377243137254902,463,408],[197611,.012068844497607655,.03690119721577726,418,431],[197612,.11053418137254904,.09569237115839242,408,423],[197701,-.0042206512195121955,.030562840375586858,410,426],[197702,-.015263820276497697,-.013651760975609757,434,410],[197703,.0002096835748792279,.01430658,414,400],[197704,-.006540772621809745,.023446578431372548,431,408],[197705,-.003197315270935961,.0009682412177985951,406,427],[197706,.05794484987277355,.07613966825775656,393,419],[197707,-.01009742895442359,-.0028045678733031663,373,442],[197708,-.018760739247311822,-.016646342723004696,372,426],[197709,-.012615037681159418,.011798445807770962,345,489],[197710,-.03612948305084745,-.03143721722113504,354,511],[197711,.06902599444444445,.09160139478957917,360,499],[197712,-.00038813662790697644,.0241281322160149,344,537],[197801,-.017446047091412738,-.030986652343749997,361,512],[197802,.0039911240310077515,.026764587866108785,387,478],[197803,.06982932602739725,.07824232591093117,365,494],[197804,.0990783829201102,.09326730947775629,363,517],[197805,.03811905217391304,.0779896431372549,345,510],[197806,-.005707617469879515,-.0022193960000000006,332,500],[197807,.04421588817891374,.07967190410958902,313,511],[197808,.04843218380062306,.1178288935742972,321,498],[197809,.006985324074074075,-.013214040816326529,324,490],[197810,-.11976571656050955,-.2454405158102767,314,506],[197811,.019685099678456594,.08654241762452106,311,522],[197812,-.013128306010928965,.016471465069860282,366,501],[197901,.09518246883468835,.09468976363636362,369,495],[197902,-.016239167108753318,-.040806298245614034,377,456],[197903,.06779362148337595,.11647748752834466,391,441],[197904,.016134818407960196,.024075486021505377,402,465],[197905,-.008244187804878048,-.023437530973451328,410,452],[197906,.05832117543859648,.05536653097345132,399,452],[197907,.01941261138613861,.018202289887640447,404,445],[197908,.08366499278846154,.08487270967741936,416,465],[197909,-.018827174193548388,.007086688249400478,465,417],[197910,-.1093251091314031,-.09126079611650487,449,412],[197911,.03240857425742574,.11760779865771814,404,447],[197912,.03226836919315403,.09620235067873303,409,442],[198001,.06351555660377357,.1204740115473441,424,433],[198002,-.04298278859857481,-.002397603211009174,421,436],[198003,-.10484881141439206,-.1920132120535714,403,448],[198004,.07011345219638243,.07043146993318486,387,449],[198005,.0771435995423341,.06679925471698113,437,424],[198006,.03485621428571429,.04712907339449542,448,436],[198007,.09789191255605381,.1298131425178147,446,421],[198008,.04638371428571429,.08274649999999999,441,448],[198009,.024614862222222228,.0599023076923077,450,442],[198010,-.0008643898305084754,.055848245076586436,413,457],[198011,.006398508951406649,.11595433188720175,391,461],[198012,-.004361046632124352,-.0436304625,386,480],[198101,.020955754901960787,-.04031645415778252,408,469],[198102,.011040163793103448,.011758360544217684,464,441],[198103,.09670634444444445,.09066838116591928,450,446],[198104,.019985408312958437,.029446997925311205,409,482],[198105,.014900085,.04462737199124727,400,457],[198106,.021397062656641604,-.02054852295409182,399,501],[198107,-.010696510256410259,-.027964554,390,500],[198108,-.06436486118251929,-.09048154064272212,389,529],[198109,-.08665467660550459,-.06560782235528942,436,501],[198110,.052333218262806236,.09717452156057495,449,487],[198111,.023038251712328768,.03884216502946954,584,509],[198112,-.022627166058394165,-.02354784368737475,548,499],[198201,-.021815730973451332,-.025132189753320676,565,527],[198202,-.0609532273476112,-.025748328767123282,607,584],[198203,-.01812740740740741,-.0013316510416666663,594,576],[198204,.0567911231281198,.05560773283858998,601,539],[198205,-.038650464924346636,-.015214161347517732,727,564],[198206,-.04230337665782493,-.006875864130434781,754,552],[198207,-.03287514084507043,.0028491773049645385,710,564],[198208,.09208256054421768,.07260249110320284,735,562],[198209,.012824037447988901,.05064943270868825,721,587],[198210,.14057497754293266,.15135723992994748,757,571],[198211,.08759882054455446,.11374000327332243,808,611],[198212,.02699803642773208,.024206895043731774,851,686],[198301,.11046418318695106,.08669018825100135,797,749],[198302,.04480396095717884,.07697720887728458,794,766],[198303,.04217335741444867,.0622644606345476,789,851],[198304,.07641245156889495,.09726712581344901,733,922],[198305,.1101400324400564,.08520541573033709,709,890],[198306,.04214544017094017,.05378735545023697,702,844],[198307,-.000357001557632399,-.039230054026503564,642,981],[198308,-.011149631410256412,-.04682036642784032,624,977],[198309,.009492751811594204,.013830598720292507,552,1094],[198310,-.031509178036605655,-.06870740398009952,601,1005],[198311,.028167869955156948,.04387418611378978,669,1037],[198312,-.023304787451984634,-.017505653846153844,781,936],[198401,.013656259974259972,-.009328675054704597,777,914],[198402,-.05570307990867579,-.05859594923258559,876,847],[198403,.0008134897959183693,.016507156028368792,931,846],[198404,-.02451828601694915,-.008345689285714285,944,840],[198405,-.06120305465587045,-.04009323243933589,988,783],[198406,.018959034246575343,.03046911739745403,1168,707],[198407,-.06754519107744106,-.01884770862800566,1188,707],[198408,.12678964180327867,.08347459913793104,1220,696],[198409,-.013457411663807888,.014948623626373626,1166,728],[198410,-.03392005189456342,.007446866131191431,1214,747],[198411,-.04774479063829786,-.015080358190709046,1175,818],[198412,.0038002795081967205,.024998874221668747,1220,803],[198501,.18846198443898446,.09015903042328043,1221,756],[198502,.04590613822393822,.04072995271210014,1295,719],[198503,-.018723001572327043,.002764114873035067,1272,827],[198504,-.026802903830480847,.0062168168859649126,1227,912],[198505,.014009388794567064,.05315340502183407,1178,916],[198506,-.01410091000841043,.031470187298170076,1189,929],[198507,.036987629032258065,.01031244635193133,1240,932],[198508,-.0075802705047318605,.002348603429796357,1268,933],[198509,-.05936198934426231,-.05179504849660525,1220,1031],[198510,.006530648918469217,.05504660641399417,1202,1029],[198511,.05828368819031436,.0747367219690064,1177,1097],[198512,.03370523090430201,.04497058325750683,1139,1099],[198601,.0385266282271945,.05145973303571428,1162,1120],[198602,.057365553453947365,.07993277504911592,1216,1018],[198603,.04453322405271828,.05752359090909091,1214,1012],[198604,.013852369181380416,.01880702470355731,1246,1012],[198605,.03238608429118774,.05841354884189325,1305,993],[198606,-.0012113959044368595,.023080177037686243,1172,1141],[198607,-.09120531282051282,-.08419432052401746,1170,1145],[198608,.0312610276816609,.020706620527306967,1156,1062],[198609,-.03970441295206055,-.08859471212121212,1189,990],[198610,.016679729119638827,.050381594771241836,1329,918],[198611,-.0030094338781575048,-.0024236375770020544,1346,974],[198612,-.0347355413371675,-.03601404989384288,1391,942],[198701,.12659034200743494,.1312075625668449,1345,935],[198702,.08654428439763003,.07164349662162162,1519,888],[198703,.026701945504087193,.03816945139664805,1468,895],[198704,-.022455120111731838,-.010532829268292684,1432,1025],[198705,.0039138034682080925,.004536461618257261,1557,964],[198706,.02195973400886637,.03132813083164299,1579,986],[198707,.023945145577395577,.05594616083916085,1628,1001],[198708,.02031153717472119,.020894962886597944,1614,970],[198709,-.014701477553675993,-.012049471528471531,1537,1001],[198710,-.2731862984615385,-.31480598530852105,1625,1021],[198711,-.0658798891089109,-.05398638112522685,1515,1102],[198712,.014501315144083385,.0911812902930403,1631,1092],[198801,.10909800439146801,.035581953820319055,1594,1191],[198802,.08146559503177354,.0674831838365897,1731,1126],[198803,.0417037986270023,.035815164011246486,1748,1067],[198804,.008003251950947603,.02299498949379179,1794,1047],[198805,-.024673105826397146,-.011609711734693879,1682,1176],[198806,.055415288380493664,.05889278150572832,1661,1222],[198807,-.002895041975308642,-.00352631109324759,1620,1244],[198808,-.025390497271073377,-.02524928086419753,1649,1296],[198809,.0192549131498471,.029393334545454546,1635,1375],[198810,-.024426953259532595,-7720750708215386e-20,1626,1412],[198811,-.03955487102689487,-.03249737808219178,1636,1460],[198812,.02527901696969697,.04124142627533195,1650,1431],[198901,.06931558392282958,.06612398828124998,1555,1536],[198902,.0006982151515151499,.008858188865398166,1650,1419],[198903,.011263525903614454,.03762581005586591,1660,1432],[198904,.03353776884139482,.049214754803996924,1778,1301],[198905,.03210568031854381,.041553248466257665,1758,1304],[198906,-.017588136311569302,-.013262160089352198,1746,1343],[198907,.009565551963048497,.061717959658650116,1732,1289],[198908,.016951871396895787,.031108666146645866,1804,1282],[198909,-.0008662116182572583,.012300590604026848,1928,1192],[198910,-.06593013934863855,-.04828724898621249,1873,1233],[198911,-.02548255031995346,.01039393678598629,1719,1313],[198912,-.03169812837045721,.006044743132887901,1706,1347],[199001,-.03917469971014493,-.08158123677979479,1725,1267],[199002,.021016025996533794,.029994147610921507,1731,1172],[199003,.022402909681227864,.039047577834179364,1694,1182],[199004,-.029040084419615142,-.020835756756756755,1611,1147],[199005,.041226724748966326,.08769174805194806,1693,1155],[199006,-.0009642704761904767,.013070458640458641,1575,1221],[199007,-.045532103123158515,-.021913594905505342,1697,1217],[199008,-.12584764066339066,-.12108992061068702,1628,1310],[199009,-.10261330374999998,-.0734239488448845,1600,1212],[199010,-.08634530181590482,-.031403550300945826,1597,1163],[199011,.052586785114045624,.04822970061457418,1666,1139],[199012,-.02923515984896161,.024900366024518387,1589,1142],[199101,.14649945538461537,.07289309982788296,1625,1162],[199102,.19634446831955918,.10449066939146232,1815,1101],[199103,.09187982627118646,.09340195034843204,1888,1148],[199104,.03152020543293718,.019057490566037734,1767,1166],[199105,.028502471355643783,.05230722378199834,1763,1211],[199106,-.0443448483732351,-.04281740015015015,1629,1332],[199107,.015156354437535333,.05813610397553517,1769,1308],[199108,.02747895935445309,.04242708419497785,1673,1354],[199109,-.004162787573964499,.0181841404657933,1690,1374],[199110,.015274359052247872,.041478466806429075,1646,1431],[199111,-.02926470294494238,-.037527108739159445,1562,1499],[199112,-.000612356070941338,.08831820636942675,1466,1570],[199201,.24854951176051318,.13644398386167148,1403,1735],[199202,.0720447023890785,.04231646807151979,1465,1566],[199203,-.019520837192474678,-.019861134735645252,1382,1759],[199204,-.035819516491754126,-.03830625770796975,1334,1719],[199205,.013654767017543857,.006916817595307916,1425,1705],[199206,-.0508854454119223,-.03783345928529584,1493,1707],[199207,.014465617704918032,.03544405793742757,1525,1726],[199208,-.03002020359666024,-.028972844247787607,1557,1695],[199209,.0014739229805886052,.02581306223818073,1597,1671],[199210,.014600804747774476,.02876982378048781,1685,1640],[199211,.08365299477351916,.08224603508771929,1722,1596],[199212,.02712024617903929,.05621252525252526,1832,1584],[199301,.06227298815867378,.07999665309537089,1689,1793],[199302,-.029350843584305397,-.0021042655472636807,1886,1608],[199303,.013538708702449194,.048542124694376534,1919,1636],[199304,-.024194051678209913,-.01763711887655127,1877,1531],[199305,.04730178571428572,.03844102038295245,1792,1619],[199306,-.0021081384451544206,.024358375302663438,1878,1652],[199307,.0003832754988913521,.02313719362318841,1804,1725],[199308,.023052251818690542,.05548138329519451,1787,1748],[199309,.014734661104718065,.04269258504155124,1738,1805],[199310,.058431641815235004,.03512945240700219,1851,1828],[199311,-.016619718384074944,-.032816793724279834,1708,1944],[199312,-.007390913294797692,.022791024157020636,1730,1987],[199401,.058584180594503654,.047225100719424457,1783,1946],[199402,-.006239046962736091,-.011175477703455967,1959,1794],[199403,-.0361976737704918,-.053158448497854074,1830,1864],[199404,-.02889966286366229,-.001417547250400426,1753,1873],[199405,.0014574802036199086,-.008746121642969985,1768,1899],[199406,-.036204029162248144,-.0263529575026233,1886,1906],[199407,.005416685654008439,.023014393939393942,1896,1947],[199408,.0403850960163432,.04296228751311646,1958,1906],[199409,.002607305541687469,.01511702295081967,2003,1830],[199410,-.008722014395393472,.012499193195625756,2084,1646],[199411,-.052057691597414586,-.035634779411764704,2166,1700],[199412,-.040615371325192225,.013968907192575406,2211,1724],[199501,.057367105263157886,.015216544485881727,2090,1877],[199502,.026997297355873435,.038125357906584126,2307,1777],[199503,.012768526362038667,.0243157074829932,2276,1764],[199504,.020304600518806743,.029001333333333337,2313,1734],[199505,.019728976712942232,.022355655518394645,2233,1794],[199506,.05376559694323145,.07133942665952889,2290,1868],[199507,.05582181018898932,.07487804114994362,2434,1774],[199508,.028790799817601454,.03665859979476654,2193,1949],[199509,.02221033096254149,.03566246496815286,2109,2041],[199510,-.07190328984841525,-.036186170767004346,2177,2073],[199511,-.008042809367681501,.02980735752042287,2135,2081],[199512,-.01200357638888889,.023367592061214734,2160,2091],[199601,.048691176386233284,.013246138113570739,2092,2078],[199602,.04434433550913837,.036035990561351205,2298,2013],[199603,.037508882015024315,.026751266423357668,2263,1918],[199604,.0690284777099953,.07617180124869927,2131,1922],[199605,.08299522704431248,.07327800780437044,2189,1922],[199606,-.037776575413711586,-.04135084268585132,2115,2085],[199607,-.09042687914691944,-.09646953167526981,2110,2131],[199608,.03743830590809628,.055293651394422313,2285,2008],[199609,.017065984451718492,.04733616583194213,2444,1797],[199610,-.04589646476037053,-.01239768649249583,2483,1799],[199611,.02293755564294141,.022890244735344335,2543,1757],[199612,-.03391137773437501,.01294071350464735,2560,1829],[199701,.09167660071090049,.049735407428249855,2532,1777],[199702,-.01980290877993159,-.02688873333333333,2631,1755],[199703,-.06896282234083112,-.04396540702947845,2623,1764],[199704,-.04162552332195677,-.006085858796296299,2637,1728],[199705,.105579399930265,.08618805072046108,2868,1735],[199706,.030902634278432622,.06502588903654484,3139,1505],[199707,.03886663993453354,.07569590496627834,3055,1631],[199708,.04267107279436431,.02759927536231884,2981,1656],[199709,.08716233572126342,.09180358953341738,3071,1586],[199710,-.0217209333781965,-.024195215305539697,2972,1751],[199711,-.04519265393093314,-.0049347372151898735,2722,1975],[199712,-.09028481789883268,.011087742614145036,2570,2234],[199801,.04171973967411898,-.006918095327984899,2639,2119],[199802,.061196001367054005,.06426398946814113,2926,1899],[199803,.042975832792792795,.05507926038500507,2775,1974],[199804,.04199612529002321,.020040954697986575,2586,1788],[199805,-.050098694887525566,-.046335528217821775,2445,2020],[199806,-.06131724503311259,.006216679418886199,2416,2065],[199807,-.06952002112962209,-.04657327428851815,2461,2038],[199808,-.22584491241462437,-.19635791145038162,2489,1965],[199809,.03362768601798855,.06546607651150348,2446,1869],[199810,.04573269236526946,.021663473192019944,2672,1604],[199811,.09809655872545386,.07474038062755797,2699,1466],[199812,-.007547333212735172,.07083092260692464,2764,1473],[199901,.1282937278406872,.050366782635094115,2561,1647],[199902,-.049434092556883906,-.0540691519146265,2593,1593],[199903,-.014404755055147059,.008237611661166117,2176,1818],[199904,.11201263860667637,.07801809732937687,2067,1685],[199905,.05767559347048302,.012209110674525214,2236,1527],[199906,.025757984114684232,.06254906095110516,2581,1493],[199907,.015166900000000002,.005784918562874252,2520,1670],[199908,-.046372013415101575,-.018878050625372244,2609,1679],[199909,-.03656901353120907,.010273436295503214,2291,1868],[199910,-.036642722118959116,.02398138224543081,2152,1915],[199911,.09499628700906344,.1335431129647283,1986,2098],[199912,.07028303298429317,.15033205923694778,1910,1992],[200001,.09375226907155533,.06087611311401532,1691,2219],[200002,.09766853333333332,.2361754282285165,1830,2083],[200003,.015706706939281286,-.004551554621848739,1614,2261],[200004,-.05948208663967611,-.13399185025681548,1235,2531],[200005,-.050603351739788194,-.08694849899477282,1322,2487],[200006,.026611622817955104,.1535242244988864,1604,2245],[200007,-.015755226993865026,-.039201344727973035,1793,2077],[200008,.042816055588409216,.10651432316227462,1691,2163],[200009,-.07071896430474162,-.033933124509803916,1877,2040],[200010,-.0796794238197425,-.07031995265054038,1864,1943],[200011,-.16011549844720496,-.13997411221122114,1932,1818],[200012,-.08280803812824956,.04305994198174706,2308,1534],[200101,.4667548554750402,.05070749124203822,2484,1256],[200102,-.11587207079945801,-.03488310884353741,2952,1029],[200103,-.10864716173193248,-.01627256344086021,3141,930],[200104,.10765980697340041,.05901894574368569,2782,1069],[200105,.07537687918215613,.064426975020816,2690,1201],[200106,.003213036866359448,.028948144664031623,2604,1265],[200107,-.0595216674964438,.010852598633646455,2812,1171],[200108,-.06351856724712857,-.019593019069412663,2699,1311],[200109,-.18075668227424752,-.08320982505399567,2691,1389],[200110,.1317047449845679,.051339494600431974,2592,1389],[200111,.11572818462171053,.05049288208469054,2432,1535],[200112,.08185629453015426,.0565357037037037,2139,1755],[200201,.008368359325605899,.03341680940343781,1898,1978],[200202,-.08410109420610348,-.012019029066171924,2261,1617],[200203,.09821953162055333,.07824845986177564,2024,1881],[200204,-.03163342872340426,.022950866826634674,1880,1667],[200205,-.057080439795918377,-.00298567911318553,1960,1714],[200206,-.12409750713934022,-.026433852959121415,2031,1639],[200207,-.14399186098239108,-.10389369924812031,2158,1596],[200208,-.004457938197026026,.006439380037197767,2152,1613],[200209,-.13374734697855747,-.048643403753026636,2052,1652],[200210,.06425373882820258,.040754334430546414,2014,1519],[200211,.2458640649350649,.04211720636942675,2079,1570],[200212,-.10861743501984128,-.0023475288582183195,2016,1594],[200301,.007631204081632656,.004633747904191617,2009,1670],[200302,-.04110792623762376,-.008380553924696872,2020,1567],[200303,.008592981100611451,.021086505580357146,1799,1792],[200304,.15981411490866232,.06755896943483275,1697,1734],[200305,.24134513927916917,.08149756402959588,1637,1757],[200306,.08550223168440825,.040044555988857936,1597,1795],[200307,.07950043710021322,.07836408098223614,1407,1914],[200308,.0526481467268623,.054934959132189695,1329,1982],[200309,.03969510050251256,.025269770554493302,1194,2092],[200310,.06742346581875994,.10242334339990258,1258,2053],[200311,.02960163796133567,.046237756015399416,1138,2078],[200312,.05214040875912409,.023899789397590365,1233,2075],[200401,.06933500531914893,.09010492592592594,1128,2079],[200402,.013212047360248448,.007493487726787618,1288,1874],[200403,.0008494859038142588,-.0011162093023255831,1206,1935],[200404,-.013695724506578948,-.05269361111111111,1216,1782],[200405,-.011403433764135702,.005770718302094818,1238,1814],[200406,.018574021802325577,.033746058789625354,1376,1735],[200407,-.0708776069482289,-.07519175647348951,1468,1622],[200408,-.014474534310850442,-.021664843398876404,1705,1424],[200409,.02799725112107623,.0633686737320212,1784,1321],[200410,.01892561632032438,.015776141880341883,1973,1170],[200411,.09902605876393109,.08785041520467836,1974,1197],[200412,.08333198274058579,.047097431092436984,1912,1190],[200501,-.05435071481876333,-.0193012584,1876,1250],[200502,-.006441640489546151,.03280753916666666,1961,1200],[200503,-.03854318834547347,-.024037795201371035,1922,1167],[200504,-.07126775158562369,-.05925621886792453,1892,1060],[200505,.04995515808444902,.06211844359464626,1942,1046],[200506,.0318618920750782,.040278551891367614,1918,1031],[200507,.07436417207112972,.06798549954170484,1912,1091],[200508,-.018227818828680898,-.0024334345238095213,1827,1176],[200509,-.0015635752009184856,.018761188429752065,1742,1210],[200510,-.03925444216524217,-.036131622186495176,1755,1244],[200511,.032386670835702104,.04413798233809925,1759,1189],[200512,.00867666857798165,.010394747524752477,1744,1212],[200601,.08146597670549084,.09906937043478259,1803,1150],[200602,.005548066037735849,-.004243034109816972,1802,1202],[200603,.03926283574007221,.05108861402157163,1662,1298],[200604,.007657245508982036,.01123534572490706,1503,1345],[200605,-.042607171408250356,-.06782453730272597,1406,1394],[200606,-.017768922970159615,-.00875051171043293,1441,1409],[200607,-.04105833041722746,-.04045139912600145,1486,1373],[200608,.03372966792929293,.014021402684563757,1584,1341],[200609,.0073551694290976055,.009872150943396227,1629,1272],[200610,.0520754990881459,.04996023357086303,1645,1263],[200611,.031298220129487936,.023034696070569367,1699,1247],[200612,.009184062904174013,.01997722590837283,1701,1266],[200701,.0270488813559322,.028742945595854923,1770,1158],[200702,.005126071590909091,-.005727673285198556,1760,1108],[200703,-.010002697340425535,.02110862271062271,1880,1092],[200704,.02268840599001664,.030728483383685796,1803,993],[200705,.01999455586592179,.026017462890625,1790,1024],[200706,-.007697168353755995,-.006964970809792843,1877,1062],[200707,-.05695913216080403,-.04226024480151229,1990,1058],[200708,-.015330091443850268,-.004792811101163831,1870,1117],[200709,-.0003724755403868038,.03909272504378284,1758,1142],[200710,-.012623821603927983,.04123551007326006,1833,1092],[200711,-.10286629779005523,-.07534050180831826,1810,1106],[200712,-.036499480255516845,.011417402361489555,1722,1101],[200801,-.02047954149738828,-.09348422393822392,1723,1036],[200802,-.039201571944611685,-.007820923943661968,1661,1065],[200803,-.04703228358208955,-.017242529186602868,1809,1045],[200804,.014348440099317194,.03912263387423936,1611,986],[200805,.028358783486238544,.04346734344422701,1635,1022],[200806,-.12963174317617862,-.04398143158953723,1612,994],[200807,.006569984421809463,-.0035354174653887097,1669,939],[200808,.030874911572700288,.005939793422404934,1685,973],[200809,-.13084909486873508,-.1136582626953125,1676,1024],[200810,-.24424752907639685,-.1805124148003895,1754,1027],[200811,-.18243170704225353,-.09531811183597391,1775,1073],[200812,.031022613855035287,.0264010521955261,1559,1207],[200901,.018771932236842113,-.0816265313304721,1520,1165],[200902,-.14658145108338805,-.10284189473684212,1523,1159],[200903,.22829014833215042,.06847769878472222,1409,1152],[200904,.40120536319612593,.08380526645004063,1239,1231],[200905,.19474302929210746,.03586697524752475,1229,1212],[200906,.0458029135987979,.035819712248322144,1331,1192],[200907,.10814534727143872,.07107146292134833,1411,1335],[200908,.1489994002987304,.010040397599399852,1339,1333],[200909,.10358897916666665,.047292446441947564,1392,1335],[200910,-.07877128774928775,-.06441067981438518,1404,1293],[200911,-.0031431234240212316,.04012705785123967,1507,1210],[200912,.06231913379790939,.07789795099667775,1435,1204],[201001,.015396374825174823,-.021920817042606518,1430,1197],[201002,.01841349046321526,.06691250285171103,1468,1052],[201003,.0730318247834777,.09037251753554504,1501,1055],[201004,.08439544178082191,.0918641238095238,1460,1050],[201005,-.08484415135135136,-.08646878809738502,1480,1109],[201006,-.07652432202262142,-.0958176672985782,1503,1055],[201007,.04897725950196593,.06957924467005076,1526,985],[201008,-.07059320343642612,-.06719992459297346,1455,1167],[201009,.10429619550408718,.12297512499999999,1468,1112],[201010,.04171758790436006,.0475724753649635,1422,1096],[201011,.0047169402283411665,.03696714764492754,1489,1104],[201012,.09681731757233591,.07324588468158347,1417,1162],[201101,.028131748743718592,.014007350987432676,1393,1114],[201102,.03331237543372658,.05286542857142857,1441,1085],[201103,-.007659251924422674,.03358146281714785,1429,1143],[201104,.006378014461315979,.01759667954759661,1383,1061],[201105,-.026413412014134274,-.02153285249042146,1415,1044],[201106,-.038593161744966444,-.01630640824742268,1490,970],[201107,-.019259436254980083,-.02749393162393162,1506,936],[201108,-.10487502963473466,-.0981770791295747,1451,1011],[201109,-.10391967222625091,-.12928812919132146,1379,1014],[201110,.11283034945054944,.13877204047838088,1365,1087],[201111,-.04904737643207856,-.0008877810026385245,1222,1137],[201112,-.011138163189269744,.003812337623762375,1342,1010],[201201,.13994417461538464,.05255478941908713,1300,964],[201202,.04932505485544848,.033181450749464665,1349,934],[201203,.02480597528089887,.03523700310237849,1335,967],[201204,-.02767910054988217,.006515315315315315,1273,999],[201205,-.10021396249002396,-.05185125860465115,1253,1075],[201206,.03694208558211257,.039119475364963505,1297,1096],[201207,-.023419367231638417,.00011149724264705954,1239,1088],[201208,.0344221775777414,.02839411485870556,1222,1097],[201209,.05106833937007873,.03248136904761905,1270,1092],[201210,-.03135422246696035,-.00645219650205761,1362,972],[201211,-.0005457004792332287,.005271624657534246,1252,1095],[201212,.03160734306569343,.017699638862559246,1233,1055],[201301,.07555527201257861,.0774856692913386,1272,1016],[201302,.0019161597633136091,.014165233299075021,1352,973],[201303,.03211918048422598,.06063706760847629,1363,991],[201304,-.0072221122599704585,.005433407447973714,1354,913],[201305,.06452053196179279,.043157641649048624,1361,946],[201306,-.010092860593512769,.0008922218468468483,1449,888],[201307,.0808482270773639,.07493599773755656,1396,884],[201308,-.01919901271503366,-.02177648253968254,1337,945],[201309,.05316601783060921,.06575853265306122,1346,980],[201310,.01895062657232704,.027246975562072336,1272,1023],[201311,.04112678301093356,.049417380530973457,1189,1017],[201312,.02911251013513514,.030798351532567048,1184,1044],[201401,.018487895430579965,-.0047115978358881865,1138,1109],[201402,.03902476309012875,.05732870054945055,1165,1092],[201403,.003592434864104966,-.00982475087412588,1067,1144],[201404,-.03419748648648648,-.05036554806828391,1036,1113],[201405,-.0029166140845070417,-.002103392138939672,1065,1094],[201406,.046336457167090755,.04979247683397684,1179,1036],[201407,-.0445571238317757,-.05115802366255143,1284,972],[201408,.03491196522411129,.048860819721115535,1294,1004],[201409,-.06223601404056163,-.04149739436619718,1282,994],[201410,.01640206016755522,.026692489141675286,1313,967],[201411,-.01949160909856782,.011616273879142299,1187,1026],[201412,.01365562570281124,.017448364562118127,1245,982],[201501,-.05101937957446809,-.01643522942386831,1175,972],[201502,.08615565637065638,.05074105869324474,1295,903],[201503,-.0226669093877551,.017084421725239617,1225,939],[201504,.03633357510373443,-.030320111461619347,1205,951],[201505,-.016761448839208947,.034628021421616355,1163,1027],[201506,-.014338130808950085,.009439022514071294,1162,1066],[201507,-.09393156423611111,.008430089523809522,1152,1050],[201508,-.03211709219858156,-.057536875111507575,1128,1121],[201509,-.10391462053571428,-.03903881165919282,1120,1115],[201510,.05623428919860628,.04773679005524862,1148,1086],[201511,.02131976207513417,.03210724787775891,1118,1178],[201512,-.07204718110918544,-.03245189811643836,1154,1168],[201601,-.11873590790616854,-.08208430244313394,1151,1187],[201602,.005003855769230767,-.012186681219110379,1144,1214],[201603,.12396997336769762,.05057618112889637,1164,1187],[201604,.07311796140350878,.015535612873980056,1140,1103],[201605,-.012739641618497109,.014091858252427186,1211,1030],[201606,-.00773271428571429,.009182243140964996,1253,1057],[201607,.0768486897356143,.041296087857847975,1286,1013],[201608,.032636713500784925,.008285305494505495,1274,910],[201609,.03380092295472597,.018721218161683276,1259,903],[201610,-.07854785894580549,-.055508567567567564,1347,888],[201611,.080142081300813,.0939578151174668,1230,979],[201612,.007220746105919003,.018397752556237216,1284,978],[201701,.030719770864946885,.010691294416243653,1318,985],[201702,.023180577708006286,.010156956653225807,1274,992],[201703,.0069130103420843286,.002303442136498517,1257,1011],[201704,-.011825839061190275,.007575147759771212,1193,1049],[201705,-.037589779474130613,-.01389551971954426,1179,1141],[201706,.04992924826989619,.030630228222996516,1156,1148],[201707,-.012659731497418246,.011583225148683091,1162,1177],[201708,-.03320527079646018,-.006478037288135593,1130,1180],[201709,.09200383448873484,.06328269458987784,1154,1146],[201710,-.020699372112917027,.017299177015755333,1169,1079],[201711,.042703804647160074,.02915354049135577,1162,1099],[201712,.01739984703801945,.011206413359148112,1131,1033],[201801,.02535383244206773,.03996228842105263,1122,950],[201802,-.05546502240143369,-.03194634419109663,1116,921],[201803,.007353245971161999,.004624615706806283,1179,955],[201804,.009847518777292577,.004774920353982302,1145,904],[201805,.04750939078498295,.07023001604814444,1172,997],[201806,.01489407836456559,.00890143411644535,1174,979],[201807,-.01045301569311247,.010226259740259742,1147,1001],[201808,.01296826619964974,.060291225519287825,1142,1011],[201809,-.015105020559210527,-.0168958501026694,1216,974],[201810,-.11612018321917807,-.10758190667976424,1168,1018],[201811,-.013924936815501264,-.005326740777667,1187,1003],[201812,-.17638694295592047,-.10912698825831703,1157,1022],[201901,.21558335447437013,.0979556493902439,1151,984],[201902,.05769990658362989,.0457663254861822,1124,977],[201903,-.014556505163511188,-.008081711917098448,1162,965],[201904,.02431675597269625,.017710306364617043,1172,927],[201905,-.11788952853380161,-.05283324427480915,1139,917],[201906,.04537311391375101,.06676329590643275,1229,855],[201907,-.03150098065083553,.005662194539249147,1137,879],[201908,-.07607026982758622,-.026980970319634704,1160,876],[201909,.03540488019559903,-.012637002412545234,1227,829],[201910,-.01760002153316107,.016416143028846156,1161,832],[201911,.029690131928181117,.04186516825775655,1281,838],[201912,.07673187822580646,.03088658362168397,1240,867],[202001,-.0016965312252964465,-.007185603926096996,1265,866],[202002,-.066010545027408,-.07222111551528879,1277,883],[202003,-.25467927680797997,-.20369460117647056,1203,850],[202004,.2757090322580645,.17108463832077506,1178,929],[202005,.11183833070866141,.07901410473313192,1016,993],[202006,.10807546245421244,.0577879891089109,1092,1010],[202007,.034393036750483566,.06525799348837209,1034,1075],[202008,.05465719424460432,.03622574025974025,973,1155],[202009,-.049500129400570886,-.01243184794275492,1051,1118],[202010,.022229771373679152,.00034930789245446594,1041,1153],[202011,.27169843846153846,.18041514225589222,1040,1188],[202012,.1259200462700661,.0793209756097561,1059,1148],[202101,.13318015961199295,.15585654835924007,1134,1158],[202102,.1205860730868444,.06387190111779881,1163,1163],[202103,.03975780939716312,-.0038748962188254244,1128,1243],[202104,.0007297865576748412,.020167304431599233,1101,1038],[202105,.0011293424408014565,.02971854223149114,1098,959],[202106,.03404619276094277,.04305420685840707,1188,904],[202107,-.04545371558935361,-.05559711627906977,1315,860],[202108,.020767324149108594,.02995171652719665,1234,956],[202109,-.032512270833333336,-.01960655891238671,1296,993],[202110,.0024351326299924636,.03741463364293086,1327,969],[202111,-.0820149788401254,-.05504983473684209,1276,950],[202112,-.021830909025270757,-.002105692946058092,1385,964],[202201,-.11342162742382272,-.08212507300884954,1444,904],[202202,-.023453568358208957,.01765798640296663,1675,809],[202203,.02790770634920635,.02232799745547074,1764,786],[202204,-.17209807783719547,-.07183400251256283,1683,796],[202205,-.05133945812807882,.008148417982989065,1624,823],[202206,-.06814707692307691,-.09311690428211586,1664,794],[202207,.08391071397018221,.08244069570871261,1811,769],[202208,.004501549942594714,.000993507514450868,1742,865],[202209,-.14357912083568605,-.08506304493087558,1771,868],[202210,.03428208967082861,.11280450589622643,1762,848],[202211,-.03156549256292906,.015874475675675674,1748,925],[202212,-.09141601450957636,-.042873800450958274,1723,887],[202301,.26008039034322283,.04807487400681043,1719,881],[202302,-.06955899883517763,-.016665418400876233,1717,913],[202303,-.10037098190309399,-.03791917299107143,1713,896],[202304,-.03250714043583535,-.012009183760683762,1652,936],[202305,.01646399814241486,-.0038698760504201676,1615,952],[202306,.053861347014925356,.06796890335707019,1608,983],[202307,.07838662604540024,.026817789738430593,1674,994],[202308,-.10293693507246375,-.04647135751840169,1725,951],[202309,-.09439697702407003,-.06019833183352081,1828,889],[202310,-.10237554885993484,-.07297100947867298,1842,844],[202311,.08325453156708004,.10759748085585588,1774,888],[202312,.1366564072769953,.10069701993355482,1704,903],[202401,-.05664065326340326,-.0075389557522123896,1716,904],[202402,.05691966646670665,.07673813938053099,1667,904],[202403,.016146380668257757,.03857652169312169,1676,945],[202404,-.073919941822883,-.07774573903966596,1547,958],[202405,.06726828301886795,.030895727171492207,1590,898],[202406,-.05431789850746267,-.021298629539951573,1675,826],[202407,.06449905615942028,.08135103798882681,1656,895],[202408,-.06343899055415617,.007991435267857143,1588,896],[202409,-.0029277754210854626,.010003825496342739,1603,957],[202410,-.00626129833546735,.007229393153526971,1562,964],[202411,.09025712913486006,.11287042721518986,1572,948],[202412,.01876043264248704,-.06960837538779732,1544,967],[202501,-.0027987336780866197,.03454450601092896,1547,915],[202502,-.08703931200527704,-.059855567073170725,1516,984],[202503,-.1171630353016688,-.08375108493427705,1558,989],[202504,-.0021677108516483575,.005522386802030456,1456,985],[202505,.07678390624999999,.06689105673758865,1472,987],[202506,.07636226382978725,.044862077223851424,1410,1023],[202507,.0641374205274412,.01454537372708758,1403,982],[202508,.07563756107954545,.0505742244488978,1408,998],[202509,.044239993212669686,.04809283198380567,1326,988],[202510,.006761733483483487,.011083942940038683,1332,1034],[202511,-.03016001687116565,-.018432791102514508,1304,1034],[202512,-.04461261855670104,-.010227174704276613,1261,1099]],Cr:[[196102,.029861000000000002,1],[196103,.07921106390919831,3],[196104,.03404487639931036,3],[196105,-.013971616691673993,3],[196106,.031145768423216015,13],[196107,.03613154306573674,13],[196108,.09300358141344484,13],[196109,-.01973111059951235,22],[196110,.005433594282807582,22],[196111,.0563945887443907,22],[196112,.003867241131114997,261],[196201,-.03779847649073308,261],[196202,.020283853309087354,262],[196203,-.0031618337725337485,266],[196204,-.06308294041997399,266],[196205,-.08317994665009504,266],[196206,-.08220590960901165,267],[196207,.0738232109154408,268],[196208,.02467810057280626,284],[196209,-.04654087414798719,288],[196210,.010092019040620246,289],[196211,.10385924624675003,289],[196212,.016550165051758645,301],[196301,.048260716115313275,305],[196302,-.024073668633083502,305],[196303,.03803593319692914,305],[196304,.04671228945681303,306],[196305,.02003643039867845,306],[196306,-.02070474666325685,307],[196307,.0020684460749000834,308],[196308,.054795349719784094,308],[196309,-.009396044051411897,311],[196310,.036884580659536925,313],[196311,-.004215455724924369,313],[196312,.024211038455813315,324],[196401,.02798194470816629,325],[196402,.017439435317192026,326],[196403,.014645056134856286,327],[196404,.006475751944237073,328],[196405,.017165585787301155,331],[196406,.017192420929097806,333],[196407,.018320992988217752,331],[196408,-.011637914807168834,331],[196409,.02771766772574559,336],[196410,.007296642699998865,336],[196411,.0032954323990148447,337],[196412,.007854528656678236,363],[196501,.03453074319014756,363],[196502,.0056296377316606425,364],[196503,-.012157973295901061,366],[196504,.036515284305078936,367],[196505,-.0030763631169345843,367],[196506,-.04534493535331642,370],[196507,.013821094804775096,375],[196508,.024826938274964145,376],[196509,.0339018487015136,401],[196510,.026654728657600945,402],[196511,-.004480597933891411,404],[196512,.00966184566063242,467],[196601,.002485982060719716,469],[196602,-.013933930824598774,471],[196603,-.01996353236434638,609],[196604,.021340554996706493,609],[196605,-.04636952065096448,609],[196606,-.012925259214347295,632],[196607,-.013506110357129349,634],[196608,-.07312231060221355,639],[196609,-.0055354304228896895,659],[196610,.04963468927149369,661],[196611,.015127912872899869,662],[196612,.0013095945374018395,669],[196701,.07733373820777166,668],[196702,.00925950200618486,670],[196703,.04472860604046242,672],[196704,.04371093391077288,673],[196705,-.047764619902834954,677],[196706,.01810008836036523,682],[196707,.04064944918568038,683],[196708,-.009182625087171234,686],[196709,.035466139399398945,689],[196710,-.023680962331256012,694],[196711,.008570101676837737,700],[196712,.028620407062019227,726],[196801,-.04316889612682818,729],[196802,-.029742485422370925,734],[196803,.008730443649711752,738],[196804,.08783912498175009,747],[196805,.019142571460985105,751],[196806,.011701982223706187,757],[196807,-.018452631611306048,760],[196808,.015145175169011387,764],[196809,.03674642671858309,770],[196810,.008111331064799833,774],[196811,.058647796818431,779],[196812,-.04381463115451264,789],[196901,-.007466748771479499,790],[196902,-.04585748401869389,794],[196903,.034342032012491426,802],[196904,.022490627934622396,810],[196905,.004171205775836728,817],[196906,-.05338604929603895,823],[196907,-.05732999090763209,830],[196908,.049990735706369596,836],[196909,-.02638495827372332,842],[196910,.05700443562272581,846],[196911,-.029020706418998565,852],[196912,-.011755282309282234,860],[197001,-.07581917007670473,866],[197002,.05721273246512603,868],[197003,-.0012890691659323019,875],[197004,-.09427451631191167,879],[197005,-.05599266882611659,880],[197006,-.05127203281483226,883],[197007,.0723650151460834,884],[197008,.05009972518763672,889],[197009,.03796882218204559,895],[197010,-.01184149212327793,897],[197011,.056434011805941056,904],[197012,.05948793534917221,913],[197101,.047179037010132194,917],[197102,.015484040078605963,921],[197103,.0444954587437386,925],[197104,.03400296089458884,928],[197105,-.03659245753242684,931],[197106,.004566776613062833,936],[197107,-.03985871206627381,940],[197108,.04176037048000816,947],[197109,-.0018557654932870678,952],[197110,-.03466170236418441,957],[197111,.003482383946177032,960],[197112,.0859493408652644,974],[197201,.02507662702677004,978],[197202,.028951029339314732,982],[197203,.013326357120461976,991],[197204,.007160093543139737,998],[197205,.021321987759167625,1004],[197206,-.018460459190543798,1006],[197207,.0030280079004436087,1006],[197208,.0349618364688818,1011],[197209,-.003682014893690804,1015],[197210,.013092902879516777,1017],[197211,.04386476063216447,1019],[197212,.014826559944234721,1024],[197301,-.020359188134876097,1245],[197302,-.03708695116296911,1245],[197303,-.003677737847018782,1253],[197304,-.04386651307000145,1256],[197305,-.013584063828348649,1257],[197306,-.004816372840358083,1256],[197307,.0457656184536362,1255],[197308,-.03093620781953359,1257],[197309,.043586028406416295,1259],[197310,-.0015262961789341706,1261],[197311,-.11643814245359237,1262],[197312,.01217563482349946,1271],[197401,-.0023080281410059384,1271],[197402,-.0002175543466150536,1271],[197403,-.02206265711246879,1270],[197404,-.039576447340729626,1272],[197405,-.028307276637269417,1273],[197406,-.02261742923371488,1282],[197407,-.08044421444051307,1281],[197408,-.08451367879610948,1282],[197409,-.11792191635812088,1285],[197410,.1700886834158747,1282],[197411,-.043085781853776296,1282],[197412,-.026300527203918185,1300],[197501,.13381118006849604,1295],[197502,.06838837682091951,1295],[197503,.024542079041710185,1300],[197504,.04628039677299378,1298],[197505,.05424103050566293,1298],[197506,.0501543763331035,1299],[197507,-.06605941147730426,1302],[197508,-.02094827232241111,1302],[197509,-.03815128944774743,1303],[197510,.06431101175931975,1301],[197511,.03503867117942179,1306],[197512,-.011108466360665288,1309],[197601,.12228946020444842,1310],[197602,-.002403643870362916,1310],[197603,.030315477251698853,1310],[197604,-.011422368637575843,1313],[197605,-.011368510571375971,1313],[197606,.04519107648812951,1314],[197607,-.007011328250588686,1314],[197608,.0005171400619357474,1315],[197609,.02458994275042581,1321],[197610,-.01945853355122669,1320],[197611,.0017430977357801433,1320],[197612,.057754405495292135,1327],[197701,-.044914878107017865,1328],[197702,-.017220713245867363,1328],[197703,-.011771219142412219,1330],[197704,.0017407880873431805,1331],[197705,-.011406848891814593,1331],[197706,.049414102869882286,1333],[197707,-.01329222541132527,1334],[197708,-.011934744595639857,1333],[197709,-.0010424301350143428,1334],[197710,-.040803914219690984,1331],[197711,.03961865325316075,1331],[197712,.005390137052332822,1349],[197801,-.05716889526885868,1346],[197802,-.01238885464081333,1345],[197803,.02897118992788857,1347],[197804,.08872296361813789,1349],[197805,.01626130612030704,1351],[197806,-.012706942690867421,1359],[197807,.0592846732497135,1358],[197808,.03682103210752532,1359],[197809,-.010090469476147371,1365],[197810,-.09840004732671785,1363],[197811,.03046794304105038,1363],[197812,.016904571684847762,1380],[197901,.04558162516941523,1382],[197902,-.031249135393358007,1383],[197903,.05752829264551803,1389],[197904,.001963912876801822,1389],[197905,-.015306708011051757,1389],[197906,.03970571419619128,1396],[197907,.011800815513419004,1397],[197908,.05942999378572273,1397],[197909,-.003167368629065511,1404],[197910,-.06980542623808628,1403],[197911,.055475993538714616,1404],[197912,.01970480251371377,1412],[198001,.05330334072416056,1416],[198002,-.008479764795781514,1416],[198003,-.09908788494716855,1422],[198004,.04920532034911532,1423],[198005,.0567065504100697,1423],[198006,.029750262347809545,1427],[198007,.07235384264716845,1430],[198008,.014914664953943503,1430],[198009,.023464517335391975,1448],[198010,.019240238230183865,1449],[198011,.10031694796908482,1452],[198012,-.025717598451803065,1740],[198101,-.039232585248477295,1753],[198102,.01975762386519049,1758],[198103,.04369621320544481,1870],[198104,-.009410416773693173,1880],[198105,.010158409980865386,1898],[198106,-.014294031517711678,2070],[198107,-.007883302468519772,2080],[198108,-.055777557272202204,2095],[198109,-.05161853318829138,2201],[198110,.055535990435724325,2200],[198111,.04364770079113189,2214],[198112,-.026712514490309515,2389],[198201,-.017053116828894578,2406],[198202,-.04501161550984557,2413],[198203,-.008346579882660615,2429],[198204,.04268626388035713,2429],[198205,-.030353219770682865,2433],[198206,-.017064822300817486,2440],[198207,-.019069925004821117,2438],[198208,.12362109483265876,2446],[198209,.014128508666705836,2458],[198210,.12134241721137541,2460],[198211,.05569678874592869,2464],[198212,.010808910696017257,2517],[198301,.042232001408602816,2529],[198302,.03137333054119611,2539],[198303,.0339787219468286,2561],[198304,.07324161910662583,2590],[198305,.004095595225944467,2612],[198306,.034541241296148315,2634],[198307,-.03210429831166272,2678],[198308,.003143790133508528,2715],[198309,.019725355117378742,2774],[198310,-.024077006767892217,2794],[198311,.027792500289753726,2834],[198312,-.011113788215011846,2888],[198401,-.01646712572308123,2935],[198402,-.04375779498127022,2965],[198403,.013582551764073426,3036],[198404,.0032274112283111164,3058],[198405,-.0529521104845605,3073],[198406,.024710159274843182,3094],[198407,-.015712666910398004,3121],[198408,.11306105611003943,3138],[198409,-.00016125062608305838,3154],[198410,.004227286178788841,3164],[198411,-.009615834253457689,3178],[198412,.0262302446058089,3194],[198501,.08671446641140136,3211],[198502,.016877929708842478,3219],[198503,-.003097810517743761,3240],[198504,-.002625282535366529,3252],[198505,.058846394976666265,3264],[198506,.018602806132404445,3283],[198507,-.003173260440240704,3311],[198508,-.006904502902591672,3324],[198509,-.041245956971200856,3353],[198510,.04581130441261239,3377],[198511,.07356864802201026,3414],[198512,.04685031544802243,3442],[198601,.012561652712371895,3473],[198602,.07756154502573911,3485],[198603,.055744887064610636,3536],[198604,-.008812380248649524,3562],[198605,.05094742497351121,3599],[198606,.01570203637611796,3649],[198607,-.05899002919234491,3718],[198608,.06628614216871108,3761],[198609,-.0851019437008611,3810],[198610,.05297328255064748,3849],[198611,.017078677083963212,3907],[198612,-.028621524383625408,3962],[198701,.13091588789864742,4009],[198702,.04692025297258854,4041],[198703,.01977249542251944,4086],[198704,-.016396294074965692,4124],[198705,.004545055881724325,4147],[198706,.04458656785516255,4201],[198707,.0423348868395287,4263],[198708,.04078949807076475,4302],[198709,-.021564903932674434,4350],[198710,-.22553261189795887,4400],[198711,-.07658337021276249,4419],[198712,.07320789108183434,4425],[198801,.04184227710994699,4439],[198802,.05048939843704736,4446],[198803,-.021592677980267875,4477],[198804,.009821320140480285,4476],[198805,.002039975079824697,4490],[198806,.05301856871898333,4516],[198807,-.008008782304270417,4545],[198808,-.02857956124255416,4573],[198809,.03967126598971675,4590],[198810,.01587931818664301,4602],[198811,-.017409775118677136,4629],[198812,.021407085646474103,4636],[198901,.06646911787736057,4651],[198902,-.016565310067316635,4642],[198903,.022632105533436978,4655],[198904,.05109368801490854,4544],[198905,.04178956694678848,4556],[198906,-.00648988534797231,4569],[198907,.07973012911293369,4583],[198908,.02164655788670654,4593],[198909,-.0010539637323370853,4595],[198910,-.029407452367995097,4586],[198911,.017608159912630667,4585],[198912,.01828469972419361,4586],[199001,-.07211183342915381,4601],[199002,.01700357950358541,4590],[199003,.024831625338811697,4609],[199004,-.026792877669923276,4536],[199005,.09184905293823059,4564],[199006,-.004649809126798272,4590],[199007,-.01193859956373166,4621],[199008,-.09431279586825979,4632],[199009,-.054883618460901666,4629],[199010,-.012017256975994116,4635],[199011,.0692047887954427,4627],[199012,.03075909339848139,4619],[199101,.05214941355789296,4618],[199102,.07675626536342323,4613],[199103,.030887419980712833,4616],[199104,.0021971225887820957,4561],[199105,.04154411879147163,4592],[199106,-.04534340809968238,4627],[199107,.04719791551313859,4678],[199108,.027915324025907812,4703],[199109,-.01162404629557613,4730],[199110,.01699371722516887,4748],[199111,-.038101280937394275,4789],[199112,.11252561950304418,4830],[199201,-.002793806534995803,4855],[199202,.013651299324397513,4896],[199203,-.023128609781480285,4941],[199204,.014501601740284337,4949],[199205,.005675184838659859,5012],[199206,-.020110920066376978,5062],[199207,.04109257426334819,5118],[199208,-.0211138111214572,5149],[199209,.014366612032969257,5188],[199210,.01251168330360355,5212],[199211,.04369900701091885,5259],[199212,.018094520901857362,5293],[199301,.011508031484871895,5354],[199302,.0037997810205674214,5380],[199303,.025496827223026663,5440],[199304,-.028275363385360765,5435],[199305,.03096108444045221,5497],[199306,.005500119421210574,5564],[199307,-.0011661097520369403,5650],[199308,.03960842937701684,5709],[199309,.0013804950042747054,5768],[199310,.015937513420929226,5824],[199311,-.01604428071704159,5889],[199312,.018687239949704424,5977],[199401,.03146676959426308,6065],[199402,-.023105929702035653,6108],[199403,-.04512574325934733,6166],[199404,.009634093937289857,6117],[199405,.00896298968111944,6179],[199406,-.027449107114881636,6259],[199407,.031143463113391303,6323],[199408,.04412607005558162,6345],[199409,-.01926062832547955,6372],[199410,.01744322650636525,6385],[199411,-.03649093899007661,6411],[199412,.013171917483790933,6428],[199501,.022348385141790664,6429],[199502,.04025749164705127,6419],[199503,.0266612786628471,6434],[199504,.02572184977966977,6276],[199505,.03448478007421845,6323],[199506,.03167780720103997,6372],[199507,.0416832607530819,6432],[199508,.010111226237931687,6470],[199509,.03829230105982717,6509],[199510,-.01030417106328962,6528],[199511,.04384678636528895,6558],[199512,.015230091109582384,6600],[199601,.026951347010638622,6648],[199602,.017165959220855315,6633],[199603,.011337064186254615,6683],[199604,.025390094482675693,6585],[199605,.0279726341752965,6658],[199606,-.007305459515494426,6769],[199607,-.05509212457810537,6861],[199608,.03191364108391785,6916],[199609,.054538464573368604,6959],[199610,.01316770870255992,6983],[199611,.06677283222014349,7054],[199612,-.012470833500797881,7099],[199701,.054653651729318034,7104],[199702,-.0010355696238368104,7107],[199703,-.045952846762473,7149],[199704,.045002136269847295,6965],[199705,.07193578387795818,7012],[199706,.044888755952756154,7060],[199707,.07781075821808259,7115],[199708,-.03719646174158405,7154],[199709,.05787408085043049,7147],[199710,-.033798494971297006,7141],[199711,.03396431017765353,7160],[199712,.018119786293208234,7195],[199801,.005750584473318638,7155],[199802,.07427125974724702,7126],[199803,.05152634907794408,7184],[199804,.011421527681102828,6898],[199805,-.02678646860717895,6952],[199806,.035992786863109756,7009],[199807,-.020645663710854013,7062],[199808,-.1564449823194957,7076],[199809,.06663901794924411,7057],[199810,.07350741924577807,6989],[199811,.06396833186523256,6895],[199812,.06528588815557718,6861],[199901,.03860516699593179,6806],[199902,-.03733248783224506,6766],[199903,.0389642239960249,6743],[199904,.04675319023985654,6408],[199905,-.02183637054151064,6452],[199906,.051550766547020184,6509],[199907,-.03141381767351926,6564],[199908,-.009419988587591662,6597],[199909,-.02399847664109407,6587],[199910,.06519312711952158,6567],[199911,.03774665973168713,6568],[199912,.08135332012818083,6545],[200001,-.04336240393673777,6532],[200002,.028527456086390856,6493],[200003,.057365616851060175,6504],[200004,-.06129851604981068,6251],[200005,-.03977841878292496,6316],[200006,.05048934001378841,6353],[200007,-.020337087219436417,6399],[200008,.07539008772185136,6441],[200009,-.04927102882154302,6465],[200010,-.022167409439590228,6439],[200011,-.10204647809614129,6383],[200012,.016799907022942415,6325],[200101,.03781083247712948,6253],[200102,-.0969128192444937,6181],[200103,-.06838275546480384,6135],[200104,.08317489836519397,5800],[200105,.010157741356726103,5800],[200106,-.016647460560769736,5812],[200107,-.018255601581742796,5820],[200108,-.0610120737489234,5796],[200109,-.08970340573868923,5733],[200110,.027111674036400527,5694],[200111,.07707364762795363,5656],[200112,.017426533998796487,5596],[200201,-.012908724248173742,5561],[200202,-.021744185752601758,5518],[200203,.04379006690234974,5480],[200204,-.050573022452946315,5286],[200205,-.01230124022257717,5297],[200206,-.07080886382582595,5309],[200207,-.0806386862270783,5326],[200208,.006253236116076983,5313],[200209,-.10232894806115807,5268],[200210,.07992867139646796,5239],[200211,.06077632900512722,5200],[200212,-.05663224089316441,5181],[200301,-.024986901364043166,5144],[200302,-.01812529064792405,5109],[200303,.01199964549404604,5075],[200304,.0831254084415629,4873],[200305,.06164781542930447,4877],[200306,.015318259278365958,4885],[200307,.02408003516543456,4896],[200308,.024026709331164863,4887],[200309,-.011603330733079356,4867],[200310,.06141793741806146,4854],[200311,.014277445698437792,4840],[200312,.04375167798406456,4831],[200401,.0220776519048735,4823],[200402,.014912311073708356,4813],[200403,-.012240816155739815,4821],[200404,-.017489455153658944,4675],[200405,.0126901010906795,4693],[200406,.019413753708318444,4721],[200407,-.039740331394970296,4748],[200408,.0018561883601501278,4770],[200409,.01719536745492222,4769],[200410,.015364782367221694,4772],[200411,.047078491873779764,4767],[200412,.03558680313138181,4760],[200501,-.02585388786576214,4761],[200502,.02064090604036119,4750],[200503,-.01736636592598299,4754],[200504,-.023812246970910445,4631],[200505,.038975628423831,4652],[200506,.008077756786274915,4673],[200507,.041691199986968304,4705],[200508,-.008997629399962235,4718],[200509,.007907209538253482,4717],[200510,-.01735233610808657,4713],[200511,.03941452653003641,4708],[200512,.0006967904446406511,4701],[200601,.03396821064223638,4686],[200602,.0004108995106552807,4660],[200603,.01828040875192107,4658],[200604,.010613294779606324,4545],[200605,-.03198816179252063,4569],[200606,.0004911147555016142,4597],[200607,-.003748997734673018,4626],[200608,.024405818842628203,4633],[200609,.0224199074411934,4636],[200610,.036053467957195336,4639],[200611,.02138693578581174,4638],[200612,.012441064090004068,4636],[200701,.018369501946000226,4623],[200702,-.015534002235310637,4601],[200703,.011076411037177762,4600],[200704,.03928660417419384,4447],[200705,.03668027416895896,4474],[200706,-.015882821039290073,4514],[200707,-.03356298361268508,4545],[200708,.013376267713940217,4565],[200709,.03562992683936967,4567],[200710,.021264578523056205,4545],[200711,-.04500671296457222,4545],[200712,-.0059370608487027045,4531],[200801,-.06126408119023422,4533],[200802,-.029901029878024246,4525],[200803,-.007482953888166614,4519],[200804,.048020232317746915,4371],[200805,.020114770257211204,4381],[200806,-.08251710432230687,4397],[200807,-.005835458823045511,4404],[200808,.016424112348411343,4401],[200809,-.09257295170172967,4384],[200810,-.17088199748637473,4358],[200811,-.07732729013092952,4322],[200812,.018075171307705445,4299],[200901,-.0810249177575224,4266],[200902,-.100905736869672,4245],[200903,.09038916746124544,4219],[200904,.1017737972151699,4058],[200905,.05222503540368182,4064],[200906,.0042546353946603735,4070],[200907,.0773716031368304,4077],[200908,.03338440318251087,4073],[200909,.04063243686432989,4066],[200910,-.025417934687008713,4061],[200911,.05587152117372328,4051],[200912,.02726516721069533,4039],[201001,-.033502930515999,4023],[201002,.03384016466250774,4011],[201003,.06299303860092213,3998],[201004,.020583543109000433,3899],[201005,-.07893827616882881,3916],[201006,-.057338018774299365,3933],[201007,.07008591366884792,3947],[201008,-.04806927216582124,3950],[201009,.09598255477952548,3947],[201010,.039437602635673905,3930],[201011,.006042930033740263,3919],[201012,.06887000452297688,3900],[201101,.019929403686322567,3881],[201102,.03444326895956221,3873],[201103,.0051289122500925155,3870],[201104,.029413157116223897,3741],[201105,-.012496589894153955,3750],[201106,-.017447554260948784,3763],[201107,-.02332862987523482,3773],[201108,-.060081406141745064,3787],[201109,-.0759343986521288,3781],[201110,.11337621692788157,3773],[201111,-.0028881786190035684,3761],[201112,.007706929707145228,3746],[201201,.0505633679812478,3730],[201202,.044441411661266854,3718],[201203,.03135962944692446,3716],[201204,-.008724025477454307,3642],[201205,-.06241284906372408,3654],[201206,.03882461046167865,3666],[201207,.007756666800933602,3663],[201208,.025746816278121087,3670],[201209,.027094291846181826,3665],[201210,-.01757259898261237,3642],[201211,.007675263695375232,3639],[201212,.011718267419030284,3630],[201301,.055449129779504,3609],[201302,.012569823124221658,3600],[201303,.0404798994222591,3597],[201304,.015596625852831737,3523],[201305,.02763578623002643,3537],[201306,-.012053128362214047,3562],[201307,.056694451512150204,3577],[201308,-.02704503787819601,3587],[201309,.037656364434186636,3588],[201310,.041966348417142106,3602],[201311,.03157873530938757,3605],[201312,.02814265231294449,3608],[201401,-.033062306383406626,3607],[201402,.046831568834664786,3615],[201403,.003892714060772284,3622],[201404,-.0021177764802267807,3579],[201405,.02040839354434577,3609],[201406,.02633267875145989,3630],[201407,-.02059244958568261,3658],[201408,.042367099719711275,3691],[201409,-.020050927606007345,3702],[201410,.02586561032841432,3705],[201411,.025673618879442365,3714],[201412,-.00047965591903144193,3729],[201501,-.031046722325659453,3726],[201502,.06163657616575687,3718],[201503,-.010869795561869906,3715],[201504,.006227195190310764,3642],[201505,.013569727046264123,3659],[201506,-.01508039270934764,3674],[201507,.013705001642634993,3699],[201508,-.06060147507533214,3725],[201509,-.03083091993468951,3727],[201510,.07665529667726768,3718],[201511,.005472434568953846,3708],[201512,-.021931731621907476,3715],[201601,-.058361525053899015,3694],[201602,6239759723683265e-20,3665],[201603,.06992567704566072,3648],[201604,.009791221968168284,3551],[201605,.017860112829854696,3564],[201606,.00018456030246820232,3575],[201607,.03938426885424645,3586],[201608,.005058536727070229,3596],[201609,.0030724743973545585,3587],[201610,-.020580651799534746,3571],[201611,.04950196599891531,3578],[201612,.018406433956590536,3567],[201701,.019537945825853928,3555],[201702,.03603276574404874,3555],[201703,.002109709763751398,3548],[201704,.010587685457536826,3473],[201705,.01066419161880823,3498],[201706,.009277707276970248,3512],[201707,.019228663614761752,3536],[201708,.002234092372015619,3545],[201709,.026350428962876146,3544],[201710,.02294653717518857,3527],[201711,.03232565202086322,3530],[201712,.010987546558350905,3534],[201801,.055958478296759595,3521],[201802,-.03513284217172778,3524],[201803,-.021608224070007724,3521],[201804,.0046278001611363756,3464],[201805,.027691893609750825,3478],[201806,.005574232105488325,3498],[201807,.03267846878723495,3529],[201808,.0366117848844361,3544],[201809,.00223764864768245,3546],[201810,-.07474285721093453,3556],[201811,.018369640607644722,3558],[201812,-.09445112030886586,3546],[201901,.08688418031747311,3534],[201902,.036825378103921655,3522],[201903,.01262353496966447,3523],[201904,.041852497096603214,3462],[201905,-.06740625712871585,3488],[201906,.07238667430402024,3510],[201907,.012911915913615393,3535],[201908,-.024119999617358983,3551],[201909,.01598688207178831,3546],[201910,.022055984660382614,3543],[201911,.03984738347822474,3542],[201912,.029189736865218013,3540],[202001,-.0007872845645352323,3525],[202002,-.08037954448710564,3529],[202003,-.13231890394342516,3531],[202004,.13698781954961112,3460],[202005,.056281366722920466,3471],[202006,.025754252293839507,3478],[202007,.057814173926304675,3500],[202008,.07568218273471992,3520],[202009,-.03541193946986455,3535],[202010,-.02254672299071587,3560],[202011,.1252249713780389,3598],[202012,.04738006544417959,3611],[202101,-.0008282704608602648,3633],[202102,.026191917324338204,3642],[202103,.031279815162524795,3711],[202104,.04731122172374312,3701],[202105,.0026689089001887966,3753],[202106,.027903885476923122,3791],[202107,.011666743754539794,3843],[202108,.02827560188654499,3910],[202109,-.042942194699792414,3934],[202110,.06583940597710396,3960],[202111,-.014679901004608333,3995],[202112,.031178726095636645,4016],[202201,-.06313043085583005,4021],[202202,-.023500382634982726,4026],[202203,.030145995375575687,4063],[202204,-.0934204304711968,3998],[202205,-.0028293986232219917,4015],[202206,-.08444143229501576,4027],[202207,.0971544986317845,4035],[202208,-.035222299859439136,4044],[202209,-.09170292670988939,4050],[202210,.08246050684198027,4052],[202211,.04849070053109711,4038],[202212,-.06003034262263582,4030],[202301,.06958497100408889,4011],[202302,-.021340793644018717,4004],[202303,.026795840519517094,4013],[202304,.008584806083420195,3911],[202305,.005356570157227294,3917],[202306,.07033909771449169,3923],[202307,.035628809456590874,3936],[202308,-.02051090906097745,3940],[202309,-.048432222967365206,3933],[202310,-.026582086240149752,3924],[202311,.09390113277953267,3909],[202312,.053372523605892286,3887],[202401,.011571361947252844,3866],[202402,.05613215880619444,3861],[202403,.03176239642927414,3861],[202404,-.04421483753838509,3750],[202405,.047643050009293544,3761],[202406,.03188035357786084,3766],[202407,.017826945591728954,3770],[202408,.02177102969636923,3768],[202409,.02197050324656014,3764],[202410,-.006313237296935641,3758],[202411,.07043724303441515,3749],[202412,-.030104554432338747,3742],[202501,.03109488015646044,3722],[202502,-.01968535138641086,3714],[202503,-.060982064312253254,3707],[202504,-.004997382051543576,3604],[202505,.0663144317854375,3608],[202506,.05372130031827021,3613],[202507,.02268669894581697,3624],[202508,.019660584624743568,3635],[202509,.03598218617589654,3626],[202510,.021002326295012735,3623],[202511,-.0032300458232977646,3610],[202512,.00038760591515729523,3608]]};var se=window.Atlas,Mt=se.math,le=se.esc,vn="Research applications";se.pillar("rv","Risk and valuation measures","Returns, valuation multiples, distress and factor loadings measured on firms, with WRDS evidence.",vn);se.pillar("ev","Event studies","Abnormal returns around dated news: the empirical test of semi-strong efficiency.",vn);se.pillar("pa","Portfolios and anomalies","Sorted portfolios and characteristic benchmarks: where average returns depart from beta.",vn);var os={rv:"risk-and-valuation-measures",ev:"event-studies",pa:"portfolio-construction-and-market-anomalies"},O=(s,e=2)=>Number.isFinite(s)?(100*s).toFixed(e)+"%":"\u2013",J=(s,e=3)=>Number.isFinite(s)?s.toFixed(e):"\u2013",we=s=>Number.isFinite(s)?Math.round(s).toLocaleString("en-US"):"\u2013",gn=s=>s.replace(/([a-z])([A-Z])/g,"$1 $2").replace(/^./,e=>e.toUpperCase()).replace(/\bEPS\b/i,"EPS").replace(/\bCAR\b/i,"CAR").replace(/\bSUE\b/i,"SUE"),mi=/return|CAR|abnormal|difference|^low$|^high$|minus|spread|volatility|standardError|selection/i;function gi(s,e){return e===null?"Undefined (zero denominator)":Array.isArray(e)?e.map(t=>gi(s,t)).join(", "):typeof e!="number"?String(e):/age/i.test(s)?we(e)+" years":mi.test(s)?O(e,3):J(e,3)}function vi(s,e=""){return Object.entries(s).flatMap(([t,n])=>n&&typeof n=="object"&&!Array.isArray(n)?vi(n,e+gn(t)+" \xB7 "):[[e+gn(t),n,t]])}var fi=s=>yt.find(e=>e.symbol===s);function _e(s,{max:e}={}){if(!s)return"";let t=e?s.rows.slice(0,e):s.rows;return`<div class="tbl"><table><thead><tr>${s.columns.map(n=>`<th scope="col">${le(n.replaceAll("_"," "))}</th>`).join("")}</tr></thead><tbody>${t.map(n=>`<tr>${n.map((i,a)=>`<td>${typeof i=="number"&&!Number.isInteger(i)?mi.test(s.columns[a])||/car|return/i.test(s.columns[a])?O(i,3):J(i,3):le(i??"Unavailable")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`}function re(s){return s?`<p class="prov">${le(s.note)} <span>WRDS retrieval ${le(s.retrieved.slice(0,10))} \xB7 query ${le(s.query_sha256.slice(0,12))}</span></p>`:""}function Ne(s){return`<div class="tiles">${s.map(([e,t])=>`<div class="tile-stat"><b>${e}</b><span>${le(t)}</span></div>`).join("")}</div>`}var yi=s=>{let e=String(s);return e.slice(0,4)+"-"+e.slice(4,6)},pi=s=>Math.floor(s/100)+(s%100-.5)/12;function wt(s,e,t,{label:n,fmt:i=l=>J(l,2),color:a}){let l=t.map(u=>[+u[0],u[1],u[2]]),r=l.map(u=>u[1]),c=Math.min(...r),o=Math.max(...r),h=(o-c)*.12||.5;s.begin({x:[l[0][0]-1,l.at(-1)[0]+1],y:[c-h,o+h],xl:"year",yl:n,xfmt:u=>u.toFixed(0),yfmt:i}).axes();let d=l.filter((u,p)=>p===0||u[2]>=.25*l[p-1][2]);s.line(d.map(u=>[u[0],u[1]]),{color:a||e.s[0],width:2.2}),l.forEach((u,p)=>{let x=p>0&&u[2]<.25*l[p-1][2];s.dot(u[0],u[1],{color:a||e.s[0],r:x?4.5:2.6,ring:x,alpha:x?.45:1})});let f=l.at(-1);if(f[2]<.25*l.at(-2)[2]&&s.text(f[0],f[1],"partial year",{align:"right",dx:-8,dy:-12,color:e.muted}),s.mouse){let u=l[0];l.forEach(p=>{Math.abs(p[0]-s.mouse.x)<Math.abs(u[0]-s.mouse.x)&&(u=p)}),s.dot(u[0],u[1],{color:e.fg,r:4}),s.tooltip([u[0]+"  median "+i(u[1]),we(u[2])+" observations"])}}function Et(s,e,t){let n=t.map(i=>[+i[0],i[2]]);s.begin({x:[n[0][0]-1,n.at(-1)[0]+1],y:[0,Math.max(...n.map(i=>i[1]))*1.12],xl:"year",yl:"observations",xfmt:i=>i.toFixed(0),yfmt:i=>i>=1e3?(i/1e3).toFixed(0)+"k":i.toFixed(0)}).axes(),s.bars(n.map(i=>({x:i[0],y:i[1],color:e.s[6]})),{w:.75})}function yn(s,e,t,n,{spread:i}={}){let a=n.map(([c])=>{let o=1;return t.map(h=>(o*=1+h[c],[pi(h[0]),Math.log10(o)]))});if(i){let c=1;a.push(t.map(o=>(c*=1+(o[i[1]]-o[i[0]]),[pi(o[0]),Math.log10(c)])))}let l=a.flat().map(c=>c[1]);s.begin({x:[a[0][0][0],a[0].at(-1)[0]],y:[Math.min(0,...l)-.15,Math.max(...l)+.15],xl:"year",yl:"growth of $1 (log scale)",xfmt:c=>c.toFixed(0),yfmt:c=>{let o=Math.pow(10,c);return o>=10?"$"+o.toFixed(0):"$"+o.toFixed(o<1?2:1)}}).axes(),s.hline(0,{color:e.faint});let r=n.map(c=>c[2]).concat(i?[e.fg]:[]);if(a.forEach((c,o)=>s.line(c,{color:r[o],width:o===n.length?1.4:2,dash:o===n.length?[5,4]:[]})),a.forEach((c,o)=>{let h=c.at(-1);s.dot(h[0],h[1],{color:r[o],r:3.5,label:"$"+Math.pow(10,h[1]).toFixed(2),dx:-6,align:"right"})}),s.mouse){let c=Math.max(0,Math.min(t.length-1,Math.round((s.mouse.x-a[0][0][0])*12))),o=t[c];s.crosshair(),s.tooltip([yi(o[0])].concat(n.map(([h,d])=>d+"  "+O(o[h])),i?["spread  "+O(o[i[1]]-o[i[0]])]:[]))}}function ge(s,e,t,n,{yl:i,fmt:a=r=>O(r,1),err:l}={}){let r=n.flatMap(f=>f.vals).concat(l?n.flatMap(f=>f.vals.map((u,p)=>u+(l[p]||0))).concat(n.flatMap(f=>f.vals.map((u,p)=>u-(l[p]||0)))):[]),c=Math.min(0,...r),o=Math.max(0,...r),h=(o-c)*.18||.01;s.begin({x:[.4,t.length+.6],y:[c-(c<0?h:0),o+h],yl:i,yfmt:a,xfmt:f=>t[Math.round(f)-1]??""}).axes({xticks:t.map((f,u)=>u+1)}),s.hline(0,{color:e.fg,dash:[],width:1});let d=.7/n.length;n.forEach((f,u)=>{let p=(u-(n.length-1)/2)*d;s.bars(f.vals.map((x,y)=>({x:y+1+p,y:x,color:f.color})),{w:d*.92}),f.vals.forEach((x,y)=>{l&&l[y]!=null&&(s.line([[y+1+p,x-l[y]],[y+1+p,x+l[y]]],{color:e.fg,width:1.5}),[x-l[y],x+l[y]].forEach(v=>s.line([[y+1+p-d*.18,v],[y+1+p+d*.18,v]],{color:e.fg,width:1.5}))),s.text(y+1+p,x+(l&&l[y]?Math.sign(x||1)*l[y]:0),a(x),{align:"center",baseline:x>=0?"bottom":"top",dy:x>=0?-4:4,font:"11px "+getComputedStyle(document.documentElement).getPropertyValue("--mono")})})})}function St(s,e,t){s.begin({x:[0,1],y:[0,1]}),s.text(.5,.5,t,{align:"center",color:e.muted})}function ls(s){let e=s.method().input;return Object.entries(e).map(([t,n])=>{let i=(s.fields||{})[t]||{},a=i.label||gn(t),l="f_"+t,r=i.hint||(Array.isArray(n)?Array.isArray(n[0])?"One firm per line, values separated by commas":"Values separated by commas":""),c=Array.isArray(n)?Array.isArray(n[0])?n.map(h=>h.join(", ")).join(`
`):n.join(", "):n,o=Array.isArray(n)&&Array.isArray(n[0])?`<textarea id="${l}" data-f="${t}" data-kind="matrix" rows="${n.length}" spellcheck="false">${le(c)}</textarea>`:Array.isArray(n)?`<input id="${l}" data-f="${t}" data-kind="list" type="text" inputmode="decimal" spellcheck="false" value="${le(c)}">`:`<input id="${l}" data-f="${t}" data-kind="num" type="number" step="any" value="${le(c)}">`;return`<div class="field${Array.isArray(n)?" span":""}"><label for="${l}">${le(a)}</label>${o}${r?`<small>${le(r)}</small>`:""}</div>`}).join("")}function cs(s){let e=s.value.trim(),t=s.dataset.kind,n=a=>a.split(/[\s,;]+/).filter(Boolean).map(Number);if(t==="num"){if(e==="")throw Error(s.labels[0].textContent+": enter a number.");return Number(e)}if(t==="list"){let a=n(e);if(a.some(l=>!Number.isFinite(l)))throw Error(s.labels[0].textContent+": use numbers separated by commas.");return a}let i=e.split(/\n+/).map(a=>a.trim()).filter(Boolean).map(n);if(i.flat().some(a=>!Number.isFinite(a)))throw Error(s.labels[0].textContent+": use numbers separated by commas, one row per line.");return i}function fe(s){let e=s.sym,t={source:s.variant?"legacy":null,data:null,result:null,error:null},n=()=>fi(e+(t.source==="ciz"?"\u2032":"")),i=fi(e);if(!i)throw Error("No research method "+e);s.method=n;let a=o=>o+(t.source==="ciz"?"\u2032":""),l=()=>{try{t.result=n().run(t.data),t.error=null}catch(o){t.result=null,t.error=o.message}};t.data=JSON.parse(JSON.stringify(i.input)),l();let r=[{id:"calc",h:s.calcH||250,title:s.calcTitle||"Worked example",sub:"recomputed as you edit"}].concat(s.evidence||[]).map(o=>o.id==="calc"?o:Object.assign({wide:!0},o)),c=s.variant?'<div class="source"><label for="srcSel">Return data</label><select id="srcSel"><option value="legacy">CRSP legacy format (SIZ)</option><option value="ciz">CRSP CIZ format</option></select><small>Both formats are kept so results can be compared across the 2024 CRSP format change.</small></div>':"";se.register({id:s.id,sym:e,pillar:s.pillar,year:s.year,title:s.title,who:s.who,sub:s.sub,related:s.related,labels:{statement:"Theoretical basis",insight:"Method and limitations",refs:"Sources"},statement:s.statement,insight:`<p id="mText"></p><p id="lText" class="limits"></p>${s.reading?`<p>${s.reading}</p>`:""}<p><a id="wrdsLink" target="_blank" rel="noopener">Read the WRDS research application \u2197</a></p>`,panel:`<form class="calc" novalidate onsubmit="return false"><div class="fields">${ls(s)}</div><div class="btnrow"><button type="button" id="resetBtn">Restore example</button><button type="button" id="copyBtn">Copy result as JSON</button></div></form>`,after:'<div class="result" id="result" aria-live="polite"></div>',wideTitle:"Historical evidence",wideHead:c,wide:'<div id="evid"></div>',plots:r,refs:s.refs,mount({view:o}){let d=[...o.querySelector("form.calc").querySelectorAll("[data-f]")],f=()=>{let y=o.querySelector("#result"),v=n();if(o.querySelector("#mText").textContent=v.method,o.querySelector("#lText").textContent=v.limits,o.querySelector("#wrdsLink").href="https://wrds-www.wharton.upenn.edu/pages/wrds-research/applications/"+os[s.pillar]+"/"+v.slug+"/",t.error){y.innerHTML=`<p class="err" role="alert">Check inputs. ${le(t.error)}</p>`;return}y.innerHTML=`<dl>${vi(t.result).map(([R,T,P])=>`<div><dt>${le(R)}</dt><dd>${le(gi(P,T))}</dd></div>`).join("")}</dl><pre id="resultJson" hidden>${le(JSON.stringify(t.result,(R,T)=>typeof T=="number"?Number(T.toPrecision(8)):T,2))}</pre>`},u=()=>{let y=o.querySelector("#evid");y.innerHTML=s.evidenceHtml?s.evidenceHtml({key:a,source:t.source}):""},p=()=>{try{d.forEach(y=>t.data[y.dataset.f]=cs(y)),l()}catch(y){t.result=null,t.error=y.message}f(),se.redraw()};d.forEach(y=>{y.value=Array.isArray(t.data[y.dataset.f])?Array.isArray(t.data[y.dataset.f][0])?t.data[y.dataset.f].map(v=>v.join(", ")).join(`
`):t.data[y.dataset.f].join(", "):t.data[y.dataset.f],y.addEventListener("input",p)}),o.querySelector("#resetBtn").addEventListener("click",()=>{t.data=JSON.parse(JSON.stringify(i.input)),d.forEach(y=>{let v=t.data[y.dataset.f];y.value=Array.isArray(v)?Array.isArray(v[0])?v.map(R=>R.join(", ")).join(`
`):v.join(", "):v}),p()}),o.querySelector("#copyBtn").addEventListener("click",async y=>{let v=y.currentTarget,R=t.result?JSON.stringify(t.result,null,2):"";try{await navigator.clipboard.writeText(R),v.textContent="Copied"}catch{v.textContent="Copy failed"}setTimeout(()=>v.textContent="Copy result as JSON",1400)});let x=o.querySelector("#srcSel");x&&(x.value=t.source,x.addEventListener("change",()=>{t.source=x.value,l(),f(),u(),se.redraw()})),f(),u()},draw(o){let{plot:h,k:d}=o,f=h("calc");f.m={l:56,r:16,t:32,b:38},t.error||!t.result?St(f,d,"Fix the highlighted inputs to redraw."):s.viz(f,t.data,t.result,d),(s.evidence||[]).forEach(u=>{let p=h(u.id);try{s.drawEvidence[u.id](p,d,{key:a,source:t.source})}catch(x){console.error(x),St(p,d,"No series for this data source.")}})}})}function Tt(s,e,t,n,i,{xl:a,low:l="Low third",high:r="High third",xfmt:c=o=>J(o,1)}){let o=e,h=Math.min(...o),d=Math.max(...o),f=(d-h)*.12||1,u=t,p=Math.min(0,...u),x=Math.max(0,...u),y=(x-p)*.25||.01;s.begin({x:[h-f,d+f],y:[p-y,x+y],xl:a,yl:"subsequent return",xfmt:c,yfmt:w=>O(w,1)}).axes(),s.hline(0,{color:i.faint});let v=Math.max(1,Math.floor(o.length/3)),R=o.map((w,A)=>[w,A]).sort((w,A)=>w[0]-A[0]),T=R.slice(0,v).map(w=>w[1]),P=R.slice(-v).map(w=>w[1]),E=w=>[Math.min(...w.map(A=>o[A]))-f*.4,Math.max(...w.map(A=>o[A]))+f*.4];[[T,i.s[1],n.low,l],[P,i.s[0],n.high,r]].forEach(([w,A,m,b])=>{let[g,_]=E(w);s.poly([[g,s.y0],[_,s.y0],[_,s.y1],[g,s.y1]],{fill:A,alpha:.08}),s.line([[g,m],[_,m]],{color:A,width:2.5}),s.text((g+_)/2,m,b+" "+O(m,2),{align:"center",baseline:"bottom",dy:-5,color:A})}),o.forEach((w,A)=>s.dot(w,u[A],{color:T.includes(A)?i.s[1]:P.includes(A)?i.s[0]:i.faint,r:5})),s.text(0,0,"high \u2212 low = "+O(n.highMinusLow,2),{px:s.m.l+8,py:s.m.t+12,color:i.fg})}var X=(s,e,t,n)=>({a:s,y:e,t,j:n});fe({id:"compound-returns",sym:"Cr",pillar:"rv",year:1972,title:"Compound returns",who:"Eugene Fama",sub:"Buy-and-hold wealth from a sequence of simple returns",related:["emh","kelly"],fields:{returns:{label:"Simple returns, in time order",hint:"Decimals separated by commas: 0.02 is 2%"}},statement:`<p>A buy-and-hold investor's terminal wealth is the product of one plus each period's simple return, so the holding-period return is</p>
 <div class="eq"><var>R</var><sub>0,<var>T</var></sub> = <span class="sum">\u03A0</span><sub><var>t</var>=1</sub><sup><var>T</var></sup> (1 + <var>r<sub>t</sub></var>) \u2212 1, <span class="op"></span> ln(1 + <var>R</var><sub>0,<var>T</var></sub>) = <span class="sum">\u03A3</span> ln(1 + <var>r<sub>t</sub></var>)</div>
 <p>Log returns add across time, which is why long-horizon wealth is governed by the average log return. For returns with mean <var>\u03BC</var> and volatility <var>\u03C3</var> the geometric mean is approximately</p>
 <div class="eq"><var>g</var> \u2248 <var>\u03BC</var> \u2212 \xBD<var>\u03C3</var>\xB2</div>
 <p>so volatility drags compound growth below the arithmetic average: the same identity behind the Kelly criterion and the drift of geometric Brownian motion.</p>`,reading:"The bars are the period returns and the line is the wealth index they compound into. A loss followed by an equal gain leaves wealth below where it started: that gap is the volatility drag.",refs:[X("Fama, E. F.",1972,"Components of Investment Performance","Journal of Finance 27(3), 551\u2013567"),X("Center for Research in Security Prices",2024,"CRSP US Stock Databases: Index and Portfolio Returns","University of Chicago Booth School of Business")],calcTitle:"Wealth index from the entered returns",viz(s,e,t,n){let i=e.returns,a=1,l=[[0,1]].concat(i.map((d,f)=>(a*=1+d,[f+1,a]))),r=l.map(d=>d[1]),c=i.map(d=>1+d),o=Math.min(...r,...c,1)-.02,h=Math.max(...r,...c,1)+.03;s.begin({x:[-.5,i.length+.5],y:[o,h],xl:"period",yl:"wealth per $1",xfmt:d=>d.toFixed(0),yfmt:d=>"$"+d.toFixed(2)}).axes({xticks:l.map(d=>d[0])}),s.hline(1,{color:n.faint}),i.forEach((d,f)=>{let u=s.ctx,p=s.px(f+1-.3),x=s.px(f+1+.3);u.save(),u.fillStyle=se.alpha(d>=0?n.s[2]:n.s[7],.35),u.fillRect(p,Math.min(s.py(1),s.py(1+d)),x-p,Math.abs(s.py(1)-s.py(1+d))),u.restore()}),s.line(l,{color:n.s[0],width:2.5}),l.forEach(d=>s.dot(d[0],d[1],{color:n.s[0],r:4})),s.text(0,0,"cumulative return "+O(t.cumulativeReturn,2),{px:s.m.l+8,py:s.m.t+12})},evidence:[{id:"g",h:300,title:"Growth of $1 in the CRSP cap-weighted benchmark, monthly",legend:[{c:"s1",t:"Prior-month cap weights, US common stocks"}]},{id:"y",h:280,title:"Calendar-year returns of CRSP published indices, 1926 onward",legend:[{c:"s1",t:"Value-weight"},{c:"s2",t:"Equal-weight",dot:!0}]},{id:"m26",h:240,title:"2026 monthly returns (Compustat)",legend:[{c:"s1",t:"Cap-weight"},{c:"s2",t:"Equal-weight"}]}],drawEvidence:{g(s,e){yn(s,e,We.Cr,[[1,"cap-weight",e.s[0]]])},y(s,e){let n=H.Cr.rows,i=Math.min(...n.flatMap(l=>[l[2],l[3]])),a=Math.max(...n.flatMap(l=>[l[2],l[3]]));if(s.begin({x:[n[0][0]-1,n.at(-1)[0]+1],y:[i*1.1,a*1.1],xl:"year",yl:"annual return",xfmt:l=>l.toFixed(0),yfmt:l=>O(l,0)}).axes(),s.hline(0,{color:e.fg,dash:[],width:1}),s.bars(n.map(l=>({x:l[0],y:l[2],color:se.alpha(e.s[0],.75)})),{w:.8}),n.forEach(l=>s.dot(l[0],l[3],{color:e.s[1],r:2.2,ring:!1})),s.mouse){let l=n.reduce((r,c)=>Math.abs(c[0]-s.mouse.x)<Math.abs(r[0]-s.mouse.x)?c:r);s.tooltip([l[0]+(l[1]<12?"  ("+l[1]+" months)":""),"value-weight "+O(l[2]),"equal-weight "+O(l[3])])}},m26(s,e){let t=H.Cr2026;ge(s,e,t.rows.map(n=>n[0].slice(5,7)),[{vals:t.rows.map(n=>n[2]),color:e.s[0]},{vals:t.rows.map(n=>n[3]),color:e.s[1]}],{yl:"monthly return"})}},evidenceHtml(){let s=H.Cr,e=H.Cr2026,t=1;e.rows.forEach(i=>t*=1+i[2]);let n=We.Cr.at(-1);return Ne([[O(s.rows.at(-1)[2],1),s.rows.at(-1)[0]+" value-weight return"],[O(t-1,1),"2026 year-to-date cap-weight ("+e.rows.length+" months)"],[we(n[2]),"securities in the "+yi(n[0])+" benchmark"]])+'<p class="prov">Monthly benchmark: WRDS \xB7 CRSP msf_v2 \xB7 US-incorporated corporate common stocks on NYSE, AMEX and Nasdaq, weighted by prior-month market capitalization; securities with missing holding returns excluded.</p>'+re(s)+`<details><summary>Annual table</summary>${_e(s)}</details>`+re(e)+_e(e)}});fe({id:"tobins-q-z-score",sym:"QZ",pillar:"rv",year:1968,title:"Tobin\u2019s Q, distress and firm age",who:"James Tobin; Edward Altman",sub:"Market value over replacement cost, and a discriminant score for bankruptcy",related:["mm","gordon"],fields:{assets:{label:"Total assets"},marketEquity:{label:"Market value of equity"},liabilities:{label:"Total liabilities"},workingCapital:{label:"Working capital"},retainedEarnings:{label:"Retained earnings"},ebit:{label:"EBIT"},sales:{label:"Sales"},firstYear:{label:"First year observed"},year:{label:"Observation year"}},statement:`<p>Tobin's <var>q</var> compares the market value of a firm's claims with the replacement cost of its assets; investment is attractive when <var>q</var> &gt; 1. With book liabilities standing in for debt and book assets for replacement cost,</p>
 <div class="eq"><var>q</var> \u2248 <span class="frac"><span>ME + <var>L</var></span><span><var>A</var></span></span></div>
 <p>Altman's original Z-score for public manufacturers weights five ratios estimated by discriminant analysis on bankrupt and surviving firms:</p>
 <div class="eq"><var>Z</var> = 1.2 <span class="frac"><span>WC</span><span><var>A</var></span></span> + 1.4 <span class="frac"><span>RE</span><span><var>A</var></span></span> + 3.3 <span class="frac"><span>EBIT</span><span><var>A</var></span></span> + 0.6 <span class="frac"><span>ME</span><span><var>L</var></span></span> + 1.0 <span class="frac"><span>Sales</span><span><var>A</var></span></span></div>
 <p>Scores below 1.81 fall in the distress zone and above 2.99 in the safe zone. The market-equity term links distress to the same capitalised value that <var>q</var> uses, which is why Modigliani-Miller's frictionless world has no place for either bankruptcy costs or a <var>q</var> that departs from one for long.</p>`,reading:"The bar decomposes Z into its five weighted ratios against Altman\u2019s zones; move any balance-sheet input and the contribution that changes is the one that moves.",refs:[X("Altman, E. I.",1968,"Financial Ratios, Discriminant Analysis and the Prediction of Corporate Bankruptcy","Journal of Finance 23(4), 589\u2013609"),X("Tobin, J.",1969,"A General Equilibrium Approach to Monetary Theory","Journal of Money, Credit and Banking 1(1), 15\u201329"),X("Chung, K. H. & Pruitt, S. W.",1994,"A Simple Approximation of Tobin\u2019s q","Financial Management 23(3), 70\u201374")],calcTitle:"Z-score contributions against Altman\u2019s zones",calcH:230,viz(s,e,t,n){let i=[["1.2\xB7WC/A",1.2*e.workingCapital/e.assets,n.s[0]],["1.4\xB7RE/A",1.4*e.retainedEarnings/e.assets,n.s[2]],["3.3\xB7EBIT/A",3.3*e.ebit/e.assets,n.s[3]],["0.6\xB7ME/L",.6*e.marketEquity/e.liabilities,n.s[6]],["1.0\xB7Sales/A",e.sales/e.assets,n.s[4]]],a=t.altmanZ,l=Math.max(4.5,a*1.15),r=Math.min(0,...i.map(o=>o[1]),a)-.2;s.m={l:16,r:16,t:30,b:38},s.begin({x:[r,l],y:[0,3],xl:"Z",xfmt:o=>o.toFixed(1)}).axes({yticks:[],nogrid:!0}),[[r,1.81,n.crit,"distress"],[1.81,2.99,n.s[3],"grey zone"],[2.99,l,n.good,"safe"]].forEach(([o,h,d,f])=>{s.poly([[o,0],[h,0],[h,3],[o,3]],{fill:d,alpha:.1}),s.text((o+h)/2,2.75,f,{align:"center",color:n.muted,bg:!1})});let c=0;i.forEach(([o,h,d],f)=>{let u=s.px(c),p=s.px(c+h),x=s.ctx;x.save(),x.fillStyle=d,x.fillRect(Math.min(u,p),s.py(1.9),Math.abs(p-u),s.py(1.1)-s.py(1.9)),x.restore(),Math.abs(p-u)>40&&s.text(c+h/2,1.5,o,{align:"center",color:"#fff",bg:!1,font:"11px "+getComputedStyle(document.documentElement).getPropertyValue("--sans")}),c+=h}),s.vline(a,{color:n.fg,dash:[],width:2}),s.text(a,.6,"Z = "+J(a,2),{align:"center"}),s.text(0,0,"q \u2248 "+J(t.approxQ,2)+"   observed age "+t.observedAge+" years",{px:s.m.l+4,py:14})},evidence:[{id:"q",h:280,title:"Median approximate Q by fiscal year (Compustat)",legend:[{c:"s1",t:"(ME + L)/A, cross-sectional median"}]},{id:"n",h:150,title:"Firms per fiscal year"}],drawEvidence:{q(s,e){wt(s,e,Ie.QZ,{label:"median Q",fmt:t=>J(t,2)})},n(s,e){Et(s,e,Ie.QZ)}},evidenceHtml(){let s=H.QZ,e=s.rows[0];return Ne([[J(e[1],2),"median Z, 2026 manufacturers"],[J(e[2],2),"median approximate Q"],[we(e[3]),"median years observed"],[we(e[0]),"complete observations"]])+'<p class="prov">Annual series: WRDS Compustat North America, USD reporting, one latest fiscal endpoint per company and year; approximate Q uses market equity plus liabilities over assets.</p>'+re(s)}});fe({id:"price-earnings",sym:"PE",pillar:"rv",year:1988,title:"Price-earnings ratios",who:"John Campbell & Robert Shiller",sub:"Trailing, forward and cyclically adjusted multiples",related:["gordon","emh"],fields:{price:{label:"Price"},trailingEPS:{label:"Trailing EPS"},forwardEPS:{label:"Forward (FY1) EPS"},realPrice:{label:"Real price"},realEPS:{label:"Ten years of real EPS",hint:"Exactly ten annual values, oldest first"}},statement:`<p>Dividing the Gordon formula by earnings gives the multiple a firm with payout ratio <var>b</var>, required return <var>r</var> and growth <var>g</var> should trade at:</p>
 <div class="eq"><span class="frac"><span><var>P</var><sub>0</sub></span><span><var>E</var><sub>1</sub></span></span> = <span class="frac"><span><var>b</var></span><span><var>r</var> \u2212 <var>g</var></span></span>, <span class="op"></span> <span class="frac"><span><var>P</var><sub>0</sub></span><span><var>E</var><sub>0</sub></span></span> = <span class="frac"><span><var>b</var>(1 + <var>g</var>)</span><span><var>r</var> \u2212 <var>g</var></span></span></div>
 <p>Forward and trailing multiples differ by the growth factor, and both inherit the sensitivity of the Gordon hyperbola near <var>g</var> = <var>r</var>. Campbell and Shiller smoothed the denominator with ten years of inflation-adjusted earnings,</p>
 <div class="eq">CAPE = <span class="frac"><span><var>P</var><sup>real</sup></span><span>(1/10) <span class="sum">\u03A3</span><sub><var>j</var>=1</sub><sup>10</sup> <var>E</var><sup>real</sup><sub><var>t</var>\u2212<var>j</var></sub></span></span></div>
 <p>and showed that high valuation ratios forecast low subsequent returns, not high dividend growth: variation in multiples is mostly variation in discount rates.</p>`,reading:"Three denominators answer three questions: what was earned, what analysts expect, and what a full cycle has averaged. The gap between the bars is information about growth and the business cycle.",refs:[X("Campbell, J. Y. & Shiller, R. J.",1988,"Stock Prices, Earnings, and Expected Dividends","Journal of Finance 43(3), 661\u2013676"),X("Basu, S.",1977,"Investment Performance of Common Stocks in Relation to Their Price-Earnings Ratios","Journal of Finance 32(3), 663\u2013682")],calcTitle:"Three multiples of the same price",calcH:230,viz(s,e,t,n){let i=[t.trailing,t.forward,t.cyclicallyAdjusted];if(i.some(a=>a===null))return St(s,n,"A zero earnings figure leaves a multiple undefined.");ge(s,n,["Trailing","Forward","CAPE"],[{vals:i,color:n.s[0]}],{yl:"price / earnings",fmt:a=>J(a,1)})},evidence:[{id:"t",h:280,title:"Median trailing P/E by fiscal year (Compustat, positive EPS)",legend:[{c:"s1",t:"Cross-sectional median"}]},{id:"f",h:240,title:"2026 median forward P/E by I/B/E/S statistical snapshot",legend:[{c:"s2",t:"Median price / FY1 consensus EPS"}]},{id:"n",h:150,title:"Firms per fiscal year"}],drawEvidence:{t(s,e){wt(s,e,Ie.PE,{label:"median P/E",fmt:t=>J(t,1)})},n(s,e){Et(s,e,Ie.PE)},f(s,e){let t=H.PE2026.rows,n=Math.min(...t.map(a=>a[2])),i=Math.max(...t.map(a=>a[2]));if(s.begin({x:[.5,t.length+.5],y:[n-1,i+1],yl:"forward P/E",xfmt:a=>(t[Math.round(a)-1]||[""])[0].slice(5),yfmt:a=>a.toFixed(0)}).axes({xticks:t.map((a,l)=>l+1)}),s.line(t.map((a,l)=>[l+1,a[2]]),{color:e.s[1],width:2.2}),t.forEach((a,l)=>s.dot(l+1,a[2],{color:e.s[1],r:4})),s.mouse){let a=Math.max(0,Math.min(t.length-1,Math.round(s.mouse.x)-1));s.tooltip([t[a][0],"median "+J(t[a][2],2),we(t[a][1])+" firms"])}}},evidenceHtml(){let s=H.PE;return Ne([[J(s.rows[0][1],1),"Dec 2024 median forward P/E"],[we(s.rows[0][0]),"matched firms"],[J(H.PE2026.rows.at(-1)[2],1),H.PE2026.rows.at(-1)[0]+" snapshot"]])+re(s)+re(H.PE2026)+_e(H.PE2026)}});fe({id:"market-to-book",sym:"MB",variant:!0,pillar:"rv",year:1992,title:"Market-to-book",who:"Eugene Fama & Kenneth French",sub:"Capitalised expectations over recognised net assets",related:["ff3","gordon"],fields:{marketEquity:{label:"Market equity"},bookEquity:{label:"Common book equity"}},statement:`<p>Market equity capitalises expected future payouts; book equity records recognised net assets. Under clean-surplus accounting the residual-income model ties them together exactly:</p>
 <div class="eq"><span class="frac"><span><var>M</var><sub>0</sub></span><span><var>B</var><sub>0</sub></span></span> = 1 + <span class="sum">\u03A3</span><sub><var>t</var>=1</sub><sup>\u221E</sup> <span class="frac"><span>(ROE<sub><var>t</var></sub> \u2212 <var>r</var>) <var>B</var><sub><var>t</var>\u22121</sub> / <var>B</var><sub>0</sub></span><span>(1 + <var>r</var>)<sup><var>t</var></sup></span></span></div>
 <p>A ratio above one prices future returns on equity above the cost of capital. The same ratio therefore mixes expected profitability with the discount rate, which is why its inverse, book-to-market, sorts average returns: Fama and French's HML factor is long high book-to-market firms and short low ones.</p>`,reading:"The bars compare the two numerators of value; the dashed line is book value scaled by one. Anything above the line is value the market attributes to future excess profitability or to a low discount rate.",refs:[X("Fama, E. F. & French, K. R.",1992,"The Cross-Section of Expected Stock Returns","Journal of Finance 47(2), 427\u2013465"),X("Fama, E. F. & French, K. R.",1995,"Size and Book-to-Market Factors in Earnings and Returns","Journal of Finance 50(1), 131\u2013155"),X("Ohlson, J. A.",1995,"Earnings, Book Values, and Dividends in Equity Valuation","Contemporary Accounting Research 11(2), 661\u2013687")],calcTitle:"Market equity against book equity",calcH:220,viz(s,e,t,n){if(t.multiple===null)return St(s,n,"Book equity of zero leaves the ratio undefined.");let i=[e.marketEquity,e.bookEquity];ge(s,n,["Market equity","Book equity"],[{vals:i,color:n.s[0]}],{fmt:a=>J(a,0)}),s.hline(e.bookEquity,{color:n.s[1]}),s.text(0,0,"M/B = "+J(t.multiple,2)+(e.bookEquity<=0?"  (nonpositive book: hard to interpret)":""),{px:s.m.l+8,py:s.m.t+12})},evidence:[{id:"s",h:280,title:"Median market-to-book by fiscal year (Compustat)",legend:[{c:"s1",t:"Cross-sectional median, positive book equity"}]},{id:"n",h:150,title:"Firms per fiscal year"}],drawEvidence:{s(s,e){wt(s,e,Ie.MB,{label:"median M/B",fmt:t=>J(t,2)})},n(s,e){Et(s,e,Ie.MB)}},evidenceHtml({key:s}){let e=H[s("MB")];return Ne([[J(e.rows[0][1],2),"median M/B (CRSP + Compustat)"],[we(e.rows[0][0]),"firms"]])+re(e)}});fe({id:"fiscal-year-end",sym:"Fy",variant:!0,pillar:"rv",year:1985,title:"Returns and volatility around fiscal year-ends",who:"Stephen Brown & Jerold Warner",sub:"Compounding and dispersion in windows either side of a reporting date",related:["emh","compound-returns"],fields:{before:{label:"Returns before the fiscal endpoint"},after:{label:"Returns after the fiscal endpoint"}},statement:`<p>Partition a firm's ordered returns at its fiscal endpoint and summarise each side by its compound return and per-period sample volatility:</p>
 <div class="eq"><var>R</var><sub>window</sub> = <span class="sum">\u03A0</span> (1 + <var>r<sub>t</sub></var>) \u2212 1, <span class="op"></span> <var>\u03C3\u0302</var> = \u221A( <span class="frac"><span>1</span><span><var>n</var> \u2212 1</span></span> <span class="sum">\u03A3</span> (<var>r<sub>t</sub></var> \u2212 <var>r\u0304</var>)\xB2 )</div>
 <p>If information arrives around reporting, the after-window should show repricing and higher volatility. Brown and Warner showed that daily-return event methods have good power for detecting such shifts, provided the window is defined by the date the information became public; a fiscal endpoint precedes the earnings announcement by weeks.</p>`,refs:[X("Brown, S. J. & Warner, J. B.",1985,"Using Daily Stock Returns: The Case of Event Studies","Journal of Financial Economics 14(1), 3\u201331"),X("Beaver, W. H.",1968,"The Information Content of Annual Earnings Announcements","Journal of Accounting Research 6, 67\u201392")],calcTitle:"Wealth either side of the endpoint",viz(s,e,t,n){let i=(h,d)=>{let f=1,u=[[0,1]];return h.forEach((p,x)=>{f*=1+p,u.push([d*(x+1),f])}),u},a=e.before.slice().reverse(),l=[[0,1]];{let h=1;a.forEach((d,f)=>{h/=1+d,l.push([-(f+1),h])})}let r=i(e.after,1),c=l.concat(r).map(h=>h[1]),o=Math.max(e.before.length,e.after.length);s.begin({x:[-o-.5,o+.5],y:[Math.min(...c)-.02,Math.max(...c)+.03],xl:"periods from endpoint",yl:"wealth (endpoint = 1)",xfmt:h=>h.toFixed(0),yfmt:h=>h.toFixed(2)}).axes(),s.vline(0,{color:n.fg}),s.line(l,{color:n.s[1],width:2.5}),s.line(r,{color:n.s[0],width:2.5}),s.text(-o,Math.max(...c),"before "+O(t.before.return)+"  \u03C3 "+O(t.before.volatility),{color:n.s[1],baseline:"top"}),s.text(o,Math.min(...c),"after "+O(t.after.return)+"  \u03C3 "+O(t.after.volatility),{color:n.s[0],align:"right",baseline:"bottom"})},evidence:[{id:"b",h:260,title:"Fourth fiscal quarters ending in 2024: 20 sessions either side",legend:[{c:"s1",t:"Mean compound return"},{c:"s2",t:"Mean daily volatility"}]}],drawEvidence:{b(s,e,{key:t}){let n=H[t("Fy")],i=a=>n.rows.find(l=>l[0]===a);ge(s,e,["Before","After"],[{vals:[i("before")[2],i("after")[2]],color:e.s[0]},{vals:[i("before")[3],i("after")[3]],color:e.s[1]}],{yl:"return / volatility"})}},evidenceHtml({key:s}){let e=H[s("Fy")];return re(e)+_e(e)}});se.register({id:"beta-suite",sym:"\u03B2S",pillar:"rv",year:1977,title:"Beta Suite: factor loadings under nonsynchronous trading",who:"Myron Scholes & Joseph Williams; Eugene Fama & Kenneth French",sub:"Rolling CAPM, three- and four-factor betas for any return series",related:["capm","ff3"],statement:`<p>An OLS market beta is biased toward zero when a security trades less often than the index, because its measured return absorbs market news a period late. Scholes and Williams combined the lead, contemporaneous and lag slopes:</p>
 <div class="eq"><var>\u03B2</var><sub>SW</sub> = <span class="frac"><span><var>\u03B2</var><sub>\u22121</sub> + <var>\u03B2</var><sub>0</sub> + <var>\u03B2</var><sub>+1</sub></span><span>1 + 2<var>\u03C1<sub>m</sub></var></span></span></div>
 <p>where <var>\u03C1<sub>m</sub></var> is the market's first-order autocorrelation. Factor models extend the regression to size, value and momentum, and the residual variance measures idiosyncratic risk:</p>
 <div class="eq"><var>r<sub>i</sub></var> \u2212 <var>r<sub>f</sub></var> = <var>\u03B1</var> + <var>\u03B2</var>MKT + <var>s</var>SMB + <var>h</var>HML + <var>u</var>UMD + <var>\u03B5</var>, <span class="op"></span> <var>\u03C3</var><sub>idio</sub> = <var>\u03C3</var>(<var>\u03B5</var>)</div>`,insight:'<p>The simulation trades a stock with a true beta you choose but lets it miss a fraction of sessions, carrying the missed market move into the next recorded return. The OLS slope sinks as trading thins; the Scholes-Williams estimate recovers the true value because it adds back the lagged response. The full Beta Suite workspace runs rolling Scholes-Williams, CAPM, three- and four-factor regressions on any return series you paste, at daily, weekly or monthly frequency, with factors from the Kenneth R. French Data Library.</p><p><a class="cta" href="/beta">Open the Beta Suite workspace \u2192</a></p>',labels:{statement:"Theoretical basis",insight:"Method",refs:"Sources"},params:[{k:"beta",label:"True beta",min:.2,max:2,step:.05,v:1.2},{k:"miss",label:"Share of sessions without a trade",min:0,max:.8,step:.05,v:.4,fmt:s=>O(s,0)},{k:"n",label:"Sessions",min:120,max:1e3,step:20,v:500,d:0}],reseed:!0,plots:[{id:"main",h:300,title:"Recorded stock returns against market returns",legend:[{c:"s2",t:"Sessions",dot:!0},{c:"s1",t:"OLS slope"},{c:"s7",t:"True beta"}]},{id:"est",h:220,title:"Estimated beta as trading thins",legend:[{c:"s1",t:"OLS"},{c:"s3",t:"Scholes-Williams"},{c:"s7",t:"True beta"}]}],refs:[X("Scholes, M. & Williams, J.",1977,"Estimating Betas from Nonsynchronous Data","Journal of Financial Economics 5(3), 309\u2013327"),X("Dimson, E.",1979,"Risk Measurement When Shares Are Subject to Infrequent Trading","Journal of Financial Economics 7(2), 197\u2013226"),X("Carhart, M. M.",1997,"On Persistence in Mutual Fund Performance","Journal of Finance 52(1), 57\u201382")],draw({p:s,plot:e,seed:t,k:n}){let i=(y,v)=>{let R=Mt.rng(v),T=Math.round(s.n),P=[],E=[],w=0;for(let A=0;A<T;A++){let m=.01*Mt.gauss(R),b=.012*Mt.gauss(R);w+=s.beta*m+b,P.push(m),R()>=y||A===T-1?(E.push(w),w=0):E.push(0)}return{mk:P,st:E}},a=(y,v)=>{let R=y.reduce((w,A)=>w+A,0)/y.length,T=v.reduce((w,A)=>w+A,0)/v.length,P=0,E=0;return y.forEach((w,A)=>{P+=(w-R)*(v[A]-T),E+=(w-R)**2}),P/E},l=({mk:y,st:v})=>{let R=a(y,v),T=a(y.slice(0,-1),v.slice(1)),P=a(y.slice(1),v.slice(0,-1)),E=a(y.slice(0,-1),y.slice(1));return(T+R+P)/(1+2*E)},r=i(s.miss,t),c=e("main");c.begin({x:[-.035,.035],y:[-.09,.09],xl:"market return",yl:"recorded stock return",xfmt:y=>O(y,0),yfmt:y=>O(y,0)}).axes(),c.hline(0,{color:n.line,dash:[]}),c.vline(0,{color:n.line,dash:[]}),r.mk.forEach((y,v)=>c.dot(y,r.st[v],{color:n.s[1],r:2.4,alpha:.5,ring:!1}));let o=a(r.mk,r.st),h=l(r);c.line([[-.035,-.035*o],[.035,.035*o]],{color:n.s[0],width:2.5}),c.line([[-.035,-.035*s.beta],[.035,.035*s.beta]],{color:n.s[6],width:1.5,dash:[5,4]}),c.text(0,0,"OLS \u03B2 "+J(o,2)+"   Scholes-Williams \u03B2 "+J(h,2)+"   true "+J(s.beta,2),{px:c.m.l+8,py:c.m.t+12});let d=e("est"),f=Mt.range(0,.8,17),u=[],p=[];f.forEach(y=>{let v=i(y,t);u.push([y,a(v.mk,v.st)]),p.push([y,l(v)])});let x=u.concat(p).map(y=>y[1]).concat([s.beta]);d.begin({x:[0,.8],y:[Math.min(0,...x)-.1,Math.max(...x)+.2],xl:"share of sessions without a trade",yl:"\u03B2\u0302",xfmt:y=>O(y,0),yfmt:y=>y.toFixed(1)}).axes(),d.hline(s.beta,{color:n.s[6],dash:[5,4],width:1.5}),d.line(u,{color:n.s[0],width:2.2}),d.line(p,{color:n.s[2],width:2.2}),d.vline(s.miss,{color:n.faint})}});fe({id:"event-study",sym:"Ar",variant:!0,pillar:"ev",year:1969,title:"Event study",who:"Eugene Fama, Lawrence Fisher, Michael Jensen & Richard Roll",sub:"Abnormal returns against a market-model counterfactual",related:["emh","capm","advanced-event-studies"],fields:{observed:{label:"Observed returns, event window"},expected:{label:"Expected returns, same dates",hint:"From a model estimated outside the window"}},statement:`<p>Estimate a model of normal returns on a window that ends before the event, typically the market model <var>R<sub>it</sub></var> = <var>\u03B1<sub>i</sub></var> + <var>\u03B2<sub>i</sub>R<sub>mt</sub></var> + <var>\u03B5<sub>it</sub></var>. Inside the event window the abnormal return and its cumulation are</p>
 <div class="eq"><var>AR<sub>it</sub></var> = <var>R<sub>it</sub></var> \u2212 (<var>\u03B1\u0302<sub>i</sub></var> + <var>\u03B2\u0302<sub>i</sub>R<sub>mt</sub></var>), <span class="op"></span> CAR<sub><var>i</var></sub>(<var>\u03C4</var><sub>1</sub>, <var>\u03C4</var><sub>2</sub>) = <span class="sum">\u03A3</span><sub><var>t</var>=<var>\u03C4</var><sub>1</sub></sub><sup><var>\u03C4</var><sub>2</sub></sup> <var>AR<sub>it</sub></var></div>
 <p>Under semi-strong efficiency, prices adjust to public news within the window and abnormal returns are zero afterwards. Fama, Fisher, Jensen and Roll's study of stock splits established the method: the model defines the counterfactual, so every event study is a joint test of efficiency and of the model of normal returns.</p>`,reading:"Bars are daily abnormal returns and the line is their running sum. A one-day jump with a flat line afterwards is efficient adjustment; a line that keeps drifting is delayed adjustment or a mis-specified benchmark.",refs:[X("Fama, E. F., Fisher, L., Jensen, M. C. & Roll, R.",1969,"The Adjustment of Stock Prices to New Information","International Economic Review 10(1), 1\u201321"),X("MacKinlay, A. C.",1997,"Event Studies in Economics and Finance","Journal of Economic Literature 35(1), 13\u201339")],calcTitle:"Abnormal returns and their cumulation",viz(s,e,t,n){let i=t.abnormal,a=i.length,l=0,r=i.map((f,u)=>(l+=f,[u+1,l])),c=i.concat(r.map(f=>f[1]),[0]),o=Math.min(...c),h=Math.max(...c),d=(h-o)*.2||.01;s.begin({x:[.4,a+.6],y:[o-d,h+d],xl:"event day",yl:"return",xfmt:f=>f.toFixed(0),yfmt:f=>O(f,1)}).axes({xticks:i.map((f,u)=>u+1)}),s.hline(0,{color:n.fg,dash:[],width:1}),s.bars(i.map((f,u)=>({x:u+1,y:f,color:se.alpha(f>=0?n.s[2]:n.s[7],.6)})),{w:.5}),s.line([[.5,0]].concat(r),{color:n.s[0],width:2.5}),r.forEach(f=>s.dot(f[0],f[1],{color:n.s[0],r:4})),s.text(0,0,"CAR = "+O(t.CAR,2),{px:s.m.l+8,py:s.m.t+12})},evidence:[{id:"b",h:240,title:"First linked Q4 earnings releases in 2024",legend:[{c:"s1",t:"Abnormal return measure"}]}],drawEvidence:{b(s,e,{key:t}){let n=H[t("Ar")].rows[0];ge(s,e,["mean CAR[\u22121,+1]","mean CAR[\u22125,+5]","median CAR[\u22121,+1]"],[{vals:[n[1],n[2],n[3]],color:e.s[0]}],{fmt:i=>O(i,2)})}},evidenceHtml({key:s}){let e=H[s("Ar")],t=e.rows[0];return Ne([[we(t[0]),"firms"],[O(t[1],2),"mean three-day CAR"],[O(t[3],2),"median three-day CAR"]])+re(e)}});fe({id:"eventus-windows",sym:"Ev",pillar:"ev",year:1985,title:"Event windows (EVENTUS guide)",who:"Arnold Cowan; Stephen Brown & Jerold Warner",sub:"How the choice of window trades timing against contamination",related:["event-study","emh"],fields:{observed:{label:"Observed returns"},expected:{label:"Expected returns"},start:{label:"Window start (day)"},end:{label:"Window end (day)"},firstDay:{label:"Day of the first return"}},statement:`<p>The cumulative abnormal return over trading days <var>\u03C4</var><sub>1</sub> to <var>\u03C4</var><sub>2</sub> relative to the event has variance that grows with the window length when daily abnormal returns are independent:</p>
 <div class="eq">Var[CAR(<var>\u03C4</var><sub>1</sub>, <var>\u03C4</var><sub>2</sub>)] = (<var>\u03C4</var><sub>2</sub> \u2212 <var>\u03C4</var><sub>1</sub> + 1) <var>\u03C3</var>\xB2<sub>AR</sub></div>
 <p>A short window has low noise but misses delayed or leaked information; a long one captures it at the cost of power and contamination by unrelated news. Windows should be chosen before the results are seen; Cowan's EVENTUS software standardised the reporting of several windows side by side.</p>`,reading:"The shaded band is the window you choose. Widening it adds the days outside to the CAR and raises its standard error by the square root of the extra days.",refs:[X("Cowan, A. R.",2007,"Eventus 8 for Windows User\u2019s Guide","Cowan Research"),X("Brown, S. J. & Warner, J. B.",1985,"Using Daily Stock Returns: The Case of Event Studies","Journal of Financial Economics 14(1), 3\u201331")],calcTitle:"The chosen window over the abnormal returns",viz(s,e,t,n){let i=e.observed.map((o,h)=>o-e.expected[h]),a=i.map((o,h)=>e.firstDay+h),l=Math.min(0,...i),r=Math.max(0,...i),c=(r-l)*.3||.01;s.begin({x:[a[0]-.6,a.at(-1)+.6],y:[l-c,r+c],xl:"day relative to event",yl:"abnormal return",xfmt:o=>o.toFixed(0),yfmt:o=>O(o,1)}).axes({xticks:a}),s.poly([[e.start-.45,s.y0],[e.end+.45,s.y0],[e.end+.45,s.y1],[e.start-.45,s.y1]],{fill:n.s[0],alpha:.12}),s.hline(0,{color:n.fg,dash:[],width:1}),s.bars(i.map((o,h)=>({x:a[h],y:o,color:a[h]>=e.start&&a[h]<=e.end?n.s[0]:n.faint})),{w:.5}),s.text(0,0,"CAR["+e.start+", "+e.end+"] = "+O(t.windowCAR,2),{px:s.m.l+8,py:s.m.t+12})},evidence:[{id:"b",h:240,title:"Same firms, two windows (2024 Q4 releases)",legend:[{c:"s1",t:"Mean CAR"}]}],drawEvidence:{b(s,e){let t=H.Ev.rows[0];ge(s,e,["[\u22121, +1]","[\u22125, +5]"],[{vals:[t[1],t[2]],color:e.s[0]}],{fmt:n=>O(n,2)})}},evidenceHtml(){return re(H.Ev)+_e(H.Ev)}});fe({id:"advanced-event-studies",sym:"\u0394C",variant:!0,pillar:"ev",year:2010,title:"Comparing event groups",who:"James Kolari & Seppo Pynn\xF6nen",sub:"Mean CAR differences and their standard error",related:["event-study","emh"],fields:{groupA:{label:"Group A event CARs"},groupB:{label:"Group B event CARs"}},statement:`<p>To ask whether two kinds of firm react differently to the same type of news, compare mean CARs across independent groups. With unequal variances the Welch standard error and statistic are</p>
 <div class="eq">SE = \u221A( <span class="frac"><span><var>s<sub>A</sub></var>\xB2</span><span><var>n<sub>A</sub></var></span></span> + <span class="frac"><span><var>s<sub>B</sub></var>\xB2</span><span><var>n<sub>B</sub></var></span></span> ), <span class="op"></span> <var>t</var> = <span class="frac"><span>CAR\u0304<sub><var>A</var></sub> \u2212 CAR\u0304<sub><var>B</var></sub></span><span>SE</span></span></div>
 <p>Kolari and Pynn\xF6nen showed that events sharing calendar dates have cross-correlated abnormal returns, which inflates these statistics; clustered events need an adjusted variance.</p>`,reading:"Each dot is one event; the bar marks the group mean with a 95 percent interval. Intervals that overlap heavily are a warning before any test is run.",refs:[X("Kolari, J. W. & Pynn\xF6nen, S.",2010,"Event Study Testing with Cross-sectional Correlation of Abnormal Returns","Review of Financial Studies 23(11), 3996\u20134025"),X("Welch, B. L.",1947,"The Generalization of Student\u2019s Problem When Several Different Population Variances Are Involved","Biometrika 34(1\u20132), 28\u201335")],calcTitle:"Event-level CARs by group",viz(s,e,t,n){let i=[e.groupA,e.groupB],a=i.flat(),l=Math.min(0,...a),r=Math.max(0,...a),c=(r-l)*.25||.01;s.begin({x:[.4,2.6],y:[l-c,r+c],yl:"CAR",yfmt:o=>O(o,1),xfmt:o=>["","Group A","Group B"][Math.round(o)]||""}).axes({xticks:[1,2]}),s.hline(0,{color:n.fg,dash:[],width:1}),i.forEach((o,h)=>{let d=o.reduce((x,y)=>x+y,0)/o.length,u=Math.sqrt(o.reduce((x,y)=>x+(y-d)**2,0)/(o.length-1))/Math.sqrt(o.length),p=[n.s[0],n.s[1]][h];s.line([[h+1,d-1.96*u],[h+1,d+1.96*u]],{color:p,width:6,alpha:.3}),s.line([[h+.8,d],[h+1.2,d]],{color:p,width:3}),o.forEach((x,y)=>s.dot(h+1+(y-(o.length-1)/2)*.06,x,{color:p,r:4.5}))}),s.text(0,0,"difference "+O(t.meanDifference,2)+"   SE "+O(t.standardError,2)+"   t = "+J(t.meanDifference/t.standardError,2),{px:s.m.l+8,py:s.m.t+12})},evidence:[{id:"b",h:250,title:"2024 earnings releases by pre-event beta",legend:[{c:"s1",t:"Mean three-day CAR \xB1 1.96 SE"}]}],drawEvidence:{b(s,e,{key:t}){let n=H[t("\u0394C")];ge(s,e,n.rows.map(i=>i[0]),[{vals:n.rows.map(i=>i[2]),color:e.s[0]}],{fmt:i=>O(i,2),err:n.rows.map(i=>1.96*i[3])})}},evidenceHtml({key:s}){let e=H[s("\u0394C")],[t,n]=e.rows,i=n[2]-t[2],a=Math.hypot(t[3],n[3]);return Ne([[O(i,2),"difference, \u03B2 \u2265 1 minus \u03B2 < 1"],[J(i/a,2),"t-statistic (independent events)"]])+re(e)+_e(e)}});fe({id:"size-portfolios",sym:"Sz",pillar:"pa",year:1981,title:"Portfolios by size",who:"Rolf Banz",sub:"Average returns sorted on market capitalisation",related:["ff3","capm","characteristic-benchmarks"],fields:{marketCap:{label:"Formation-date market capitalisation"},forwardReturns:{label:"Subsequent returns"}},statement:`<p>Sort firms on formation-date market capitalisation and compare subsequent returns of the extremes. Banz found that small firms earned more than their CAPM betas implied; Fama and French turned the spread into the SMB factor,</p>
 <div class="eq">SMB<sub><var>t</var></sub> = <var>R</var><sub><var>t</var></sub><sup>small</sup> \u2212 <var>R</var><sub><var>t</var></sub><sup>big</sup></div>
 <p>Breakpoints from NYSE firms keep microcaps from dominating, and the weighting scheme decides whether the result describes the typical firm or the typical dollar. The size premium has been weak since its publication, which is itself evidence on data-mining and on limits to arbitrage.</p>`,refs:[X("Banz, R. W.",1981,"The Relationship Between Return and Market Value of Common Stocks","Journal of Financial Economics 9(1), 3\u201318"),X("Fama, E. F. & French, K. R.",1993,"Common Risk Factors in the Returns on Stocks and Bonds","Journal of Financial Economics 33(1), 3\u201356")],calcTitle:"Firms sorted by size, outer thirds compared",viz(s,e,t,n){Tt(s,e.marketCap,e.forwardReturns,t,n,{xl:"market capitalisation",low:"Small",high:"Big",xfmt:i=>i.toFixed(0)})},evidence:[{id:"g",h:300,title:"Growth of $1: small and big portfolios, monthly since 1961",legend:[{c:"s2",t:"Small (below NYSE 30th pct.)"},{c:"s1",t:"Big (above NYSE 70th pct.)"},{c:"fg",t:"Big minus small, cumulated"}]},{id:"m26",h:230,title:"2026 monthly returns (Compustat)",legend:[{c:"s2",t:"Small"},{c:"s1",t:"Big"}]}],drawEvidence:{g(s,e){yn(s,e,We.Sz,[[1,"small",e.s[1]],[2,"big",e.s[0]]],{spread:[1,2]})},m26(s,e){let t=H.Sz2026;ge(s,e,t.rows.map(n=>n[0].slice(5,7)),[{vals:t.rows.map(n=>n[1]),color:e.s[1]},{vals:t.rows.map(n=>n[2]),color:e.s[0]}],{yl:"monthly return"})}},evidenceHtml(){let s=We.Sz,e=t=>s.reduce((n,i)=>n+i[t],0)/s.length;return Ne([[O(e(1),2),"small, mean monthly return"],[O(e(2),2),"big, mean monthly return"],[O(e(1)-e(2),2),"small minus big, per month"]])+'<p class="prov">WRDS \xB7 CRSP msf_v2 \xB7 equal-weight portfolios formed monthly using prior NYSE 30th and 70th percentiles of closing market capitalisation; eligibility measured before the holding month.</p>'+re(H.Sz2026)+_e(H.Sz2026)}});fe({id:"momentum",sym:"Mo",variant:!0,pillar:"pa",year:1993,title:"Momentum strategies",who:"Narasimhan Jegadeesh & Sheridan Titman",sub:"Buying past winners and selling past losers",related:["emh","overfit","characteristic-benchmarks"],fields:{history:{label:"Formation-window returns",hint:"One firm per line: its returns over the formation months"},forwardReturns:{label:"Holding-period returns, same firm order"}},statement:`<p>Rank firms by their compounded return over a formation window, conventionally months <var>t</var>\u221212 to <var>t</var>\u22122 so the most recent month's reversal is skipped, and hold the extremes:</p>
 <div class="eq">WML<sub><var>t</var></sub> = <var>R</var><sub><var>t</var></sub><sup>winners</sup> \u2212 <var>R</var><sub><var>t</var></sub><sup>losers</sup>, <span class="op"></span> rank on <span class="sum">\u03A0</span><sub><var>s</var>=<var>t</var>\u221212</sub><sup><var>t</var>\u22122</sup>(1 + <var>r<sub>s</sub></var>) \u2212 1</div>
 <p>Jegadeesh and Titman found winners outperformed losers by about one percent a month over 1965 to 1989. In random-walk terms momentum is positive autocorrelation in the cross-section of returns, a weak-form anomaly that risk models have struggled to explain; its rare crashes after market rebounds are the visible cost.</p>`,reading:"Each dot is a firm placed by its formation return and its subsequent return. The spread is the slope a momentum trader bets on; a flat cloud is the efficient-market null.",refs:[X("Jegadeesh, N. & Titman, S.",1993,"Returns to Buying Winners and Selling Losers: Implications for Stock Market Efficiency","Journal of Finance 48(1), 65\u201391"),X("Carhart, M. M.",1997,"On Persistence in Mutual Fund Performance","Journal of Finance 52(1), 57\u201382"),X("Daniel, K. & Moskowitz, T. J.",2016,"Momentum Crashes","Journal of Financial Economics 122(2), 221\u2013247")],calcTitle:"Formation return against holding return",viz(s,e,t,n){let i=e.history.map(a=>a.reduce((l,r)=>l*(1+r),1)-1);Tt(s,i,e.forwardReturns,t,n,{xl:"formation-window return",low:"Losers",high:"Winners",xfmt:a=>O(a,0)})},evidence:[{id:"g",h:300,title:"Growth of $1: loser and winner portfolios (CRSP CIZ), monthly",legend:[{c:"s2",t:"Losers (below NYSE 30th pct.)"},{c:"s1",t:"Winners (above NYSE 70th pct.)"},{c:"fg",t:"Winners minus losers, cumulated"}]},{id:"m26",h:230,title:"2026 monthly returns (Compustat)",legend:[{c:"s2",t:"Losers"},{c:"s1",t:"Winners"}]}],drawEvidence:{g(s,e){yn(s,e,We["Mo\u2032"],[[1,"losers",e.s[1]],[2,"winners",e.s[0]]],{spread:[1,2]})},m26(s,e,{key:t}){let n=H[t("Mo")+"2026"]||H.Mo2026;ge(s,e,n.rows.map(i=>i[0].slice(5,7)),[{vals:n.rows.map(i=>i[3]),color:e.s[1]},{vals:n.rows.map(i=>i[4]),color:e.s[0]}],{yl:"monthly return"})}},evidenceHtml({key:s}){let e=We["Mo\u2032"],t=i=>e.reduce((a,l)=>a+l[i],0)/e.length,n=H[s("Mo")];return Ne([[O(t(2)-t(1),2),"winners minus losers, mean per month (CIZ)"],[we(e.length),"holding months"]])+'<p class="prov">Monthly series: WRDS \xB7 CRSP CIZ \xB7 11 complete formation months with the most recent month skipped; single holding-month specification; equal weights.</p>'+(n?re(n)+_e(n):'<p class="prov">The July 2024 single-cohort exhibit was computed on the legacy format only.</p>')}});fe({id:"pead",sym:"Pd",variant:!0,pillar:"pa",year:1989,title:"Post-earnings announcement drift",who:"Victor Bernard & Jacob Thomas",sub:"Prices keep moving in the direction of an earnings surprise",related:["emh","gs","prospect","earnings-surprises"],fields:{surprises:{label:"Earnings surprises (SUE)"},abnormalReturns:{label:"Subsequent abnormal returns"}},statement:`<p>Sort firms on the announcement-date earnings surprise and measure benchmark-adjusted returns over the following weeks. Bernard and Thomas found the drift</p>
 <div class="eq">CAR(+1, +60 | SUE high) \u2212 CAR(+1, +60 | SUE low) &gt; 0</div>
 <p>persists for a quarter and partly reappears at the next announcement, as if investors anchor on a seasonal random walk and underreact to autocorrelation in surprises. Grossman-Stiglitz explains why some drift survives costly arbitrage; the disposition effect from prospect theory explains why holders sell winners too early and delay the price response.</p>`,reading:"The outer thirds by surprise are compared on returns earned only after the news was public. A positive high-minus-low spread is drift; zero is immediate adjustment.",refs:[X("Bernard, V. L. & Thomas, J. K.",1989,"Post-Earnings-Announcement Drift: Delayed Price Response or Risk Premium?","Journal of Accounting Research 27, 1\u201336"),X("Ball, R. & Brown, P.",1968,"An Empirical Evaluation of Accounting Income Numbers","Journal of Accounting Research 6(2), 159\u2013178"),X("Frazzini, A.",2006,"The Disposition Effect and Underreaction to News","Journal of Finance 61(4), 2017\u20132046")],calcTitle:"Surprise against subsequent abnormal return",viz(s,e,t,n){Tt(s,e.surprises,e.abnormalReturns,t,n,{xl:"standardised surprise",low:"Negative",high:"Positive",xfmt:i=>J(i,1)})},evidence:[{id:"b",h:250,title:"2024 releases: market-adjusted return over the next 20 sessions",legend:[{c:"s1",t:"Mean CAR(+1, +20) by surprise sign"}]}],drawEvidence:{b(s,e,{key:t}){let n=H[t("Pd")],a=["negative","zero","positive"].map(l=>n.rows.find(r=>r[0]===l));ge(s,e,a.map(l=>l[0]+" (n="+we(l[1])+")"),[{vals:a.map(l=>l[2]),color:e.s[0]}],{fmt:l=>O(l,2)})}},evidenceHtml({key:s}){let e=H[s("Pd")];return re(e)+_e(e)}});fe({id:"earnings-surprises",sym:"Su",pillar:"pa",year:1984,title:"Standardised earnings surprises",who:"George Foster, Chris Olsen & Terry Shevlin; Joshua Livnat & Richard Mendenhall",sub:"Scaling quarterly news by its own history",related:["pead","gs"],fields:{eps:{label:"This quarter\u2019s EPS"},priorYearEPS:{label:"EPS in the same quarter last year"},priorChanges:{label:"Prior seasonal EPS changes",hint:"At least two, strictly before this quarter"}},statement:`<p>A seasonal random walk forecasts this quarter's earnings by the same quarter a year earlier plus the average seasonal change. The standardised unexpected earnings measure the miss in units of the firm's own history:</p>
 <div class="eq">SUE<sub><var>q</var></sub> = <span class="frac"><span>(<var>E<sub>q</sub></var> \u2212 <var>E</var><sub><var>q</var>\u22124</sub>) \u2212 <var>\u03BC</var><sub>\u0394</sub></span><span><var>\u03C3</var><sub>\u0394</sub></span></span></div>
 <p>where <var>\u03BC</var><sub>\u0394</sub> and <var>\u03C3</var><sub>\u0394</sub> are the mean and standard deviation of past seasonal changes. Analyst-based versions replace the forecast by the consensus and scale by price or dispersion; Livnat and Mendenhall found drift is stronger with analyst surprises.</p>`,reading:"Dots are past seasonal changes, the band is one standard deviation around their mean, and the marked point is this quarter. SUE counts how many bands away it sits.",refs:[X("Foster, G., Olsen, C. & Shevlin, T.",1984,"Earnings Releases, Anomalies, and the Behavior of Security Returns","The Accounting Review 59(4), 574\u2013603"),X("Livnat, J. & Mendenhall, R. R.",2006,"Comparing the Post-Earnings Announcement Drift for Surprises Calculated from Analyst and Time Series Forecasts","Journal of Accounting Research 44(1), 177\u2013205")],calcTitle:"This quarter\u2019s change against its history",viz(s,e,t,n){let i=e.priorChanges,a=e.eps-e.priorYearEPS,l=i.reduce((f,u)=>f+u,0)/i.length,r=Math.sqrt(i.reduce((f,u)=>f+(u-l)**2,0)/(i.length-1)),c=i.concat(a,l+r,l-r),o=Math.min(...c),h=Math.max(...c),d=(h-o)*.2||.05;s.begin({x:[.4,i.length+1.6],y:[o-d,h+d],xl:"quarter (oldest to current)",yl:"seasonal EPS change",xfmt:f=>f.toFixed(0),yfmt:f=>J(f,2)}).axes({xticks:i.map((f,u)=>u+1).concat(i.length+1)}),s.poly([[.4,l-r],[i.length+1.6,l-r],[i.length+1.6,l+r],[.4,l+r]],{fill:n.s[0],alpha:.1}),s.hline(l,{color:n.s[0],dash:[]}),i.forEach((f,u)=>s.dot(u+1,f,{color:n.s[0],r:4})),s.dot(i.length+1,a,{color:n.s[6],r:7,label:"SUE "+J(t.SUE,2),align:"right",dx:-10})},evidence:[{id:"s",h:270,title:"Median seasonal SUE by announcement year (Compustat)",legend:[{c:"s1",t:"Cross-sectional median"}]},{id:"m26",h:230,title:"2026 analyst-based surprises: median by announcement month",legend:[{c:"s2",t:"Median surprise / analyst dispersion"}]},{id:"n",h:150,title:"Announcements per year"}],drawEvidence:{s(s,e){wt(s,e,Ie.Su,{label:"median SUE",fmt:t=>J(t,2)})},n(s,e){Et(s,e,Ie.Su)},m26(s,e){let t=H.Su;ge(s,e,t.rows.map(n=>n[3].slice(5,7)),[{vals:t.rows.map(n=>n[2]),color:e.s[1]}],{fmt:n=>J(n,2)})}},evidenceHtml(){return'<p class="prov">Annual series: seasonal change in split-adjusted diluted EPS relative to its preceding eight quarterly seasonal changes, scaled by their sample standard deviation; WRDS Compustat North America, grouped by announcement year.</p>'+re(H.Su)+_e(H.Su)}});fe({id:"characteristic-benchmarks",sym:"Bm",variant:!0,pillar:"pa",year:1997,title:"Characteristic-based benchmarks",who:"Kent Daniel, Mark Grinblatt, Sheridan Titman & Russ Wermers",sub:"Selection skill net of size, value and momentum",related:["ff3","capm","size-portfolios","momentum"],fields:{weights:{label:"Beginning portfolio weights",hint:"Must sum to one"},returns:{label:"Holding returns"},matchedReturns:{label:"Matched benchmark returns"}},statement:`<p>Assign every stock to one of 125 portfolios formed by sequential quintile sorts on size, book-to-market and prior-year return. A manager's characteristic selectivity is the weighted excess of each holding over its matched portfolio:</p>
 <div class="eq">CS<sub><var>t</var></sub> = <span class="sum">\u03A3</span><sub><var>j</var></sub> <var>w</var><sub><var>j</var>,<var>t</var>\u22121</sub> ( <var>R</var><sub><var>j</var>,<var>t</var></sub> \u2212 <var>R</var><sub><var>t</var></sub><sup><var>b</var>(<var>j</var>, <var>t</var>\u22121)</sup> )</div>
 <p>Matching on characteristics rather than estimated factor loadings removes the returns any investor could earn by tilting toward small, value or momentum stocks, so what remains measures stock-picking within each characteristic cell.</p>`,reading:"Each pair compares a holding with its matched cell; the weighted sum of the gaps is the selection return.",refs:[X("Daniel, K., Grinblatt, M., Titman, S. & Wermers, R.",1997,"Measuring Mutual Fund Performance with Characteristic-Based Benchmarks","Journal of Finance 52(3), 1035\u20131058"),X("Wermers, R.",2004,"Is Money Really \u201CSmart\u201D? New Evidence on the Relation Between Mutual Fund Flows, Manager Behavior, and Performance Persistence","Working paper, University of Maryland")],calcTitle:"Holdings against matched benchmarks",viz(s,e,t,n){ge(s,n,e.returns.map((i,a)=>"Holding "+(a+1)+" (w "+J(e.weights[a],2)+")"),[{vals:e.returns,color:n.s[0]},{vals:e.matchedReturns,color:n.faint}],{fmt:i=>O(i,1)}),s.text(0,0,"selection return "+O(t.selectionReturn,2),{px:s.m.l+8,py:s.m.t+12})},evidence:[{id:"h",h:300,title:"Benchmark returns by size and book-to-market quintile (averaged across momentum)"}],drawEvidence:{h(s,e,{key:t}){let n=H[t("Bm")],i={};n.rows.forEach(([r,c,o,h,d])=>{let f=i[r+","+c]||(i[r+","+c]={w:0,v:0});f.w+=h,f.v+=h*d});let a=Object.values(i).map(r=>r.v/r.w),l=Math.max(...a.map(Math.abs));s.m={l:70,r:16,t:16,b:42},s.begin({x:[.5,5.5],y:[.5,5.5],xl:"book-to-market quintile (1 = low)",yl:"",xfmt:r=>r.toFixed(0),yfmt:r=>["","Small","2","3","4","Big"][r]||""}).axes({xticks:[1,2,3,4,5],yticks:[1,2,3,4,5],nogrid:!0});for(let r=1;r<=5;r++)for(let c=1;c<=5;c++){let o=i[r+","+c];if(!o)continue;let h=o.v/o.w;s.poly([[c-.48,r-.48],[c+.48,r-.48],[c+.48,r+.48],[c-.48,r+.48]],{fill:h>=0?e.s[0]:e.s[7],alpha:.12+.75*Math.abs(h)/l}),s.text(c,r,O(h,1),{align:"center",bg:!1})}s.text(0,0,(t("Bm").includes("\u2032")?"July 2025":"July 2024")+" \xB7 securities-weighted average of five momentum cells",{px:s.m.l,py:8,color:e.muted,baseline:"top"})}},evidenceHtml({key:s}){let e=H[s("Bm")];return re(e)+`<details><summary>All 125 cells</summary>${_e(e)}</details>`}});fe({id:"governance-portfolios",sym:"Gi",variant:!0,pillar:"pa",year:2003,title:"Governance portfolios",who:"Paul Gompers, Joy Ishii & Andrew Metrick",sub:"Shareholder rights and equity returns",related:["ff3","overfit"],fields:{scores:{label:"Governance index (G)"},forwardReturns:{label:"Subsequent returns"}},statement:`<p>The G-index counts 24 provisions that restrict shareholder rights, such as staggered boards and poison pills. Gompers, Ishii and Metrick compared a democracy portfolio (G \u2264 5) with a dictatorship portfolio (G \u2265 14):</p>
 <div class="eq"><var>R</var><sub><var>t</var></sub><sup>democracy</sup> \u2212 <var>R</var><sub><var>t</var></sub><sup>dictatorship</sup>, <span class="op"></span> <var>\u03B1</var> from a four-factor regression</div>
 <p>and found an abnormal return of about 8.5 percent a year over the 1990s. Later work found the premium disappeared after 2000 as the result became known, a pattern consistent with mispricing that was learned and arbitraged away, or with a sample-specific finding: the multiple-testing caution of the backtest-overfitting entry applies.</p>`,reading:"Low scores are the democracy side. The sign convention reverses the generic spread: the reported figure is low minus high.",refs:[X("Gompers, P., Ishii, J. & Metrick, A.",2003,"Corporate Governance and Equity Prices","Quarterly Journal of Economics 118(1), 107\u2013155"),X("Bebchuk, L. A., Cohen, A. & Wang, C. C. Y.",2013,"Learning and the Disappearing Association Between Governance and Returns","Journal of Financial Economics 108(2), 323\u2013348")],calcTitle:"Governance score against subsequent return",viz(s,e,t,n){Tt(s,e.scores,e.forwardReturns,t,n,{xl:"G-index",low:"Democracy",high:"Dictatorship",xfmt:i=>i.toFixed(0)}),s.text(0,0,"democracy \u2212 dictatorship = "+O(t.lowMinusHigh,2),{px:s.m.l+8,py:s.m.t+28})},evidence:[{id:"b",h:240,title:"January 2006 holding month, published 2006 G-index vintage",legend:[{c:"s1",t:"Cap-weighted return"}]}],drawEvidence:{b(s,e,{key:t}){let n=H[t("Gi")].rows[0];ge(s,e,["Democracy (n="+n[0]+")","Dictatorship (n="+n[1]+")"],[{vals:[n[2],n[3]],color:e.s[0]}],{fmt:i=>O(i,2)})}},evidenceHtml({key:s}){let e=H[s("Gi")];return re(e)+_e(e)}});var hs={markowitz:"Mv",kelly:"Kc",tobin:"Ts",eu:"Eu",capm:"Ca",apt:"Ap",sdf:"Sd",ff3:"Ff",emh:"Em",mm:"Mm",gordon:"Gg",duration:"Du",bsm:"Bs",vasicek:"Va",crr:"Bn",hedge:"Dh",smile:"Vs",prospect:"Pt",gs:"Gs",kyle:"Ky",gm:"Gm",ac:"Ac",as:"As",bl:"Bl",var:"Vr",pairs:"Pr",overfit:"Ov"};Object.entries(hs).forEach(([s,e])=>{se._byId[s]&&!se._byId[s].sym&&(se._byId[s].sym=e)});var xn=se.modules.filter(s=>["rv","ev","pa"].includes(s.pillar)).length;var Ve={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2};var Ui=1;var Oi=3;var Tn=0,An=1,Rn=2,Cn=3,Pn=4,In=5,Ln=6,Dn=7,Bi=0,ki=1,zi=2;var Yn=1,Jn=2,$n=3,Zn=4,Kn=5,jn=6,Qn=7;var ei=300;var Vi=302;var Nn=1e3,ot=1001,Fn=1002;var Gi=1006;var Hi=1008;var Wi=1009;var qi=1023;var ht=2300,Ut=2301,Dt=2302,Un=2303,On=2400,Bn=2401,kn=2402;var ti="",Me="srgb",zn="srgb-linear",Vn="linear",Nt="srgb";var Qe=2e3,Gn=2001;function us(s){return ArrayBuffer.isView(s)&&!(s instanceof DataView)}function Hn(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}var xi={},Ot=null;function Xi(s){let e=s[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=s[1];t&&t.isStackTrace?s[0]+=" "+t.getLocation():s[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return s}function ne(...s){s=Xi(s);let e="THREE."+s.shift();if(Ot)Ot("warn",e,...s);else{let t=s[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...s)}}function ee(...s){s=Xi(s);let e="THREE."+s.shift();if(Ot)Ot("error",e,...s);else{let t=s[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...s)}}function Ft(...s){let e=s.join(" ");e in xi||(xi[e]=!0,ne(...s))}var ds={[Tn]:Tn,[Rn]:Ln,[Pn]:Pn,[Cn]:In,[An]:An,[Ln]:Rn,[Dn]:Dn,[In]:Cn},tt=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n===void 0?!1:n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let i=n[e];if(i!==void 0){let a=i.indexOf(t);a!==-1&&i.splice(a,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let i=n.slice(0);for(let a=0,l=i.length;a<l;a++)i[a].call(this,e);e.target=null}}},ae=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],_i=1234567,lt=Math.PI/180,ut=180/Math.PI;function jt(){let s=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(ae[s&255]+ae[s>>8&255]+ae[s>>16&255]+ae[s>>24&255]+"-"+ae[e&255]+ae[e>>8&255]+"-"+ae[e>>16&15|64]+ae[e>>24&255]+"-"+ae[t&63|128]+ae[t>>8&255]+"-"+ae[t>>16&255]+ae[t>>24&255]+ae[n&255]+ae[n>>8&255]+ae[n>>16&255]+ae[n>>24&255]).toLowerCase()}function W(s,e,t){return Math.max(e,Math.min(t,s))}function ni(s,e){return(s%e+e)%e}function fs(s,e,t,n,i){return n+(s-e)*(i-n)/(t-e)}function ps(s,e,t){return s!==e?(t-s)/(e-s):0}function ct(s,e,t){return(1-t)*s+t*e}function ms(s,e,t,n){return ct(s,e,1-Math.exp(-t*n))}function gs(s,e=1){return e-Math.abs(ni(s,e*2)-e)}function vs(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*(3-2*s))}function ys(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*s*(s*(s*6-15)+10))}function xs(s,e){return s+Math.floor(Math.random()*(e-s+1))}function _s(s,e){return s+Math.random()*(e-s)}function bs(s){return s*(.5-Math.random())}function Ms(s){s!==void 0&&(_i=s);let e=_i+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function Ss(s){return s*lt}function ws(s){return s*ut}function Es(s){return s>0&&Number.isInteger(s)&&2**Math.round(Math.log2(s))===s}function Ts(s){return Math.pow(2,Math.ceil(Math.log(s)/Math.LN2))}function Yi(s){return Math.pow(2,Math.floor(Math.log(s)/Math.LN2))}function As(s,e,t,n,i){let a=Math.cos,l=Math.sin,r=a(t/2),c=l(t/2),o=a((e+n)/2),h=l((e+n)/2),d=a((e-n)/2),f=l((e-n)/2),u=a((n-e)/2),p=l((n-e)/2);switch(i){case"XYX":s.set(r*h,c*d,c*f,r*o);break;case"YZY":s.set(c*f,r*h,c*d,r*o);break;case"ZXZ":s.set(c*d,c*f,r*h,r*o);break;case"XZX":s.set(r*h,c*p,c*u,r*o);break;case"YXY":s.set(c*u,r*h,c*p,r*o);break;case"ZYZ":s.set(c*p,c*u,r*h,r*o);break;default:ne("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+i)}}function Ji(s){switch(s.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Rs(s,e){if(e.constructor===Float32Array)return s;let t=Ji(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(s/t,-1)}function Cs(s,e){if(e.constructor===Float32Array)return s;let t=Ji(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(s*t)}var Qt={DEG2RAD:lt,RAD2DEG:ut,generateUUID:jt,clamp:W,euclideanModulo:ni,mapLinear:fs,inverseLerp:ps,lerp:ct,damp:ms,pingpong:gs,smoothstep:vs,smootherstep:ys,randInt:xs,randFloat:_s,randFloatSpread:bs,seededRandom:Ms,degToRad:Ss,radToDeg:ws,isPowerOfTwo:Es,ceilPowerOfTwo:Ts,floorPowerOfTwo:Yi,setQuaternionFromProperEuler:As,normalize:Cs,denormalize:Rs},K=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6],this.y=i[1]*t+i[4]*n+i[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(W(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),i=Math.sin(t),a=this.x-e.x,l=this.y-e.y;return this.x=a*n-l*i+e.x,this.y=a*i+l*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},pe=class{constructor(e=0,t=0,n=0,i=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=i}static slerpFlat(e,t,n,i,a,l,r){let c=n[i+0],o=n[i+1],h=n[i+2],d=n[i+3],f=a[l+0],u=a[l+1],p=a[l+2],x=a[l+3];if(d!==x||c!==f||o!==u||h!==p){let y=c*f+o*u+h*p+d*x;y<0&&(f=-f,u=-u,p=-p,x=-x,y=-y);let v=1-r;if(y<.9995){let R=Math.acos(y),T=Math.sin(R);v=Math.sin(v*R)/T,r=Math.sin(r*R)/T,c=c*v+f*r,o=o*v+u*r,h=h*v+p*r,d=d*v+x*r}else{c=c*v+f*r,o=o*v+u*r,h=h*v+p*r,d=d*v+x*r;let R=1/Math.sqrt(c*c+o*o+h*h+d*d);c*=R,o*=R,h*=R,d*=R}}e[t]=c,e[t+1]=o,e[t+2]=h,e[t+3]=d}static multiplyQuaternionsFlat(e,t,n,i,a,l){let r=n[i],c=n[i+1],o=n[i+2],h=n[i+3],d=a[l],f=a[l+1],u=a[l+2],p=a[l+3];return e[t]=r*p+h*d+c*u-o*f,e[t+1]=c*p+h*f+o*d-r*u,e[t+2]=o*p+h*u+r*f-c*d,e[t+3]=h*p-r*d-c*f-o*u,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,i){return this._x=e,this._y=t,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,i=e._y,a=e._z,l=e._order,r=Math.cos,c=Math.sin,o=r(n/2),h=r(i/2),d=r(a/2),f=c(n/2),u=c(i/2),p=c(a/2);switch(l){case"XYZ":this._x=f*h*d+o*u*p,this._y=o*u*d-f*h*p,this._z=o*h*p+f*u*d,this._w=o*h*d-f*u*p;break;case"YXZ":this._x=f*h*d+o*u*p,this._y=o*u*d-f*h*p,this._z=o*h*p-f*u*d,this._w=o*h*d+f*u*p;break;case"ZXY":this._x=f*h*d-o*u*p,this._y=o*u*d+f*h*p,this._z=o*h*p+f*u*d,this._w=o*h*d-f*u*p;break;case"ZYX":this._x=f*h*d-o*u*p,this._y=o*u*d+f*h*p,this._z=o*h*p-f*u*d,this._w=o*h*d+f*u*p;break;case"YZX":this._x=f*h*d+o*u*p,this._y=o*u*d+f*h*p,this._z=o*h*p-f*u*d,this._w=o*h*d-f*u*p;break;case"XZY":this._x=f*h*d-o*u*p,this._y=o*u*d-f*h*p,this._z=o*h*p+f*u*d,this._w=o*h*d+f*u*p;break;default:ne("Quaternion: .setFromEuler() encountered an unknown order: "+l)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,i=Math.sin(n);return this._x=e.x*i,this._y=e.y*i,this._z=e.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],i=t[4],a=t[8],l=t[1],r=t[5],c=t[9],o=t[2],h=t[6],d=t[10],f=n+r+d;if(f>0){let u=.5/Math.sqrt(f+1);this._w=.25/u,this._x=(h-c)*u,this._y=(a-o)*u,this._z=(l-i)*u}else if(n>r&&n>d){let u=2*Math.sqrt(1+n-r-d);this._w=(h-c)/u,this._x=.25*u,this._y=(i+l)/u,this._z=(a+o)/u}else if(r>d){let u=2*Math.sqrt(1+r-n-d);this._w=(a-o)/u,this._x=(i+l)/u,this._y=.25*u,this._z=(c+h)/u}else{let u=2*Math.sqrt(1+d-n-r);this._w=(l-i)/u,this._x=(a+o)/u,this._y=(c+h)/u,this._z=.25*u}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(W(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let i=Math.min(1,t/n);return this.slerp(e,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,i=e._y,a=e._z,l=e._w,r=t._x,c=t._y,o=t._z,h=t._w;return this._x=n*h+l*r+i*o-a*c,this._y=i*h+l*c+a*r-n*o,this._z=a*h+l*o+n*c-i*r,this._w=l*h-n*r-i*c-a*o,this._onChangeCallback(),this}slerp(e,t){let n=e._x,i=e._y,a=e._z,l=e._w,r=this.dot(e);r<0&&(n=-n,i=-i,a=-a,l=-l,r=-r);let c=1-t;if(r<.9995){let o=Math.acos(r),h=Math.sin(o);c=Math.sin(c*o)/h,t=Math.sin(t*o)/h,this._x=this._x*c+n*t,this._y=this._y*c+i*t,this._z=this._z*c+a*t,this._w=this._w*c+l*t,this._onChangeCallback()}else this._x=this._x*c+n*t,this._y=this._y*c+i*t,this._z=this._z*c+a*t,this._w=this._w*c+l*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),a=Math.sqrt(n);return this.set(i*Math.sin(e),i*Math.cos(e),a*Math.sin(t),a*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},B=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(bi.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(bi.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,i=this.z,a=e.elements;return this.x=a[0]*t+a[3]*n+a[6]*i,this.y=a[1]*t+a[4]*n+a[7]*i,this.z=a[2]*t+a[5]*n+a[8]*i,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,a=e.elements,l=1/(a[3]*t+a[7]*n+a[11]*i+a[15]);return this.x=(a[0]*t+a[4]*n+a[8]*i+a[12])*l,this.y=(a[1]*t+a[5]*n+a[9]*i+a[13])*l,this.z=(a[2]*t+a[6]*n+a[10]*i+a[14])*l,this}applyQuaternion(e){let t=this.x,n=this.y,i=this.z,a=e.x,l=e.y,r=e.z,c=e.w,o=2*(l*i-r*n),h=2*(r*t-a*i),d=2*(a*n-l*t);return this.x=t+c*o+l*d-r*h,this.y=n+c*h+r*o-a*d,this.z=i+c*d+a*h-l*o,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,i=this.z,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*i,this.y=a[1]*t+a[5]*n+a[9]*i,this.z=a[2]*t+a[6]*n+a[10]*i,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this.z=W(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this.z=W(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,i=e.y,a=e.z,l=t.x,r=t.y,c=t.z;return this.x=i*c-a*r,this.y=a*l-n*c,this.z=n*r-i*l,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return _n.copy(this).projectOnVector(e),this.sub(_n)}reflect(e){return this.sub(_n.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(W(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,i=this.z-e.z;return t*t+n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let i=Math.sin(t)*e;return this.x=i*Math.sin(n),this.y=Math.cos(t)*e,this.z=i*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),i=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=i,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},_n=new B,bi=new pe,z=class{static{this.prototype.isMatrix3=!0}constructor(e,t,n,i,a,l,r,c,o){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,i,a,l,r,c,o)}set(e,t,n,i,a,l,r,c,o){let h=this.elements;return h[0]=e,h[1]=i,h[2]=r,h[3]=t,h[4]=a,h[5]=c,h[6]=n,h[7]=l,h[8]=o,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,a=this.elements,l=n[0],r=n[3],c=n[6],o=n[1],h=n[4],d=n[7],f=n[2],u=n[5],p=n[8],x=i[0],y=i[3],v=i[6],R=i[1],T=i[4],P=i[7],E=i[2],w=i[5],A=i[8];return a[0]=l*x+r*R+c*E,a[3]=l*y+r*T+c*w,a[6]=l*v+r*P+c*A,a[1]=o*x+h*R+d*E,a[4]=o*y+h*T+d*w,a[7]=o*v+h*P+d*A,a[2]=f*x+u*R+p*E,a[5]=f*y+u*T+p*w,a[8]=f*v+u*P+p*A,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],i=e[2],a=e[3],l=e[4],r=e[5],c=e[6],o=e[7],h=e[8];return t*l*h-t*r*o-n*a*h+n*r*c+i*a*o-i*l*c}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],a=e[3],l=e[4],r=e[5],c=e[6],o=e[7],h=e[8],d=h*l-r*o,f=r*c-h*a,u=o*a-l*c,p=t*d+n*f+i*u;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/p;return e[0]=d*x,e[1]=(i*o-h*n)*x,e[2]=(r*n-i*l)*x,e[3]=f*x,e[4]=(h*t-i*c)*x,e[5]=(i*a-r*t)*x,e[6]=u*x,e[7]=(n*c-o*t)*x,e[8]=(l*t-n*a)*x,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,i,a,l,r){let c=Math.cos(a),o=Math.sin(a);return this.set(n*c,n*o,-n*(c*l+o*r)+l+e,-i*o,i*c,-i*(-o*l+c*r)+r+t,0,0,1),this}scale(e,t){return Ft("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(bn.makeScale(e,t)),this}rotate(e){return Ft("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(bn.makeRotation(-e)),this}translate(e,t){return Ft("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(bn.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<9;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},bn=new z,Mi=new z().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Si=new z().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Ps(){let s={enabled:!0,workingColorSpace:zn,spaces:{},convert:function(i,a,l){return this.enabled===!1||a===l||!a||!l||(this.spaces[a].transfer===Nt&&(i.r=De(i.r),i.g=De(i.g),i.b=De(i.b)),this.spaces[a].primaries!==this.spaces[l].primaries&&(i.applyMatrix3(this.spaces[a].toXYZ),i.applyMatrix3(this.spaces[l].fromXYZ)),this.spaces[l].transfer===Nt&&(i.r=et(i.r),i.g=et(i.g),i.b=et(i.b))),i},workingToColorSpace:function(i,a){return this.convert(i,this.workingColorSpace,a)},colorSpaceToWorking:function(i,a){return this.convert(i,a,this.workingColorSpace)},getPrimaries:function(i){return this.spaces[i].primaries},getTransfer:function(i){return i===ti?Vn:this.spaces[i].transfer},getToneMappingMode:function(i){return this.spaces[i].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(i,a=this.workingColorSpace){return i.fromArray(this.spaces[a].luminanceCoefficients)},define:function(i){Object.assign(this.spaces,i)},_getMatrix:function(i,a,l){return i.copy(this.spaces[l].fromXYZ).multiply(this.spaces[a].toXYZ)},_getDrawingBufferColorSpace:function(i){return this.spaces[i].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(i=this.workingColorSpace){return this.spaces[i].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return s.define({[zn]:{primaries:e,whitePoint:n,transfer:Vn,toXYZ:Mi,fromXYZ:Si,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Me},outputColorSpaceConfig:{drawingBufferColorSpace:Me}},[Me]:{primaries:e,whitePoint:n,transfer:Nt,toXYZ:Mi,fromXYZ:Si,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Me}}}),s}var be=Ps();function De(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function et(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}var Je,Bt=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Je===void 0&&(Je=Hn("canvas")),Je.width=e.width,Je.height=e.height;let i=Je.getContext("2d");e instanceof ImageData?i.putImageData(e,0,0):i.drawImage(e,0,0,e.width,e.height),n=Je}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Hn("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let i=n.getImageData(0,0,e.width,e.height),a=i.data;for(let l=0;l<a.length;l++)a[l]=De(a[l]/255)*255;return n.putImageData(i,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(De(t[n]/255)*255):t[n]=De(t[n]);return{data:t,width:e.width,height:e.height}}else return ne("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},Is=0,kt=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Is++}),this.uuid=jt(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let a;if(Array.isArray(i)){a=[];for(let l=0,r=i.length;l<r;l++)i[l].isDataTexture?a.push(Mn(i[l].image)):a.push(Mn(i[l]))}else a=Mn(i);n.url=a}return t||(e.images[this.uuid]=n),n}};function Mn(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?Bt.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(ne("Texture: Unable to serialize Texture."),{})}var Ls=0,Sn=new B,nt=class s extends tt{constructor(e=s.DEFAULT_IMAGE,t=s.DEFAULT_MAPPING,n=ot,i=ot,a=Gi,l=Hi,r=qi,c=Wi,o=s.DEFAULT_ANISOTROPY,h=ti){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Ls++}),this.uuid=jt(),this.name="",this.source=new kt(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=a,this.minFilter=l,this.anisotropy=o,this.format=r,this.internalFormat=null,this.type=c,this.offset=new K(0,0),this.repeat=new K(1,1),this.center=new K(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new z,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Sn).x}get height(){return this.source.getSize(Sn).y}get depth(){return this.source.getSize(Sn).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){ne(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){ne(`Texture.setValues(): property '${t}' does not exist.`);continue}i&&n&&i.isVector2&&n.isVector2||i&&n&&i.isVector3&&n.isVector3||i&&n&&i.isMatrix3&&n.isMatrix3?i.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==ei)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Nn:e.x=e.x-Math.floor(e.x);break;case ot:e.x=e.x<0?0:1;break;case Fn:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Nn:e.y=e.y-Math.floor(e.y);break;case ot:e.y=e.y<0?0:1;break;case Fn:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};nt.DEFAULT_IMAGE=null;nt.DEFAULT_MAPPING=ei;nt.DEFAULT_ANISOTROPY=1;var Wn=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,i=1){this.x=e,this.y=t,this.z=n,this.w=i}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,i){return this.x=e,this.y=t,this.z=n,this.w=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,a=this.w,l=e.elements;return this.x=l[0]*t+l[4]*n+l[8]*i+l[12]*a,this.y=l[1]*t+l[5]*n+l[9]*i+l[13]*a,this.z=l[2]*t+l[6]*n+l[10]*i+l[14]*a,this.w=l[3]*t+l[7]*n+l[11]*i+l[15]*a,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,i,a,c=e.elements,o=c[0],h=c[4],d=c[8],f=c[1],u=c[5],p=c[9],x=c[2],y=c[6],v=c[10];if(Math.abs(h-f)<.01&&Math.abs(d-x)<.01&&Math.abs(p-y)<.01){if(Math.abs(h+f)<.1&&Math.abs(d+x)<.1&&Math.abs(p+y)<.1&&Math.abs(o+u+v-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let T=(o+1)/2,P=(u+1)/2,E=(v+1)/2,w=(h+f)/4,A=(d+x)/4,m=(p+y)/4;return T>P&&T>E?T<.01?(n=0,i=.707106781,a=.707106781):(n=Math.sqrt(T),i=w/n,a=A/n):P>E?P<.01?(n=.707106781,i=0,a=.707106781):(i=Math.sqrt(P),n=w/i,a=m/i):E<.01?(n=.707106781,i=.707106781,a=0):(a=Math.sqrt(E),n=A/a,i=m/a),this.set(n,i,a,t),this}let R=Math.sqrt((y-p)*(y-p)+(d-x)*(d-x)+(f-h)*(f-h));return Math.abs(R)<.001&&(R=1),this.x=(y-p)/R,this.y=(d-x)/R,this.z=(f-h)/R,this.w=Math.acos((o+u+v-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this.z=W(this.z,e.z,t.z),this.w=W(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this.z=W(this.z,e,t),this.w=W(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};var ce=class s{static{this.prototype.isMatrix4=!0}constructor(e,t,n,i,a,l,r,c,o,h,d,f,u,p,x,y){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,i,a,l,r,c,o,h,d,f,u,p,x,y)}set(e,t,n,i,a,l,r,c,o,h,d,f,u,p,x,y){let v=this.elements;return v[0]=e,v[4]=t,v[8]=n,v[12]=i,v[1]=a,v[5]=l,v[9]=r,v[13]=c,v[2]=o,v[6]=h,v[10]=d,v[14]=f,v[3]=u,v[7]=p,v[11]=x,v[15]=y,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new s().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,i=1/$e.setFromMatrixColumn(e,0).length(),a=1/$e.setFromMatrixColumn(e,1).length(),l=1/$e.setFromMatrixColumn(e,2).length();return t[0]=n[0]*i,t[1]=n[1]*i,t[2]=n[2]*i,t[3]=0,t[4]=n[4]*a,t[5]=n[5]*a,t[6]=n[6]*a,t[7]=0,t[8]=n[8]*l,t[9]=n[9]*l,t[10]=n[10]*l,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,i=e.y,a=e.z,l=Math.cos(n),r=Math.sin(n),c=Math.cos(i),o=Math.sin(i),h=Math.cos(a),d=Math.sin(a);if(e.order==="XYZ"){let f=l*h,u=l*d,p=r*h,x=r*d;t[0]=c*h,t[4]=-c*d,t[8]=o,t[1]=u+p*o,t[5]=f-x*o,t[9]=-r*c,t[2]=x-f*o,t[6]=p+u*o,t[10]=l*c}else if(e.order==="YXZ"){let f=c*h,u=c*d,p=o*h,x=o*d;t[0]=f+x*r,t[4]=p*r-u,t[8]=l*o,t[1]=l*d,t[5]=l*h,t[9]=-r,t[2]=u*r-p,t[6]=x+f*r,t[10]=l*c}else if(e.order==="ZXY"){let f=c*h,u=c*d,p=o*h,x=o*d;t[0]=f-x*r,t[4]=-l*d,t[8]=p+u*r,t[1]=u+p*r,t[5]=l*h,t[9]=x-f*r,t[2]=-l*o,t[6]=r,t[10]=l*c}else if(e.order==="ZYX"){let f=l*h,u=l*d,p=r*h,x=r*d;t[0]=c*h,t[4]=p*o-u,t[8]=f*o+x,t[1]=c*d,t[5]=x*o+f,t[9]=u*o-p,t[2]=-o,t[6]=r*c,t[10]=l*c}else if(e.order==="YZX"){let f=l*c,u=l*o,p=r*c,x=r*o;t[0]=c*h,t[4]=x-f*d,t[8]=p*d+u,t[1]=d,t[5]=l*h,t[9]=-r*h,t[2]=-o*h,t[6]=u*d+p,t[10]=f-x*d}else if(e.order==="XZY"){let f=l*c,u=l*o,p=r*c,x=r*o;t[0]=c*h,t[4]=-d,t[8]=o*h,t[1]=f*d+x,t[5]=l*h,t[9]=u*d-p,t[2]=p*d-u,t[6]=r*h,t[10]=x*d+f}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Ds,e,Ns)}lookAt(e,t,n){let i=this.elements;return ve.subVectors(e,t),ve.lengthSq()===0&&(ve.z=1),ve.normalize(),Fe.crossVectors(n,ve),Fe.lengthSq()===0&&(Math.abs(n.z)===1?ve.x+=1e-4:ve.z+=1e-4,ve.normalize(),Fe.crossVectors(n,ve)),Fe.normalize(),At.crossVectors(ve,Fe),i[0]=Fe.x,i[4]=At.x,i[8]=ve.x,i[1]=Fe.y,i[5]=At.y,i[9]=ve.y,i[2]=Fe.z,i[6]=At.z,i[10]=ve.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,a=this.elements,l=n[0],r=n[4],c=n[8],o=n[12],h=n[1],d=n[5],f=n[9],u=n[13],p=n[2],x=n[6],y=n[10],v=n[14],R=n[3],T=n[7],P=n[11],E=n[15],w=i[0],A=i[4],m=i[8],b=i[12],g=i[1],_=i[5],M=i[9],S=i[13],I=i[2],C=i[6],L=i[10],k=i[14],F=i[3],V=i[7],D=i[11],N=i[15];return a[0]=l*w+r*g+c*I+o*F,a[4]=l*A+r*_+c*C+o*V,a[8]=l*m+r*M+c*L+o*D,a[12]=l*b+r*S+c*k+o*N,a[1]=h*w+d*g+f*I+u*F,a[5]=h*A+d*_+f*C+u*V,a[9]=h*m+d*M+f*L+u*D,a[13]=h*b+d*S+f*k+u*N,a[2]=p*w+x*g+y*I+v*F,a[6]=p*A+x*_+y*C+v*V,a[10]=p*m+x*M+y*L+v*D,a[14]=p*b+x*S+y*k+v*N,a[3]=R*w+T*g+P*I+E*F,a[7]=R*A+T*_+P*C+E*V,a[11]=R*m+T*M+P*L+E*D,a[15]=R*b+T*S+P*k+E*N,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],i=e[8],a=e[12],l=e[1],r=e[5],c=e[9],o=e[13],h=e[2],d=e[6],f=e[10],u=e[14],p=e[3],x=e[7],y=e[11],v=e[15],R=c*u-o*f,T=r*u-o*d,P=r*f-c*d,E=l*u-o*h,w=l*f-c*h,A=l*d-r*h;return t*(x*R-y*T+v*P)-n*(p*R-y*E+v*w)+i*(p*T-x*E+v*A)-a*(p*P-x*w+y*A)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],i=e[8],a=e[1],l=e[5],r=e[9],c=e[2],o=e[6],h=e[10];return t*(l*h-r*o)-n*(a*h-r*c)+i*(a*o-l*c)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let i=this.elements;return e.isVector3?(i[12]=e.x,i[13]=e.y,i[14]=e.z):(i[12]=e,i[13]=t,i[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],a=e[3],l=e[4],r=e[5],c=e[6],o=e[7],h=e[8],d=e[9],f=e[10],u=e[11],p=e[12],x=e[13],y=e[14],v=e[15],R=t*r-n*l,T=t*c-i*l,P=t*o-a*l,E=n*c-i*r,w=n*o-a*r,A=i*o-a*c,m=h*x-d*p,b=h*y-f*p,g=h*v-u*p,_=d*y-f*x,M=d*v-u*x,S=f*v-u*y,I=R*S-T*M+P*_+E*g-w*b+A*m;if(I===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let C=1/I;return e[0]=(r*S-c*M+o*_)*C,e[1]=(i*M-n*S-a*_)*C,e[2]=(x*A-y*w+v*E)*C,e[3]=(f*w-d*A-u*E)*C,e[4]=(c*g-l*S-o*b)*C,e[5]=(t*S-i*g+a*b)*C,e[6]=(y*P-p*A-v*T)*C,e[7]=(h*A-f*P+u*T)*C,e[8]=(l*M-r*g+o*m)*C,e[9]=(n*g-t*M-a*m)*C,e[10]=(p*w-x*P+v*R)*C,e[11]=(d*P-h*w-u*R)*C,e[12]=(r*b-l*_-c*m)*C,e[13]=(t*_-n*b+i*m)*C,e[14]=(x*T-p*E-y*R)*C,e[15]=(h*E-d*T+f*R)*C,this}scale(e){let t=this.elements,n=e.x,i=e.y,a=e.z;return t[0]*=n,t[4]*=i,t[8]*=a,t[1]*=n,t[5]*=i,t[9]*=a,t[2]*=n,t[6]*=i,t[10]*=a,t[3]*=n,t[7]*=i,t[11]*=a,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],i=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,i))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),i=Math.sin(t),a=1-n,l=e.x,r=e.y,c=e.z,o=a*l,h=a*r;return this.set(o*l+n,o*r-i*c,o*c+i*r,0,o*r+i*c,h*r+n,h*c-i*l,0,o*c-i*r,h*c+i*l,a*c*c+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,i,a,l){return this.set(1,n,a,0,e,1,l,0,t,i,1,0,0,0,0,1),this}compose(e,t,n){let i=this.elements,a=t._x,l=t._y,r=t._z,c=t._w,o=a+a,h=l+l,d=r+r,f=a*o,u=a*h,p=a*d,x=l*h,y=l*d,v=r*d,R=c*o,T=c*h,P=c*d,E=n.x,w=n.y,A=n.z;return i[0]=(1-(x+v))*E,i[1]=(u+P)*E,i[2]=(p-T)*E,i[3]=0,i[4]=(u-P)*w,i[5]=(1-(f+v))*w,i[6]=(y+R)*w,i[7]=0,i[8]=(p+T)*A,i[9]=(y-R)*A,i[10]=(1-(f+x))*A,i[11]=0,i[12]=e.x,i[13]=e.y,i[14]=e.z,i[15]=1,this}decompose(e,t,n){let i=this.elements;e.x=i[12],e.y=i[13],e.z=i[14];let a=this.determinantAffine();if(a===0)return n.set(1,1,1),t.identity(),this;let l=$e.set(i[0],i[1],i[2]).length(),r=$e.set(i[4],i[5],i[6]).length(),c=$e.set(i[8],i[9],i[10]).length();a<0&&(l=-l),Ee.copy(this);let o=1/l,h=1/r,d=1/c;return Ee.elements[0]*=o,Ee.elements[1]*=o,Ee.elements[2]*=o,Ee.elements[4]*=h,Ee.elements[5]*=h,Ee.elements[6]*=h,Ee.elements[8]*=d,Ee.elements[9]*=d,Ee.elements[10]*=d,t.setFromRotationMatrix(Ee),n.x=l,n.y=r,n.z=c,this}makePerspective(e,t,n,i,a,l,r=Qe,c=!1){let o=this.elements,h=2*a/(t-e),d=2*a/(n-i),f=(t+e)/(t-e),u=(n+i)/(n-i),p,x;if(c)p=a/(l-a),x=l*a/(l-a);else if(r===Qe)p=-(l+a)/(l-a),x=-2*l*a/(l-a);else if(r===Gn)p=-l/(l-a),x=-l*a/(l-a);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+r);return o[0]=h,o[4]=0,o[8]=f,o[12]=0,o[1]=0,o[5]=d,o[9]=u,o[13]=0,o[2]=0,o[6]=0,o[10]=p,o[14]=x,o[3]=0,o[7]=0,o[11]=-1,o[15]=0,this}makeOrthographic(e,t,n,i,a,l,r=Qe,c=!1){let o=this.elements,h=2/(t-e),d=2/(n-i),f=-(t+e)/(t-e),u=-(n+i)/(n-i),p,x;if(c)p=1/(l-a),x=l/(l-a);else if(r===Qe)p=-2/(l-a),x=-(l+a)/(l-a);else if(r===Gn)p=-1/(l-a),x=-a/(l-a);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+r);return o[0]=h,o[4]=0,o[8]=0,o[12]=f,o[1]=0,o[5]=d,o[9]=0,o[13]=u,o[2]=0,o[6]=0,o[10]=p,o[14]=x,o[3]=0,o[7]=0,o[11]=0,o[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<16;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},$e=new B,Ee=new ce,Ds=new B(0,0,0),Ns=new B(1,1,1),Fe=new B,At=new B,ve=new B,wi=new ce,Ei=new pe,qe=class s{constructor(e=0,t=0,n=0,i=s.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,i=this._order){return this._x=e,this._y=t,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let i=e.elements,a=i[0],l=i[4],r=i[8],c=i[1],o=i[5],h=i[9],d=i[2],f=i[6],u=i[10];switch(t){case"XYZ":this._y=Math.asin(W(r,-1,1)),Math.abs(r)<.9999999?(this._x=Math.atan2(-h,u),this._z=Math.atan2(-l,a)):(this._x=Math.atan2(f,o),this._z=0);break;case"YXZ":this._x=Math.asin(-W(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(r,u),this._z=Math.atan2(c,o)):(this._y=Math.atan2(-d,a),this._z=0);break;case"ZXY":this._x=Math.asin(W(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-d,u),this._z=Math.atan2(-l,o)):(this._y=0,this._z=Math.atan2(c,a));break;case"ZYX":this._y=Math.asin(-W(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(f,u),this._z=Math.atan2(c,a)):(this._x=0,this._z=Math.atan2(-l,o));break;case"YZX":this._z=Math.asin(W(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-h,o),this._y=Math.atan2(-d,a)):(this._x=0,this._y=Math.atan2(r,u));break;case"XZY":this._z=Math.asin(-W(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(f,o),this._y=Math.atan2(r,a)):(this._x=Math.atan2(-h,u),this._y=0);break;default:ne("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return wi.makeRotationFromQuaternion(e),this.setFromRotationMatrix(wi,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Ei.setFromEuler(this),this.setFromQuaternion(Ei,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};qe.DEFAULT_ORDER="XYZ";var zt=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},Fs=0,Ti=new B,Ze=new pe,Le=new ce,Rt=new B,at=new B,Us=new B,Os=new pe,Ai=new B(1,0,0),Ri=new B(0,1,0),Ci=new B(0,0,1),Pi={type:"added"},Bs={type:"removed"},Ke={type:"childadded",child:null},wn={type:"childremoved",child:null},he=class s extends tt{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Fs++}),this.uuid=jt(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=s.DEFAULT_UP.clone();let e=new B,t=new qe,n=new pe,i=new B(1,1,1);function a(){n.setFromEuler(t,!1)}function l(){t.setFromQuaternion(n,void 0,!1)}t._onChange(a),n._onChange(l),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new ce},normalMatrix:{value:new z}}),this.matrix=new ce,this.matrixWorld=new ce,this.matrixAutoUpdate=s.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=s.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new zt,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Ze.setFromAxisAngle(e,t),this.quaternion.multiply(Ze),this}rotateOnWorldAxis(e,t){return Ze.setFromAxisAngle(e,t),this.quaternion.premultiply(Ze),this}rotateX(e){return this.rotateOnAxis(Ai,e)}rotateY(e){return this.rotateOnAxis(Ri,e)}rotateZ(e){return this.rotateOnAxis(Ci,e)}translateOnAxis(e,t){return Ti.copy(e).applyQuaternion(this.quaternion),this.position.add(Ti.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Ai,e)}translateY(e){return this.translateOnAxis(Ri,e)}translateZ(e){return this.translateOnAxis(Ci,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Le.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Rt.copy(e):Rt.set(e,t,n);let i=this.parent;this.updateWorldMatrix(!0,!1),at.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Le.lookAt(at,Rt,this.up):Le.lookAt(Rt,at,this.up),this.quaternion.setFromRotationMatrix(Le),i&&(Le.extractRotation(i.matrixWorld),Ze.setFromRotationMatrix(Le),this.quaternion.premultiply(Ze.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(ee("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Pi),Ke.child=e,this.dispatchEvent(Ke),Ke.child=null):ee("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Bs),wn.child=e,this.dispatchEvent(wn),wn.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Le.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Le.multiply(e.parent.matrixWorld)),e.applyMatrix4(Le),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Pi),Ke.child=e,this.dispatchEvent(Ke),Ke.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,i=this.children.length;n<i;n++){let l=this.children[n].getObjectByProperty(e,t);if(l!==void 0)return l}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let i=this.children;for(let a=0,l=i.length;a<l;a++)i[a].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(at,e,Us),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(at,Os,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,i=e.z,a=this.matrix.elements;a[12]+=t-a[0]*t-a[4]*n-a[8]*i,a[13]+=n-a[1]*t-a[5]*n-a[9]*i,a[14]+=i-a[2]*t-a[6]*n-a[10]*i}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let a=this.children;for(let l=0,r=a.length;l<r;l++)a[l].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let i={};i.uuid=this.uuid,i.type=this.type,i.name=this.name,i.castShadow=this.castShadow,i.receiveShadow=this.receiveShadow,i.visible=this.visible,i.frustumCulled=this.frustumCulled,i.renderOrder=this.renderOrder,i.static=this.static,i.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(i.userData=this.userData),i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.pivot!==null&&(i.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(i.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(i.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(i.type="InstancedMesh",i.count=this.count,i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(i.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.geometryInfo=this._geometryInfo.map(r=>({...r,boundingBox:r.boundingBox?r.boundingBox.toJSON():void 0,boundingSphere:r.boundingSphere?r.boundingSphere.toJSON():void 0})),i.instanceInfo=this._instanceInfo.map(r=>({...r})),i.availableInstanceIds=this._availableInstanceIds.slice(),i.availableGeometryIds=this._availableGeometryIds.slice(),i.nextIndexStart=this._nextIndexStart,i.nextVertexStart=this._nextVertexStart,i.geometryCount=this._geometryCount,i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.matricesTexture=this._matricesTexture.toJSON(e),i.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(i.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(i.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(i.boundingBox=this.boundingBox.toJSON()));function a(r,c){return r[c.uuid]===void 0&&(r[c.uuid]=c.toJSON(e)),c.uuid}if(this.isScene)this.background&&(this.background.isColor?i.background=this.background.toJSON():this.background.isTexture&&(i.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(i.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){i.geometry=a(e.geometries,this.geometry);let r=this.geometry.parameters;if(r!==void 0&&r.shapes!==void 0){let c=r.shapes;if(Array.isArray(c))for(let o=0,h=c.length;o<h;o++){let d=c[o];a(e.shapes,d)}else a(e.shapes,c)}}if(this.isSkinnedMesh&&(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(a(e.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let r=[];for(let c=0,o=this.material.length;c<o;c++)r.push(a(e.materials,this.material[c]));i.material=r}else i.material=a(e.materials,this.material);if(this.children.length>0){i.children=[];for(let r=0;r<this.children.length;r++)i.children.push(this.children[r].toJSON(e).object)}if(this.animations.length>0){i.animations=[];for(let r=0;r<this.animations.length;r++){let c=this.animations[r];i.animations.push(a(e.animations,c))}}if(t){let r=l(e.geometries),c=l(e.materials),o=l(e.textures),h=l(e.images),d=l(e.shapes),f=l(e.skeletons),u=l(e.animations),p=l(e.nodes);r.length>0&&(n.geometries=r),c.length>0&&(n.materials=c),o.length>0&&(n.textures=o),h.length>0&&(n.images=h),d.length>0&&(n.shapes=d),f.length>0&&(n.skeletons=f),u.length>0&&(n.animations=u),p.length>0&&(n.nodes=p)}return n.object=i,n;function l(r){let c=[];for(let o in r){let h=r[o];delete h.metadata,c.push(h)}return c}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let i=e.children[n];this.add(i.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};he.DEFAULT_UP=new B(0,1,0);he.DEFAULT_MATRIX_AUTO_UPDATE=!0;he.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var $i={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ue={h:0,s:0,l:0},Ct={h:0,s:0,l:0};function En(s,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?s+(e-s)*6*t:t<1/2?e:t<2/3?s+(e-s)*6*(2/3-t):s}var te=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let i=e;i&&i.isColor?this.copy(i):typeof i=="number"?this.setHex(i):typeof i=="string"&&this.setStyle(i)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Me){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,be.colorSpaceToWorking(this,t),this}setRGB(e,t,n,i=be.workingColorSpace){return this.r=e,this.g=t,this.b=n,be.colorSpaceToWorking(this,i),this}setHSL(e,t,n,i=be.workingColorSpace){if(e=ni(e,1),t=W(t,0,1),n=W(n,0,1),t===0)this.r=this.g=this.b=n;else{let a=n<=.5?n*(1+t):n+t-n*t,l=2*n-a;this.r=En(l,a,e+1/3),this.g=En(l,a,e),this.b=En(l,a,e-1/3)}return be.colorSpaceToWorking(this,i),this}setStyle(e,t=Me){function n(a){a!==void 0&&parseFloat(a)<1&&ne("Color: Alpha component of "+e+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(e)){let a,l=i[1],r=i[2];switch(l){case"rgb":case"rgba":if(a=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(r))return n(a[4]),this.setRGB(Math.min(255,parseInt(a[1],10))/255,Math.min(255,parseInt(a[2],10))/255,Math.min(255,parseInt(a[3],10))/255,t);if(a=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(r))return n(a[4]),this.setRGB(Math.min(100,parseFloat(a[1]))/100,Math.min(100,parseFloat(a[2]))/100,Math.min(100,parseFloat(a[3]))/100,t);break;case"hsl":case"hsla":if(a=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(r))return n(a[4]),this.setHSL(parseFloat(a[1])/360,parseFloat(a[2])/100,parseFloat(a[3])/100,t);break;default:ne("Color: Unknown color model "+e)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(e)){let a=i[1],l=a.length;if(l===3)return this.setRGB(parseInt(a.charAt(0),16)/15,parseInt(a.charAt(1),16)/15,parseInt(a.charAt(2),16)/15,t);if(l===6)return this.setHex(parseInt(a,16),t);ne("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Me){let n=$i[e.toLowerCase()];return n!==void 0?this.setHex(n,t):ne("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=De(e.r),this.g=De(e.g),this.b=De(e.b),this}copyLinearToSRGB(e){return this.r=et(e.r),this.g=et(e.g),this.b=et(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Me){return be.workingToColorSpace(oe.copy(this),e),Math.round(W(oe.r*255,0,255))*65536+Math.round(W(oe.g*255,0,255))*256+Math.round(W(oe.b*255,0,255))}getHexString(e=Me){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=be.workingColorSpace){be.workingToColorSpace(oe.copy(this),t);let n=oe.r,i=oe.g,a=oe.b,l=Math.max(n,i,a),r=Math.min(n,i,a),c,o,h=(r+l)/2;if(r===l)c=0,o=0;else{let d=l-r;switch(o=h<=.5?d/(l+r):d/(2-l-r),l){case n:c=(i-a)/d+(i<a?6:0);break;case i:c=(a-n)/d+2;break;case a:c=(n-i)/d+4;break}c/=6}return e.h=c,e.s=o,e.l=h,e}getRGB(e,t=be.workingColorSpace){return be.workingToColorSpace(oe.copy(this),t),e.r=oe.r,e.g=oe.g,e.b=oe.b,e}getStyle(e=Me){be.workingToColorSpace(oe.copy(this),e);let t=oe.r,n=oe.g,i=oe.b;return e!==Me?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(e,t,n){return this.getHSL(Ue),this.setHSL(Ue.h+e,Ue.s+t,Ue.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Ue),e.getHSL(Ct);let n=ct(Ue.h,Ct.h,t),i=ct(Ue.s,Ct.s,t),a=ct(Ue.l,Ct.l,t);return this.setHSL(n,i,a),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,i=this.b,a=e.elements;return this.r=a[0]*t+a[3]*n+a[6]*i,this.g=a[1]*t+a[4]*n+a[7]*i,this.b=a[2]*t+a[5]*n+a[8]*i,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},oe=new te;te.NAMES=$i;var dt=class extends he{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new qe,this.environmentIntensity=1,this.environmentRotation=new qe,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}};function Zi(s){let e={};for(let t in s){e[t]={};for(let n in s[t]){let i=s[t][n];if(Ii(i))i.isRenderTargetTexture?(ne("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=i.clone();else if(Array.isArray(i))if(Ii(i[0])){let a=[];for(let l=0,r=i.length;l<r;l++)a[l]=i[l].clone();e[t][n]=a}else e[t][n]=i.slice();else e[t][n]=i}}return e}function ue(s){let e={};for(let t=0;t<s.length;t++){let n=Zi(s[t]);for(let i in n)e[i]=n[i]}return e}function Ii(s){return s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)}function je(s,e){return!s||s.constructor===e?s:typeof e.BYTES_PER_ELEMENT=="number"?new e(s):Array.prototype.slice.call(s)}function Pt(s){return s!==void 0&&s.inTangents!==void 0&&s.outTangents!==void 0}var Be=class{constructor(e,t,n,i){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,i=t[n],a=t[n-1];n:{e:{let l;t:{i:if(!(e<i)){for(let r=n+2;;){if(i===void 0){if(e<a)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===r)break;if(a=i,i=t[++n],e<i)break e}l=t.length;break t}if(!(e>=a)){let r=t[1];e<r&&(n=2,a=r);for(let c=n-2;;){if(a===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===c)break;if(i=a,a=t[--n-1],e>=a)break e}l=n,n=0;break t}break n}for(;n<l;){let r=n+l>>>1;e<t[r]?l=r:n=r+1}if(i=t[n],a=t[n-1],a===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,a,i)}return this.interpolate_(n,a,e,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,a=e*i;for(let l=0;l!==i;++l)t[l]=n[a+l];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Vt=class extends Be{constructor(e,t,n,i){super(e,t,n,i),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:On,endingEnd:On}}intervalChanged_(e,t,n){let i=this.parameterPositions,a=e-2,l=e+1,r=i[a],c=i[l];if(r===void 0)switch(this.getSettings_().endingStart){case Bn:a=e,r=2*t-n;break;case kn:a=i.length-2,r=t+i[a]-i[a+1];break;default:a=e,r=n}if(c===void 0)switch(this.getSettings_().endingEnd){case Bn:l=e,c=2*n-t;break;case kn:l=1,c=n+i[1]-i[0];break;default:l=e-1,c=t}let o=(n-t)*.5,h=this.valueSize;this._weightPrev=o/(t-r),this._weightNext=o/(c-n),this._offsetPrev=a*h,this._offsetNext=l*h}interpolate_(e,t,n,i){let a=this.resultBuffer,l=this.sampleValues,r=this.valueSize,c=e*r,o=c-r,h=this._offsetPrev,d=this._offsetNext,f=this._weightPrev,u=this._weightNext,p=(n-t)/(i-t),x=p*p,y=x*p,v=-f*y+2*f*x-f*p,R=(1+f)*y+(-1.5-2*f)*x+(-.5+f)*p+1,T=(-1-u)*y+(1.5+u)*x+.5*p,P=u*y-u*x;for(let E=0;E!==r;++E)a[E]=v*l[h+E]+R*l[o+E]+T*l[c+E]+P*l[d+E];return a}},Gt=class extends Be{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let a=this.resultBuffer,l=this.sampleValues,r=this.valueSize,c=e*r,o=c-r,h=(n-t)/(i-t),d=1-h;for(let f=0;f!==r;++f)a[f]=l[o+f]*d+l[c+f]*h;return a}},Ht=class extends Be{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e){return this.copySampleValue_(e-1)}},Wt=class extends Be{interpolate_(e,t,n,i){let a=this.resultBuffer,l=this.sampleValues,r=this.valueSize,c=e*r,o=c-r,h=this.inTangents,d=this.outTangents;if(!h||!d){let p=(n-t)/(i-t),x=1-p;for(let y=0;y!==r;++y)a[y]=l[o+y]*x+l[c+y]*p;return a}let f=r*2,u=e-1;for(let p=0;p!==r;++p){let x=l[o+p],y=l[c+p],v=u*f+p*2,R=d[v],T=d[v+1],P=e*f+p*2,E=h[P],w=h[P+1],A=zs(n,t,R,E,i);a[p]=Ki(A,x,T,w,y)}return a}};function Ki(s,e,t,n,i){let a=1-s;return a*a*a*e+3*a*a*s*t+3*a*s*s*n+s*s*s*i}function ks(s,e,t,n,i){let a=1-s;return 3*a*a*(t-e)+6*a*s*(n-t)+3*s*s*(i-n)}function zs(s,e,t,n,i){let a=(s-e)/(i-e);for(let l=0;l<8;l++){let r=Ki(a,e,t,n,i)-s;if(Math.abs(r)<1e-10)break;let c=ks(a,e,t,n,i);if(Math.abs(c)<1e-10)break;a=Math.max(0,Math.min(1,a-r/c))}return a}var ye=class{constructor(e,t,n,i){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=je(t,this.TimeBufferType),this.values=je(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:je(e.times,Array),values:je(e.values,Array)};let i=e.getInterpolation();i!==e.DefaultInterpolation&&(n.interpolation=i),Pt(e.settings)&&(n.settings={inTangents:je(e.settings.inTangents,Array),outTangents:je(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Ht(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Gt(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Vt(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Wt(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case ht:t=this.InterpolantFactoryMethodDiscrete;break;case Ut:t=this.InterpolantFactoryMethodLinear;break;case Dt:t=this.InterpolantFactoryMethodSmooth;break;case Un:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return ne("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ht;case this.InterpolantFactoryMethodLinear:return Ut;case this.InterpolantFactoryMethodSmooth:return Dt;case this.InterpolantFactoryMethodBezier:return Un}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]+=e;Pt(this.settings)&&(Li(this.settings.inTangents,e),Li(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]*=e;Pt(this.settings)&&(Di(this.settings.inTangents,e),Di(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,i=n.length,a=0,l=i-1;for(;a!==i&&n[a]<e;)++a;for(;l!==-1&&n[l]>t;)--l;if(++l,a!==0||l!==i){a>=l&&(l=Math.max(l,1),a=l-1);let r=this.getValueSize();this.times=n.slice(a,l),this.values=this.values.slice(a*r,l*r)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(ee("KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,i=this.values,a=n.length;a===0&&(ee("KeyframeTrack: Track is empty.",this),e=!1);let l=null;for(let r=0;r!==a;r++){let c=n[r];if(typeof c=="number"&&isNaN(c)){ee("KeyframeTrack: Time is not a valid number.",this,r,c),e=!1;break}if(l!==null&&l>c){ee("KeyframeTrack: Out of order keys.",this,r,c,l),e=!1;break}l=c}if(i!==void 0&&us(i))for(let r=0,c=i.length;r!==c;++r){let o=i[r];if(isNaN(o)){ee("KeyframeTrack: Value is not a valid number.",this,r,o),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===Dt,a=e.length-1,l=1;for(let r=1;r<a;++r){let c=!1,o=e[r],h=e[r+1];if(o!==h&&(r!==1||o!==e[0]))if(i)c=!0;else{let d=r*n,f=d-n,u=d+n;for(let p=0;p!==n;++p){let x=t[d+p];if(x!==t[f+p]||x!==t[u+p]){c=!0;break}}}if(c){if(r!==l){e[l]=e[r];let d=r*n,f=l*n;for(let u=0;u!==n;++u)t[f+u]=t[d+u]}++l}}if(a>0){e[l]=e[a];for(let r=a*n,c=l*n,o=0;o!==n;++o)t[c+o]=t[r+o];++l}return l!==e.length?(this.times=e.slice(0,l),this.values=t.slice(0,l*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,i=new n(this.name,e,t);return i.createInterpolant=this.createInterpolant,Pt(this.settings)&&(i.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),i}};function Li(s,e){for(let t=0,n=s.length;t!==n;t+=2)s[t]+=e}function Di(s,e){for(let t=0,n=s.length;t!==n;t+=2)s[t]*=e}ye.prototype.ValueTypeName="";ye.prototype.TimeBufferType=Float32Array;ye.prototype.ValueBufferType=Float32Array;ye.prototype.DefaultInterpolation=Ut;var ke=class extends ye{constructor(e,t,n){super(e,t,n)}};ke.prototype.ValueTypeName="bool";ke.prototype.ValueBufferType=Array;ke.prototype.DefaultInterpolation=ht;ke.prototype.InterpolantFactoryMethodLinear=void 0;ke.prototype.InterpolantFactoryMethodSmooth=void 0;var qt=class extends ye{constructor(e,t,n,i){super(e,t,n,i)}};qt.prototype.ValueTypeName="color";var Xt=class extends ye{constructor(e,t,n,i){super(e,t,n,i)}};Xt.prototype.ValueTypeName="number";var Yt=class extends Be{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let a=this.resultBuffer,l=this.sampleValues,r=this.valueSize,c=(n-t)/(i-t),o=e*r;for(let h=o+r;o!==h;o+=4)pe.slerpFlat(a,0,l,o-r,l,o,c);return a}},ft=class extends ye{constructor(e,t,n,i){super(e,t,n,i)}InterpolantFactoryMethodLinear(e){return new Yt(this.times,this.values,this.getValueSize(),e)}};ft.prototype.ValueTypeName="quaternion";ft.prototype.InterpolantFactoryMethodSmooth=void 0;var ze=class extends ye{constructor(e,t,n){super(e,t,n)}};ze.prototype.ValueTypeName="string";ze.prototype.ValueBufferType=Array;ze.prototype.DefaultInterpolation=ht;ze.prototype.InterpolantFactoryMethodLinear=void 0;ze.prototype.InterpolantFactoryMethodSmooth=void 0;var Jt=class extends ye{constructor(e,t,n,i){super(e,t,n,i)}};Jt.prototype.ValueTypeName="vector";var $t=class{constructor(e,t,n){let i=this,a=!1,l=0,r=0,c,o=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(h){r++,a===!1&&i.onStart!==void 0&&i.onStart(h,l,r),a=!0},this.itemEnd=function(h){l++,i.onProgress!==void 0&&i.onProgress(h,l,r),l===r&&(a=!1,i.onLoad!==void 0&&i.onLoad())},this.itemError=function(h){i.onError!==void 0&&i.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),c?c(h):h},this.setURLModifier=function(h){return c=h,this},this.addHandler=function(h,d){return o.push(h,d),this},this.removeHandler=function(h){let d=o.indexOf(h);return d!==-1&&o.splice(d,2),this},this.getHandler=function(h){for(let d=0,f=o.length;d<f;d+=2){let u=o[d],p=o[d+1];if(u.global&&(u.lastIndex=0),u.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},ji=new $t,Zt=class{constructor(e){this.manager=e!==void 0?e:ji,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(i,a){n.load(e,i,t,a)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};Zt.DEFAULT_MATERIAL_NAME="__DEFAULT";var It=new B,Lt=new pe,Ce=new B,Kt=class extends he{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new ce,this.projectionMatrix=new ce,this.projectionMatrixInverse=new ce,this.coordinateSystem=Qe,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(It,Lt,Ce),Ce.x===1&&Ce.y===1&&Ce.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(It,Lt,Ce.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(It,Lt,Ce),Ce.x===1&&Ce.y===1&&Ce.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(It,Lt,Ce.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},Oe=new B,Ni=new K,Fi=new K,pt=class extends Kt{constructor(e=50,t=1,n=.1,i=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=ut*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(lt*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return ut*2*Math.atan(Math.tan(lt*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Oe.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Oe.x,Oe.y).multiplyScalar(-e/Oe.z),Oe.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Oe.x,Oe.y).multiplyScalar(-e/Oe.z)}getViewSize(e,t){return this.getViewBounds(e,Ni,Fi),t.subVectors(Fi,Ni)}setViewOffset(e,t,n,i,a,l){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=a,this.view.height=l,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(lt*.5*this.fov)/this.zoom,n=2*t,i=this.aspect*n,a=-.5*i,l=this.view;if(this.view!==null&&this.view.enabled){let c=l.fullWidth,o=l.fullHeight;a+=l.offsetX*i/c,t-=l.offsetY*n/o,i*=l.width/c,n*=l.height/o}let r=this.filmOffset;r!==0&&(a+=e*r/this.getFilmWidth()),this.projectionMatrix.makePerspective(a,a+i,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}};var ii="\\[\\]\\.:\\/",Vs=new RegExp("["+ii+"]","g"),si="[^"+ii+"]",Gs="[^"+ii.replace("\\.","")+"]",Hs=/((?:WC+[\/:])*)/.source.replace("WC",si),Ws=/(WCOD+)?/.source.replace("WCOD",Gs),qs=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",si),Xs=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",si),Ys=new RegExp("^"+Hs+Ws+qs+Xs+"$"),Js=["material","materials","bones","map"],qn=class{constructor(e,t,n){let i=n||$.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,i)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];i!==void 0&&i.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,a=n.length;i!==a;++i)n[i].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},$=class s{constructor(e,t,n){this.path=t,this.parsedPath=n||s.parseTrackName(t),this.node=s.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new s.Composite(e,t,n):new s(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Vs,"")}static parseTrackName(e){let t=Ys.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let a=n.nodeName.substring(i+1);Js.indexOf(a)!==-1&&(n.nodeName=n.nodeName.substring(0,i),n.objectName=a)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(a){for(let l=0;l<a.length;l++){let r=a[l];if(r.name===t||r.uuid===t)return r;let c=n(r.children);if(c)return c}return null},i=n(e.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let i=0,a=n.length;i!==a;++i)e[t++]=n[i]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let i=0,a=n.length;i!==a;++i)n[i]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,a=n.length;i!==a;++i)n[i]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,a=n.length;i!==a;++i)n[i]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,i=t.propertyName,a=t.propertyIndex;if(e||(e=s.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){ne("PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let o=t.objectIndex;switch(n){case"materials":if(!e.material){ee("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){ee("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){ee("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===o){o=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){ee("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){ee("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){ee("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(o!==void 0){if(e[o]===void 0){ee("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[o]}}let l=e[i];if(l===void 0){let o=t.nodeName;ee("PropertyBinding: Trying to update property for track: "+o+"."+i+" but it wasn't found.",e);return}let r=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?r=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(r=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(a!==void 0){if(i==="morphTargetInfluences"){if(!e.geometry){ee("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){ee("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[a]!==void 0&&(a=e.morphTargetDictionary[a])}c=this.BindingType.ArrayElement,this.resolvedProperty=l,this.propertyIndex=a}else l.fromArray!==void 0&&l.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=l):Array.isArray(l)?(c=this.BindingType.EntireArray,this.resolvedProperty=l):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][r]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};$.Composite=qn;$.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};$.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};$.prototype.GetterByBindingType=[$.prototype._getValue_direct,$.prototype._getValue_array,$.prototype._getValue_arrayElement,$.prototype._getValue_toArray];$.prototype.SetterByBindingTypeAndVersioning=[[$.prototype._setValue_direct,$.prototype._setValue_direct_setNeedsUpdate,$.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[$.prototype._setValue_array,$.prototype._setValue_array_setNeedsUpdate,$.prototype._setValue_array_setMatrixWorldNeedsUpdate],[$.prototype._setValue_arrayElement,$.prototype._setValue_arrayElement_setNeedsUpdate,$.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[$.prototype._setValue_fromArray,$.prototype._setValue_fromArray_setNeedsUpdate,$.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var o0=new Float32Array(1);var Xn=class{static{this.prototype.isMatrix2=!0}constructor(e,t,n,i){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,i)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,i){let a=this.elements;return a[0]=e,a[2]=t,a[1]=n,a[3]=i,this}};var mt=class extends tt{constructor(e,t=null){super(),this.object=e,this.domElement=t,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(e){this.domElement!==null&&this.disconnect(),this.domElement=e}disconnect(){}dispose(){}update(){}};typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"187"}}));typeof window<"u"&&(window.__THREE__?ne("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="187");var $s=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Zs=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Ks=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,js=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Qs=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,er=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,tr=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,nr=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,ir=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,sr=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,rr=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,ar=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,or=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,lr=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,cr=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,hr=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,ur=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,dr=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,fr=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,pr=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,mr=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,gr=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,vr=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,yr=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,xr=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,_r=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,br=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Mr=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Sr=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,wr="gl_FragColor = linearToOutputTexel( gl_FragColor );",Er=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Tr=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,Ar=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Rr=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Cr=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Pr=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Ir=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Lr=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Dr=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Nr=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Fr=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Ur=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Or=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Br=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,kr=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,zr=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Vr=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Gr=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Hr=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Wr=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,qr=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Xr=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Yr=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Jr=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,$r=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Zr=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,Kr=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,jr=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Qr=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,ea=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,ta=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,na=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,ia=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,sa=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,ra=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,aa=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,oa=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,la=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,ca=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,ha=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,ua=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,da=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,fa=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,pa=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,ma=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,ga=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,va=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,ya=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,xa=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,_a=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,ba=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Ma=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Sa=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,wa=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Ea=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,Ta=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Aa=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Ra=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Ca=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Pa=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,Ia=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,La=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Da=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Na=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Fa=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,Ua=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Oa=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Ba=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,ka=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,za=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Va=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Ga=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Ha=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Wa=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,qa=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Xa=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Ya=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Ja=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,$a=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Za=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Ka=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,ja=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Qa=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,eo=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,to=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,no=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,io=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,so=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,ro=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,ao=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,oo=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,lo=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,co=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ho=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,uo=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,fo=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,po=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,mo=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,go=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,vo=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,yo=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,xo=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,_o=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,bo=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Mo=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,So=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,wo=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Eo=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,To=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Ao=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Ro=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,q={alphahash_fragment:$s,alphahash_pars_fragment:Zs,alphamap_fragment:Ks,alphamap_pars_fragment:js,alphatest_fragment:Qs,alphatest_pars_fragment:er,aomap_fragment:tr,aomap_pars_fragment:nr,batching_pars_vertex:ir,batching_vertex:sr,begin_vertex:rr,beginnormal_vertex:ar,bsdfs:or,iridescence_fragment:lr,bumpmap_pars_fragment:cr,clipping_planes_fragment:hr,clipping_planes_pars_fragment:ur,clipping_planes_pars_vertex:dr,clipping_planes_vertex:fr,color_fragment:pr,color_pars_fragment:mr,color_pars_vertex:gr,color_vertex:vr,common:yr,defaultnormal_vertex:xr,displacementmap_pars_vertex:_r,displacementmap_vertex:br,emissivemap_fragment:Mr,emissivemap_pars_fragment:Sr,colorspace_fragment:wr,colorspace_pars_fragment:Er,envmap_fragment:Tr,envmap_common_pars_fragment:Ar,envmap_pars_fragment:Rr,envmap_pars_vertex:Cr,envmap_physical_pars_fragment:zr,envmap_vertex:Pr,fog_vertex:Ir,fog_pars_vertex:Lr,fog_fragment:Dr,fog_pars_fragment:Nr,gradientmap_pars_fragment:Fr,lightmap_pars_fragment:Ur,lights_lambert_fragment:Or,lights_lambert_pars_fragment:Br,lights_pars_begin:kr,lights_toon_fragment:Vr,lights_toon_pars_fragment:Gr,lights_phong_fragment:Hr,lights_phong_pars_fragment:Wr,lights_physical_fragment:qr,lights_physical_pars_fragment:Xr,lights_fragment_begin:Yr,lights_fragment_maps:Jr,lights_fragment_end:$r,lightprobes_pars_fragment:Zr,logdepthbuf_fragment:Kr,logdepthbuf_pars_fragment:jr,logdepthbuf_pars_vertex:Qr,logdepthbuf_vertex:ea,map_fragment:ta,map_pars_fragment:na,map_particle_fragment:ia,map_particle_pars_fragment:sa,metalnessmap_fragment:ra,metalnessmap_pars_fragment:aa,morphinstance_vertex:oa,morphcolor_vertex:la,morphnormal_vertex:ca,morphtarget_pars_vertex:ha,morphtarget_vertex:ua,normal_fragment_begin:da,normal_fragment_maps:fa,normal_pars_fragment:pa,normal_pars_vertex:ma,normal_vertex:ga,normalmap_pars_fragment:va,clearcoat_normal_fragment_begin:ya,clearcoat_normal_fragment_maps:xa,clearcoat_pars_fragment:_a,iridescence_pars_fragment:ba,opaque_fragment:Ma,packing:Sa,premultiplied_alpha_fragment:wa,project_vertex:Ea,dithering_fragment:Ta,dithering_pars_fragment:Aa,roughnessmap_fragment:Ra,roughnessmap_pars_fragment:Ca,shadowmap_pars_fragment:Pa,shadowmap_pars_vertex:Ia,shadowmap_vertex:La,shadowmask_pars_fragment:Da,skinbase_vertex:Na,skinning_pars_vertex:Fa,skinning_vertex:Ua,skinnormal_vertex:Oa,specularmap_fragment:Ba,specularmap_pars_fragment:ka,tonemapping_fragment:za,tonemapping_pars_fragment:Va,transmission_fragment:Ga,transmission_pars_fragment:Ha,uv_pars_fragment:Wa,uv_pars_vertex:qa,uv_vertex:Xa,worldpos_vertex:Ya,background_vert:Ja,background_frag:$a,backgroundCube_vert:Za,backgroundCube_frag:Ka,cube_vert:ja,cube_frag:Qa,depth_vert:eo,depth_frag:to,distance_vert:no,distance_frag:io,equirect_vert:so,equirect_frag:ro,linedashed_vert:ao,linedashed_frag:oo,meshbasic_vert:lo,meshbasic_frag:co,meshlambert_vert:ho,meshlambert_frag:uo,meshmatcap_vert:fo,meshmatcap_frag:po,meshnormal_vert:mo,meshnormal_frag:go,meshphong_vert:vo,meshphong_frag:yo,meshphysical_vert:xo,meshphysical_frag:_o,meshtoon_vert:bo,meshtoon_frag:Mo,points_vert:So,points_frag:wo,shadow_vert:Eo,shadow_frag:To,sprite_vert:Ao,sprite_frag:Ro},U={common:{diffuse:{value:new te(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new z},alphaMap:{value:null},alphaMapTransform:{value:new z},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new z}},envmap:{envMap:{value:null},envMapRotation:{value:new z},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new z}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new z}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new z},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new z},normalScale:{value:new K(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new z},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new z}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new z}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new z}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new te(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new te(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new z},alphaTest:{value:0},uvTransform:{value:new z}},sprite:{diffuse:{value:new te(16777215)},opacity:{value:1},center:{value:new K(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new z},alphaMap:{value:null},alphaMapTransform:{value:new z},alphaTest:{value:0}}},Qi={basic:{uniforms:ue([U.common,U.specularmap,U.envmap,U.aomap,U.lightmap,U.fog]),vertexShader:q.meshbasic_vert,fragmentShader:q.meshbasic_frag},lambert:{uniforms:ue([U.common,U.specularmap,U.envmap,U.aomap,U.lightmap,U.emissivemap,U.bumpmap,U.normalmap,U.displacementmap,U.fog,U.lights,{emissive:{value:new te(0)},envMapIntensity:{value:1}}]),vertexShader:q.meshlambert_vert,fragmentShader:q.meshlambert_frag},phong:{uniforms:ue([U.common,U.specularmap,U.envmap,U.aomap,U.lightmap,U.emissivemap,U.bumpmap,U.normalmap,U.displacementmap,U.fog,U.lights,{emissive:{value:new te(0)},specular:{value:new te(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:q.meshphong_vert,fragmentShader:q.meshphong_frag},standard:{uniforms:ue([U.common,U.envmap,U.aomap,U.lightmap,U.emissivemap,U.bumpmap,U.normalmap,U.displacementmap,U.roughnessmap,U.metalnessmap,U.fog,U.lights,{emissive:{value:new te(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:q.meshphysical_vert,fragmentShader:q.meshphysical_frag},toon:{uniforms:ue([U.common,U.aomap,U.lightmap,U.emissivemap,U.bumpmap,U.normalmap,U.displacementmap,U.gradientmap,U.fog,U.lights,{emissive:{value:new te(0)}}]),vertexShader:q.meshtoon_vert,fragmentShader:q.meshtoon_frag},matcap:{uniforms:ue([U.common,U.bumpmap,U.normalmap,U.displacementmap,U.fog,{matcap:{value:null}}]),vertexShader:q.meshmatcap_vert,fragmentShader:q.meshmatcap_frag},points:{uniforms:ue([U.points,U.fog]),vertexShader:q.points_vert,fragmentShader:q.points_frag},dashed:{uniforms:ue([U.common,U.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:q.linedashed_vert,fragmentShader:q.linedashed_frag},depth:{uniforms:ue([U.common,U.displacementmap]),vertexShader:q.depth_vert,fragmentShader:q.depth_frag},normal:{uniforms:ue([U.common,U.bumpmap,U.normalmap,U.displacementmap,{opacity:{value:1}}]),vertexShader:q.meshnormal_vert,fragmentShader:q.meshnormal_frag},sprite:{uniforms:ue([U.sprite,U.fog]),vertexShader:q.sprite_vert,fragmentShader:q.sprite_frag},background:{uniforms:{uvTransform:{value:new z},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:q.background_vert,fragmentShader:q.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new z}},vertexShader:q.backgroundCube_vert,fragmentShader:q.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:q.cube_vert,fragmentShader:q.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:q.equirect_vert,fragmentShader:q.equirect_frag},distance:{uniforms:ue([U.common,U.displacementmap,{referencePosition:{value:new B},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:q.distance_vert,fragmentShader:q.distance_frag},shadow:{uniforms:ue([U.lights,U.fog,{color:{value:new te(0)},opacity:{value:1}}]),vertexShader:q.shadow_vert,fragmentShader:q.shadow_frag}};Qi.physical={uniforms:ue([Qi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new z},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new z},clearcoatNormalScale:{value:new K(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new z},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new z},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new z},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new z},sheen:{value:0},sheenColor:{value:new te(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new z},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new z},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new z},transmissionSamplerSize:{value:new K},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new z},attenuationDistance:{value:0},attenuationColor:{value:new te(0)},specularColor:{value:new te(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new z},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new z},anisotropyVector:{value:new K},anisotropyMap:{value:null},anisotropyMapTransform:{value:new z}}]),vertexShader:q.meshphysical_vert,fragmentShader:q.meshphysical_frag};var Co=new z;Co.set(-1,0,0,0,1,0,0,0,1);var zd={[Yn]:"LINEAR_TONE_MAPPING",[Jn]:"REINHARD_TONE_MAPPING",[$n]:"CINEON_TONE_MAPPING",[Zn]:"ACES_FILMIC_TONE_MAPPING",[jn]:"AGX_TONE_MAPPING",[Qn]:"NEUTRAL_TONE_MAPPING",[Kn]:"CUSTOM_TONE_MAPPING"};var Vd=new Float32Array(16),Gd=new Float32Array(9),Hd=new Float32Array(4);var Wd={[Yn]:"Linear",[Jn]:"Reinhard",[$n]:"Cineon",[Zn]:"ACESFilmic",[jn]:"AgX",[Qn]:"Neutral",[Kn]:"Custom"};var qd={[Ui]:"SHADOWMAP_TYPE_PCF",[Oi]:"SHADOWMAP_TYPE_VSM"};var Xd={[Vi]:"ENVMAP_MODE_REFRACTION"};var Yd={[Bi]:"ENVMAP_BLENDING_MULTIPLY",[ki]:"ENVMAP_BLENDING_MIX",[zi]:"ENVMAP_BLENDING_ADD"};var Po=new z;Po.set(-1,0,0,0,1,0,0,0,1);var Jd=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]);var es=new B,Io=new pe,ts=new B,en=class extends he{constructor(e=document.createElement("div")){super(),this.isCSS3DObject=!0,this.element=e,this.element.style.position="absolute",this.element.style.pointerEvents="auto",this.element.style.userSelect="none",this.element.setAttribute("draggable",!1),this.addEventListener("removed",function(){this.traverse(function(t){t.element&&t.element instanceof t.element.ownerDocument.defaultView.Element&&t.element.parentNode!==null&&t.element.remove()})})}copy(e,t){return super.copy(e,t),this.element=e.element.cloneNode(!0),this}};var Pe=new ce,Lo=new ce,tn=class{constructor(e={}){let t=this,n,i,a,l,r={camera:{style:""},objects:new WeakMap},c=e.element!==void 0?e.element:document.createElement("div");c.style.overflow="hidden",this.domElement=c;let o=document.createElement("div");o.style.transformOrigin="0 0",o.style.pointerEvents="none",c.appendChild(o);let h=document.createElement("div");h.style.transformStyle="preserve-3d",o.appendChild(h),this.getSize=function(){return{width:n,height:i}},this.render=function(y,v){let R=v.projectionMatrix.elements[5]*l;v.view&&v.view.enabled?(o.style.transform=`translate( ${-v.view.offsetX*(n/v.view.width)}px, ${-v.view.offsetY*(i/v.view.height)}px )`,o.style.transform+=`scale( ${v.view.fullWidth/v.view.width}, ${v.view.fullHeight/v.view.height} )`):o.style.transform="",y.matrixWorldAutoUpdate===!0&&y.updateMatrixWorld(),v.parent===null&&v.matrixWorldAutoUpdate===!0&&v.updateMatrixWorld();let T,P;v.isOrthographicCamera&&(T=-(v.right+v.left)/2,P=(v.top+v.bottom)/2);let E=v.view&&v.view.enabled?v.view.height/v.view.fullHeight:1,w=v.isOrthographicCamera?`scale( ${E} )scale(`+R+")translate("+d(T)+"px,"+d(P)+"px)"+f(v.matrixWorldInverse):`scale( ${E} )translateZ(`+R+"px)"+f(v.matrixWorldInverse),m=(v.isPerspectiveCamera?"perspective("+R+"px) ":"")+w+"translate("+a+"px,"+l+"px)";r.camera.style!==m&&(h.style.transform=m,r.camera.style=m),x(y,y,v,w)},this.setSize=function(y,v){n=y,i=v,a=n/2,l=i/2,c.style.width=y+"px",c.style.height=v+"px",o.style.width=y+"px",o.style.height=v+"px",h.style.width=y+"px",h.style.height=v+"px"};function d(y){return Math.abs(y)<1e-10?0:y}function f(y){let v=y.elements;return"matrix3d("+d(v[0])+","+d(-v[1])+","+d(v[2])+","+d(v[3])+","+d(v[4])+","+d(-v[5])+","+d(v[6])+","+d(v[7])+","+d(v[8])+","+d(-v[9])+","+d(v[10])+","+d(v[11])+","+d(v[12])+","+d(-v[13])+","+d(v[14])+","+d(v[15])+")"}function u(y){let v=y.elements;return"translate(-50%,-50%)"+("matrix3d("+d(v[0])+","+d(v[1])+","+d(v[2])+","+d(v[3])+","+d(-v[4])+","+d(-v[5])+","+d(-v[6])+","+d(-v[7])+","+d(v[8])+","+d(v[9])+","+d(v[10])+","+d(v[11])+","+d(v[12])+","+d(v[13])+","+d(v[14])+","+d(v[15])+")")}function p(y){y.isCSS3DObject&&(y.element.style.display="none");for(let v=0,R=y.children.length;v<R;v++)p(y.children[v])}function x(y,v,R,T){if(y.visible===!1){p(y);return}if(y.isCSS3DObject){let P=y.layers.test(R.layers)===!0,E=y.element;if(E.style.display=P===!0?"":"none",P===!0){y.onBeforeRender(t,v,R);let w;y.isCSS3DSprite?(Pe.copy(R.matrixWorldInverse),Pe.transpose(),y.rotation2D!==0&&Pe.multiply(Lo.makeRotationZ(y.rotation2D)),y.matrixWorld.decompose(es,Io,ts),Pe.setPosition(es),Pe.scale(ts),Pe.elements[3]=0,Pe.elements[7]=0,Pe.elements[11]=0,Pe.elements[15]=1,w=u(Pe)):w=u(y.matrixWorld);let A=r.objects.get(y);if(A===void 0||A.style!==w){E.style.transform=w;let m={style:w};r.objects.set(y,m)}E.parentNode!==h&&h.appendChild(E),y.onAfterRender(t,v,R)}}for(let P=0,E=y.children.length;P<E;P++)x(y.children[P],v,R,T)}}};var ri={type:"change"},li={type:"start"},ci={type:"end"},nn=1e-6,Y={NONE:-1,ROTATE:0,ZOOM:1,PAN:2,TOUCH_ROTATE:3,TOUCH_ZOOM_PAN:4},sn=new K,Ge=new K,Do=new B,rn=new B,ai=new B,He=new pe,an=new B,on=new B,oi=new B,ln=new B,cn=class extends mt{constructor(e,t=null){super(e,t),this.screen={left:0,top:0,width:0,height:0},this.rotateSpeed=1,this.zoomSpeed=1.2,this.panSpeed=.3,this.rollSpeed=1,this.noRotate=!1,this.noZoom=!1,this.noPan=!1,this.multiTouchRoll=!1,this.staticMoving=!1,this.dynamicDampingFactor=.2,this.minDistance=0,this.maxDistance=1/0,this.minZoom=0,this.maxZoom=1/0,this.keys=["KeyA","KeyS","KeyD"],this.mouseButtons={LEFT:Ve.ROTATE,MIDDLE:Ve.DOLLY,RIGHT:Ve.PAN},this.target=new B,this.state=Y.NONE,this.keyState=Y.NONE,this._lastPosition=new B,this._lastUp=new B,this._lastZoom=1,this._touchZoomDistanceStart=0,this._touchZoomDistanceEnd=0,this._touchRollAngle=0,this._touchRollPointerIds="",this._lastAngle=0,this._lastRollAngle=0,this._eye=new B,this._movePrev=new K,this._moveCurr=new K,this._lastAxis=new B,this._zoomStart=new K,this._zoomEnd=new K,this._panStart=new K,this._panEnd=new K,this._pointers=[],this._pointerPositions={},this._onPointerMove=Fo.bind(this),this._onPointerDown=No.bind(this),this._onPointerUp=Uo.bind(this),this._onPointerCancel=Oo.bind(this),this._onContextMenu=Wo.bind(this),this._onMouseWheel=Ho.bind(this),this._onKeyDown=ko.bind(this),this._onKeyUp=Bo.bind(this),this._onTouchStart=qo.bind(this),this._onTouchMove=Xo.bind(this),this._onTouchEnd=Yo.bind(this),this._onMouseDown=zo.bind(this),this._onMouseMove=Vo.bind(this),this._onMouseUp=Go.bind(this),this._target0=this.target.clone(),this._position0=this.object.position.clone(),this._up0=this.object.up.clone(),this._zoom0=this.object.zoom,t!==null&&(this.connect(t),this.handleResize()),this.update()}connect(e){super.connect(e),window.addEventListener("keydown",this._onKeyDown),window.addEventListener("keyup",this._onKeyUp),this.domElement.addEventListener("pointerdown",this._onPointerDown),this.domElement.addEventListener("pointercancel",this._onPointerCancel),this.domElement.addEventListener("wheel",this._onMouseWheel,{passive:!1}),this.domElement.addEventListener("contextmenu",this._onContextMenu),this.domElement.style.touchAction="none"}disconnect(){window.removeEventListener("keydown",this._onKeyDown),window.removeEventListener("keyup",this._onKeyUp),this.domElement.removeEventListener("pointerdown",this._onPointerDown),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp),this.domElement.removeEventListener("pointercancel",this._onPointerCancel),this.domElement.removeEventListener("wheel",this._onMouseWheel),this.domElement.removeEventListener("contextmenu",this._onContextMenu),this.domElement.style.touchAction=""}dispose(){this.disconnect()}handleResize(){let e=this.domElement.getBoundingClientRect(),t=this.domElement.ownerDocument.documentElement;this.screen.left=e.left+window.pageXOffset-t.clientLeft,this.screen.top=e.top+window.pageYOffset-t.clientTop,this.screen.width=e.width,this.screen.height=e.height}update(){if(this._eye.subVectors(this.object.position,this.target),this.noRotate||(this._rotateCamera(),this.multiTouchRoll===!0&&this._rollCamera()),this.noZoom||this._zoomCamera(),this.noPan||this._panCamera(),this.object.position.addVectors(this.target,this._eye),this.object.isPerspectiveCamera){this._checkDistances(),this.object.lookAt(this.target);let e=this._lastPosition.distanceToSquared(this.object.position)>nn,t=this._lastUp.distanceToSquared(this.object.up)>nn;(e||t)&&(this.dispatchEvent(ri),this._lastPosition.copy(this.object.position),this._lastUp.copy(this.object.up))}else if(this.object.isOrthographicCamera){this.object.lookAt(this.target);let e=this._lastPosition.distanceToSquared(this.object.position)>nn,t=this._lastUp.distanceToSquared(this.object.up)>nn,n=this._lastZoom!==this.object.zoom;(e||t||n)&&(this.dispatchEvent(ri),this._lastPosition.copy(this.object.position),this._lastUp.copy(this.object.up),this._lastZoom=this.object.zoom)}else console.warn("THREE.TrackballControls: Unsupported camera type.")}reset(){this.state=Y.NONE,this.keyState=Y.NONE,this.target.copy(this._target0),this.object.position.copy(this._position0),this.object.up.copy(this._up0),this.object.zoom=this._zoom0,this.object.updateProjectionMatrix(),this._eye.subVectors(this.object.position,this.target),this.object.lookAt(this.target),this.dispatchEvent(ri),this._lastPosition.copy(this.object.position),this._lastUp.copy(this.object.up),this._lastZoom=this.object.zoom}_panCamera(){if(Ge.copy(this._panEnd).sub(this._panStart),Ge.lengthSq()){if(this.object.isOrthographicCamera){let e=(this.object.right-this.object.left)/this.object.zoom/this.domElement.clientWidth,t=(this.object.top-this.object.bottom)/this.object.zoom/this.domElement.clientWidth;Ge.x*=e,Ge.y*=t}Ge.multiplyScalar(this._eye.length()*this.panSpeed),rn.copy(this._eye).cross(this.object.up).setLength(Ge.x),rn.add(Do.copy(this.object.up).setLength(Ge.y)),this.object.position.add(rn),this.target.add(rn),this.staticMoving?this._panStart.copy(this._panEnd):this._panStart.add(Ge.subVectors(this._panEnd,this._panStart).multiplyScalar(this.dynamicDampingFactor))}}_rotateCamera(){ln.set(this._moveCurr.x-this._movePrev.x,this._moveCurr.y-this._movePrev.y,0);let e=ln.length();e?(this._eye.copy(this.object.position).sub(this.target),an.copy(this._eye).normalize(),on.copy(this.object.up).normalize(),oi.crossVectors(on,an).normalize(),on.setLength(this._moveCurr.y-this._movePrev.y),oi.setLength(this._moveCurr.x-this._movePrev.x),ln.copy(on.add(oi)),ai.crossVectors(ln,this._eye).normalize(),e*=this.rotateSpeed,He.setFromAxisAngle(ai,e),this._eye.applyQuaternion(He),this.object.up.applyQuaternion(He),this._lastAxis.copy(ai),this._lastAngle=e):!this.staticMoving&&this._lastAngle&&(this._lastAngle*=Math.sqrt(1-this.dynamicDampingFactor),this._eye.copy(this.object.position).sub(this.target),He.setFromAxisAngle(this._lastAxis,this._lastAngle),this._eye.applyQuaternion(He),this.object.up.applyQuaternion(He)),this._movePrev.copy(this._moveCurr)}_rollCamera(){let e=this._getTouchRollAngle();if(e)this._lastRollAngle=e*this.rollSpeed;else if(!this.staticMoving&&this._lastRollAngle)this._lastRollAngle*=Math.sqrt(1-this.dynamicDampingFactor);else return;an.copy(this._eye).normalize(),He.setFromAxisAngle(an,this._lastRollAngle),this.object.up.applyQuaternion(He)}_getTouchRollAngle(){let e=this._pointers[0],t=this._pointers[1];if(t===void 0||e.pointerType!=="touch"||t.pointerType!=="touch")return this._touchRollPointerIds="",0;let n=`${e.pointerId},${t.pointerId}`,i=this._pointerPositions[e.pointerId],a=this._pointerPositions[t.pointerId],l=Math.atan2(a.y-i.y,a.x-i.x);if(n!==this._touchRollPointerIds)return this._touchRollPointerIds=n,this._touchRollAngle=l,0;let r=l-this._touchRollAngle;return this._touchRollAngle=l,r>Math.PI?r-=2*Math.PI:r<-Math.PI&&(r+=2*Math.PI),r}_zoomCamera(){let e;this.state===Y.TOUCH_ZOOM_PAN?(e=this._touchZoomDistanceStart/this._touchZoomDistanceEnd,this._touchZoomDistanceStart=this._touchZoomDistanceEnd,this.object.isPerspectiveCamera?this._eye.multiplyScalar(e):this.object.isOrthographicCamera?(this.object.zoom=Qt.clamp(this.object.zoom/e,this.minZoom,this.maxZoom),this._lastZoom!==this.object.zoom&&this.object.updateProjectionMatrix()):console.warn("THREE.TrackballControls: Unsupported camera type")):(e=1+(this._zoomEnd.y-this._zoomStart.y)*this.zoomSpeed,e!==1&&e>0&&(this.object.isPerspectiveCamera?this._eye.multiplyScalar(e):this.object.isOrthographicCamera?(this.object.zoom=Qt.clamp(this.object.zoom/e,this.minZoom,this.maxZoom),this._lastZoom!==this.object.zoom&&this.object.updateProjectionMatrix()):console.warn("THREE.TrackballControls: Unsupported camera type")),this.staticMoving?this._zoomStart.copy(this._zoomEnd):this._zoomStart.y+=(this._zoomEnd.y-this._zoomStart.y)*this.dynamicDampingFactor)}_getMouseOnScreen(e,t){return sn.set((e-this.screen.left)/this.screen.width,(t-this.screen.top)/this.screen.height),sn}_getMouseOnCircle(e,t){return sn.set((e-this.screen.width*.5-this.screen.left)/(this.screen.width*.5),(this.screen.height+2*(this.screen.top-t))/this.screen.width),sn}_addPointer(e){this._pointers.push(e)}_removePointer(e){delete this._pointerPositions[e.pointerId];for(let t=0;t<this._pointers.length;t++)if(this._pointers[t].pointerId==e.pointerId){this._pointers.splice(t,1);return}}_trackPointer(e){let t=this._pointerPositions[e.pointerId];t===void 0&&(t=new K,this._pointerPositions[e.pointerId]=t),t.set(e.pageX,e.pageY)}_getSecondPointerPosition(e){let t=e.pointerId===this._pointers[0].pointerId?this._pointers[1]:this._pointers[0];return this._pointerPositions[t.pointerId]}_checkDistances(){(!this.noZoom||!this.noPan)&&(this._eye.lengthSq()>this.maxDistance*this.maxDistance&&(this.object.position.addVectors(this.target,this._eye.setLength(this.maxDistance)),this._zoomStart.copy(this._zoomEnd)),this._eye.lengthSq()<this.minDistance*this.minDistance&&(this.object.position.addVectors(this.target,this._eye.setLength(this.minDistance)),this._zoomStart.copy(this._zoomEnd)))}};function No(s){this.enabled!==!1&&(this._pointers.length===0&&(this.domElement.setPointerCapture(s.pointerId),this.domElement.ownerDocument.addEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.addEventListener("pointerup",this._onPointerUp)),this._addPointer(s),s.pointerType==="touch"?this._onTouchStart(s):this._onMouseDown(s))}function Fo(s){this.enabled!==!1&&(s.pointerType==="touch"?this._onTouchMove(s):this._onMouseMove(s))}function Uo(s){this.enabled!==!1&&(s.pointerType==="touch"?this._onTouchEnd(s):this._onMouseUp(),this._removePointer(s),this._pointers.length===0&&(this.domElement.releasePointerCapture(s.pointerId),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp)))}function Oo(s){this._removePointer(s)}function Bo(){this.enabled!==!1&&(this.keyState=Y.NONE,window.addEventListener("keydown",this._onKeyDown))}function ko(s){this.enabled!==!1&&(window.removeEventListener("keydown",this._onKeyDown),this.keyState===Y.NONE&&(s.code===this.keys[Y.ROTATE]&&!this.noRotate?this.keyState=Y.ROTATE:s.code===this.keys[Y.ZOOM]&&!this.noZoom?this.keyState=Y.ZOOM:s.code===this.keys[Y.PAN]&&!this.noPan&&(this.keyState=Y.PAN)))}function zo(s){let e;switch(s.button){case 0:e=this.mouseButtons.LEFT;break;case 1:e=this.mouseButtons.MIDDLE;break;case 2:e=this.mouseButtons.RIGHT;break;default:e=-1}switch(e){case Ve.DOLLY:this.state=Y.ZOOM;break;case Ve.ROTATE:this.state=Y.ROTATE;break;case Ve.PAN:this.state=Y.PAN;break;default:this.state=Y.NONE}let t=this.keyState!==Y.NONE?this.keyState:this.state;t===Y.ROTATE&&!this.noRotate?(this._moveCurr.copy(this._getMouseOnCircle(s.pageX,s.pageY)),this._movePrev.copy(this._moveCurr)):t===Y.ZOOM&&!this.noZoom?(this._zoomStart.copy(this._getMouseOnScreen(s.pageX,s.pageY)),this._zoomEnd.copy(this._zoomStart)):t===Y.PAN&&!this.noPan&&(this._panStart.copy(this._getMouseOnScreen(s.pageX,s.pageY)),this._panEnd.copy(this._panStart)),this.dispatchEvent(li)}function Vo(s){let e=this.keyState!==Y.NONE?this.keyState:this.state;e===Y.ROTATE&&!this.noRotate?this._moveCurr.copy(this._getMouseOnCircle(s.pageX,s.pageY)):e===Y.ZOOM&&!this.noZoom?this._zoomEnd.copy(this._getMouseOnScreen(s.pageX,s.pageY)):e===Y.PAN&&!this.noPan&&this._panEnd.copy(this._getMouseOnScreen(s.pageX,s.pageY))}function Go(){this.state=Y.NONE,this.dispatchEvent(ci)}function Ho(s){if(this.enabled!==!1&&this.noZoom!==!0){switch(s.preventDefault(),s.deltaMode){case 2:this._zoomStart.y-=s.deltaY*.025;break;case 1:this._zoomStart.y-=s.deltaY*.01;break;default:this._zoomStart.y-=s.deltaY*25e-5;break}this.dispatchEvent(li),this.dispatchEvent(ci)}}function Wo(s){this.enabled!==!1&&s.preventDefault()}function qo(s){if(this._trackPointer(s),this._pointers.length===1)this.state=Y.TOUCH_ROTATE,this._moveCurr.copy(this._getMouseOnCircle(this._pointers[0].pageX,this._pointers[0].pageY)),this._movePrev.copy(this._moveCurr);else{this.state=Y.TOUCH_ZOOM_PAN;let e=this._pointers[0].pageX-this._pointers[1].pageX,t=this._pointers[0].pageY-this._pointers[1].pageY;this._touchZoomDistanceEnd=this._touchZoomDistanceStart=Math.sqrt(e*e+t*t);let n=(this._pointers[0].pageX+this._pointers[1].pageX)/2,i=(this._pointers[0].pageY+this._pointers[1].pageY)/2;this._panStart.copy(this._getMouseOnScreen(n,i)),this._panEnd.copy(this._panStart)}this.dispatchEvent(li)}function Xo(s){if(this._trackPointer(s),this._pointers.length===1)this._moveCurr.copy(this._getMouseOnCircle(s.pageX,s.pageY));else{let e=this._getSecondPointerPosition(s),t=s.pageX-e.x,n=s.pageY-e.y;this._touchZoomDistanceEnd=Math.sqrt(t*t+n*n);let i=(s.pageX+e.x)/2,a=(s.pageY+e.y)/2;this._panEnd.copy(this._getMouseOnScreen(i,a))}}function Yo(s){switch(this._pointers.length){case 0:this.state=Y.NONE;break;case 1:this.state=Y.TOUCH_ROTATE,this._moveCurr.copy(this._getMouseOnCircle(s.pageX,s.pageY)),this._movePrev.copy(this._moveCurr);break;case 2:this.state=Y.TOUCH_ZOOM_PAN;for(let e=0;e<this._pointers.length;e++)if(this._pointers[e].pointerId!==s.pointerId){let t=this._pointerPositions[this._pointers[e].pointerId];this._moveCurr.copy(this._getMouseOnCircle(t.x,t.y)),this._movePrev.copy(this._moveCurr);break}break}this.dispatchEvent(ci)}var it=window.Atlas,hn=it.esc;var un=128,dn=152,Jo=[["table","Table"],["sphere","Sphere"],["helix","Helix"],["grid","Grid"],["list","List"]],$o=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches,hi="table";try{hi=localStorage.getItem("atlas-layout")||(innerWidth<720?"list":"table")}catch{hi=innerWidth<720?"list":"table"}function Zo(s){let e=it.pillars,t=s.length,n={table:[],sphere:[],helix:[],grid:[]},i=e.map((c,o)=>e.slice(0,o+1).filter((h,d)=>d>0&&h.group!==e[d-1].group).length*.6),a={},l=e.length+i.at(-1),r=Math.max(...e.map(c=>s.filter(o=>o.pillar===c.id).length));return s.forEach((c,o)=>{let h=e.findIndex(T=>T.id===c.pillar),d=a[h]=(a[h]??-1)+1,f=new he;f.position.set((h+i[h]-(l-1)/2)*un,((r-1)/2-d)*dn,0),n.table.push(f);let u=new he,p=Math.acos(-1+2*o/t),x=Math.sqrt(t*Math.PI)*p;u.position.setFromSphericalCoords(560,p,x),u.lookAt(new B().copy(u.position).multiplyScalar(2)),n.sphere.push(u);let y=new he,v=o*.32+Math.PI;y.position.setFromCylindricalCoords(640,v,-(o*14)+t*7),y.lookAt(new B(y.position.x*2,y.position.y,y.position.z*2)),n.helix.push(y);let R=new he;R.position.set((o%5-2)*un*1.6,(-(Math.floor(o/5)%3)+1)*dn*1.4,Math.floor(o/15)*700-700),n.grid.push(R)}),n}function ns(s){let e=it.sorted(),t=it.pillars,n=g=>{let _=t.indexOf(g);return g.group==="Theory"?`var(--s${_%7+1})`:"var(--app)"};s.innerHTML=`<section class="t3d" aria-label="Periodic table of entries">
    <div class="t3d-bar"><div class="seg" role="group" aria-label="Layout">${Jo.map(([g,_])=>`<button type="button" data-layout="${g}" aria-pressed="false">${_}</button>`).join("")}</div>
    <label class="hl">Highlight <select id="t3dHl"><option value="">All entries</option><option value="g:Theory">Theory</option><option value="g:Research applications">Research applications</option>${t.map((g,_)=>`<option value="p:${g.id}">${it.roman[_]} \xB7 ${hn(g.name)}</option>`).join("")}</select></label></div>
    <div class="t3d-stage" id="t3dStage"><p class="t3d-hint">Drag to rotate \xB7 double-click empty space to reset</p><div class="t3d-zoom"><button type="button" data-z="-1" aria-label="Zoom out">\u2212</button><button type="button" data-z="1" aria-label="Zoom in">+</button></div></div>
    <div class="t3d-list" id="t3dList" hidden></div>
    <div class="t3d-key">${t.map((g,_)=>`<span><i style="background:${n(g)}"></i>${it.roman[_]} ${hn(g.name)}</span>`).join("")}</div></section>`;let i=s.querySelector("#t3dStage"),a=s.querySelector("#t3dList"),l=(g,_)=>{let M=t.find(I=>I.id===g.pillar),S=document.createElement("button");return S.type="button",S.className="el",S.dataset.id=g.id,S.dataset.pillar=g.pillar,S.dataset.group=M.group,S.style.setProperty("--c",n(M)),S.innerHTML=`<span class="no">${_+1}</span><span class="yr">${g.year}</span><b class="sy">${hn(g.sym||g.title.slice(0,2))}</b><span class="nm">${hn(g.title)}</span>`,S.setAttribute("aria-label",g.title+", "+g.year+", "+M.name),S.addEventListener("click",()=>{location.hash=g.id}),S};e.forEach((g,_)=>a.append(l(g,_)));let r=new dt,c=new pt(40,1,1,1e4),o=new tn;i.append(o.domElement);let h=e.map((g,_)=>{let M=new en(l(g,_));return M.position.set(Math.random()*3e3-1500,Math.random()*3e3-1500,Math.random()*3e3-1500),r.add(M),M}),d=Zo(e),f=new cn(c,o.domElement);f.rotateSpeed=2.2,f.staticMoving=!0,c.position.set(0,0,3e3),f.noZoom=!0,f.noPan=!0,f.minDistance=400,f.maxDistance=6e3;let u=null,p=0,x=!0,y=null,v=()=>{let g=i.clientWidth,_=i.clientHeight;!g||!_||(o.setSize(g,_),c.aspect=g/_,c.updateProjectionMatrix(),f.handleResize())},R=g=>{let _=Math.tan(Math.PI/9),M=g==="table"?(t.length+1.4)*un:g==="grid"?5*un*1.6:1500,S=g==="table"?Math.max(...t.map(I=>e.filter(C=>C.pillar===I.id).length))*dn+60:g==="grid"?3*dn*1.4:1400;return Math.max(M/c.aspect,S)/(2*_)+(g==="grid"?700:0)},T=g=>{p=0,x&&(u&&u.step(g)&&(u=null),f.update(),o.render(r,c),(u||f._dragging)&&(p=requestAnimationFrame(T)))},P=()=>{p||(p=requestAnimationFrame(T))};f.addEventListener("start",()=>{f._dragging=!0,P()}),f.addEventListener("end",()=>{f._dragging=!1,P()}),f.addEventListener("change",P);let E=g=>g<.5?Math.pow(2,20*g-10)/2:(2-Math.pow(2,-20*g+10))/2;function w(g,_){y=g;try{localStorage.setItem("atlas-layout",g)}catch{}s.querySelectorAll("[data-layout]").forEach(G=>G.setAttribute("aria-pressed",String(G.dataset.layout===g)));let M=g==="list";if(i.hidden=M,a.hidden=!M,M){u=null;return}v();let S=R(g),I=c.position.clone(),C=new B(0,0,S),L=c.up.clone(),k=d[g],F=_||$o()?0:1400,V=performance.now(),D=h.map(G=>({p:G.position.clone(),r:G.rotation.clone()})),N=h.map(()=>F*(1+Math.random()));u={step(G){let Q=!0;h.forEach((Z,j)=>{let xe=N[j]?Math.min(1,(G-V)/N[j]):1;xe<1&&(Q=!1);let Te=E(xe);Z.position.lerpVectors(D[j].p,k[j].position,Te),Z.rotation.set(D[j].r.x+(k[j].rotation.x-D[j].r.x)*Te,D[j].r.y+(k[j].rotation.y-D[j].r.y)*Te,D[j].r.z+(k[j].rotation.z-D[j].r.z)*Te)});let ie=F?Math.min(1,(G-V)/F):1,me=E(ie);return c.position.lerpVectors(I,C,me),c.up.lerpVectors(L,new B(0,1,0),me).normalize(),c.lookAt(0,0,0),f.target.set(0,0,0),Q&&ie>=1}},P()}s.querySelectorAll("[data-layout]").forEach(g=>g.addEventListener("click",()=>w(g.dataset.layout))),s.querySelectorAll("[data-z]").forEach(g=>g.addEventListener("click",()=>{let _=g.dataset.z==="1"?.8:1.25,M=Math.min(f.maxDistance,Math.max(f.minDistance,c.position.length()*_));c.position.setLength(M),P()})),o.domElement.addEventListener("dblclick",g=>{g.target.closest(".el")||w(y)});let A=null;i.addEventListener("pointerdown",g=>{A={x:g.clientX,y:g.clientY,t:performance.now()}},!0),i.addEventListener("pointerup",g=>{if(!A)return;let _=Math.hypot(g.clientX-A.x,g.clientY-A.y)<6&&performance.now()-A.t<600;if(A=null,!_)return;let M=document.elementsFromPoint(g.clientX,g.clientY).find(S=>S.classList&&S.classList.contains("el"));M&&(location.hash=M.dataset.id)},!0);let m=s.querySelector("#t3dHl");m.addEventListener("change",()=>{let g=m.value;s.querySelectorAll(".el").forEach(_=>{let M=!g||(g.startsWith("g:")?_.dataset.group===g.slice(2):_.dataset.pillar===g.slice(2));_.classList.toggle("dim",!M)}),P()});let b=new ResizeObserver(()=>{y&&y!=="list"&&(v(),P())});return b.observe(i),h.forEach(g=>g.element.addEventListener("focus",()=>{y!=="table"&&P()})),w(hi,!1),()=>{x=!1,b.disconnect(),f.dispose(),p&&cancelAnimationFrame(p)}}var st=window.Atlas;st.siteTitle="Research Applications | GAAAPMinder";var Ko=st.modules.length-xn;st.homeText={crumb:"Research applications",title:"Financial theory and its research applications",lede:`<p>${Ko} theories, each stated analytically and drawn as a model you can move, sit beside ${xn} research applications that measure them on WRDS data. Every application shows its theoretical basis, a calculator that recomputes as you type, and the historical evidence behind it. Connected entries link in both directions, so a factor model leads to the size and value portfolios that test it.</p>
  <p>Choose a layout for the table below, or open any element. The contents on the left follow the same order: seven pillars of theory, then three fields of applied research.</p>`,note:"Conventions: <var>E</var>[\xB7] is expectation, <var>\u03C3</var> standard deviation, <var>r<sub>f</sub></var> the risk-free rate, <var>\u03B2</var> a regression slope on a factor. Theory simulations use seeded random draws and illustrative parameters. Application calculators start from illustrative inputs; historical evidence comes from WRDS retrievals cited on each page."};var fn=null;st.homeHooks.push(s=>{fn=ns(s)});st.onLeave=()=>{fn&&(fn(),fn=null)};st.start();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
