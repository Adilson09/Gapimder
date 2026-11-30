(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const state = {meta:null,metadataStatus:'pending',snapshotConflict:false,level:'national',country:'ALL',basis:'incorporation',currency:'USD',year:2025,period:'FY',scope:'all',sic:'',page:1,pageSize:100,lab:null,directory:null,selected:null,labSerial:0,directorySerial:0,reportEpoch:0,selectionSerial:0,tooltipSerial:0,controllers:{},frame:0};
  const reportCache=new Map(),REPORT_CACHE_LIMIT=32;
  const track=(e,p)=>{try{window.track&&window.track(e,p);}catch(_){}};
  let refreshFingerprint = null;
  let lastRefreshPayload = null;
  const palette = ['#245fa3','#087d89','#bd6358','#93678f','#b37a23','#5b8195','#667241','#4457a4','#3d8b78','#8b739c'];
const labels = {revenue:'Revenue',rev:'Revenue',saleq:'Revenue',cogs:'Cost of goods sold',cogsq:'Cost of goods sold',gross_profit:'Gross profit (derived)',gross:'Gross profit (derived)',sga:'Selling, general & administrative',xsgaq:'Selling, general & administrative',rnd:'Research & development (memo)',ebitda:'Operating EBITDA proxy',oibdpq:'Operating EBITDA proxy',depreciation:'Depreciation & amortization',dep:'Depreciation & amortization',dpq:'Depreciation & amortization',operating_income:'Operating income after D&A',opinc:'Operating income after D&A',oiadpq:'Operating income after D&A',interest:'Interest expense',xintq:'Interest expense',nonoperating:'Nonoperating income / expense',special:'Special items',pretax:'Pretax income',tax:'Income tax expense',txtq:'Income tax expense',income_before_extra:'Income before extraordinary items',ibq:'Income before extraordinary items',net_income:'Net income (reported)',net_income_reported:'Net income (reported)',net_income_proxy:'Net-income proxy (NIQ / IBQ fallback)',ni_proxy:'Net-income proxy (NIQ / IBQ fallback)',ni:'Net-income proxy',niq:'Net income (reported)',assets:'Total assets',atq:'Total assets',liabilities:'Total liabilities',ltq:'Total liabilities',equity:'Total shareholders’ equity',total_equity:'Total shareholders’ equity',common_equity:'Common equity',cash:'Cash & cash equivalents',cheq:'Cash & cash equivalents',ocf:'Operating cash flow',oancfy:'Operating cash flow',capex:'Capital expenditure',capxy:'Capital expenditure',retained_earnings:'Retained earnings',eps:'EPS (not additive)',price:'Share price (not additive)'};
  Object.assign(labels,{pretax_income:'Pretax income (reported)',research_development:'Research & development (memo)',nonoperating_income:'Nonoperating income / expense',special_items:'Special items',discontinued_operations:'Discontinued operations',extraordinary_items:'Extraordinary items',noncontrolling_income:'Noncontrolling interest in income (memo)',cash:'Cash & short-term investments',short_term_investments:'Short-term investments (memo; included in cash aggregate where reported)',current_assets:'Current assets',current_liabilities:'Current liabilities',receivables:'Receivables',inventory:'Inventory',short_term_debt:'Short-term debt & current maturities',long_term_debt:'Long-term debt',basic_eps:'Basic EPS, excluding extraordinary items',diluted_eps:'Diluted EPS, excluding extraordinary items',dividend_per_share:'Dividends per share',share_price:'Period-end share price'});
  const statementOrder = ['revenue','cogs','gross_profit','sga','research_development','ebitda','depreciation','operating_income','interest','nonoperating_income','special_items','pretax_income','tax','income_before_extra','discontinued_operations','extraordinary_items','noncontrolling_income','net_income','assets','current_assets','cash','short_term_investments','receivables','inventory','liabilities','current_liabilities','short_term_debt','long_term_debt','equity','common_equity','retained_earnings','ocf','capex','basic_eps','diluted_eps','dividend_per_share','share_price'];
  const perShareFields=new Set(['basic_eps','diluted_eps','dividend_per_share','share_price','eps','price']);
  const definitions={
    revenue:'Sales or operating revenue for the selected accounting period. The source revenue fallback is not a cash-receipts measure.',
    cogs:'Cost of goods sold for the selected period. Expense classification can differ across industries and reporting formats.',
    gross_profit:'Derived revenue less cost of goods sold on the same member cohort; unavailable unless both complete totals are available.',
    sga:'Selling, general and administrative expense. Research and development may already be included; do not subtract memo fields again.',
    research_development:'Research and development expense reported separately where supplied. It may overlap SG&A and is not automatically an additional cost.',
    ebitda:'Operating income before depreciation, used as an operating EBITDA proxy. It is not operating cash flow or necessarily a company-disclosed adjusted EBITDA reconciliation.',
    depreciation:'Depreciation and amortization expense for the accounting period, not a measure of current capital expenditure.',
    operating_income:'Reported operating income after depreciation and amortization, before financing and income taxes.',
    interest:'Reported interest expense. Missing interest expense is not treated as zero.',
    tax:'Reported income tax expense or benefit; a negative amount can represent a tax benefit.',
    net_income:'Reported NIQ for a quarter or NI for an annual statement. Income before extraordinary items is not silently substituted.',
    income_before_extra:'Income before extraordinary items, reported separately from net income; it is not automatically an equivalent measure.',
    pretax_income:'Reported pretax income, rather than an inferred operating-income-minus-interest subtotal.',
    nonoperating_income:'Reported net nonoperating income or expense, separate from operating income.',
    special_items:'Items classified as special by the source. This label does not establish that they cannot recur.',
    discontinued_operations:'Reported income or loss attributable to discontinued operations for the accounting period.',
    extraordinary_items:'Items reported under applicable extraordinary-item accounting classifications, which vary across reporting regimes and time.',
    noncontrolling_income:'Reported noncontrolling-interest income component. It is a memo item, not automatically an additional expense.',
    assets:'Total reported assets at the period-end date. A stock measure, not invested capital, enterprise value or replacement cost.',
    liabilities:'Total reported liabilities at period end, including obligations beyond interest-bearing debt.',
    equity:'Reported total shareholders’ equity (SEQQ or SEQ), not a substitution of common equity.',
    common_equity:'Reported equity attributable to common shareholders, kept separate from total shareholders’ equity.',
    retained_earnings:'Accumulated retained earnings or deficit at period end. It is not a cash balance or proof of productive reinvestment.',
    cash:'Compustat CHEQ or CHE: cash and short-term investments. Do not add the separate short-term-investments memo field again.',
    short_term_investments:'Short-term investments reported separately. This can be a component of the cash-and-short-term-investments aggregate, not an additional amount.',
    current_assets:'Reported current assets at period end; classification follows the applicable source accounting rules.',
    current_liabilities:'Reported current liabilities at period end, not only short-term financial debt.',
    receivables:'Reported receivables balance at period end.',
    inventory:'Reported inventory balance at period end.',
    short_term_debt:'Reported debt in current liabilities, including current maturities of long-term debt where classified in this source field.',
    long_term_debt:'Reported long-term debt balance at period end.',
    ocf:'Operating cash flow: the reported annual amount, or a quarter flow obtained from compatible year-to-date amounts. It is not EBITDA.',
    capex:'Reported capital expenditure: the annual amount, or a compatible quarter flow derived from year-to-date amounts.',
    basic_eps:'Basic earnings per share excluding extraordinary items where supplied. A sum of quarterly EPS is a proxy, not reported annual or split-adjusted annual EPS.',
    diluted_eps:'Diluted earnings per share excluding extraordinary items where supplied. A sum of quarterly EPS is not automatically reported annual EPS.',
    dividend_per_share:'Reported dividends per share for the selected period; not a total cash distribution or the retained-earnings distribution adjustment.',
    share_price:'The source period-end closing share price, in source quote units per share. Quote currency is not separately validated here. It is never summed across periods or companies.'
  };
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const integer = value => finite(value) ? Math.round(value).toLocaleString('en-US') : '—';
  const amount = value => finite(value) ? new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(value) : '—';
  const percent = value => finite(value) ? (value*100).toLocaleString('en-US',{maximumFractionDigits:2})+'%' : '—';
  const ratio = (n,d) => finite(n)&&finite(d)&&d>0 ? n/d : null;
  const compact = value => {
    if (!finite(value)) return '—';
    const magnitude=Math.abs(value);
    if(magnitude>=1e6) return (value/1e6).toLocaleString('en-US',{maximumFractionDigits:1})+'T';
    if(magnitude>=1e3) return (value/1e3).toLocaleString('en-US',{maximumFractionDigits:1})+'B';
    return value.toLocaleString('en-US',{maximumFractionDigits:magnitude<10?1:0})+'M';
  };
  const human = key => labels[key] || String(key).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
  function node(tag,text,className) { const element=document.createElement(tag); if(text!=null) element.textContent=String(text); if(className) element.className=className; return element; }
  function svgNode(tag,attributes,text) { const element=document.createElementNS(SVG_NS,tag); for(const [key,value] of Object.entries(attributes||{}))element.setAttribute(key,String(value)); if(text!=null)element.textContent=String(text); return element; }
  function params(extra={}) { const values={country:state.country,basis:state.basis,currency:state.currency,year:state.year,period:state.period,scope:state.scope,sic:state.sic,...extra,snapshot:state.meta?.snapshot_id}; const query=new URLSearchParams(); for(const [key,value] of Object.entries(values)) if(value!==''&&value!=null)query.set(key,String(value)); return query; }
  async function request(url,channel) {
    state.controllers[channel]?.abort();
    const controller = new AbortController(); state.controllers[channel]=controller;
    let response;
    for(let attempt=0;attempt<6;attempt++){
      response=await fetch(url,{signal:controller.signal,headers:{Accept:'application/json'},cache:'no-store'});
      if(response.status!==429 || attempt===5) break;
      await new Promise(resolve=>setTimeout(resolve,Math.min(8000,500*2**attempt)+Math.random()*400));
    }
    if(!response.ok) { let message='HTTP '+response.status; try{const payload=await response.json(); message=payload.error||payload.detail||message;}catch(_){} const error=new Error(message);error.status=response.status;throw error; }
    return response.json();
  }
  const debounce=(fn,delay=220)=>{let timer;return(...args)=>{clearTimeout(timer);timer=setTimeout(()=>fn(...args),delay);};};
  const hasStatement=row=>row?.statement!=null&&typeof row.statement==='object'&&!Array.isArray(row.statement);
  function reportContext(row) {
    const level=state.level;
    const query=params({detail:'full',level,country:row.country||state.country,currency:row.currency||state.currency,sic:level==='industry'?drillSic(row,level):state.sic,gvkey:level==='company'?String(row.gvkey??String(row.id||'').split(':').at(-1)):null});
    return {row,query,key:query.toString()+'|id='+String(row.id),snapshot:state.meta?.snapshot_id,epoch:state.reportEpoch};
  }
  function reportContextCurrent(context) { return !state.snapshotConflict&&context.epoch===state.reportEpoch&&context.key===reportContext(context.row).key; }
  function cachedReport(context) { const row=reportCache.get(context.key);if(row){reportCache.delete(context.key);reportCache.set(context.key,row);}return row; }
  function rememberReport(context,row) { reportCache.delete(context.key);reportCache.set(context.key,row);while(reportCache.size>REPORT_CACHE_LIMIT)reportCache.delete(reportCache.keys().next().value); }
  async function loadFullObservation(context,channel) {
    if(!reportContextCurrent(context))return null;
    if(hasStatement(context.row))return context.row;
    const cached=cachedReport(context);if(cached)return cached;
    const result=await request('/api/lab?'+context.query,channel);
    if(!reportContextCurrent(context))return null;
    if(context.snapshot&&result.snapshot_id!==context.snapshot){const error=new Error('A newer verified dataset is available. Reload this page before continuing.');error.status=409;throw error;}
    for(const field of ['level','country','currency','year','period','basis','scope','sic'])if(String(result[field]??'')!==String(context.query.get(field)??''))throw new Error('The financial statement reporting context did not match.');
    const row=(result.bubbles||[]).find(item=>String(item.id)===String(context.row.id));
    if(!row||!hasStatement(row)||row.country!==context.row.country||row.currency!==context.row.currency||row.datadate_min!==context.row.datadate_min||row.datadate_max!==context.row.datadate_max)throw new Error('The exact financial statement was not returned.');
    rememberReport(context,row);return row;
  }
  function invalidateReports() { window.GaapPeers?.clear(); state.reportEpoch++;clearSelected();state.controllers.detailTooltip?.abort();state.controllers.detailSelection?.abort(); }
  function option(value,text) { const item=document.createElement('option');item.value=value;item.textContent=text;return item; }
  function countryCatalog(meta,basis) { return basis==='headquarters'?(meta?.headquarters_countries||[]):(meta?.countries||[]); }
  function countryName(code) { return [...(state.meta?.countries||[]),...(state.meta?.headquarters_countries||[])].find(item=>item.code===code)?.name || (code==='ALL'?'All covered countries':code||'Unknown / not supplied'); }
  function evidenceCodes(values) { return [...new Set((Array.isArray(values)?values:[]).filter(value=>typeof value==='string'&&value.trim()).map(value=>value.trim()))].sort(); }
  function reportingCurrencies(row) { const codes=evidenceCodes(row.reporting_currency_codes);return codes.length?codes:evidenceCodes([row.currency]); }
  function reportingCurrencyLabel(row) { return reportingCurrencies(row).join(' · ')||'Currency unavailable'; }
  function sicLabel(code,description) { return String(code)==='UNKNOWN'?'Unclassified · source SIC not supplied':`SIC ${String(code).padStart(4,'0')}${description?' · '+description:''}`; }
  function drillSic(row,level) { return level==='industry'&&(row.sic==null||row.sic==='')?'UNKNOWN':String(row.sic||''); }
  function observationLabel(row) { return state.level==='industry'&&drillSic(row,state.level)==='UNKNOWN'?sicLabel('UNKNOWN'):(row.label||row.name||row.id); }
  function duplicateCoverageNotes(counts) {
    const notes=[];
    if(finite(counts.duplicate_collapsed_observations)&&counts.duplicate_collapsed_observations>0)notes.push(`${integer(counts.duplicate_collapsed_observations)} redundant source observations were collapsed after their financial statements, SIC classifications and period metadata matched. Each issuer is counted once in its country/currency set.`);
    if(finite(counts.duplicate_conflict_excluded)&&counts.duplicate_conflict_excluded>0)notes.push(`${integer(counts.duplicate_conflict_excluded)} issuer identifiers with conflicting source statements, SIC classifications or period metadata were withheld from monetary comparisons. Their country and source identities remain available in the directory.`);
    return notes;
  }
  function identityNotes(row) {
    const notes=[],currencies=reportingCurrencies(row),sources=evidenceCodes(row.identity_sources),incorporation=evidenceCodes(row.incorporation_country_codes),headquarters=evidenceCodes(row.headquarters_country_codes);
    const countries=codes=>codes.map(code=>`${countryName(code)} (${code})`).join(' · ');
    if(currencies.length>1)notes.push('All observed reporting currencies: '+currencies.join(' · ')+'. No single-currency financial statement is inferred from this directory record.');
    if(sources.length)notes.push('Source identities: '+sources.join(' · '));
    if(incorporation.length>1||row.identity_ambiguous&&incorporation.length)notes.push('Source incorporation evidence: '+countries(incorporation));
    if(headquarters.length>1||row.identity_ambiguous&&headquarters.length)notes.push('Source headquarters evidence: '+countries(headquarters));
    const sics=evidenceCodes(row.sic_codes);if(sics.length>1)notes.push('Source SIC codes: '+sics.map(code=>code.padStart(4,'0')).join(' · ')+'. A single classification is not inferred.');
    const resolutions={mixed_reporting_currencies_and_conflicting_duplicates_withheld:'Directory financial values withheld: multiple reporting currencies and conflicting source statements.',mixed_reporting_currencies_withheld:'Directory financial values withheld: multiple reporting currencies are observed.',conflicting_financial_values_withheld:'Directory financial values withheld: source statements conflict.'};
    if(resolutions[row.duplicate_resolution])notes.push(resolutions[row.duplicate_resolution]);
    else if(row.financial_values_ambiguous)notes.push('Directory financial values are withheld because the source observations do not identify one unambiguous statement.');
    const evidence=Array.isArray(row.identity_evidence)?row.identity_evidence:row.identity_evidence?[row.identity_evidence]:[];
    const identical=evidence.filter(item=>item.resolution==='identical_duplicates_collapsed'),conflicting=evidence.filter(item=>item.resolution==='conflicting_duplicates_withheld');
    if(identical.length)notes.push(`${integer(identical.reduce((sum,item)=>sum+Math.max(0,(finite(item.source_observations)?item.source_observations:1)-1),0))} redundant source observations collapsed across ${integer(identical.length)} issuer identities with matching financial statements, SIC classifications and period metadata.`);
    if(conflicting.length)notes.push(`${integer(conflicting.length)} issuer identities with conflicting source statements were withheld from this bubble’s financial totals.`);
    if(evidence.length){const evidenceSources=evidenceCodes(evidence.flatMap(item=>item.sources||[])),inc=evidenceCodes(evidence.flatMap(item=>item.incorporation_country_codes||[])),hq=evidenceCodes(evidence.flatMap(item=>item.headquarters_country_codes||[]));if(evidenceSources.length)notes.push('Duplicate-check sources: '+evidenceSources.join(' · '));if(inc.length>1)notes.push('Duplicate-check incorporation evidence: '+countries(inc));if(hq.length>1)notes.push('Duplicate-check headquarters evidence: '+countries(hq));}
    return notes;
  }
  function appendIdentityEvidence(parent,row) { for(const text of identityNotes(row))parent.append(node('p',text,'report-note')); }
  function syncCountryOptions() {
    const countries=[...countryCatalog(state.meta,state.basis)].sort((a,b)=>(a.name||a.code).localeCompare(b.name||b.code));
    $('country').replaceChildren(option('ALL','All covered countries'),...countries.map(country=>option(country.code,`${country.name||country.code} (${country.code})`)));
    if(state.country!=='ALL'&&!countries.some(country=>country.code===state.country))state.country='ALL';
    $('country').value=state.country;
  }
  function selectCountryCurrency() {
    const currencies=countryCatalog(state.meta,state.basis).find(country=>country.code===state.country)?.currencies;
    if(Array.isArray(currencies)&&currencies.length){const preferred=[...currencies].sort((a,b)=>(b.companies||0)-(a.companies||0))[0];if(preferred?.code&&Array.from($('currency').options).some(option=>option.value===preferred.code)){state.currency=preferred.code;$('currency').value=preferred.code;}}
  }
  function setLevel(level) {
    track('level_change',{from:state.level,to:level});
    state.level=level;
    if(level==='national') { state.country='ALL'; $('country').value='ALL'; }
    document.querySelectorAll('[data-level]').forEach(button=>{const active=button.dataset.level===level;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    clearSelected();refresh();
  }
  function updateSnapshot(meta) {
    const snapshot=meta.snapshot||{};
    const fresh=snapshot.refresh_state==='fresh';
    $('sourceBanner').classList.toggle('fresh',fresh);
    $('sourceTitle').textContent=fresh?'Fresh WRDS source snapshot':'Archived observations · fresh WRDS refresh not yet verified';
    const sources=(snapshot.sources||[]).map(source=>`${source.name||'Source'}: ${source.date_min||'unknown start'}–${source.date_max||'unknown end'}`).join('; ');
    $('sourceDescription').textContent=(snapshot.label?snapshot.label+'. ':'')+sources+(snapshot.listing_verified?'':' Public-listing completeness has not been independently verified.');
    const details=$('sourceDetails');details.replaceChildren(node('h3','Source and refresh record'));
    for(const source of snapshot.sources||[]) details.append(node('p',`${source.name||'Source'} · ${integer(source.rows)} source rows · observed dates ${source.date_min||'—'} to ${source.date_max||'—'}`));
    if(snapshot.built_at)details.append(node('p','Local snapshot built: '+snapshot.built_at));
    for(const note of snapshot.notes||[])details.append(node('p',note));
  }
  function renderRefresh(payload) {
    lastRefreshPayload=payload;
    const progress=payload.progress||{},promotion=payload.promotion||{};
    const archiveNowReady=payload.snapshot_ready===true&&state.metadataStatus==='unavailable';
    const content={state:payload.state,progress:{dataset:progress.dataset,window:progress.window,rows:progress.rows,message:progress.message},promotion:{state:promotion.state,message:promotion.message},snapshot_refresh_state:payload.snapshot_refresh_state,snapshot_ready:payload.snapshot_ready,metadata_status:state.metadataStatus,snapshot_conflict:state.snapshotConflict};
    const fingerprint=JSON.stringify(content);
    if(fingerprint===refreshFingerprint)return; // No repeated live-region updates while unchanged.
    refreshFingerprint=fingerprint;
    const safeText=value=>typeof value==='string'?value.slice(0,600):'';
    const details=[];
    const stopped=['failed','blocked','cancelled','closed'].includes(payload.state),intentionallyStopped=['cancelled','closed'].includes(payload.state);
    let title='WRDS refresh has not started';
    let panelState=payload.state||'not_started';
    if(payload.state==='exporting'){
      title='Downloading fresh WRDS observations';
      if(progress.dataset)details.push(safeText(progress.dataset));
      if(progress.window)details.push(safeText(progress.window));
      if(finite(progress.rows))details.push(integer(progress.rows)+' rows downloaded');
    }else if(payload.state==='complete')title='Download complete · waiting for verified local data build';
    else if(stopped)title='Fresh WRDS update stopped · saved batches retained';
    if(progress.message)details.push(safeText(progress.message));
    if(promotion.state==='waiting_for_resume'){
      title=intentionallyStopped?'Fresh WRDS update stopped · saved batches retained':'Fresh WRDS update needs sign-in';panelState=intentionallyStopped?'stopped':'blocked';
    }else if(promotion.state==='building'){
      title='Building and validating the new local snapshot';panelState='building';
    }else if(promotion.state==='verifying'){
      title='Independently verifying the new local snapshot';panelState='verifying';
    }else if(promotion.state==='verifying_http'){
      title='Checking the local website against the verified fresh data';panelState='verifying';
    }else if(promotion.state==='failed'&&!stopped){
      title='New data build failed · existing dataset retained';panelState='failed';
    }else if(promotion.state==='complete'){
      title='New local snapshot available · reload to load it';panelState='complete';
    }else if(archiveNowReady){
      title='Verified local snapshot is ready · reload to load it';panelState='complete';
    }
    if(state.snapshotConflict){title='A newer verified dataset is available · reload required';panelState='complete';}
    if(promotion.message&&!(intentionallyStopped&&promotion.state==='waiting_for_resume')&&!(stopped&&promotion.state==='failed'))details.push(safeText(promotion.message));
    if(stopped||promotion.state==='waiting_for_resume')details.push(payload.snapshot_ready===true?'Saved download batches are retained. The verified local dataset remains usable.':'Saved download batches are retained. No partial download has replaced a verified dataset.');
    details.push(state.snapshotConflict?'Controls are paused so this page cannot mix its loaded country catalog with a newer dataset. Reload before continuing.':promotion.state==='complete'?'The current chart is not automatically replaced. Reload to request the promoted snapshot.':archiveNowReady?'A verified snapshot became available after this page first loaded. Reload to request it; the WRDS download may still be in progress.':'Partial downloads and unfinished builds are not the active chart dataset.');
    $('refreshTitle').textContent=title;$('refreshDescription').textContent=details.filter(Boolean).join(' · ');
    $('refreshPanel').dataset.state=panelState;$('reloadData').hidden=promotion.state!=='complete'&&!archiveNowReady&&!state.snapshotConflict;
  }
  async function pollRefresh() {
    try { renderRefresh(await request('/api/refresh','refresh')); }
    catch(error) {
      if(error.name==='AbortError'||refreshFingerprint==='unavailable')return;
      if(state.snapshotConflict){renderRefresh(lastRefreshPayload||{});return;}
      refreshFingerprint='unavailable';$('refreshTitle').textContent='Refresh progress unavailable';
      $('refreshDescription').textContent='The source banner above remains the record of the loaded dataset. No partial download is treated as live data.';
      $('refreshPanel').dataset.state='unavailable';$('reloadData').hidden=true;
    }
  }
  function populate(meta) {
    const countries=countryCatalog(meta,state.basis);
    state.country='ALL';syncCountryOptions();
    const currencies=[...(meta.currencies||[])].sort((a,b)=>a.code.localeCompare(b.code));
    $('currency').replaceChildren(...currencies.map(currency=>option(currency.code,currency.code)));
    if(!currencies.some(currency=>currency.code==='USD'))state.currency=currencies[0]?.code||'USD';$('currency').value=state.currency;
    $('sic').replaceChildren(option('','All SIC classifications'),...(meta.sic||[]).map(item=>option(item.code,sicLabel(item.code,item.name||'Description unavailable'))));
    const years=(meta.years||[]).filter(Number.isInteger).sort((a,b)=>a-b);
    if(!years.length)throw new Error('The local snapshot has no valid fiscal-year labels.');
    state.meta.years=years;
    state.year=years.includes(meta.default_year)?meta.default_year:years.at(-1);
    $('year').min=years[0];$('year').max=years.at(-1);$('year').value=state.year;$('yearOutput').textContent=state.year;
    $('filters').disabled=false;
  }
  function clearSelected() {
    state.selectionSerial++;state.controllers.detailSelection?.abort();
    state.selected=null;$('selectedReport').replaceChildren();if($('ratioTitle')){$('ratioTitle').textContent='Financial ratios';$('ratioIntro').textContent='Select an observation to compute every ratio below from its statement.';}$('inspectorTitle').textContent='Select an observation';$('inspectorIntro').textContent='Inspect its statement, member coverage, accounting relationships and reporting dates.';
    document.querySelectorAll('.bubble.selected').forEach(bubble=>bubble.classList.remove('selected'));hideTooltip();
  }
  function errorOverlay(title,message) { $('chartOverlay').replaceChildren(node('b',title),node('p',message));$('chartOverlay').hidden=false; }
  function markSnapshotConflict() {
    state.snapshotConflict=true;state.lab=null;state.directory=null;
    invalidateReports();reportCache.clear();
    state.controllers.lab?.abort();state.controllers.directory?.abort();
    $('filters').disabled=true;
    document.querySelectorAll('[data-level],.directory-controls input,.directory-controls select').forEach(control=>{control.disabled=true;});
    $('previousPage').disabled=true;$('nextPage').disabled=true;
    for(const id of ['coveredCount','currencyCount','eligibleCount','bubbleCount'])$(id).textContent='—';
    clearSelected();
    $('chartState').textContent='A newer verified dataset is available. Reload before continuing.';
    errorOverlay('Reload the verified dataset','The loaded catalog belongs to an older snapshot. Reload this page before continuing.');
    $('directoryStatus').textContent='A newer verified dataset is available. Reload this page before continuing.';
    $('directoryCount').textContent='— covered issuers';$('companyTable').tBodies[0].replaceChildren();
    renderRefresh(lastRefreshPayload||{});
  }
  async function refreshLab() {
    if(!state.meta||state.snapshotConflict)return;
    invalidateReports();state.lab=null;
    const serial=++state.labSerial;
    $('chartState').textContent='Loading the selected accounting cohort…';
    errorOverlay('Loading selected cohort','Existing financial observations are being filtered.');
    try {
      const result=await request('/api/lab?'+params({level:state.level,detail:'summary'}), 'lab');
      if(serial!==state.labSerial||state.snapshotConflict)return;
      state.lab=result;clearSelected();
      const counts=result.counts||{};
      $('coveredCount').textContent=integer(counts.covered_companies);
      $('currencyCount').textContent=integer(counts.selected_currency_companies);
      $('eligibleCount').textContent=integer(counts.eligible_companies);
      $('chartUnit').textContent=state.currency+' millions · '+(state.period==='FY'?'full fiscal year':state.period+' only');
      $('chartKicker').textContent={company:'Companies / observed issuer accounts',industry:'SIC industries / matched company sums',national:'National sets / covered country cohorts'}[state.level];
      $('chartTitle').textContent={company:'Companies in the enterprise plane',industry:'Industries in the enterprise plane',national:'National reporting-currency sets'}[state.level];
      $('chartSubtitle').textContent=`Period EBITDA operating proxy against total reported assets. ${state.country==='ALL'?'All covered countries':countryName(state.country)} · ${state.basis==='headquarters'?'headquarters basis':'incorporation basis'} · FY${state.year} · ${state.period}${state.sic?' · '+sicLabel(state.sic):''}. ${state.level==='company'?'One issuer per bubble.':state.level==='industry'&&state.country==='ALL'?'Each bubble is a country–SIC set; the same SIC may appear in several countries. Both coordinates use matched eligible members.':'Both coordinates use the same eligible company members.'}`;
      const notes=$('coverageNotes');notes.replaceChildren();
      for(const note of result.coverage_notes||[])notes.append(node('li',note));
      for(const note of duplicateCoverageNotes(counts))notes.append(node('li',note));
      if(finite(counts.currency_excluded)&&counts.currency_excluded>0)notes.append(node('li',`${integer(counts.currency_excluded)} covered companies report in other currencies. They remain in the all-currency directory and are not added to this chart.`));
      if(finite(counts.omitted_companies)&&counts.omitted_companies>0)notes.append(node('li',`${integer(counts.omitted_companies)} selected-currency companies lack the compatible inputs required for a bubble.`));
      drawChart();renderDrill();
      track('lab_view',{level:state.level,country:state.country,sic:state.sic||'',year:state.year,period:state.period,currency:state.currency,basis:state.basis,scope:state.scope,bubbles:(result.bubbles||[]).length,covered:counts.covered_companies,eligible:counts.eligible_companies});
    }catch(error){if(error.name==='AbortError'||serial!==state.labSerial)return;track('lab_error',{status:error.status||0,msg:String(error.message||'').slice(0,120)});if(error.status===409)markSnapshotConflict();state.lab=null;$('chartState').textContent=error.status===409?'A newer verified dataset is available. Reload before continuing.':'The selected cohort could not be loaded.';errorOverlay(error.status===409?'Reload the verified dataset':'Data unavailable',error.message);$('bubbleCount').textContent='—';}
  }
  async function refreshDirectory() {
    if(!state.meta||state.snapshotConflict)return;
    const serial=++state.directorySerial;
    $('directoryStatus').textContent='Loading covered issuer records…';
    const year=$('directoryYears').value==='all'?'all':state.year;
    const currency=$('directoryCurrency').value==='ALL'?'ALL':state.currency;
    try {
      const result=await request('/api/companies?'+params({year,currency,search:$('directorySearch').value.trim(),page:state.page,page_size:state.pageSize}), 'directory');
      if(serial!==state.directorySerial||state.snapshotConflict)return;
      state.directory=result;renderDirectory(result);
    }catch(error){if(error.name==='AbortError'||serial!==state.directorySerial)return;if(error.status===409)markSnapshotConflict();$('directoryStatus').textContent=error.status===409?'A newer verified dataset is available. Reload this page before continuing.':'Directory unavailable: '+error.message;$('directoryStatus').classList.add('error-text');$('companyTable').tBodies[0].replaceChildren();}
  }
  function refresh(){state.page=1;refreshLab();refreshDirectory();}
  function axisScale(values,log,range) {
    const valid=values.filter(value=>finite(value)&&(!log||value>0));
    let low=valid.length?valid.reduce((a,b)=>Math.min(a,b),Infinity):0,high=valid.length?valid.reduce((a,b)=>Math.max(a,b),-Infinity):1;
    if(log){low=Math.log10(low||1);high=Math.log10(high||10);if(low===high){low-=.2;high+=.2;}else{const pad=(high-low)*.04;low-=pad;high+=pad;}}
    else{low=Math.min(0,low);high=Math.max(0,high);if(low===high){const pad=Math.abs(low||1)*.1;low-=pad;high+=pad;}else{const pad=(high-low)*.045;low-=pad;high+=pad;}}
    const scale=value=>{const v=log?Math.log10(value):value;return range[0]+(v-low)/(high-low)*(range[1]-range[0]);};
    const ticks=Array.from({length:6},(_,index)=>{const v=low+(high-low)*index/5;return log?10**v:v;});
    return {scale,ticks};
  }
  function colorFor(row){const key=state.level==='national'?(row.country||row.id):String(row.sic||'').slice(0,2);let hash=0;for(const char of key)hash=(hash*31+char.charCodeAt(0))>>>0;return palette[hash%palette.length];}
  function filterBubbleRows(source,query,logX,logY) {
    const text=String(query||'').trim().toLowerCase();
    return source.filter(row=>finite(row.assets)&&finite(row.ebitda)&&(!logX||row.assets>0)&&(!logY||row.ebitda>0)&&(!text||[observationLabel(row),row.id,row.country_name,row.country,row.sic,row.sic_description].some(value=>String(value??'').toLowerCase().includes(text))));
  }
  function drawChart() {
    cancelAnimationFrame(state.frame);
    state.frame=requestAnimationFrame(()=>{
      if(!state.lab)return;
      const svg=$('chart');svg.replaceChildren();
      const query=$('chartSearch').value.trim().toLowerCase(),logX=$('logX').checked,logY=$('logY').checked;
      const source=Array.isArray(state.lab.bubbles)?state.lab.bubbles:[];
      const rows=filterBubbleRows(source,query,logX,logY);
      $('bubbleCount').textContent=integer(rows.length);
      $('chartState').textContent=`${integer(rows.length)} of ${integer(source.length)} eligible bubbles shown${query?' after bubble search':''}${logX||logY?'; log scales omit nonpositive coordinates':''}. No top-N filter is applied.`;
      if(!rows.length){errorOverlay('No compatible bubbles in this view','Change country, reporting currency, fiscal period or display filters. Covered issuers remain available in the directory.');return;}
      $('chartOverlay').hidden=true;
      const compactView=$('chartViewport').clientWidth<650;
      const width=compactView?650:1100,height=compactView?520:570;
      svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
      const margins={left:75,right:35,top:35,bottom:68},left=margins.left,right=width-margins.right,top=margins.top,bottom=height-margins.bottom;
      const x=axisScale(rows.map(row=>row.assets),logX,[left+25,right-25]);
      const y=axisScale(rows.map(row=>row.ebitda),logY,[bottom-25,top+25]);
      for(const tick of x.ticks){const px=x.scale(tick);svg.append(svgNode('line',{x1:px,x2:px,y1:top,y2:bottom,class:'chart-grid'}),svgNode('text',{x:px,y:bottom+20,'text-anchor':'middle',class:'chart-axis'},compact(tick)));}
      for(const tick of y.ticks){const py=y.scale(tick);svg.append(svgNode('line',{x1:left,x2:right,y1:py,y2:py,class:'chart-grid'}),svgNode('text',{x:left-9,y:py+3,'text-anchor':'end',class:'chart-axis'},compact(tick)));}
      svg.append(svgNode('text',{x:(left+right)/2,y:height-15,'text-anchor':'middle',class:'chart-axis-title'},`Total reported assets · ${state.currency} millions${logX?' · log scale':''}`));
      svg.append(svgNode('text',{transform:`translate(17 ${(top+bottom)/2}) rotate(-90)`,'text-anchor':'middle',class:'chart-axis-title'},`Period EBITDA proxy · ${state.currency} millions${logY?' · log scale':''}`));
      const maxSize=rows.reduce((maximum,row)=>finite(row.assets)&&row.assets>maximum?row.assets:maximum,1);
      const maxRadius=compactView?23:32;
      const ordered=[...rows].sort((a,b)=>(b.assets||0)-(a.assets||0));
      const group=svgNode('g',{'aria-label':'Financial observations'});svg.append(group);
      const idToCircle=new Map();
      ordered.forEach((row,index)=>{
        const radius=Math.max(3,Math.sqrt(Math.max(0,row.assets)/maxSize)*maxRadius);
        const circle=svgNode('circle',{cx:x.scale(row.assets),cy:y.scale(row.ebitda),r:radius,fill:colorFor(row),class:'bubble',role:'button',tabindex:index===0?'0':'-1','aria-label':`${observationLabel(row)}. ${row.country_name||countryName(row.country)}. Assets ${amount(row.assets)} million ${state.currency}; period EBITDA ${amount(row.ebitda)} million; ${integer(row.companies??1)} covered members.`});
        circle.dataset.observation=String(row.id);
        circle.append(svgNode('title',{},observationLabel(row)));
        circle.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')showTooltip(row,event);});
        circle.addEventListener('pointermove',event=>{if(!$('statementTooltip').hidden)positionTooltip(event.clientX,event.clientY);});
        circle.addEventListener('pointerleave',hideTooltip);
        circle.addEventListener('focus',()=>{const rect=circle.getBoundingClientRect();showTooltip(row,{clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});});
        circle.addEventListener('blur',hideTooltip);
        circle.addEventListener('click',()=>selectObservation(row));
        circle.addEventListener('keydown',event=>{
          if(event.key==='Enter'||event.key===' '){event.preventDefault();selectObservation(row);}
          if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(event.key)){event.preventDefault();const delta=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;const next=ordered[(index+delta+ordered.length)%ordered.length];const target=idToCircle.get(String(next.id));circle.setAttribute('tabindex','-1');target.setAttribute('tabindex','0');target.focus();}
          if(event.key==='Escape')clearSelected();
        });
        group.append(circle);idToCircle.set(String(row.id),circle);
      });
      if(state.selected){const selected=rows.find(row=>String(row.id)===String(state.selected.id));if(selected){idToCircle.get(String(selected.id))?.classList.add('selected');svg.append(svgNode('text',{x:x.scale(selected.assets)+8,y:y.scale(selected.ebitda)-12,class:'bubble-label'},observationLabel(selected)));}}
    });
  }
  function statementRows(row) {
    const statement=row.statement&&typeof row.statement==='object'?row.statement:{};
    const keys=Object.keys(statement).sort((a,b)=>{const ai=statementOrder.indexOf(a),bi=statementOrder.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b);});
    return keys.map(key=>({key,label:human(key),...(typeof statement[key]==='object'&&statement[key]!==null?statement[key]:{value:statement[key],observed_members:null,total_members:row.joint_companies||row.companies})}));
  }
  function buildStatement(row) {
    const table=node('table',null,'statement-table');table.setAttribute('aria-label','Financial statement and member coverage');
    const head=node('thead'),headRow=node('tr');for(const label of ['Statement item / units','Value','Observed / members'])headRow.append(node('th',label));head.append(headRow);table.append(head);
    const body=node('tbody'),rows=statementRows(row);
    for(const item of rows){
      const tr=node('tr');if(/^(revenue|ebitda|operating_income|net_income|assets|liabilities|equity|total_equity|ocf)$/.test(item.key))tr.className='total';
      const label=node('td'),term=node('span',item.label,'statement-term');
      if(definitions[item.key]){term.title=definitions[item.key];term.tabIndex=0;term.setAttribute('aria-description',definitions[item.key]);}
      label.append(term,node('small',item.key==='share_price'?'Source quote units per share':`${row.currency||state.currency} ${perShareFields.has(item.key)?'per share':'millions'}`,'statement-unit'));
      if(item.note)label.append(node('small',item.note,'statement-note'));
      const value=node('td',amount(item.value));
      if(item.value==null&&finite(item.observed_sum)&&finite(item.observed_members)&&finite(item.total_members)&&item.observed_members<item.total_members)value.append(node('small','Partial observed sum: '+amount(item.observed_sum),'statement-partial'));
      tr.append(label,value,node('td',finite(item.observed_members)&&finite(item.total_members)?`${integer(item.observed_members)} / ${integer(item.total_members)}`:'—'));body.append(tr);
    }
    if(!rows.length){const tr=node('tr'),td=node('td','No statement fields were supplied for this observation.');td.colSpan=3;tr.append(td);body.append(tr);}
    table.append(body);return table;
  }
  function renderTooltip(row,point,status) {
    const tip=$('statementTooltip');tip.replaceChildren(node('h3',observationLabel(row)),node('p',`${row.country_name||countryName(row.country)} · FY${state.year} ${state.period} · ${row.currency||state.currency}`));
    if(hasStatement(row))tip.append(buildStatement(row),node('p','Unavailable is not zero. Select the bubble for a persistent report.'));
    else tip.append(node('p',status||'Loading the full financial statement…'));
    tip.hidden=false;positionTooltip(point.clientX,point.clientY);
  }
  async function showTooltip(row,event) {
    if(state.snapshotConflict)return;
    const serial=++state.tooltipSerial,context=reportContext(row),point={clientX:event.clientX,clientY:event.clientY};
    state.controllers.detailTooltip?.abort();
    const immediate=hasStatement(row)?row:cachedReport(context);renderTooltip(immediate||row,point);
    if(immediate)return;
    try{const full=await loadFullObservation(context,'detailTooltip');if(full&&serial===state.tooltipSerial&&reportContextCurrent(context)&&!$('statementTooltip').hidden)renderTooltip(full,state.tooltipPoint||point);}
    catch(error){if(error.name==='AbortError'||serial!==state.tooltipSerial||!reportContextCurrent(context))return;if(error.status===409){markSnapshotConflict();return;}renderTooltip(row,point,'The full financial statement could not be loaded. Move away and return to retry.');}
  }
  function positionTooltip(clientX,clientY){state.tooltipPoint={clientX,clientY};const tip=$('statementTooltip');const box=tip.getBoundingClientRect();tip.style.left=Math.max(12,Math.min(clientX+16,window.innerWidth-box.width-12))+'px';tip.style.top=Math.max(12,Math.min(clientY+16,window.innerHeight-box.height-12))+'px';}
  function hideTooltip(){state.tooltipSerial++;state.controllers.detailTooltip?.abort();$('statementTooltip').hidden=true;}
  async function selectObservation(row) {
    if(state.snapshotConflict)return;
    hideTooltip();const serial=++state.selectionSerial,context=reportContext(row);state.controllers.detailSelection?.abort();
    const immediate=hasStatement(row)?row:cachedReport(context);state.selected=immediate||row;renderSelectedObservation(state.selected);drawChart();
    if(immediate)return;
    try{const full=await loadFullObservation(context,'detailSelection');if(full&&serial===state.selectionSerial&&reportContextCurrent(context)){state.selected=full;renderSelectedObservation(full);}}
    catch(error){if(error.name==='AbortError'||serial!==state.selectionSerial||!reportContextCurrent(context))return;if(error.status===409){markSnapshotConflict();return;}renderSelectedObservation(row,'The full financial statement could not be loaded. Select this observation again to retry.');}
  }
  function renderSelectedObservation(row,status) {
    renderRatios(row);track('select',{level:state.level,id:String(row.id).slice(0,60),label:String(observationLabel(row)).slice(0,80),country:row.country||'',sic:row.sic||'',full:hasStatement(row)});
    $('inspectorTitle').textContent=observationLabel(row);
    $('inspectorIntro').textContent=state.level==='company'?'One covered issuer; not one security listing.':'A reporting-currency cohort, not a consolidated legal entity.';
    const report=$('selectedReport');report.replaceChildren();
    const metadata=node('div',null,'report-meta');
    metadata.append(node('p',(row.country_name||countryName(row.country))+' · '+(state.basis==='headquarters'?'headquarters assignment':'incorporation assignment')));
    metadata.append(node('p',`${row.currency||state.currency} · FY${state.year} ${state.period}`));
    if(row.basis)metadata.append(node('p','Statement basis: '+row.basis));
    if(row.sic||state.level==='industry')metadata.append(node('p',sicLabel(drillSic(row,state.level),row.sic_description||'Description unavailable')));
    if(state.level==='company')metadata.append(node('p','NAICS (current company descriptor): '+(row.naics||'Unavailable')));
    if(row.sic_basis)metadata.append(node('p','SIC classification evidence: '+row.sic_basis));
    metadata.append(node('p',`Reporting endpoint${row.datadate_min!==row.datadate_max?' range':''}: ${row.datadate_min||'—'}${row.datadate_max&&row.datadate_max!==row.datadate_min?' to '+row.datadate_max:''}`));
    if(row.source)metadata.append(node('p','Source: '+row.source));
    appendIdentityEvidence(metadata,row);
    report.append(metadata);
    const stats=node('div',null,'report-stats');
    for(const [label,value] of [['Assets',compact(row.assets)],['Period EBITDA',compact(row.ebitda)],['Operating yield · EBITDA/assets',percent(ratio(row.ebitda,row.assets))],['Chart / covered members',`${integer(row.joint_companies??1)} / ${integer(row.companies??1)}`]]){const item=node('div');item.append(node('span',label),node('b',value));stats.append(item);}report.append(stats);
    const actions=node('div',null,'report-actions');
    if(state.level==='company' && hasStatement(row)){
      const pin=node('button','Add to comparison');pin.type='button';
      pin.onclick=()=>{track('peer_add',{id:String(row.id).slice(0,60)});window.GaapPeers.add(row,params().toString(),statementRows(row),definitions);};
      actions.append(pin);
    }
    const directoryButton=node('button','View member directory');directoryButton.type='button';directoryButton.addEventListener('click',()=>drill(row,false));actions.append(directoryButton);
    if(state.level!=='company'){const drillButton=node('button',state.level==='national'?'Drill into this country\u2019s industries \u2192':'Drill into this industry\u2019s companies \u2192','primary');drillButton.type='button';drillButton.addEventListener('click',()=>drillDown(row));actions.prepend(drillButton);}report.append(actions);
    if(hasStatement(row))report.append(buildStatement(row),node('p','— means unavailable, not zero. A field with incomplete member coverage is not a complete cohort total. Per-share amounts and prices are not additive.','report-note'));
    else{const message=node('p',status||'Loading the full financial statement…','report-note');message.setAttribute('role','status');report.append(message);}
    if(row.source_country_conflict)report.append(node('p','Source country metadata conflicts for this identifier. No domicile history or cross-country company identity is inferred.','report-note error-text'));
    report.append(node('p',state.level==='national'?'This national bubble covers the selected reporting-currency issuers only. It is not national wealth, GDP or a consolidated national balance sheet.':'Period EBITDA is an operating proxy, not cash flow or a company-disclosed adjusted EBITDA reconciliation.','report-note'));
  }
  function drill(row,companies) {
    track('drill',{from:state.level,companies:!!companies,country:row.country||'',sic:drillSic(row,state.level)||''});
    const memberSearch=state.level==='company'?String(row.gvkey??String(row.id||'').split(':').at(-1)):'';
    const selectedSic=drillSic(row,state.level);
    if(row.country&&Array.from($('country').options).some(option=>option.value===row.country)){state.country=row.country;$('country').value=row.country;}
    if(selectedSic&&Array.from($('sic').options).some(option=>String(option.value)===selectedSic)){state.sic=selectedSic;$('sic').value=state.sic;}
    $('directoryYears').value='selected';$('directoryCurrency').value='selected';$('directorySearch').value=memberSearch;state.page=1;
    if(companies){state.level=state.level==='national'?'industry':'company';document.querySelectorAll('[data-level]').forEach(button=>{const active=button.dataset.level===state.level;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});refreshLab();}
    refreshDirectory();$(companies?'chart-section':'directory').scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  function drillDown(row) {
    if(state.snapshotConflict||!state.meta)return;
    const from=state.level;
    if(from==='national'){
      if(row.country&&Array.from($('country').options).some(o=>o.value===row.country)){state.country=row.country;$('country').value=row.country;selectCountryCurrency();}
      state.sic='';$('sic').value='';
      track('drill_down',{from,to:'industry',country:state.country});
      setLevel('industry');
    }else if(from==='industry'){
      const sic=drillSic(row,from);
      if(row.country&&Array.from($('country').options).some(o=>o.value===row.country)){state.country=row.country;$('country').value=row.country;}
      if(sic&&Array.from($('sic').options).some(o=>String(o.value)===sic)){state.sic=sic;$('sic').value=sic;}
      track('drill_down',{from,to:'company',country:state.country,sic});
      setLevel('company');
    }
    $('chart-section').scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  function drillUp(to) {
    state.sic='';$('sic').value='';track('drill_up',{to});
    setLevel(to==='national'?'national':'industry');
  }
  function renderDrill() {
    const bar=$('drill');if(!bar)return;bar.replaceChildren();
    const crumb=(text,current,onClick)=>{const b=node('button',text);b.type='button';if(current)b.setAttribute('aria-current','true');else b.addEventListener('click',onClick);return b;};
    const sep=()=>node('span','›','sep');
    bar.append(crumb('All countries',state.level==='national',()=>drillUp('national')));
    if(state.level!=='national'){bar.append(sep(),crumb(countryName(state.country),state.level==='industry'&&!state.sic,()=>drillUp('country')));}
    if(state.level==='company'){bar.append(sep(),crumb(state.sic?sicLabel(state.sic,(state.meta?.sic||[]).find(i=>String(i.code)===String(state.sic))?.name):'All SIC industries',false,()=>drillUp('industry')),sep(),crumb('Companies',true));}
    const hint=node('span',state.level==='national'?'Select a country bubble, then drill into its industries.':state.level==='industry'?'Select an industry bubble, then drill into its companies.':'Select a company for its statement, ratios and peer comparison.','hint');bar.append(hint);
  }
  function renderRatios(row) {
    const host=$('ratioBody');if(!host||!window.GaapRatios)return;
    $('ratioTitle').textContent='Financial ratios · '+observationLabel(row);
    $('ratioIntro').textContent=(hasStatement(row)?`${window.GaapRatios.count} ratios computed from the ${state.level==='company'?'reported statement':'matched cohort sums'} for ${row.country_name||countryName(row.country)} · ${row.currency||state.currency} · FY${state.year} ${state.period}.`:'Loading the full statement…')+' Each ratio states what it measures, where it fails, and the study that established its use.';
    window.GaapRatios.render(host,hasStatement(row)?row.statement:{},{level:state.level,period:state.period,currency:row.currency||state.currency});
  }
  function renderDirectory(result) {
    $('directoryStatus').classList.remove('error-text');$('directoryCount').textContent=integer(result.total)+' covered issuers';
    $('directoryStatus').textContent=`${state.country==='ALL'?'All covered countries':countryName(state.country)} · ${$('directoryYears').value==='all'?'latest observed record across supplied years':'FY'+state.year+' '+state.period} · ${$('directoryCurrency').value==='ALL'?'all reporting currencies':state.currency}. Current company status is not verified historical listing evidence.`;
    const body=$('companyTable').tBodies[0];body.replaceChildren();
    for(const row of result.rows||[]){const tr=node('tr'),company=node('td'),lockup=node('div',null,'company-cell'),button=node('button',row.name||row.id);button.type='button';button.addEventListener('click',()=>{const bubble=findDirectoryBubble(row,state.lab?.bubbles||[],state.level);if(bubble){selectObservation(bubble);$('inspector').scrollIntoView({block:'nearest',behavior:'smooth'});}else{showDirectoryRecord(row);$('inspector').scrollIntoView({block:'nearest',behavior:'smooth'});}});lockup.append(button,node('small',`${row.ticker||'No ticker supplied'} · GVKEY ${row.gvkey||'—'}`));if(row.identity_ambiguous||row.financial_values_ambiguous)lockup.append(node('small',row.financial_values_ambiguous?'Financial values withheld · view source evidence':'Multiple source identities · view evidence'));company.append(lockup);tr.append(company,node('td',`${row.country_name||countryName(row.country)}${row.country?' ('+row.country+')':''}`),node('td',reportingCurrencyLabel(row)),node('td',row.sic?sicLabel(row.sic,row.sic_description||'Description unavailable'):'SIC unavailable'),node('td',row.latest_date||'—'),node('td',`${evidenceCodes(row.identity_sources).join(' · ')||row.source||'Source unavailable'} · ${row.status||'Status unavailable'} · ${row.listing_evidence||'listing unverified'}`));body.append(tr);}
    if(!(result.rows||[]).length){const tr=node('tr'),td=node('td','No covered issuer records match these directory filters.');td.colSpan=6;tr.append(td);body.append(tr);}
    const pages=Number.isInteger(result.pages)?result.pages:Math.ceil((result.total||0)/(result.page_size||state.pageSize));state.page=result.page||state.page;
    $('pageStatus').textContent=pages?`Page ${integer(state.page)} of ${integer(pages)}`:'No matching pages';$('previousPage').disabled=state.page<=1;$('nextPage').disabled=!pages||state.page>=pages;
  }
  function findDirectoryBubble(row,bubbles,level) {
    const currencies=reportingCurrencies(row);
    if(level!=='company'||!row.gvkey||!row.latest_date||currencies.length!==1||row.financial_values_ambiguous||row.conflicting_source_statements)return null;
    return bubbles.find(bubble=>{
      const gvkey=bubble.gvkey??String(bubble.id||'').split(':').at(-1);
      return String(gvkey)===String(row.gvkey)&&bubble.country===row.country&&bubble.currency===currencies[0]&&
        bubble.datadate_min===row.latest_date&&bubble.datadate_max===row.latest_date;
    })||null;
  }
  function showDirectoryRecord(row) {
    clearSelected();$('inspectorTitle').textContent=row.name||row.id;$('inspectorIntro').textContent='Directory record · not a plotted observation in the current chart view.';
    const report=$('selectedReport'),meta=node('div',null,'report-meta');for(const text of [`GVKEY ${row.gvkey||'—'} · ${row.ticker||'Ticker unavailable'}`,`${row.country_name||countryName(row.country)} · ${reportingCurrencyLabel(row)}`,`Headquarters: ${evidenceCodes(row.headquarters_country_codes).length>1?'Multiple source assignments; see evidence below':countryName(row.headquarters)}`,`Latest observed: ${row.latest_date||'—'}`,`Source: ${row.source||'—'} · ${row.listing_evidence||'Listing not independently verified'}`])meta.append(node('p',text));appendIdentityEvidence(meta,row);report.append(meta,node('p','This issuer stays in the country directory even if its selected-year, selected-currency or EBITDA inputs do not permit a bubble. The chart statement is not invented from its directory record.','report-note'));
  }
  function wire() {
    const glossary=$('statementDefinitions');
    for(const key of statementOrder)if(definitions[key])glossary.append(node('dt',human(key)),node('dd',definitions[key]));
    $('reloadData').addEventListener('click',()=>window.location.reload());
    pollRefresh();
    const refreshTimer=window.setInterval(pollRefresh,30000);
    window.addEventListener('pagehide',()=>{window.clearInterval(refreshTimer);state.controllers.refresh?.abort();},{once:true});
    document.querySelectorAll('[data-level]').forEach(button=>button.addEventListener('click',()=>{if(state.meta)setLevel(button.dataset.level);}));
    for(const id of ['country','basis','currency','period','scope','sic'])$(id).addEventListener('change',()=>{
      track('filter',{control:id,value:String($(id).value).slice(0,40)});
      state[id]=$(id).value;
      if(id==='basis')syncCountryOptions();
      if(id==='country'||id==='basis')selectCountryCurrency();
      refresh();
    });
    const changeYear=debounce(()=>refresh(),250);
    $('year').addEventListener('input',()=>{state.year=Number($('year').value);$('yearOutput').textContent=state.year;track('year',{year:state.year});changeYear();});
    for(const [id,direction] of [['previousYear',-1],['nextYear',1]])$(id).addEventListener('click',()=>{if(!state.meta)return;const years=state.meta.years;const index=years.indexOf(state.year);state.year=years[Math.max(0,Math.min(years.length-1,index+direction))];$('year').value=state.year;$('yearOutput').textContent=state.year;refresh();});
    for(const id of ['logX','logY'])$(id).addEventListener('change',drawChart);
    $('chartSearch').addEventListener('input',debounce(drawChart,100));$('clearSelection').addEventListener('click',()=>{clearSelected();drawChart();});
    $('directorySearch').addEventListener('input',debounce(()=>{state.page=1;refreshDirectory();},250));
    for(const id of ['directoryYears','directoryCurrency'])$(id).addEventListener('change',()=>{state.page=1;refreshDirectory();});
    $('previousPage').addEventListener('click',()=>{if(state.page>1){state.page--;refreshDirectory();}});$('nextPage').addEventListener('click',()=>{state.page++;refreshDirectory();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape')hideTooltip();});
    const redraw=debounce(drawChart,100);if(typeof ResizeObserver==='function')new ResizeObserver(redraw).observe($('chartViewport'));else window.addEventListener('resize',redraw);
  }
  async function init() {
    wire();
    try{
      const meta=await request('/api/meta','meta');if(meta.status!=='ready')throw new Error(meta.message||'The local data snapshot is not ready.');
      state.meta=meta;state.metadataStatus='ready';updateSnapshot(meta);populate(meta);refresh();renderDrill();if(window.GaapRatios&&$('ratioBody'))window.GaapRatios.render($('ratioBody'),{},{level:state.level,period:state.period,currency:state.currency});track('meta_ready',{countries:(meta.countries||[]).length,years:(meta.years||[]).length,sic:(meta.sic||[]).length});
    }catch(error){state.metadataStatus='unavailable';$('sourceBanner').classList.add('error');$('sourceTitle').textContent='Local dataset unavailable';$('sourceDescription').textContent=error.message+' No sample data has been substituted.';$('directoryStatus').textContent='The company directory will appear after a verified local snapshot is available.';errorOverlay('No verified dataset loaded','Start or finish the local data build, then reload this page.');}
    if(lastRefreshPayload)renderRefresh(lastRefreshPayload);
  }
  init();
})();
