(() => {
  const peers = new Map();
  let benchmark, context, glossary;
  const ratios = [
    ['Operating EBITDA margin','ebitda','revenue','%'],
    ['Operating margin','operating_income','revenue','%'],
    ['Net margin','net_income','revenue','%'],
    ['Operating EBITDA / closing assets','ebitda','assets','%'],
    ['Period revenue / closing assets','revenue','assets','×'],
    ['Current ratio','current_assets','current_liabilities','×'],
    ['Liabilities / closing assets','liabilities','assets','%'],
    ['Operating cash flow margin','ocf','revenue','%']
  ];
  const el = (tag,text) => { const n=document.createElement(tag); n.textContent=text??''; return n; };
  const byId = id => document.getElementById(id);
  function value(peer,key) { return peer.fields.get(key)?.value; }
  function ratio(peer,[,num,den,unit]) {
    const a=value(peer,num), b=value(peer,den);
    return Number.isFinite(a)&&Number.isFinite(b)&&b>0 ? a/b*(unit==='%'?100:1) : null;
  }
  function grid() {
    const members=[...peers.values()], base=peers.get(benchmark);
    const header=['Measure','Unit',...members.map(p=>p.name)];
    const values=[header], statements=[header], definitions=[['Measure','Definition']];
    const measure=(list,name,unit,fn)=>list.push([name,unit,...members.map(fn)]);
    for(const spec of ratios){
      const [label,n,d,unit]=spec, baseline=ratio(base,spec);
      measure(values,label,unit,p=>ratio(p,spec));
      measure(values,label+' difference vs '+base.name,unit==='%'?'pp':'×',p=>{
        const current=ratio(p,spec);return current==null||baseline==null?null:current-baseline;
      });
      definitions.push([label,base.fields.get(n).label+' divided by '+base.fields.get(d).label+'. Requires a positive denominator and both reported inputs. Percentage values are multiplied by 100.']);
    }
    for(const [key,field] of base.fields){
      const unit=key==='share_price'?'Source quote units/share':['basic_eps','diluted_eps','dividend_per_share'].includes(key)?'Reporting currency/share':'Reporting currency millions';
      measure(statements,field.label,unit,p=>value(p,key)??null);
      definitions.push([field.label,glossary[key]||field.note||'See source statement.']);
    }
    const q=new URLSearchParams(context);
    const evidence=[['Company','GVKEY','Country','SIC','SIC description','Currency','Fiscal year','Period','Period end','Source','Snapshot'],...members.map(p=>[p.name,p.row.gvkey,p.row.country,p.row.sic,p.row.sic_description,p.row.currency,q.get('year'),q.get('period'),p.row.datadate_max,p.row.source,q.get('snapshot')])];
    definitions.push(['Peer difference','Signed difference from the selected benchmark. Percentage ratios use percentage points (pp). Multiples use turns (×). Missing inputs stay blank. Fiscal endpoints may differ.']);
    const vertical=[header],horizontal=[header];
    const stocks=new Set(['assets','current_assets','cash','short_term_investments','receivables','inventory','liabilities','current_liabilities','short_term_debt','long_term_debt','equity','common_equity','retained_earnings']);
    for(const [key,field] of base.fields){
      if(!['basic_eps','diluted_eps','dividend_per_share','share_price'].includes(key)){
        const den=stocks.has(key)?'assets':'revenue';
        measure(vertical,field.label+' / '+den,'%',p=>ratio(p,['',key,den,'%']));
      }
      measure(horizontal,field.label+' change vs same period prior FY',statements.find(r=>r[0]===field.label)?.[1],p=>{const x=value(p,key),y=p.prior?.statement?.[key]?.value;return Number.isFinite(x)&&Number.isFinite(y)?x-y:null;});
      measure(horizontal,field.label+' change vs same period prior FY','%',p=>{const x=value(p,key),y=p.prior?.statement?.[key]?.value;return Number.isFinite(x)&&Number.isFinite(y)&&y>0?100*(x-y)/y:null;});
    }
    for(const spec of ratios)measure(horizontal,spec[0]+' change vs prior FY',spec[3]==='%'?'pp':'×',p=>{if(!p.prior)return null;const prev={fields:new Map(Object.entries(p.prior.statement))};const x=ratio(p,spec),y=ratio(prev,spec);return x!=null&&y!=null?x-y:null;});
    return {Ratios:values,Statements:statements,Horizontal:horizontal,Vertical:vertical,Evidence:evidence,Definitions:definitions};
  }
  const format=v=>v==null?'—':typeof v==='number'?v.toLocaleString(undefined,{maximumFractionDigits:3}):v;
  function table(rows){const t=el('table');for(const [i,row] of rows.entries()){const tr=el('tr');for(const v of row)tr.append(el(i?'td':'th',format(v)));t.append(tr);}return t;}
  const scripts=new Map();
  function load(name){if(!scripts.has(name))scripts.set(name,new Promise((resolve,reject)=>{const s=el('script');s.src='/static/'+name;s.onload=resolve;s.onerror=()=>{scripts.delete(name);reject(Error('Export component could not load.'));};document.head.append(s);}));return scripts.get(name);}
  async function download(kind){
    try{window.track&&window.track('export',{kind,peers:peers.size});}catch(_){}
    const data=grid();
    if(kind==='Excel'){
      await load('exceljs.min.js');const book=new ExcelJS.Workbook();
      for(const [name,rows] of Object.entries(data)){const sheet=book.addWorksheet(name);sheet.addRows(rows);sheet.views=[{state:'frozen',ySplit:1,xSplit:1}];sheet.autoFilter={from:'A1',to:{row:1,column:rows[0].length}};sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF173942'}};sheet.columns.forEach((c,i)=>c.width=i===0?48:name==='Definitions'?95:28);}
      const url=URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));const a=el('a');a.href=url;a.download='GAAPMinder-peer-report.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }else{
      await load('jspdf.umd.min.js');await load('jspdf.plugin.autotable.min.js');
      const pdf=new jspdf.jsPDF({orientation:'landscape'});let first=true;
      for(const [name,rows] of Object.entries(data)){if(!first)pdf.addPage();first=false;pdf.text('GAAPMinder | '+name,14,14);pdf.autoTable({startY:20,head:[rows[0]],body:rows.slice(1).map(r=>r.map(format)),styles:{fontSize:8},horizontalPageBreak:true,horizontalPageBreakRepeat:0});}pdf.save('GAAPMinder-peer-report.pdf');
    }
  }
  function render(){
    const controls=byId('peerControls'), results=byId('peerResults');controls.replaceChildren();results.replaceChildren();if(!peers.size)return;
    const label=el('label','Benchmark '),select=el('select');
    for(const [id,p] of peers){const opt=el('option',p.name);opt.value=id;select.append(opt);}select.value=benchmark;select.onchange=()=>{benchmark=select.value;render();};label.append(select);controls.append(label);
    for(const [id,p] of peers){const b=el('button','Remove '+p.name);b.onclick=()=>{peers.delete(id);if(id===benchmark)benchmark=peers.keys().next().value;render();};controls.append(b);}
    for(const kind of ['Excel','PDF']){const b=el('button','Download '+kind);b.onclick=()=>download(kind).catch(e=>byId('peerStatus').textContent=e.message);controls.append(b);}
    const data=grid();for(const name of ['Ratios','Evidence','Statements','Horizontal','Vertical','Definitions']){const panel=el('details');panel.open=name==='Ratios';panel.append(el('summary',name),table(data[name]));results.append(panel);}
  }
  window.GaapPeers={clear(){peers.clear();benchmark=null;if(byId('peerControls')){render();byId('peerStatus').textContent='';}},add(row,q,fields,defs){if(context!==q)this.clear();context=q;glossary=defs;const id=String(row.id);peers.set(id,{row,name:row.label||row.name||id,fields:new Map(fields.map(f=>[f.key,f]))});benchmark??=id;render();
    const query=new URLSearchParams(q),peer=peers.get(id);query.set('year',Number(query.get('year'))-1);query.set('level','company');query.set('gvkey',row.gvkey);query.set('detail','full');query.set('country',row.country);query.delete('sic');
    byId('peerStatus').textContent='Loading prior-year comparison…';
    fetch('/api/lab?'+query).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(peers.get(id)!==peer)return;peer.prior=data.bubbles.find(b=>b.gvkey===row.gvkey);render();byId('peerStatus').textContent=peer.prior?'Prior-year comparison loaded.':'Prior-year observation unavailable.'}).catch(()=>{if(peers.get(id)===peer)byId('peerStatus').textContent='Prior-year request failed; remove and add this peer to retry.'});byId('peerPanel').scrollIntoView({block:'start'});}};
})();
