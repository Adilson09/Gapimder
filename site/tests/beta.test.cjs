// Pure-function checks for the Beta Suite engine. Run: node tests/beta.test.cjs
const assert=require('node:assert/strict');
const path=require('node:path');
const Beta=require(path.join(__dirname,'..','portal','beta.js'));
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const close=(a,b,tol,m)=>ok(Math.abs(a-b)<=tol,(m||'')+' expected '+b+' got '+a);
// dates
assert.equal(Beta.parseDate('2024-03-05'),'2024-03-05');assert.equal(Beta.parseDate('20240305'),'2024-03-05');assert.equal(Beta.parseDate('3/5/2024'),'2024-03-05');assert.equal(Beta.parseDate('2024-03'),'2024-03');assert.equal(Beta.parseDate('202403'),'2024-03');assert.equal(Beta.parseDate('abc'),null);n+=6;
assert.equal(Beta.weekKey('2024-01-05'),'2024-W01');assert.equal(Beta.weekKey('2024-01-01'),'2024-W01');assert.equal(Beta.weekKey('2023-12-31'),'2023-W52');n+=3;
// csv
const p=Beta.parseReturns('date;A;B\n2024-01-31;1,5;"2"\n2024-02-29;-2;x\n2024-03-31;0.5;1\n','percent');
assert.deepEqual(p.names,['A','B']);close(p.series.A[0],0.015,1e-12);assert.equal(p.series.B[1],null);n+=3;
const q=Beta.parseReturns('20240102,100\n20240103,101\n20240104,99.99\n','prices');close(q.series.series_1[1],0.01,1e-12);assert.equal(q.series.series_1[0],null);n+=2;
assert.equal(Beta.detectFrequency(['2024-01-02','2024-01-03','2024-01-04','2024-01-05']),'daily');assert.equal(Beta.detectFrequency(['2024-01-05','2024-01-12','2024-01-19']),'weekly');assert.equal(Beta.detectFrequency(['2024-01-31','2024-02-29','2024-03-31']),'monthly');n+=3;
// aggregation compounds
const ag=Beta.aggregate(['2024-01-02','2024-01-03','2024-02-01'],{A:[0.01,0.02,0.05]},'monthly');assert.deepEqual(ag.dates,['2024-01-03','2024-02-01']);close(ag.series.A[0],1.01*1.02-1,1e-12);n+=2;
// OLS recovers known coefficients on synthetic data
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};const gauss=()=>{let u=0,v=0;while(!u)u=rnd();while(!v)v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
const N=2000;const f1=[],f2=[],y=[];for(let i=0;i<N;i++){const a=gauss()*0.01,b=gauss()*0.005;f1.push(a);f2.push(b);y.push(0.0005+1.2*a-0.4*b+gauss()*0.002);}
const fit=Beta.ols(y,[f1,f2],[...Array(N).keys()]);close(fit.coef[1],1.2,0.02,'beta1');close(fit.coef[2],-0.4,0.05,'beta2');close(fit.coef[0],0.0005,0.0003,'alpha');close(fit.ivol,0.002,0.0002,'ivol');ok(fit.r2>0.9,'r2');
// rolling on an aligned structure; SW equals OLS beta when returns are synchronous and small
const T=1500;const F={dates:[],mktrf:[],smb:[],hml:[],umd:[],rf:[]};const r=[];for(let i=0;i<T;i++){const d=new Date(Date.UTC(2015,0,1)+i*864e5).toISOString().slice(0,10);const m=gauss()*1.0;F.dates.push(d);F.mktrf.push(m);F.smb.push(gauss()*0.5);F.hml.push(gauss()*0.5);F.umd.push(gauss()*0.6);F.rf.push(0.01);r.push((0.01+0.9*m+gauss()*0.3)/100);}
const A=Beta.align(F.dates,r,F,'daily');assert.equal(A.dates.length,T);assert.equal(A.unmatched,0);n+=2;
const capm=Beta.rolling(A,{model:'capm',window:252,minWindow:120});ok(capm.length===T-120+1,'capm rows '+capm.length);close(capm[capm.length-1].beta_mktrf,0.9,0.08,'capm beta');
const sw=Beta.rolling(A,{model:'sw',window:252,minWindow:120});ok(sw.length>0,'sw rows');close(sw[sw.length-1].beta_mktrf,0.9,0.1,'sw beta');
const ff4=Beta.rolling(A,{model:'ff4',window:252,minWindow:120});ok('beta_umd' in ff4[0],'ff4 has umd');close(ff4[ff4.length-1].beta_smb,0,0.15,'smb ~0');
// minimum window honoured with gaps
const r2=r.slice();for(let i=0;i<T;i+=2)r2[i]=null;const A2=Beta.align(F.dates,r2,F,'daily');const gap=Beta.rolling(A2,{model:'capm',window:252,minWindow:200});assert.equal(gap.length,0);const gap2=Beta.rolling(A2,{model:'capm',window:252,minWindow:100});ok(gap2.length>0&&gap2[gap2.length-1].n<=126,'n counts valid only');n+=1;
// monthly alignment by month key and weekly by ISO week
const Fm={dates:['2024-01','2024-02','2024-03'],mktrf:[1,2,3],smb:[0,0,0],hml:[0,0,0],umd:[0,0,0],rf:[0.1,0.1,0.1]};const Am=Beta.align(['2024-01-31','2024-02-29','2024-03-28'],[0.01,0.02,0.03],Fm,'monthly');assert.deepEqual(Am.dates,['2024-01','2024-02','2024-03']);close(Am.mktrf[2],0.03,1e-12);n+=2;
const Fw={dates:['2024-01-05','2024-01-12'],mktrf:[1,2],smb:[0,0],hml:[0,0],umd:[0,0],rf:[0,0]};const Aw=Beta.align(['2024-01-03','2024-01-10'],[0.01,0.02],Fw,'weekly');assert.deepEqual(Aw.dates,['2024-01-05','2024-01-12']);n+=1;
const csv=Beta.toCSV([{date:'2024-01',n:3,beta_mktrf:1.23456789}],['date','n','beta_mktrf']);assert.equal(csv.split('\n')[1],'2024-01,3,1.2345679');n+=1;
console.log('beta suite: '+n+' checks passed');
