/* Pillar definitions and Pillar I: portfolio choice */
(function(){
'use strict';
const A=window.Atlas, M=A.math;
A.pillar('port','Portfolio choice','How one investor should hold risk: mean-variance, growth-optimal betting, separation, and the utility foundations.');
A.pillar('eq','Equilibrium asset pricing','What returns must be when everyone optimises: CAPM, arbitrage pricing, the stochastic discount factor, and empirical factors.');
A.pillar('eff','Market efficiency and valuation','Prices as forecasts: the random walk, capital structure irrelevance, and dividend-based value.');
A.pillar('der','No-arbitrage, derivatives and term structure','Prices by replication: duration, Black-Scholes-Merton, binomial trees, hedging error, the smile, and interest-rate dynamics.');
A.pillar('beh','Information and behaviour','Why prices deviate: costly information in equilibrium and the psychology of gains and losses.');
A.pillar('mic','Microstructure and execution','How trades move prices: informed trading, adverse-selection spreads, optimal execution, and market making.');
A.pillar('algo','Quantitative and algorithmic trading','The working methods of systematic trading: Bayesian allocation, tail risk, mean-reversion arbitrage, and the limits of backtests.');

/* linear algebra */
M.inv=function(A){ const n=A.length; const Mx=A.map((r,i)=>r.concat(Array.from({length:n},(_,j)=>i===j?1:0)));
  for(let c=0;c<n;c++){ let p=c; for(let r=c+1;r<n;r++) if(Math.abs(Mx[r][c])>Math.abs(Mx[p][c])) p=r; [Mx[c],Mx[p]]=[Mx[p],Mx[c]]; const d=Mx[c][c]; if(Math.abs(d)<1e-14) return null; for(let j=0;j<2*n;j++) Mx[c][j]/=d;
    for(let r=0;r<n;r++) if(r!==c){ const f=Mx[r][c]; for(let j=0;j<2*n;j++) Mx[r][j]-=f*Mx[c][j]; } } return Mx.map(r=>r.slice(n)); };
M.mv=(A,v)=>A.map(r=>r.reduce((s,x,j)=>s+x*v[j],0));
M.dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
M.mm=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0)));
M.T=(A)=>A[0].map((_,j)=>A.map(r=>r[j]));
M.cov=(sig,rho)=>sig.map((si,i)=>sig.map((sj,j)=>si*sj*(i===j?1:rho[i][j])));

const MU=[0.05,0.09,0.13], SIG=[0.10,0.18,0.28];
function frontier(mu,Sig){ const Si=M.inv(Sig); const one=mu.map(()=>1); const a=M.dot(one,M.mv(Si,one)), b=M.dot(one,M.mv(Si,mu)), c=M.dot(mu,M.mv(Si,mu)); const d=a*c-b*b;
  return { a,b,c,d,Si, sigma:(m)=>Math.sqrt(Math.max(0,(a*m*m-2*b*m+c)/d)), mvp:{mu:b/a,sigma:Math.sqrt(1/a)},
    w:(m)=>{ const g=M.mv(Si,one.map((o,i)=>o*(c-b*m)+mu[i]*(a*m-b))); return g.map(x=>x/d); },
    tangency:(rf)=>{ const ex=mu.map(x=>x-rf); const z=M.mv(Si,ex); const s=z.reduce((p,q)=>p+q,0); const w=z.map(x=>x/s); const m=M.dot(w,mu); const v=M.dot(w,M.mv(Sig,w)); return {w,mu:m,sigma:Math.sqrt(v)}; } }; }
function rhoMat(p){ return [[1,p.r12,p.r13],[p.r12,1,p.r23],[p.r13,p.r23,1]]; }
function randomPortfolios(n,seed,shorts){ const rnd=M.rng(seed); const out=[]; for(let i=0;i<n;i++){ let w; if(shorts){ w=[rnd()*2.4-0.7,rnd()*2.4-0.7]; w.push(1-w[0]-w[1]); } else { const a=rnd(),b=rnd(); const x=Math.min(a,b),y=Math.max(a,b); w=[x,y-x,1-y]; } out.push(w);} return out; }

/* 1. Markowitz */
A.register({ id:'markowitz', pillar:'port', year:1952, title:'Mean-variance portfolio selection', who:'Harry Markowitz', sub:'The efficient frontier',
 params:[{k:'r12',label:'Correlation ρ₁₂',min:-0.95,max:0.95,step:0.05,v:0.2},{k:'r13',label:'Correlation ρ₁₃',min:-0.95,max:0.95,step:0.05,v:0.1},{k:'r23',label:'Correlation ρ₂₃',min:-0.95,max:0.95,step:0.05,v:0.5},{k:'shorts',label:'Allow short sales in the cloud',type:'check',v:false}],
 reseed:true,
 plots:[{id:'main',h:380,title:'Feasible set and efficient frontier',sub:'three risky assets',legend:[{c:'s1',t:'Analytic frontier (unconstrained)'},{c:'s2',t:'Random portfolios',dot:true},{c:'s7',t:'Minimum-variance portfolio',dot:true}]}],
 statement:`<p>An investor who cares only about the mean and variance of portfolio return chooses weights <var>w</var> (summing to one) to minimise variance for each target mean. With expected returns <var>μ</var> and covariance matrix <var>Σ</var>:</p>
 <div class="eq">min<sub><var>w</var></sub> <var>w</var>′<var>Σw</var> <span class="op">subject to</span> <var>w</var>′<var>μ</var> = <var>m</var>, <var>w</var>′<b>1</b> = 1</div>
 <p>The solution traces a hyperbola in (<var>σ</var>, <var>m</var>) space. Writing <var>a</var> = <b>1</b>′<var>Σ</var><sup>−1</sup><b>1</b>, <var>b</var> = <b>1</b>′<var>Σ</var><sup>−1</sup><var>μ</var>, <var>c</var> = <var>μ</var>′<var>Σ</var><sup>−1</sup><var>μ</var>, <var>d</var> = <var>ac</var> − <var>b</var>²:</p>
 <div class="eq"><var>σ</var>²(<var>m</var>) = <span class="frac"><span><var>a m</var>² − 2<var>b m</var> + <var>c</var></span><span><var>d</var></span></span></div>
 <p>The minimum-variance portfolio sits at <var>m</var> = <var>b</var>/<var>a</var> with <var>σ</var>² = 1/<var>a</var>. Every frontier portfolio is a combination of two frontier portfolios (two-fund theorem).</p>`,
 insight:`<p>Diversification is the geometry of the covariance matrix. Lower the correlations and the frontier bends left: the same expected return becomes available at lower risk. The cloud of random portfolios never crosses the analytic curve, which is the boundary of the feasible set.</p><p>Hover the frontier to read the weights that produce each point. Only the upper arm is efficient: for every point on the lower arm there is a portfolio with the same risk and a higher mean directly above it.</p>`,
 refs:[{a:'Markowitz, H.',y:1952,t:'Portfolio Selection',j:'Journal of Finance 7(1), 77–91'},{a:'Merton, R. C.',y:1972,t:'An Analytic Derivation of the Efficient Portfolio Frontier',j:'Journal of Financial and Quantitative Analysis 7(4), 1851–1872'}],
 draw({p,plot,seed,k}){ const P=plot(); const Sig=M.cov(SIG,rhoMat(p)); const F=frontier(MU,Sig); if(!F.Si) return;
  P.begin({x:[0,0.4],y:[0,0.2],xl:'σ (standard deviation of return)',yl:'E[r]',xfmt:v=>M.pct(v,0),yfmt:v=>M.pct(v,0)}).axes();
  randomPortfolios(900,seed,p.shorts).forEach(w=>{ const m=M.dot(w,MU), s=Math.sqrt(Math.max(0,M.dot(w,M.mv(Sig,w)))); P.dot(s,m,{color:k.s[1],r:2.2,alpha:0.5,ring:false}); });
  const ms=M.range(-0.05,0.3,180); P.line(ms.filter(m=>m>=F.mvp.mu).map(m=>[F.sigma(m),m]),{color:k.s[0],width:2.5}); P.line(ms.filter(m=>m<=F.mvp.mu).map(m=>[F.sigma(m),m]),{color:k.s[0],width:1.5,dash:[5,4]});
  MU.forEach((m,i)=>P.dot(SIG[i],m,{color:k.fg,r:4,label:'Asset '+(i+1)}));
  P.dot(F.mvp.sigma,F.mvp.mu,{color:k.s[6],r:6,label:'MVP  σ='+M.pct(F.mvp.sigma)+', m='+M.pct(F.mvp.mu),align:'left',dx:10});
  if(P.mouse){ const m=P.mouse.y; const w=F.w(m); const s=F.sigma(m); P.dot(s,m,{color:k.s[0],r:5}); P.tooltip(['m = '+M.pct(m)+'   σ = '+M.pct(s),'w₁ '+M.fmt(w[0]),'w₂ '+M.fmt(w[1]),'w₃ '+M.fmt(w[2])]); } }
});

/* 2. Kelly */
A.register({ id:'kelly', pillar:'port', year:1956, title:'Growth-optimal betting (Kelly criterion)', who:'John L. Kelly Jr.', sub:'Maximising the expected log of wealth',
 params:[{k:'p',label:'Win probability p',min:0.3,max:0.9,step:0.01,v:0.55},{k:'b',label:'Net odds b (win b per 1 staked)',min:0.5,max:3,step:0.1,v:1,d:1},{k:'n',label:'Number of bets',min:50,max:600,step:10,v:300,d:0}],
 animate:true, reseed:true,
 plots:[{id:'main',h:280,title:'Expected log growth per bet, g(f)',legend:[{c:'s1',t:'g(f)'},{c:'s7',t:'Kelly fraction f*',dot:true},{c:'crit',t:'Ruin region g < 0'}]},{id:'paths',h:300,title:'Simulated wealth, same coin tosses',sub:'log scale',legend:[{c:'s1',t:'f* (Kelly)'},{c:'s3',t:'½ f*'},{c:'s2',t:'2 f* (over-betting)'}]}],
 statement:`<p>A bettor who stakes a fraction <var>f</var> of wealth on a repeated favourable bet (win probability <var>p</var>, net odds <var>b</var>) sees wealth compound as a product of random factors. The quantity that governs long-run wealth is the expected logarithm:</p>
 <div class="eq"><var>g</var>(<var>f</var>) = <var>p</var> ln(1 + <var>b f</var>) + (1 − <var>p</var>) ln(1 − <var>f</var>)</div>
 <p>Maximising gives the Kelly fraction</p>
 <div class="eq"><var>f</var>* = <span class="frac"><span><var>p</var>(<var>b</var> + 1) − 1</span><span><var>b</var></span></span> = <var>p</var> − <span class="frac"><span>1 − <var>p</var></span><span><var>b</var></span></span></div>
 <p>By the law of large numbers, (1/<var>n</var>) ln <var>W<sub>n</sub></var> → <var>g</var>(<var>f</var>): the Kelly bettor's wealth eventually exceeds that of any other fixed-fraction strategy with probability one. Betting more than 2<var>f</var>* makes <var>g</var> negative and ruin certain.</p>`,
 insight:`<p>The growth curve is concave with a single peak. Its asymmetry is the practical lesson: betting half of Kelly gives up only a quarter of the growth rate while cutting variance roughly in half, whereas betting twice Kelly gives zero growth. Watch the three wealth paths, which share the same coin tosses: the over-bettor is the most volatile and ends lowest.</p><p>For continuous returns the same logic yields <var>f</var>* ≈ <var>μ</var>/<var>σ</var>², the bridge to mean-variance and to leverage choice in systematic trading.</p>`,
 refs:[{a:'Kelly, J. L.',y:1956,t:'A New Interpretation of Information Rate',j:'Bell System Technical Journal 35(4), 917–926'},{a:'Thorp, E. O.',y:1971,t:'Portfolio Choice and the Kelly Criterion',j:'Proceedings of the Business and Economics Section of the American Statistical Association'},{a:'Breiman, L.',y:1961,t:'Optimal Gambling Systems for Favorable Games',j:'Fourth Berkeley Symposium on Mathematical Statistics and Probability'}],
 draw({p,plot,t,seed,k}){ const g=f=>p.p*Math.log(1+p.b*f)+(1-p.p)*Math.log(1-f); const fs=(p.p*(p.b+1)-1)/p.b;
  const P=plot('main'); P.begin({x:[0,1],y:[-0.3,0.12],xl:'fraction of wealth staked, f',yl:'g(f) per bet',yfmt:v=>v.toFixed(2)}).axes();
  P.hline(0,{color:k.faint}); const zero=M.range(0,0.995,300).find(f=>f>Math.max(fs,0)&&g(f)<0); if(zero!=null) P.area([[zero,0],[0.995,0]].map(a=>a),{color:k.crit,base:-0.3,alpha:0.08});
  P.fn(g,{to:0.995,color:k.s[0],width:2.5}); if(fs>0){ P.vline(fs,{color:k.s[6]}); P.dot(fs,g(fs),{color:k.s[6],r:6,label:'f* = '+M.fmt(fs)+',  g = '+M.fmt(g(fs),3)}); P.dot(fs/2,g(fs/2),{color:k.s[2],r:5}); if(2*fs<1) P.dot(2*fs,g(2*fs),{color:k.s[1],r:5,label:'2f*',dy:14,baseline:'top'}); }
  else P.text(0.5,0.05,'Unfavourable bet: f* ≤ 0, do not play',{align:'center',color:k.crit});
  if(P.mouse){ const f=M.clamp(P.mouse.x,0,0.99); P.dot(f,g(f),{color:k.fg,r:4}); P.tooltip(['f = '+M.fmt(f),'g = '+M.fmt(g(f),4)]); }
  const Q=plot('paths'); const n=Math.round(p.n); const rnd=M.rng(seed); const wins=Array.from({length:n},()=>rnd()<p.p); const fr=[fs,fs/2,2*fs].map(f=>M.clamp(f,0,0.99)); const cols=[k.s[0],k.s[2],k.s[1]];
  const shown=Math.min(n, Math.floor(t*60)+1); const paths=fr.map(f=>{ let w=1; const out=[[0,0]]; for(let i=0;i<shown;i++){ w*= wins[i]? 1+p.b*f : 1-f; out.push([i+1,Math.log10(Math.max(w,1e-9))]); } return out; });
  const ymin=Math.min(-1,...paths.map(pp=>pp[pp.length-1][1]))-0.5, ymax=Math.max(1,...paths.map(pp=>Math.max(...pp.map(q=>q[1]))))+0.5;
  Q.begin({x:[0,n],y:[ymin,ymax],xl:'bet number',yl:'wealth (log₁₀)',yfmt:v=>v.toFixed(0),xfmt:v=>v.toFixed(0)}).axes(); Q.hline(0,{color:k.faint});
  paths.forEach((pp,i)=>{ Q.line(pp,{color:cols[i],width:i===0?2.5:1.8}); const last=pp[pp.length-1]; Q.dot(last[0],last[1],{color:cols[i],r:4}); });
  Q.text(n*0.02,ymax-0.3,'Expected slope of Kelly path: '+M.fmt(g(fr[0])/Math.LN10,4)+' per bet',{color:k.muted}); }
});

/* 3. Tobin separation */
A.register({ id:'tobin', pillar:'port', year:1958, title:'Separation theorem and the capital allocation line', who:'James Tobin', sub:'A risk-free asset turns the frontier into a line',
 params:[{k:'rf',label:'Risk-free rate r_f',min:0,max:0.06,step:0.0025,v:0.02,fmt:v=>M.pct(v)},{k:'rho',label:'Common correlation ρ',min:-0.3,max:0.9,step:0.05,v:0.3},{k:'gamma',label:'Investor risk aversion γ',min:1,max:12,step:0.5,v:4,d:1}],
 plots:[{id:'main',h:380,title:'Capital allocation line and tangency portfolio',legend:[{c:'s1',t:'Risky frontier'},{c:'s2',t:'Capital allocation line'},{c:'s7',t:'Tangency portfolio T',dot:true},{c:'s3',t:'Investor optimum and indifference curve',dot:true}]},{id:'w',h:200,title:'Tangency portfolio weights'}],
 statement:`<p>Add a riskless asset paying <var>r<sub>f</sub></var>. Mixing it with any risky portfolio gives a straight line in (<var>σ</var>, <var>m</var>) space. The best line is tangent to the risky frontier at the portfolio with maximal Sharpe ratio:</p>
 <div class="eq"><var>w<sub>T</sub></var> ∝ <var>Σ</var><sup>−1</sup>(<var>μ</var> − <var>r<sub>f</sub></var><b>1</b>), <span class="op"></span> slope = <span class="frac"><span><var>m<sub>T</sub></var> − <var>r<sub>f</sub></var></span><span><var>σ<sub>T</sub></var></span></span></div>
 <p>Every mean-variance investor holds the same risky portfolio <var>T</var> and differs only in how much of it to hold. With utility <var>U</var> = <var>m</var> − ½<var>γσ</var>², the fraction placed in <var>T</var> is</p>
 <div class="eq"><var>y</var>* = <span class="frac"><span><var>m<sub>T</sub></var> − <var>r<sub>f</sub></var></span><span><var>γ σ<sub>T</sub></var>²</span></span></div>
 <p>Portfolio choice separates into two problems: find the tangency portfolio (needs no preferences) and choose the point on the line (needs only risk aversion).</p>`,
 insight:`<p>The riskless asset is a point on the vertical axis; from it the investor can see the whole frontier and picks the steepest line of sight. Raise <var>r<sub>f</sub></var> and the tangency point slides up the frontier toward the riskier assets. A low-risk-aversion investor goes past <var>T</var> along the same line by borrowing. This line, with the market as <var>T</var>, becomes the capital market line of the CAPM.</p>`,
 refs:[{a:'Tobin, J.',y:1958,t:'Liquidity Preference as Behavior Towards Risk',j:'Review of Economic Studies 25(2), 65–86'}],
 draw({p,plot,k}){ const rho=[[1,p.rho,p.rho],[p.rho,1,p.rho],[p.rho,p.rho,1]]; const Sig=M.cov(SIG,rho); const F=frontier(MU,Sig); if(!F.Si) return; const T=F.tangency(p.rf);
  const P=plot('main'); P.begin({x:[0,0.4],y:[0,0.2],xl:'σ',yl:'E[r]',xfmt:v=>M.pct(v,0),yfmt:v=>M.pct(v,0)}).axes();
  const ms=M.range(-0.05,0.3,180); P.line(ms.map(m=>[F.sigma(m),m]),{color:k.s[0],width:2});
  const sl=(T.mu-p.rf)/T.sigma; P.line([[0,p.rf],[0.4,p.rf+sl*0.4]],{color:k.s[1],width:2});
  MU.forEach((m,i)=>P.dot(SIG[i],m,{color:k.fg,r:3.5,label:'A'+(i+1)}));
  P.dot(0,p.rf,{color:k.s[1],r:5,label:'r_f',dx:8,dy:4}); P.dot(T.sigma,T.mu,{color:k.s[6],r:6,label:'T  Sharpe '+M.fmt(sl),dy:-8});
  const y=(T.mu-p.rf)/(p.gamma*T.sigma*T.sigma); const sx=y*T.sigma, mx=p.rf+y*(T.mu-p.rf); const U=mx-0.5*p.gamma*sx*sx; P.fn(s=>U+0.5*p.gamma*s*s,{color:k.s[2],width:1.5,dash:[5,4]});
  P.dot(sx,mx,{color:k.s[2],r:6,label:'Investor: y* = '+M.fmt(y)+(y>1?' (borrows)':' in T'),dy:14,baseline:'top'});
  if(P.mouse){ const s=Math.max(0,P.mouse.x); P.tooltip(['CAL at σ = '+M.pct(s)+':  E[r] = '+M.pct(p.rf+sl*s),'fraction in T: '+M.fmt(s/T.sigma)]); }
  const Q=plot('w'); const lo=Math.min(-0.2,...T.w)-0.1, hi=Math.max(1,...T.w)+0.1; Q.begin({x:[0.3,3.7],y:[lo,hi],xfmt:v=>'A'+v,yfmt:v=>v.toFixed(1),xl:'',yl:'weight'}).axes({xticks:[1,2,3]});
  Q.hline(0,{color:k.faint,dash:[]}); Q.bars(T.w.map((w,i)=>({x:i+1,y:w,color:k.s[6]}))); T.w.forEach((w,i)=>Q.text(i+1,w,M.fmt(w),{align:'center',baseline:w>=0?'bottom':'top',dy:w>=0?-4:4})); }
});

/* 4. Expected utility and risk aversion */
A.register({ id:'eu', pillar:'port', year:1964, title:'Expected utility and the measure of risk aversion', who:'von Neumann & Morgenstern; Kenneth Arrow; John Pratt', sub:'Concavity, certainty equivalents and the Arrow-Pratt coefficient',
 params:[{k:'g',label:'Relative risk aversion γ (CRRA)',min:0,max:8,step:0.25,v:2},{k:'p',label:'Probability of the good outcome',min:0.05,max:0.95,step:0.05,v:0.5},{k:'spread',label:'Gamble spread (± around 100)',min:5,max:80,step:5,v:40,d:0}],
 plots:[{id:'main',h:380,title:'Utility of wealth and a fair gamble',legend:[{c:'s1',t:'u(c), CRRA'},{c:'s2',t:'Chord: expected utility of the gamble'},{c:'s7',t:'Certainty equivalent',dot:true}]}],
 statement:`<p>Preferences over lotteries that satisfy completeness, transitivity, continuity and independence are represented by the expectation of a utility function: lottery <var>L</var> is preferred to <var>L′</var> iff <var>E</var>[<var>u</var>(<var>L</var>)] &gt; <var>E</var>[<var>u</var>(<var>L′</var>)]. Risk aversion is concavity of <var>u</var>. Arrow and Pratt measured it locally by</p>
 <div class="eq"><var>A</var>(<var>c</var>) = −<span class="frac"><span><var>u</var>″(<var>c</var>)</span><span><var>u</var>′(<var>c</var>)</span></span>, <span class="op"></span> <var>R</var>(<var>c</var>) = <var>c A</var>(<var>c</var>)</div>
 <p>The constant-relative-risk-aversion family is <var>u</var>(<var>c</var>) = <var>c</var><sup>1−<var>γ</var></sup>/(1 − <var>γ</var>), with <var>u</var> = ln <var>c</var> at <var>γ</var> = 1. For a small gamble with variance <var>σ</var>² the risk premium an investor will pay to avoid it is approximately</p>
 <div class="eq"><var>π</var> ≈ ½ <var>A</var>(<var>c</var>) <var>σ</var>²</div>`,
 insight:`<p>The gamble is two points on the curve; its expected utility is the point on the chord between them at the probability <var>p</var>. Project that chord point horizontally back to the curve and you reach the certainty equivalent: the sure amount worth exactly as much as the gamble. The horizontal gap between the gamble's mean and the certainty equivalent is the risk premium. More curvature (higher <var>γ</var>) pushes the chord further below the curve and widens the gap. At <var>γ</var> = 0 the curve is straight and the premium vanishes.</p>`,
 refs:[{a:'von Neumann, J. & Morgenstern, O.',y:1944,t:'Theory of Games and Economic Behavior',j:'Princeton University Press'},{a:'Pratt, J. W.',y:1964,t:'Risk Aversion in the Small and in the Large',j:'Econometrica 32(1–2), 122–136'},{a:'Arrow, K. J.',y:1965,t:'Aspects of the Theory of Risk-Bearing',j:'Yrjö Jahnsson Lectures, Helsinki'}],
 draw({p,plot,k}){ const g=p.g; const u=c=>Math.abs(g-1)<1e-9?Math.log(c):(Math.pow(c,1-g)-1)/(1-g); const ui=v=>Math.abs(g-1)<1e-9?Math.exp(v):Math.pow(1+(1-g)*v,1/(1-g));
  const lo=100-p.spread, hi=100+p.spread; const eu=p.p*u(hi)+(1-p.p)*u(lo); const mean=p.p*hi+(1-p.p)*lo; const ce=ui(eu);
  const xs=[20,180]; const ys=[u(20),u(180)]; const pad=(ys[1]-ys[0])*0.08;
  const P=plot(); P.begin({x:xs,y:[ys[0]-pad,ys[1]+pad],xl:'wealth c',yl:'u(c)',yfmt:v=>v.toFixed(g>3?4:2)}).axes();
  P.fn(u,{from:20,to:180,color:k.s[0],width:2.5}); P.line([[lo,u(lo)],[hi,u(hi)]],{color:k.s[1],width:1.8});
  P.dot(lo,u(lo),{color:k.fg,r:4,label:'c₁ = '+lo,dy:14,baseline:'top'}); P.dot(hi,u(hi),{color:k.fg,r:4,label:'c₂ = '+hi});
  P.line([[mean,P.y0],[mean,eu]],{color:k.faint,width:1,dash:[3,3]}); P.line([[ce,P.y0],[ce,eu]],{color:k.s[6],width:1,dash:[3,3]}); P.line([[P.x0,eu],[mean,eu]],{color:k.faint,width:1,dash:[3,3]});
  P.dot(mean,eu,{color:k.s[1],r:5,label:'E[u] at mean '+M.fmt(mean,0),dy:14,baseline:'top'}); P.dot(ce,eu,{color:k.s[6],r:6,label:'CE = '+M.fmt(ce,1),dy:-8,align:'right',dx:-8});
  if(g>0.01) P.arrow(ce,eu+pad*0.6,mean,eu+pad*0.6,{color:k.muted,width:1.2}); P.text((ce+mean)/2,eu+pad*0.6,'risk premium '+M.fmt(mean-ce,1),{align:'center',baseline:'bottom',dy:-6,color:k.muted});
  const sig2=p.p*(1-p.p)*(hi-lo)**2; P.text(xs[0]+4,ys[1]+pad*0.2,'Arrow-Pratt approx: ½·(γ/c)·σ² = '+M.fmt(0.5*g/mean*sig2,1)+'   exact premium '+M.fmt(mean-ce,1),{color:k.muted,baseline:'top',dy:0,px:P.m.l+6,py:P.m.t+22}); }
});
})();
