/* GAAPMinder first-party analytics. No cookies, no third parties, no personal data.
   Events are batched and posted to /api/track with sendBeacon; the server writes one JSON line per event to CloudWatch Logs. */
(function(){
'use strict';
if(window.track)return;
const queue=[];let timer=null;const started=performance.now();
function sid(){try{let s=sessionStorage.getItem('gm_sid');if(!s){s=Math.random().toString(36).slice(2)+Date.now().toString(36);sessionStorage.setItem('gm_sid',s);}return s;}catch(e){return 'nosession';}}
const base=()=>({sid:sid(),page:location.pathname,ref:document.referrer?new URL(document.referrer).host:'',vw:innerWidth,vh:innerHeight,lang:navigator.language,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,dpr:devicePixelRatio||1,t:Math.round(performance.now()-started)});
function flush(){if(!queue.length)return;const body=JSON.stringify({events:queue.splice(0,50)});try{if(navigator.sendBeacon&&navigator.sendBeacon('/api/track',new Blob([body],{type:'application/json'})))return;}catch(e){}fetch('/api/track',{method:'POST',body,headers:{'Content-Type':'application/json'},keepalive:true}).catch(()=>{});}
function track(event,props){try{queue.push(Object.assign({ev:String(event).slice(0,64),ts:new Date().toISOString()},base(),{p:sanitize(props)}));if(queue.length>=20)flush();else{clearTimeout(timer);timer=setTimeout(flush,4000);}}catch(e){}}
function sanitize(p){if(!p||typeof p!=='object')return {};const out={};let n=0;for(const [k,v] of Object.entries(p)){if(n++>24)break;if(v==null)continue;out[String(k).slice(0,40)]=typeof v==='number'?v:typeof v==='boolean'?v:String(v).slice(0,160);}return out;}
window.track=track;window.trackFlush=flush;
/* automatic events */
track('page_view',{title:document.title.slice(0,120)});
addEventListener('load',()=>{const nav=performance.getEntriesByType('navigation')[0];if(nav)track('performance',{ttfb:Math.round(nav.responseStart),dcl:Math.round(nav.domContentLoadedEventEnd),load:Math.round(nav.loadEventEnd),transfer:nav.transferSize||0,type:nav.type});
  const paint=performance.getEntriesByType('paint').find(p=>p.name==='first-contentful-paint');if(paint)track('fcp',{ms:Math.round(paint.startTime)});});
let maxDepth=0;const depths=[25,50,75,100];addEventListener('scroll',()=>{const h=document.documentElement;const d=Math.round(100*(h.scrollTop+h.clientHeight)/Math.max(1,h.scrollHeight));for(const m of depths)if(d>=m&&maxDepth<m){maxDepth=m;track('scroll_depth',{pct:m});}},{passive:true});
document.addEventListener('click',e=>{const el=e.target.closest('a,button,summary,[data-track]');if(!el)return;const label=el.dataset.track||el.getAttribute('aria-label')||(el.textContent||'').trim().slice(0,80);track(el.tagName==='A'?'link_click':'click',{label,href:el.href?new URL(el.href,location.href).pathname:undefined,id:el.id||undefined,section:(el.closest('section,aside,details,footer,header')||{}).id||undefined});},{capture:true});
document.addEventListener('change',e=>{const el=e.target;if(!el.id)return;if(el.type==='password'||el.type==='file'||el.name==='username')return;track('control_change',{id:el.id,value:el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.value.slice(0,40):el.type==='range'?el.value:undefined});},{capture:true});
addEventListener('error',e=>track('js_error',{msg:String(e.message||'').slice(0,160),src:String(e.filename||'').split('/').pop(),line:e.lineno}));
addEventListener('unhandledrejection',e=>track('promise_rejection',{msg:String(e.reason&&e.reason.message||e.reason||'').slice(0,160)}));
document.addEventListener('visibilitychange',()=>{track(document.hidden?'hidden':'visible',{});if(document.hidden)flush();});
addEventListener('pagehide',()=>{track('page_leave',{seconds:Math.round((performance.now()-started)/1000),depth:maxDepth});flush();});
const origFetch=window.fetch;window.fetch=function(input,init){const url=typeof input==='string'?input:input&&input.url||'';const t0=performance.now();return origFetch.apply(this,arguments).then(r=>{if(/^\/api\/(lab|companies|meta)/.test(url)||/^\/(factors|industries)/.test(url))track('api',{path:url.split('?')[0],status:r.status,ms:Math.round(performance.now()-t0)});return r;},err=>{if(/^\/api\//.test(url)&&!(err&&err.name==='AbortError'))track('api_error',{path:url.split('?')[0],msg:String(err&&err.message||err).slice(0,120)});throw err;});};
})();
