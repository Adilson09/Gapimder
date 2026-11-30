/* Pillar II: equilibrium asset pricing */
(function(){
'use strict';
const A=window.Atlas, M=A.math;

/* CAPM */
A.register({ id:'capm', pillar:'eq', year:1964, title:'Capital asset pricing model', who:'William Sharpe; John Lintner; Jan Mossin', sub:'The security market line',
 params:[{k:'rf',label:'Risk-free rate r_f',min:0,max:0.06,step:0.0025,v:0.02,fmt:v=>M.pct(v)},{k:'prem',label:'Market premium E[r_m] − r_f',min:0.01,max:0.1,step:0.005,v:0.06,fmt:v=>M.pct(v)},{k:'sm',label:'Market volatility σ_m',min:0.08,max:0.3,step:0.01,v:0.16,fmt:v=>M.pct(v,0)},{k:'alpha',label:'Dispersion of mispricing α',min:0,max:0.04,step:0.0025,v:0,fmt:v=>M.pct(v)}],
 reseed:true,
 plots:[{id:'main',h:340,title:'Security market line',sub:'expected return against beta',legend:[{c:'s1',t:'SML: r_f + β(E[r_m] − r_f)'},{c:'s2',t:'Assets',dot:true},{c:'s7',t:'Market portfolio',dot:true}]},{id:'cml',h:320,title:'Capital market line',sub:'the same assets in mean-standard deviation space',legend:[{c:'s1',t:'CML'},{c:'s2',t:'Assets with idiosyncratic risk',dot:true}]}],
 statement:`<p>If all investors hold mean-variance efficient portfolios of the same assets with the same beliefs and can borrow and lend at <var>r<sub>f</sub></var>, the tangency portfolio must be the market portfolio. Each asset's expected excess return is then proportional to its covariance with the market:</p>
 <div class="eq"><var>E</var>[<var>r<sub>i</sub></var>] − <var>r<sub>f</sub></var> = <var>β<sub>i</sub></var> (<var>E</var>[<var>r<sub>m</sub></var>] − <var>r<sub>f</sub></var>), <span class="op"></span> <var>β<sub>i</sub></var> = <span class="frac"><span>Cov(<var>r<sub>i</sub></var>, <var>r<sub>m</sub></var>)</span><span>Var(<var>r<sub>m</sub></var>)</span></span></div>
 <p>Only systematic risk is priced. Total variance decomposes as <var>σ<sub>i</sub></var>² = <var>β<sub>i</sub></var>²<var>σ<sub>m</sub></var>² + <var>σ<sub>ε</sub></var>², and the idiosyncratic part <var>σ<sub>ε</sub></var>² earns nothing because it can be diversified away. An asset's deviation from the line, <var>α<sub>i</sub></var>, is the pricing error Jensen later used to measure performance.</p>`,
 insight:`<p>The same assets appear on both charts. In beta space they lie on a line; in standard-deviation space they lie strictly below the capital market line, because their total risk includes a diversifiable component that the market does not pay for. The horizontal distance from an asset to the CML is its idiosyncratic risk. Raise the mispricing slider to see alphas appear as vertical distances from the SML.</p>`,
 refs:[{a:'Sharpe, W. F.',y:1964,t:'Capital Asset Prices: A Theory of Market Equilibrium under Conditions of Risk',j:'Journal of Finance 19(3), 425–442'},{a:'Lintner, J.',y:1965,t:'The Valuation of Risk Assets and the Selection of Risky Investments in Stock Portfolios and Capital Budgets',j:'Review of Economics and Statistics 47(1), 13–37'},{a:'Mossin, J.',y:1966,t:'Equilibrium in a Capital Asset Market',j:'Econometrica 34(4), 768–783'}],
 draw({p,plot,seed,k}){ const rnd=M.rng(seed); const assets=Array.from({length:12},(_,i)=>({b:0.3+1.6*rnd(), a:p.alpha*M.gauss(rnd), se:0.08+0.2*rnd(), name:'A'+(i+1)}));
  const P=plot('main'); P.begin({x:[0,2.2],y:[0,0.22],xl:'β',yl:'E[r]',yfmt:v=>M.pct(v,0),xfmt:v=>v.toFixed(1)}).axes();
  P.line([[0,p.rf],[2.2,p.rf+2.2*p.prem]],{color:k.s[0],width:2.5}); P.dot(0,p.rf,{color:k.s[0],r:4,label:'r_f',dx:8,dy:4}); P.dot(1,p.rf+p.prem,{color:k.s[6],r:6,label:'M',dy:-8});
  let near=null,nd=1e9; assets.forEach(a=>{ const e=p.rf+a.b*p.prem+a.a; P.dot(a.b,e,{color:k.s[1],r:4.5}); if(a.a){ P.line([[a.b,p.rf+a.b*p.prem],[a.b,e]],{color:k.s[1],width:1,dash:[2,3]}); } if(P.mouse){ const d=Math.hypot(P.px(a.b)-P.mouse.px,P.py(e)-P.mouse.py); if(d<nd){nd=d;near={a,e};} } });
  if(near&&nd<18) P.tooltip([near.a.name+'  β = '+M.fmt(near.a.b),'E[r] = '+M.pct(near.e),'α = '+M.pct(near.a.a)]);
  const Q=plot('cml'); const sl=p.prem/p.sm; Q.begin({x:[0,0.6],y:[0,0.22],xl:'σ',yl:'E[r]',yfmt:v=>M.pct(v,0),xfmt:v=>M.pct(v,0)}).axes();
  Q.line([[0,p.rf],[0.6,p.rf+sl*0.6]],{color:k.s[0],width:2.5}); Q.dot(p.sm,p.rf+p.prem,{color:k.s[6],r:6,label:'M'});
  assets.forEach(a=>{ const e=p.rf+a.b*p.prem+a.a; const s=Math.sqrt((a.b*p.sm)**2+a.se**2); Q.line([[a.b*p.sm,e],[s,e]],{color:k.s[1],width:1,dash:[2,3]}); Q.dot(s,e,{color:k.s[1],r:4.5}); });
  Q.text(0.02,0.2,'Dashed segment = idiosyncratic risk σ_ε, unrewarded',{color:k.muted}); }
});

/* APT */
A.register({ id:'apt', pillar:'eq', year:1976, title:'Arbitrage pricing theory', who:'Stephen Ross', sub:'Expected returns lie on a plane spanned by factor loadings',
 params:[{k:'l1',label:'Factor 1 premium λ₁',min:0,max:0.1,step:0.005,v:0.05,fmt:v=>M.pct(v)},{k:'l2',label:'Factor 2 premium λ₂',min:-0.06,max:0.06,step:0.005,v:0.03,fmt:v=>M.pct(v)},{k:'mis',label:'Mispricing of asset 1',min:-0.05,max:0.05,step:0.005,v:0.03,fmt:v=>M.pct(v)},{k:'rot',label:'Rotate view',min:0,max:360,step:5,v:35,d:0}],
 reseed:true,
 plots:[{id:'main',h:420,title:'The pricing plane E[r] = r_f + β₁λ₁ + β₂λ₂',sub:'orthographic projection',legend:[{c:'s1',t:'Pricing plane'},{c:'s2',t:'Correctly priced assets',dot:true},{c:'s8',t:'Mispriced asset and its arbitrage distance',dot:true}]}],
 statement:`<p>Suppose returns are generated by a linear factor structure with <var>K</var> factors and idiosyncratic noise,</p>
 <div class="eq"><var>r<sub>i</sub></var> = <var>E</var>[<var>r<sub>i</sub></var>] + <var>β<sub>i</sub></var><sub>1</sub><var>f</var><sub>1</sub> + … + <var>β<sub>iK</sub></var><var>f<sub>K</sub></var> + <var>ε<sub>i</sub></var></div>
 <p>In a large market, a well-diversified portfolio can be built with any desired loadings and no idiosyncratic risk. If expected returns did not satisfy</p>
 <div class="eq"><var>E</var>[<var>r<sub>i</sub></var>] = <var>r<sub>f</sub></var> + <var>β<sub>i</sub></var><sub>1</sub><var>λ</var><sub>1</sub> + … + <var>β<sub>iK</sub></var><var>λ<sub>K</sub></var></div>
 <p>then a zero-cost, zero-loading portfolio with positive expected return would exist: an arbitrage. Unlike the CAPM, the APT needs no assumption about investors' utility or the market portfolio; the factor premia <var>λ<sub>k</sub></var> are whatever the market sets.</p>`,
 insight:`<p>With two factors the pricing relation is a plane over the loading space. Each asset is a point; a correctly priced asset sits on the plane. The red stem is the mispricing <var>α</var> of asset 1. The arbitrage that eliminates it is a long position in the asset combined with short positions in diversified portfolios that reproduce its two loadings, leaving zero exposure and a sure profit equal to the stem. Rotate the view to see the plane edge-on, where it collapses to the security market line of the CAPM when <var>λ</var>₂ = 0.</p>`,
 refs:[{a:'Ross, S. A.',y:1976,t:'The Arbitrage Theory of Capital Asset Pricing',j:'Journal of Economic Theory 13(3), 341–360'},{a:'Huberman, G.',y:1982,t:'A Simple Approach to Arbitrage Pricing Theory',j:'Journal of Economic Theory 28(1), 183–191'}],
 draw({p,plot,seed,k}){ const P=plot(); const rf=0.02; const a=p.rot*Math.PI/180, e=0.5; const proj=(x,y,z)=>{ const X=x*Math.cos(a)-y*Math.sin(a); const D=x*Math.sin(a)+y*Math.cos(a); return [X, z*7+ -D*Math.sin(e)]; };
  P.m={l:14,r:14,t:10,b:12}; P.begin({x:[-2.6,2.6],y:[-1.6,2.2]}); const c=P.ctx; c.strokeStyle=k.line; c.lineWidth=1; c.strokeRect(P.m.l,P.m.t,P.W-P.m.l-P.m.r,P.H-P.m.t-P.m.b);
  const price=(b1,b2)=>rf+b1*p.l1+b2*p.l2; const B1=[0,2], B2=[-1,1];
  // plane grid
  for(let i=0;i<=8;i++){ const b1=B1[0]+(B1[1]-B1[0])*i/8; P.line([proj(b1,B2[0],price(b1,B2[0])),proj(b1,B2[1],price(b1,B2[1]))],{color:k.s[0],width:1,alpha:0.55}); const b2=B2[0]+(B2[1]-B2[0])*i/8; P.line([proj(B1[0],b2,price(B1[0],b2)),proj(B1[1],b2,price(B1[1],b2))],{color:k.s[0],width:1,alpha:0.55}); }
  P.poly([proj(B1[0],B2[0],price(B1[0],B2[0])),proj(B1[1],B2[0],price(B1[1],B2[0])),proj(B1[1],B2[1],price(B1[1],B2[1])),proj(B1[0],B2[1],price(B1[0],B2[1]))],{fill:k.s[0],alpha:0.1});
  // axes
  const o=proj(0,0,0); P.arrow(o[0],o[1],...proj(2.2,0,0),{color:k.muted}); P.arrow(o[0],o[1],...proj(0,1.2,0),{color:k.muted}); P.arrow(o[0],o[1],...proj(0,0,0.2),{color:k.muted});
  const t1=proj(2.3,0,0), t2=proj(0,1.3,0), t3=proj(0,0,0.21); P.text(t1[0],t1[1],'β₁',{color:k.muted}); P.text(t2[0],t2[1],'β₂',{color:k.muted}); P.text(t3[0],t3[1],'E[r]',{color:k.muted,baseline:'bottom'});
  // base-plane shadow for reference
  [[B1[0],B2[0]],[B1[1],B2[0]],[B1[1],B2[1]],[B1[0],B2[1]]].reduce((prev,cur,i,arr)=>{ const nxt=arr[(i+1)%4]; P.line([proj(cur[0],cur[1],0),proj(nxt[0],nxt[1],0)],{color:k.line,width:1,dash:[3,3]}); return cur; },null);
  const rnd=M.rng(seed); const assets=Array.from({length:9},(_,i)=>({b1:0.3+1.5*rnd(),b2:-0.8+1.6*rnd()})); assets[0].mis=p.mis;
  assets.forEach((s,i)=>{ const z=price(s.b1,s.b2)+(s.mis||0); const pt=proj(s.b1,s.b2,z); const base=proj(s.b1,s.b2,price(s.b1,s.b2)); const ground=proj(s.b1,s.b2,0);
    P.line([ground,base],{color:k.faint,width:1,dash:[2,3]}); if(s.mis){ P.line([base,pt],{color:k.s[7],width:2.5}); P.dot(base[0],base[1],{color:k.s[0],r:3}); }
    P.dot(pt[0],pt[1],{color:s.mis?k.s[7]:k.s[1],r:5,label:i===0?'asset 1: α = '+M.pct(s.mis||0):undefined}); });
  P.text(0,0,'λ₁ = '+M.pct(p.l1)+'   λ₂ = '+M.pct(p.l2)+'   r_f = '+M.pct(rf),{px:P.m.l+8,py:P.m.t+12,color:k.muted}); }
});

/* SDF and HJ bound, equity premium puzzle */
A.register({ id:'sdf', pillar:'eq', year:1991, title:'Stochastic discount factor and the Hansen-Jagannathan bound', who:'Robert Lucas; Rajnish Mehra & Edward Prescott; Lars Hansen & Ravi Jagannathan', sub:'All asset pricing in one equation, and the equity premium puzzle',
 params:[{k:'sr',label:'Equity Sharpe ratio (annual)',min:0.1,max:0.7,step:0.05,v:0.4},{k:'sc',label:'Consumption growth volatility σ_c',min:0.005,max:0.06,step:0.0025,v:0.015,fmt:v=>M.pct(v)},{k:'g',label:'Risk aversion γ',min:0.5,max:60,step:0.5,v:5,d:1}],
 plots:[{id:'main',h:340,title:'Hansen-Jagannathan bound in (E[m], σ(m)) space',legend:[{c:'s1',t:'Bound: σ(m) ≥ SR · E[m]'},{c:'s7',t:'Power-utility discount factor',dot:true}]},{id:'gam',h:260,title:'Risk aversion needed to satisfy the bound',sub:'γ* = √ln(1 + SR²) / σ_c'}],
 statement:`<p>In any economy without arbitrage there is a positive random variable <var>m</var>, the stochastic discount factor, such that every gross return satisfies</p>
 <div class="eq">1 = <var>E</var>[<var>m R<sub>i</sub></var>] <span class="op">,</span> <var>E</var>[<var>R<sub>i</sub></var>] − <var>R<sub>f</sub></var> = −<var>R<sub>f</sub></var> Cov(<var>m</var>, <var>R<sub>i</sub></var>)</div>
 <p>In Lucas's representative-agent economy <var>m</var> = <var>β u</var>′(<var>c<sub>t+1</sub></var>)/<var>u</var>′(<var>c<sub>t</sub></var>). Because a correlation cannot exceed one, the pricing equation implies the Hansen-Jagannathan bound on the volatility of any admissible <var>m</var>:</p>
 <div class="eq"><span class="frac"><span><var>σ</var>(<var>m</var>)</span><span><var>E</var>[<var>m</var>]</span></span> ≥ <span class="frac"><span>|<var>E</var>[<var>R<sub>i</sub></var>] − <var>R<sub>f</sub></var>|</span><span><var>σ</var>(<var>R<sub>i</sub></var>)</span></span> = Sharpe ratio</div>
 <p>With power utility and lognormal consumption growth, <var>σ</var>(<var>m</var>)/<var>E</var>[<var>m</var>] = √(exp(<var>γ</var>²<var>σ<sub>c</sub></var>²) − 1) ≈ <var>γσ<sub>c</sub></var>. Mehra and Prescott observed that with <var>σ<sub>c</sub></var> near 1 to 2 percent, matching the historical equity Sharpe ratio requires <var>γ</var> of 20 or more: the equity premium puzzle.</p>`,
 insight:`<p>The bound is a cone with its vertex at the origin. Every candidate discount factor is a point; a model that is to price equities must place its point inside the cone. The power-utility point moves outward along a ray as <var>γ</var> rises, because higher curvature makes marginal utility more volatile. With smooth consumption the ray is nearly flat, and only an implausibly large <var>γ</var> reaches the cone. The lower panel inverts the question: the curve shows the <var>γ</var> required for each level of consumption volatility.</p>`,
 refs:[{a:'Lucas, R. E.',y:1978,t:'Asset Prices in an Exchange Economy',j:'Econometrica 46(6), 1429–1445'},{a:'Mehra, R. & Prescott, E. C.',y:1985,t:'The Equity Premium: A Puzzle',j:'Journal of Monetary Economics 15(2), 145–161'},{a:'Hansen, L. P. & Jagannathan, R.',y:1991,t:'Implications of Security Market Data for Models of Dynamic Economies',j:'Journal of Political Economy 99(2), 225–262'},{a:'Cochrane, J. H.',y:2005,t:'Asset Pricing (revised edition)',j:'Princeton University Press'}],
 draw({p,plot,k}){ const beta=0.98, g=0.018; const Em=beta*Math.exp(-p.g*g+0.5*p.g*p.g*p.sc*p.sc); const ratio=Math.sqrt(Math.exp(p.g*p.g*p.sc*p.sc)-1); const sm=ratio*Em;
  const P=plot('main'); P.begin({x:[0.8,1.1],y:[0,0.6],xl:'E[m]',yl:'σ(m)',xfmt:v=>v.toFixed(2),yfmt:v=>v.toFixed(2)}).axes();
  P.area([[0.8,0.8*p.sr],[1.1,1.1*p.sr]],{color:k.s[0],base:0.6,alpha:0.08}); P.line([[0,0],[1.2,1.2*p.sr]],{color:k.s[0],width:2.5}); P.text(1.09,1.09*p.sr,'admissible region above',{align:'right',baseline:'bottom',dy:-6,color:k.s[0]});
  P.dot(Em,sm,{color:k.s[6],r:6,label:'γ = '+p.g+':  σ(m)/E[m] = '+M.fmt(ratio,3)+(ratio>=p.sr?'  ✓ inside':'  ✗ outside'),dx:10}); P.line([[Em,0],[Em,sm]],{color:k.faint,width:1,dash:[3,3]});
  const Q=plot('gam'); const need=sc=>Math.sqrt(Math.log(1+p.sr*p.sr))/sc; Q.begin({x:[0.005,0.06],y:[0,80],xl:'σ_c',yl:'γ*',xfmt:v=>M.pct(v,1),yfmt:v=>v.toFixed(0)}).axes();
  Q.fn(need,{from:0.005,to:0.06,color:k.s[0],width:2.5}); Q.hline(10,{color:k.faint}); Q.text(0.058,10,'γ ≈ 10: upper range of experimental estimates',{align:'right',baseline:'bottom',dy:-4,color:k.muted});
  Q.dot(p.sc,Math.min(need(p.sc),80),{color:k.s[6],r:6,label:'needed γ* = '+M.fmt(need(p.sc),1)+' at σ_c = '+M.pct(p.sc)}); Q.dot(p.sc,Math.min(p.g,80),{color:k.s[1],r:5,label:'current γ = '+p.g,dy:14,baseline:'top'}); }
});

/* Fama-French */
A.register({ id:'ff3', pillar:'eq', year:1993, title:'Multifactor models: the Fama-French three factors', who:'Eugene Fama & Kenneth French', sub:'Size and value as priced sources of risk',
 params:[{k:'b',label:'Market loading b',min:0,max:2,step:0.05,v:1},{k:'s',label:'Size loading s (SMB)',min:-1,max:1.5,step:0.05,v:0.6},{k:'h',label:'Value loading h (HML)',min:-1,max:1.5,step:0.05,v:0.4},{k:'pm',label:'Market premium',min:0.02,max:0.1,step:0.005,v:0.06,fmt:v=>M.pct(v)},{k:'ps',label:'SMB premium',min:-0.02,max:0.06,step:0.005,v:0.025,fmt:v=>M.pct(v)},{k:'ph',label:'HML premium',min:-0.02,max:0.06,step:0.005,v:0.04,fmt:v=>M.pct(v)}],
 plots:[{id:'main',h:300,title:'Expected return built from factor exposures',sub:'r_f = 2%'},{id:'plane',h:340,title:'Loading space (s, h) with iso-expected-return lines',sub:'market loading held at b',legend:[{c:'s1',t:'Iso-E[r] lines'},{c:'s7',t:'This asset',dot:true}]}],
 statement:`<p>Empirically, average returns on small stocks and on high book-to-market (value) stocks exceed what their market betas predict. Fama and French proposed a three-factor model in which the extra factors are the returns on zero-cost portfolios: SMB (small minus big) and HML (high minus low book-to-market):</p>
 <div class="eq"><var>E</var>[<var>r<sub>i</sub></var>] − <var>r<sub>f</sub></var> = <var>b<sub>i</sub></var> (<var>E</var>[<var>r<sub>m</sub></var>] − <var>r<sub>f</sub></var>) + <var>s<sub>i</sub></var> <var>E</var>[SMB] + <var>h<sub>i</sub></var> <var>E</var>[HML]</div>
 <p>Loadings are estimated by time-series regression of excess returns on the factor returns; the intercept <var>α<sub>i</sub></var> is the pricing error. The model is an APT with three named factors. Later extensions add momentum (Carhart, 1997) and profitability and investment (Fama and French, 2015).</p>`,
 insight:`<p>The top chart stacks each factor's contribution to expected return like a ledger. The bottom chart shows the loading plane with the market exposure fixed: expected return is linear in (<var>s</var>, <var>h</var>), so the iso-return lines are parallel, with slope −<var>E</var>[SMB]/<var>E</var>[HML]. Moving the asset toward the small-value corner raises its expected return without any change in market beta, which the CAPM alone cannot explain.</p>`,
 refs:[{a:'Fama, E. F. & French, K. R.',y:1993,t:'Common Risk Factors in the Returns on Stocks and Bonds',j:'Journal of Financial Economics 33(1), 3–56'},{a:'Fama, E. F. & French, K. R.',y:1992,t:'The Cross-Section of Expected Stock Returns',j:'Journal of Finance 47(2), 427–465'},{a:'Carhart, M. M.',y:1997,t:'On Persistence in Mutual Fund Performance',j:'Journal of Finance 52(1), 57–82'}],
 draw({p,plot,k}){ const rf=0.02; const parts=[['r_f',rf,k.faint],['b·MKT',p.b*p.pm,k.s[0]],['s·SMB',p.s*p.ps,k.s[2]],['h·HML',p.h*p.ph,k.s[1]]]; const total=parts.reduce((a,x)=>a+x[1],0);
  const P=plot('main'); const lo=Math.min(0,...parts.map(x=>x[1]))-0.02, hi=Math.max(total,rf+Math.max(0,p.b*p.pm))+0.04; P.begin({x:[0.4,5.6],y:[lo,hi],yfmt:v=>M.pct(v,0),xfmt:v=>['','r_f','MKT','SMB','HML','E[r]'][v]||''}).axes({xticks:[1,2,3,4,5]});
  let run=0; parts.forEach((x,i)=>{ const y0=run, y1=run+x[1]; const c=P.ctx; c.save(); c.fillStyle=x[2]; const a=P.px(i+1-0.32),b=P.px(i+1+0.32); c.beginPath(); c.roundRect(a,Math.min(P.py(y0),P.py(y1)),b-a,Math.abs(P.py(y0)-P.py(y1))+0.5,3); c.fill(); c.restore(); P.text(i+1,Math.max(y0,y1),(x[1]>=0?'+':'')+M.pct(x[1]),{align:'center',baseline:'bottom',dy:-4}); if(i<parts.length-1) P.line([[i+1+0.32,y1],[i+2-0.32,y1]],{color:k.faint,width:1,dash:[2,3]}); run=y1; });
  P.bars([{x:5,y:total,color:k.s[6]}],{w:0.64}); P.text(5,total,M.pct(total),{align:'center',baseline:'bottom',dy:-4});
  const Q=plot('plane'); Q.begin({x:[-1,1.5],y:[-1,1.5],xl:'s (size loading)',yl:'h (value loading)',xfmt:v=>v.toFixed(1),yfmt:v=>v.toFixed(1)}).axes(); Q.hline(0,{color:k.line}); Q.vline(0,{color:k.line});
  const base=rf+p.b*p.pm; for(let e=-0.04;e<=0.2;e+=0.02){ if(Math.abs(p.ph)<1e-6){ if(Math.abs(p.ps)>1e-6){ const s=(e-base)/p.ps; Q.vline(s,{color:k.s[0],dash:[],width:1}); } } else { Q.fn(s=>(e-base-s*p.ps)/p.ph,{from:-1,to:1.5,color:k.s[0],width:1,alpha:0.7}); const sEnd=1.45, hEnd=(e-base-sEnd*p.ps)/p.ph; if(hEnd>-1&&hEnd<1.5) Q.text(sEnd,hEnd,M.pct(e,0),{align:'right',color:k.s[0],bg:true}); } }
  Q.text(1.45,1.45,'small value',{align:'right',color:k.muted}); Q.text(-0.95,-0.95,'big growth',{color:k.muted}); Q.dot(p.s,p.h,{color:k.s[6],r:7,label:'E[r] = '+M.pct(total)}); }
});
})();
