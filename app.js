/* نوبینو | Nobino — offline appointment manager. All data stays on the phone. */
(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const Cap=window.Capacitor;
const NATIVE=!!(Cap&&Cap.isNativePlatform&&Cap.isNativePlatform());
const _pl={};
const Plug=n=>{if(_pl[n])return _pl[n];let p=(Cap&&Cap.Plugins&&Cap.Plugins[n])||null;if(!p&&NATIVE&&Cap.registerPlugin){try{p=Cap.registerPlugin(n)}catch(e){}}if(p)_pl[n]=p;return p};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const pad=n=>String(n).padStart(2,'0');
const normDigits=s=>String(s||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();

/* ================= data ================= */
const KEY='nobino.v1';
const DEF_SVC=['haircut','beard','combo','color','shave','kids','styling'];
const SVC_ICON={haircut:'scissors',beard:'beard',combo:'scissors',color:'drop',shave:'razor',kids:'kids',styling:'sparkle'};
let S=load();
function load(){
  let d={};try{d=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
  return{customers:d.customers||[],appts:d.appts||[],set:Object.assign({lang:null,remind:30,custom:[],welcomed:false,prices:{}},d.set||{})};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}scheduleNotifs()}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

/* ================= language ================= */
const CODES=LANGS.map(l=>l.c);
let LANG=S.set.lang||(()=>{const n=(navigator.language||'en').slice(0,2).toLowerCase();return CODES.includes(n)?n:'en'})();
let LI=CODES.indexOf(LANG);
const LOC={fa:'fa-IR-u-ca-persian',en:'en-US',ar:'ar-u-ca-gregory-nu-latn',tr:'tr-TR',fr:'fr-FR',zh:'zh-CN'};
const loc=()=>LOC[LANG];
const t=(k,v)=>{const a=T[k];let s=a?(a[LI]||a[1]):k;if(v)for(const x in v)s=s.replace('{'+x+'}',v[x]);return s};
const fd=s=>LANG==='fa'?String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]):String(s);

/* ================= dates (ISO yyyy-mm-dd, Jalali display for Persian) ================= */
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const todayISO=()=>iso(new Date());
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const fmtDate=(s,o)=>new Intl.DateTimeFormat(loc(),o).format(parse(s));
const dateLabel=s=>fmtDate(s,{weekday:'short',day:'numeric',month:'long',year:'numeric'});
const dayLabel=s=>{const td=todayISO();if(s===td)return t('today');if(s===addDays(td,1))return t('tomorrow');return fmtDate(s,{weekday:'long',day:'numeric',month:'long'})};
const cmp=(a,b)=>(a.date+a.time).localeCompare(b.date+b.time);
const apptTs=a=>{const[y,m,d]=a.date.split('-').map(Number),[h,mi]=a.time.split(':').map(Number);return new Date(y,m-1,d,h,mi).getTime()};
const nextHour=()=>{const d=new Date();d.setMinutes(0);d.setHours(d.getHours()+1);return d.getDate()!==new Date().getDate()?'09:00':`${pad(d.getHours())}:00`};

/* Jalali arithmetic (33-year cycle) */
const dv=(a,b)=>Math.trunc(a/b);
function toJ(gy,gm,gd){
  const gdm=[0,31,59,90,120,151,181,212,243,273,304,334];
  const gy2=gm>2?gy+1:gy;
  let days=355666+365*gy+dv(gy2+3,4)-dv(gy2+99,100)+dv(gy2+399,400)+gd+gdm[gm-1];
  let jy=-1595+33*dv(days,12053);days%=12053;
  jy+=4*dv(days,1461);days%=1461;
  if(days>365){jy+=dv(days-1,365);days=(days-1)%365}
  const jm=days<186?1+dv(days,31):7+dv(days-186,30);
  const jd=1+(days<186?days%31:(days-186)%30);
  return[jy,jm,jd];
}
function jToG(jy,jm,jd){
  jy+=1595;
  let days=-355668+365*jy+dv(jy,33)*8+dv((jy%33)+3,4)+jd+(jm<7?(jm-1)*31:(jm-7)*30+186);
  let gy=400*dv(days,146097);days%=146097;
  if(days>36524){gy+=100*dv(--days,36524);days%=36524;if(days>=365)days++}
  gy+=4*dv(days,1461);days%=1461;
  if(days>365){gy+=dv(days-1,365);days=(days-1)%365}
  let gd=days+1;
  const sal=[0,31,((gy%4===0&&gy%100!==0)||gy%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
  let gm=0;for(;gm<13&&gd>sal[gm];gm++)gd-=sal[gm];
  return[gy,gm,gd];
}
const jLen=(y,m)=>m<=6?31:m<=11?30:(()=>{const g=jToG(y,12,30);const j=toJ(g[0],g[1],g[2]);return j[1]===12&&j[2]===30?30:29})();

/* ================= icons (duotone, animate softly when tapped) ================= */
const P={
  today:'<rect class="f" x="3.5" y="5" width="17" height="15.5" rx="4.2"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle class="dot" cx="12" cy="15" r="2.1" fill="currentColor" stroke="none"/>',
  list:'<circle class="f" cx="12" cy="12" r="8.6"/><path d="M12 12l3.2 1.9"/><g class="tick"><path d="M12 12V7"/></g><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
  users:'<circle class="f" cx="9" cy="8.5" r="3.6"/><path d="M2.8 20c.4-3.6 3-5.6 6.2-5.6s5.8 2 6.2 5.6"/><circle class="pulse" cx="17.4" cy="9.4" r="2.5"/><path d="M17.4 14.5c2.3.2 3.9 1.8 4.2 4.5"/>',
  gear:'<circle class="f" cx="12" cy="12" r="3.1"/><g class="spin"><circle cx="12" cy="12" r="6.3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></g>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  scissors:'<circle class="f" cx="6.3" cy="6.6" r="2.8"/><circle class="f" cx="6.3" cy="17.4" r="2.8"/><g class="bladeA"><path d="M8.5 8.4L20.5 18.6"/></g><g class="bladeB"><path d="M8.5 15.6L20.5 5.4"/></g>',
  beard:'<path class="f" d="M5 9c0-4 3-6 7-6s7 2 7 6v2c0 5-3 9-7 9s-7-4-7-9z"/><path d="M8.6 14c1 1.4 2.200 2 3.400 2s2.400-.6 3.400-2"/><path d="M9 10h.01M15 10h.01"/>',
  drop:'<path class="f" d="M12 3.5c3.400 4 6 6.800 6 10a6 6 0 0 1-12 0c0-3.200 2.600-6 6-10z"/><path class="tw" d="M9.200 14.300a3 3 0 0 0 2.200 2.600"/>',
  razor:'<rect class="f" x="3" y="9.500" width="14" height="6" rx="1.600"/><path d="M17 12.500h4M6.500 9.500v-3M10 9.500v-3M13.500 9.500v-3"/>',
  kids:'<circle class="f" cx="12" cy="12.500" r="8.200"/><path d="M8.700 14.600c.8 1.200 1.900 1.800 3.300 1.800s2.500-.6 3.300-1.800M9 10.800h.01M15 10.800h.01"/><path class="tw" d="M12 4.300c1-1.600 2.700-1.600 3.500-.5"/>',
  sparkle:'<path class="f" d="M11 3.500l1.900 5.100 5.100 1.900-5.100 1.900L11 17.500l-1.900-5.100L4 10.500l5.100-1.900z"/><path class="tw" d="M18.500 16v4M16.500 18h4"/>',
  comb:'<rect class="f" x="3" y="8" width="18" height="6" rx="2"/><path d="M6 14v4M9 14v4M12 14v4M15 14v4M18 14v4"/>',
  check:'<path class="draw" d="M5 12.800l4.400 4.400L19 7.500"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  phone:'<path class="f" d="M5 4.500h3.200l1.600 4-2 1.300a11 11 0 0 0 5.400 5.400l1.300-2 4 1.600V18a2 2 0 0 1-2.200 2A15.500 15.500 0 0 1 3 6.700 2 2 0 0 1 5 4.500z"/><path class="pulse" d="M15 4.600a5 5 0 0 1 4.400 4.400"/>',
  bell:'<g class="swing"><path class="f" d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z"/><path d="M10 20.200a2.200 2.200 0 0 0 4 0"/></g>',
  globe:'<circle class="f" cx="12" cy="12" r="8.600"/><path d="M3.400 12h17.200"/><ellipse class="globe" cx="12" cy="12" rx="3.900" ry="8.600"/>',
  trash:'<path class="f" d="M6 8h12l-1 11.500a1.500 1.500 0 0 1-1.500 1.300h-7a1.500 1.500 0 0 1-1.500-1.300z"/><g class="lid"><path d="M4.500 8h15M9.500 8V5.500h5V8"/></g><path d="M10 12v5M14 12v5"/>',
  edit:'<path class="f" d="M4 20l1-4.200L16.500 4.300a2 2 0 0 1 2.800 0l.4.400a2 2 0 0 1 0 2.800L8.200 19z"/><path d="M14.500 6.300l3.200 3.200"/>',
  download:'<path class="f" d="M5 15.500h14v3a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 18.500z"/><g class="bob"><path d="M12 3.500v10M8 9.800l4 4 4-4"/></g>',
  upload:'<path class="f" d="M5 15.500h14v3a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 18.500z"/><g class="bob"><path d="M12 13.500v-10M8 7.200l4-4 4 4"/></g>',
  search:'<circle class="f" cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L20 20"/>',
  user:'<circle class="f" cx="12" cy="8" r="4"/><path d="M4.500 20c.6-3.800 3.700-6 7.500-6s6.900 2.200 7.500 6"/>',
  repeat:'<path d="M4 12a8 8 0 0 1 13.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.600L4 15.500M4 20v-4.500h4.500"/>',
  chev:'<path d="M9 5l7 7-7 7"/>',
  chart:'<path d="M4 20h16"/><rect class="f" x="5" y="11" width="3.4" height="9" rx="1"/><rect class="f" x="10.3" y="5.5" width="3.4" height="14.500" rx="1"/><rect class="f" x="15.6" y="13" width="3.4" height="7" rx="1"/>',
  send:'<path class="f" d="M21 3L3 10.500l6.500 2.500L12 20z"/><path class="tw" d="M21 3L9.500 13"/>',
  help:'<circle class="f" cx="12" cy="12" r="8.600"/><path d="M9.600 9.600a2.500 2.500 0 1 1 3.400 2.300c-.7.300-1 .8-1 1.600M12 16.600h.01"/>',
  shield:'<path class="f" d="M12 3l7.500 3v5.500c0 4.600-3.100 8-7.500 9.500-4.400-1.500-7.500-4.900-7.500-9.500V6z"/><path class="draw" d="M8.800 12.200l2.300 2.300 4.200-4.500"/>'
};
const I=(n,c='')=>`<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]||''}</svg>`;

/* ================= helpers ================= */
const svcKey=v=>v&&v.startsWith('k:')?v.slice(2):null;
const svcName=v=>svcKey(v)?t('svc_'+svcKey(v)):v;
const svcIcon=v=>SVC_ICON[svcKey(v)]||'comb';
const cust=id=>S.customers.find(c=>c.id===id);
let toastT;
function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('show'),Math.max(2400,String(m).length*75))}

/* ================= state & render ================= */
let tab='today',apptFilter='all',apptQ='',custQ='';
const TABS=[['today','today','today'],['appts','list','appts'],['customers','users','customers'],['settings','gear','settings']];

function applyLang(){
  const L=LANGS[LI];
  document.documentElement.lang=LANG;document.documentElement.dir=L.dir;
  document.title=(LANG==='fa'||LANG==='ar'?t('app')+' | Nobino':'Nobino');
  const sn=$('#spName'),sg=$('#spTag');if(sn)sn.textContent=t('app');if(sg)sg.textContent=t('tagline');
  $('#langBtn').innerHTML=I('globe');
}
function setLang(c){if(c===LANG)return;LANG=c;LI=CODES.indexOf(c);S.set.lang=c;save();applyLang();closeAll();render();if(WEL().classList.contains('open'))renderWelcome();['#app','#welcome'].forEach(s=>{const e=$(s);if(e){e.classList.remove('lang-in');void e.offsetWidth;e.classList.add('lang-in')}})}

function render(){
  $('#tbName').textContent=t('app')+(LANG==='fa'||LANG==='ar'?' | Nobino':'');
  $('#tbSub').textContent=t('tagline');
  $('#tabs').innerHTML=TABS.slice(0,2).map(tb).join('')+`<button class="fab" type="button" data-a="fab" aria-label="${t('new_appt')}">${I('plus')}</button>`+TABS.slice(2).map(tb).join('');
  renderView(true);
}
const tb=([id,ic,lb])=>`<button class="tab ${tab===id?'active':''}" type="button" data-a="tab" data-v="${id}">${I(ic)}<span>${t(lb)}</span></button>`;
function renderView(anim){
  const v=$('#view');
  v.innerHTML=({today:vToday,appts:vAppts,customers:vCust,settings:vSet})[tab]();
  if(anim){v.classList.remove('view-in');void v.offsetWidth;v.classList.add('view-in')}
  if(tab==='settings')fillNotif();
}
function go(id){tab=id;$$('.tab').forEach(b=>{const on=b.dataset.v===id;b.classList.toggle('active',on)});$('#view').scrollTop=0;renderView(true)}

const empty=(ic,txt)=>`<div class="empty">${I(ic,'xl')}<p>${esc(txt)}</p></div>`;

function card(a,showDate){
  const c=cust(a.cid)||{name:'—'};
  const acts=a.status==='booked'
    ?`<button class="rb ok" type="button" data-a="st" data-id="${a.id}" data-v="done" aria-label="${t('done')}">${I('check')}</button><button class="rb no" type="button" data-a="st" data-id="${a.id}" data-v="cancelled" aria-label="${t('cancelled')}">${I('x')}</button>`
    :`<button class="rb re" type="button" data-a="st" data-id="${a.id}" data-v="booked" aria-label="${t('booked')}">${I('repeat')}</button>`;
  return `<article class="card appt ${a.status}" data-a="open" data-id="${a.id}">
    <div class="tm"><b>${fd(a.time)}</b>${showDate?`<small>${fd(fmtDate(a.date,{day:'numeric',month:'short'}))}</small>`:''}</div>
    <div style="min-width:0"><div class="nm">${esc(c.name)}</div><div class="sv">${I(svcIcon(a.svc))}<span>${esc(svcName(a.svc))}</span></div>${a.notes?`<div class="nt">${esc(a.notes)}</div>`:''}<span class="chip ${a.status}">${t(a.status)}${a.remind&&a.status==='booked'?' '+I('bell','sm'):''}</span>${a.price?`<span class="pr">${esc(moneyU(a.price))}</span>`:''}</div>
    <div class="ac">${acts}</div></article>`;
}

function vToday(){
  const td=todayISO();
  const list=S.appts.filter(a=>a.date===td).sort(cmp);
  const done=list.filter(a=>a.status==='done').length,left=list.filter(a=>a.status==='booked').length;
  return `<section class="hero liquid-glass">
    <div class="hero-t"><small>${t('today')}</small><h2>${esc(fmtDate(td,{weekday:'long',day:'numeric',month:'long'}))}</h2><p>${esc(t('tagline'))}</p></div>
    <div class="hero-i">${I('scissors','big')}</div>
    <div class="stats"><div><b>${fd(list.length)}</b><span>${t('total')}</span></div><div><b>${fd(left)}</b><span>${t('remaining')}</span></div><div><b>${fd(done)}</b><span>${t('done')}</span></div></div>
  </section>
  <div class="list">${list.length?list.map(a=>card(a)).join(''):empty('today',t('empty_today'))}</div>`;
}

function apptList(){
  const td=todayISO(),q=apptQ.trim().toLowerCase();
  let l=S.appts.filter(a=>apptFilter==='all'||a.status===apptFilter);
  if(q)l=l.filter(a=>{const c=cust(a.cid);return c&&(c.name.toLowerCase().includes(q)||(c.phone||'').includes(q))||svcName(a.svc).toLowerCase().includes(q)});
  if(!l.length)return empty('list',t('empty_appts'));
  const up=l.filter(a=>a.date>=td).sort(cmp),past=l.filter(a=>a.date<td).sort((a,b)=>cmp(b,a));
  const group=arr=>{let last='',h='';for(const a of arr){if(a.date!==last){last=a.date;h+=`<div class="sec">${esc(dayLabel(a.date))}</div>`}h+=`<div class="list" style="margin-bottom:0">${card(a)}</div>`}return h};
  return group(up)+group(past);
}
function vAppts(){
  const fl=['all','booked','done','cancelled'];
  return `<div class="bar"><div class="search">${I('search')}<input id="qa" type="search" value="${esc(apptQ)}" placeholder="${t('search')}" autocomplete="off"></div></div>
  <div class="filters">${fl.map(f=>`<button class="fl ${apptFilter===f?'on':''}" type="button" data-a="flt" data-v="${f}">${t(f)}</button>`).join('')}</div>
  <div id="alist" class="alist">${apptList()}</div>`;
}

function custList(){
  const q=custQ.trim().toLowerCase();
  const l=S.customers.filter(c=>!q||c.name.toLowerCase().includes(q)||(c.phone||'').includes(q)).sort((a,b)=>a.name.localeCompare(b.name,LANG));
  if(!l.length)return empty('users',t('empty_customers'));
  return `<div class="list">${l.map(c=>{const n=S.appts.filter(a=>a.cid===c.id).length;
    return `<article class="card cust" data-a="cust" data-id="${c.id}"><div class="av">${esc([...c.name.trim()][0]||'?').toUpperCase()}</div><div style="min-width:0"><div class="nm">${esc(c.name)}</div><div class="sv" dir="ltr" style="justify-content:${LANG==='fa'||LANG==='ar'?'flex-end':'flex-start'}">${esc(c.phone||'')}</div></div><div class="cnt"><b>${fd(n)}</b>${t('visits')}</div></article>`}).join('')}</div>`;
}
function vCust(){
  return `<div class="bar"><div class="search">${I('search')}<input id="qc" type="search" value="${esc(custQ)}" placeholder="${t('search')}" autocomplete="off"></div><button class="circ" type="button" data-a="newcust" aria-label="${t('new_customer')}">${I('user')}</button></div><div id="clist">${custList()}</div>`;
}

const langGrid=()=>`<div class="langs">${LANGS.map(l=>`<button class="lg ${l.c===LANG?'on':''}" type="button" data-a="lang" data-v="${l.c}" dir="${l.dir}">${l.n}</button>`).join('')}</div>`;
function vSet(){
  const rem=[0,10,30,60,1440];
  return `<section class="card set"><h3>${I('globe')}${t('language')}</h3>${langGrid()}</section>
  <section class="card set"><h3>${I('chart')}${t('report')}</h3><p class="hint">${t('report_hint')}</p><div class="btns" style="margin:0"><button class="btn pri" type="button" data-a="report">${I('chart')}${t('open_report')}</button></div></section>
  <section class="card set"><h3>${I('bell')}${t('reminder_default')}</h3><div class="fld" style="margin:0"><select id="rdef">${rem.map(r=>`<option value="${r}" ${+S.set.remind===r?'selected':''}>${t('r_'+r)}</option>`).join('')}</select></div>
    <div id="nstat" class="nstat"></div><p class="hint" id="nhint" hidden></p>
    <div class="btns nbtns" style="margin:12px 0 0"><button class="btn" type="button" data-a="notifallow">${I('bell')}${t('notif_allow')}</button><button class="btn" type="button" data-a="notiftest">${I('send')}${t('notif_test')}</button></div></section>
  <section class="card set"><h3>${I('sparkle')}${t('services')}</h3>
    <div class="svcs">${DEF_SVC.map(k=>`<span class="svc">${I(SVC_ICON[k])}${t('svc_'+k)}</span>`).join('')}${S.set.custom.map((s,i)=>`<span class="svc on">${I('comb')}${esc(s)}<button type="button" data-a="svcdel" data-v="${i}" aria-label="${t('delete')}">${I('x','x')}</button></span>`).join('')}</div>
    <div class="addrow"><div class="fld"><input id="newsvc" maxlength="30" placeholder="${t('add_service')}"></div><button class="btn pri sm" type="button" data-a="svcadd">${I('plus','sm')}</button></div></section>
  <section class="card set"><h3>${I('shield')}${t('backup')}</h3><p class="hint">${t('backup_hint')}</p>
    <div class="btns" style="margin:0"><button class="btn" type="button" data-a="export">${I('download')}${t('export')}</button><button class="btn" type="button" data-a="import">${I('upload')}${t('import')}</button></div></section>
  <section class="card set"><h3>${I('help')}${t('support')}</h3>
    <div class="tbl">
      <a class="tr" href="https://t.me/hertbom" target="_blank" rel="noopener">${I('send')}<span class="k">${t('telegram')}</span><b class="v" dir="ltr">@hertbom</b>${I('chev','nx')}</a>
      <a class="tr" href="tel:09395971608">${I('phone')}<span class="k">${t('phone')}</span><b class="v" dir="ltr">09395971608</b>${I('chev','nx')}</a>
    </div>
    <div class="btns" style="margin:12px 0 0"><button class="btn sm" type="button" data-a="guide" style="flex:1">${I('repeat')}${t('guide_replay')}</button></div></section>
  <p class="privacy">${t('privacy')}</p>
  <p class="made">${t('made').replace('HERTBOM','<bdi class="brand">HERTBOM</bdi>')}</p>`;
}

/* ================= sheets ================= */
const stack=[];
function openSheet(id,html){
  const L=$('#'+id);$('.pbody',L).innerHTML=html;$('.pbody',L).scrollTop=0;
  requestAnimationFrame(()=>L.classList.add('open'));
  if(!stack.includes(id))stack.push(id);
}
function closeSheet(id){$('#'+id).classList.remove('open');const i=stack.indexOf(id);if(i>-1)stack.splice(i,1)}
const closeTop=()=>{if(stack.length)closeSheet(stack[stack.length-1])};
const closeAll=()=>{[...stack].forEach(closeSheet)};

/* ---- appointment form ---- */
function apptForm(id,pre={}){
  const a=id?S.appts.find(x=>x.id===id):null;
  const d={cid:a?a.cid:(pre.cid||''),date:a?a.date:(pre.date||todayISO()),time:a?a.time:nextHour(),svc:a?a.svc:'k:haircut',notes:a?a.notes:'',status:a?a.status:'booked',remind:a?a.remind:+S.set.remind};
  d.price=a?(a.price||''):(S.set.prices[d.svc]||'');const autoP=!a&&d.price?'1':'';
  const cs=S.customers.slice().sort((x,y)=>x.name.localeCompare(y.name,LANG));
  const svcs=[...DEF_SVC.map(k=>'k:'+k),...S.set.custom];
  if(!svcs.includes(d.svc))svcs.push(d.svc);
  const rem=[0,10,30,60,1440];
  const html=`<h2 class="ph">${I(a?'edit':'plus')}${t(a?'edit_appt':'new_appt')}</h2>
  <form id="fa" autocomplete="off" data-id="${id||''}">
    <div class="fld"><label>${t('customer')}</label><select name="cid" id="fcid"><option value="">＋ ${t('new_customer')}</option>${cs.map(c=>`<option value="${c.id}" ${c.id===d.cid?'selected':''}>${esc(c.name)}${c.phone?' · '+esc(c.phone):''}</option>`).join('')}</select></div>
    <div id="newc" class="row2" ${d.cid?'hidden':''}><div class="fld"><input name="name" maxlength="60" placeholder="${t('name')}"></div><div class="fld"><input name="phone" type="tel" inputmode="tel" maxlength="20" placeholder="${t('phone')}" dir="ltr"></div></div>
    <div class="row2"><div class="fld"><label>${t('date')}</label><button type="button" class="inp pick" data-a="pickdate">${I('today')}<span id="dlabel">${esc(dateLabel(d.date))}</span></button><input type="hidden" name="date" value="${d.date}"></div>
    <div class="fld" style="flex:.62"><label>${t('time')}</label><input type="time" name="time" value="${d.time}" required></div></div>
    <div class="fld"><label>${t('service')}</label><div class="svcs">${svcs.map(v=>`<button type="button" class="svc ${v===d.svc?'on':''}" data-a="svcpick" data-v="${esc(v)}">${I(svcIcon(v))}<span>${esc(svcName(v))}</span></button>`).join('')}</div><input type="hidden" name="svc" value="${esc(d.svc)}"></div>
    <div class="row2"><div class="fld"><label>${t('reminder')}</label><select name="remind">${rem.map(r=>`<option value="${r}" ${+d.remind===r?'selected':''}>${t('r_'+r)}</option>`).join('')}</select></div><div class="fld"><label>${t('price')}${t('cur')?' · '+t('cur'):''}</label><input name="price" type="text" inputmode="numeric" dir="ltr" maxlength="12" autocomplete="off" placeholder="${t('optional')}" value="${esc(d.price)}" data-auto="${autoP}"></div></div>
    <div class="fld"><label>${t('notes')}</label><textarea name="notes" maxlength="300" rows="2">${esc(d.notes)}</textarea></div>
    ${a?`<div class="fld"><div class="seg">${['booked','done','cancelled'].map(s=>`<button type="button" data-a="segpick" data-v="${s}" class="${d.status===s?'on':''}">${t(s)}</button>`).join('')}</div><input type="hidden" name="status" value="${d.status}"></div>`:'<input type="hidden" name="status" value="booked">'}
    <div class="btns">${a?`<button class="btn dng" type="button" data-a="delappt" data-id="${id}" aria-label="${t('delete')}">${I('trash')}</button>`:''}<button class="btn pri" type="submit">${I('check')}${t('save')}</button></div>
  </form>`;
  openSheet('L1',html);
}
function submitAppt(f){
  const fd_=new FormData(f);const id=f.dataset.id;
  let cid=fd_.get('cid');
  if(!cid&&!String(fd_.get('name')||'').trim()){toast(t('need_name'));$('[name=name]',f).focus();return}
  const date=fd_.get('date'),time=fd_.get('time');
  if(!time){toast(t('need_time'));return}
  const status=fd_.get('status');
  const clash=S.appts.some(x=>x.id!==id&&x.date===date&&x.time===time&&x.status==='booked');
  if(clash&&status==='booked'&&!f.dataset.warned){f.dataset.warned='1';toast(t('busy'));return}
  if(!cid){const c={id:uid(),name:String(fd_.get('name')).trim(),phone:normDigits(fd_.get('phone')),notes:''};S.customers.push(c);cid=c.id}
  const price=parseInt(normDigits(fd_.get('price')).replace(/[^\d]/g,''),10)||0;
  const rec={id:id||uid(),cid,date,time,svc:fd_.get('svc'),notes:String(fd_.get('notes')||'').trim(),status,remind:+fd_.get('remind')||0,price};
  if(price>0)S.set.prices[rec.svc]=price;
  if(id){const i=S.appts.findIndex(x=>x.id===id);S.appts[i]=rec}else S.appts.push(rec);
  save();closeAll();renderView();toast(t('saved'));
  if(rec.remind&&status==='booked')ensureNotif();
}

/* ---- customer sheets ---- */
function custSheet(id){
  const c=cust(id);if(!c)return;
  const hist=S.appts.filter(a=>a.cid===id).sort((a,b)=>cmp(b,a));
  openSheet('L1',`<div style="display:flex;align-items:center;gap:14px;margin:6px 0 16px"><div class="av lg">${esc([...c.name.trim()][0]||'?').toUpperCase()}</div><div style="min-width:0;flex:1"><h2 style="font-size:20px;font-weight:800">${esc(c.name)}</h2><div dir="ltr" style="color:var(--text-secondary);text-align:start">${esc(c.phone||'')}</div></div>${c.phone?`<a class="rb call" href="tel:${esc(c.phone)}" aria-label="${t('call')}">${I('phone')}</a>`:''}</div>
  ${c.notes?`<p class="hint" style="color:var(--text-secondary);margin-bottom:12px">${esc(c.notes)}</p>`:''}
  <div class="btns" style="margin:0 0 6px"><button class="btn pri" type="button" data-a="newfor" data-id="${id}">${I('plus')}${t('new_appt')}</button><button class="btn sm" type="button" data-a="editcust" data-id="${id}" aria-label="${t('edit')}">${I('edit')}</button></div>
  ${hist.length?`<div class="sec">${t('appts')}</div><div class="list">${hist.map(a=>card(a,true)).join('')}</div>`:''}`);
}
function custForm(id){
  const c=id?cust(id):{name:'',phone:'',notes:''};
  openSheet('L1',`<h2 class="ph">${I(id?'edit':'user')}${t(id?'edit_customer':'new_customer')}</h2>
  <form id="fc" data-id="${id||''}" autocomplete="off">
    <div class="fld"><label>${t('name')}</label><input name="name" maxlength="60" value="${esc(c.name)}" required></div>
    <div class="fld"><label>${t('phone')}</label><input name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" value="${esc(c.phone)}"></div>
    <div class="fld"><label>${t('notes')}</label><textarea name="notes" maxlength="300" rows="2">${esc(c.notes)}</textarea></div>
    <div class="btns">${id?`<button class="btn dng" type="button" data-a="delcust" data-id="${id}" aria-label="${t('delete')}">${I('trash')}</button>`:''}<button class="btn pri" type="submit">${I('check')}${t('save')}</button></div></form>`);
}

/* ---- calendar picker (Jalali for Persian) ---- */
let CAL=null;
function openCal(cur,cb){
  const J=LANG==='fa';const ws={fa:6,ar:6,en:0,tr:1,fr:1,zh:1}[LANG];
  const c=parse(cur);let vy,vm;
  if(J){[vy,vm]=toJ(c.getFullYear(),c.getMonth()+1,c.getDate())}else{vy=c.getFullYear();vm=c.getMonth()+1}
  CAL={J,cb,cur,nav(n){vm+=n;if(vm>12){vm=1;vy++}if(vm<1){vm=12;vy--}draw()}};
  const has=new Set(S.appts.filter(a=>a.status==='booked').map(a=>a.date));
  function draw(){
    let len,first;
    if(J){len=jLen(vy,vm);const g=jToG(vy,vm,1);first=new Date(g[0],g[1]-1,g[2])}else{len=new Date(vy,vm,0).getDate();first=new Date(vy,vm-1,1)}
    const mid=new Date(first.getFullYear(),first.getMonth(),first.getDate()+14);
    const title=new Intl.DateTimeFormat(loc(),{month:'long',year:'numeric'}).format(mid);
    const off=(first.getDay()-ws+7)%7;
    const wd=[...Array(7)].map((_,i)=>`<i>${new Intl.DateTimeFormat(loc(),{weekday:'narrow'}).format(new Date(2024,0,7+((ws+i)%7)))}</i>`).join('');
    const td=todayISO();let cells='<span></span>'.repeat(off);
    for(let k=0;k<len;k++){
      const g=new Date(first.getFullYear(),first.getMonth(),first.getDate()+k),s=iso(g);
      cells+=`<button type="button" class="cd ${s===cur?'sel':''} ${s===td?'td':''} ${s<td?'past':''} ${has.has(s)?'has':''}" data-a="calday" data-v="${s}">${fd(k+1)}</button>`;
    }
    openSheet('L2',`<h2 class="ph">${I('today')}${t('pick_date')}</h2>
    <div class="cal-h"><button class="circ" type="button" data-a="calnav" data-v="-1">${I('chev','pv')}</button><b>${esc(title)}</b><button class="circ" type="button" data-a="calnav" data-v="1">${I('chev','nx')}</button></div>
    <div class="cal-g">${wd}${cells}</div>
    <div class="btns"><button class="btn" type="button" data-a="calday" data-v="${td}">${t('today')}</button><button class="btn" type="button" data-a="calday" data-v="${addDays(td,1)}">${t('tomorrow')}</button></div>`);
  }
  draw();
}

/* ================= actions ================= */
function setStatus(id,st){
  const a=S.appts.find(x=>x.id===id);if(!a)return;
  a.status=st;save();
  // refresh whichever lists are visible
  if(stack.includes('L1')&&$('#L1 .pbody .list')){const cid=a.cid;custSheet(cid)}
  renderView();
}
function delAppt(id){if(!confirm(t('confirm_delete')))return;S.appts=S.appts.filter(a=>a.id!==id);save();closeAll();renderView()}
function delCust(id){if(!confirm(t('confirm_delete_c')))return;S.customers=S.customers.filter(c=>c.id!==id);S.appts=S.appts.filter(a=>a.cid!==id);save();closeAll();renderView()}

document.addEventListener('click',e=>{
  if(e.target.closest('a[href^="tel:"]'))return;
  const el=e.target.closest('[data-a]');if(!el)return;
  const a=el.dataset.a,v=el.dataset.v,id=el.dataset.id;
  switch(a){
    case 'tab':go(v);break;
    case 'fab':apptForm();break;
    case 'open':if(!e.target.closest('.rb'))apptForm(id);break;
    case 'st':e.stopPropagation();setStatus(id,v);break;
    case 'flt':apptFilter=v;$$('.fl').forEach(b=>b.classList.toggle('on',b.dataset.v===v));$('#alist').innerHTML=apptList();break;
    case 'cust':custSheet(id);break;
    case 'newcust':custForm();break;
    case 'editcust':custForm(id);break;
    case 'newfor':apptForm(null,{cid:id});break;
    case 'delappt':delAppt(id);break;
    case 'delcust':delCust(id);break;
    case 'close':closeTop();break;
    case 'langsheet':openSheet('L1',`<h2 class="ph">${I('globe')}${t('language')}</h2>${langGrid()}`);break;
    case 'lang':setLang(v);break;
    case 'svcpick':{const f=el.closest('form');$$('.svc',f).forEach(b=>b.classList.toggle('on',b===el));$('[name=svc]',f).value=v;const pi=$('[name=price]',f);if(pi&&(pi.value===''||pi.dataset.auto==='1')){const pr=S.set.prices[v];pi.value=pr||'';pi.dataset.auto=pr?'1':''}break}
    case 'segpick':{const f=el.closest('form');$$('.seg button',f).forEach(b=>b.classList.toggle('on',b===el));$('[name=status]',f).value=v;break}
    case 'pickdate':{const f=el.closest('form');openCal($('[name=date]',f).value,s=>{$('[name=date]',f).value=s;$('#dlabel').textContent=dateLabel(s);delete f.dataset.warned});break}
    case 'calnav':CAL.nav(+v);break;
    case 'calday':CAL.cb(v);closeSheet('L2');break;
    case 'svcadd':{const i=$('#newsvc'),s=i.value.trim();if(s&&!S.set.custom.includes(s)){S.set.custom.push(s);save();renderView()}break}
    case 'svcdel':S.set.custom.splice(+v,1);save();renderView();break;
    case 'report':openReport();break;
    case 'rmode':REP.mode=v;drawReport();break;
    case 'rnav':REP.anchor=rShift(REP.mode,REP.anchor,+v);drawReport();break;
    case 'rnow':REP.anchor=todayISO();drawReport();break;
    case 'rpick':openCal(REP.anchor,s=>{REP.anchor=s;drawReport()});break;
    case 'rmet':REP.metric=v;drawReport();break;
    case 'notifallow':requestNotif();break;
    case 'notiftest':testNotif();break;
    case 'guide':openWelcome(0);break;
    case 'wnext':if(WI>=WSTEPS.length-1)closeWelcome();else{WI++;renderWelcome()}break;
    case 'wback':if(WI>0){WI--;renderWelcome()}break;
    case 'wskip':closeWelcome();break;
    case 'wperm':requestNotif();break;
    case 'export':exportBackup();break;
    case 'import':$('#file').click();break;
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();const f=e.target;
  if(f.id==='fa')submitAppt(f);
  if(f.id==='fc'){
    const d=new FormData(f),id=f.dataset.id,name=String(d.get('name')).trim();
    if(!name){toast(t('need_name'));return}
    const rec={name,phone:normDigits(d.get('phone')),notes:String(d.get('notes')||'').trim()};
    if(id)Object.assign(cust(id),rec);else S.customers.push(Object.assign({id:uid()},rec));
    save();closeAll();renderView();toast(t('saved'));
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='fcid'){$('#newc').hidden=!!e.target.value}
  if(e.target.id==='rdef'){S.set.remind=+e.target.value;save();if(+e.target.value)ensureNotif()}
  if(e.target.closest('#fa')){const f=e.target.closest('#fa');delete f.dataset.warned}
});
document.addEventListener('input',e=>{
  if(e.target.name==='price')e.target.dataset.auto='';
  if(e.target.id==='qa'){apptQ=e.target.value;$('#alist').innerHTML=apptList()}
  if(e.target.id==='qc'){custQ=e.target.value;$('#clist').innerHTML=custList()}
});

/* ================= backup ================= */
async function exportBackup(){
  const data=JSON.stringify({app:'nobino',v:1,at:new Date().toISOString(),customers:S.customers,appts:S.appts,set:S.set},null,1);
  const name=`nobino-backup-${todayISO()}.json`;
  try{
    const FS=Plug('Filesystem'),SH=Plug('Share');
    if(NATIVE&&FS&&SH){
      await FS.writeFile({path:name,data,directory:'CACHE',encoding:'utf8'});
      const r=await FS.getUri({path:name,directory:'CACHE'});
      await SH.share({title:name,url:r.uri,dialogTitle:t('export')});
    }else{
      const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
    }
    toast(t('export_done'));
  }catch(err){if(!/cancel/i.test(String(err&&err.message)))toast(String(err&&err.message||err))}
}
$('#file').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    const j=JSON.parse(await f.text());
    if(!Array.isArray(j.customers)||!Array.isArray(j.appts))throw 0;
    if(!confirm(t('import_confirm')))return;
    S.customers=j.customers.filter(c=>c&&c.id&&c.name);
    S.appts=j.appts.filter(a=>a&&a.id&&a.cid&&a.date&&a.time);
    if(j.set&&typeof j.set==='object')S.set=Object.assign({lang:S.set.lang,remind:30,custom:[],prices:{}},j.set,{lang:S.set.lang,welcomed:true});
    save();renderView();toast(t('import_ok'));
  }catch(err){toast(t('import_bad'))}
});

/* ================= reminders ================= */
const LN=()=>Plug('LocalNotifications');
const FK='nobino.fired',TEST_ID=999999;
const readFired=()=>{try{return JSON.parse(localStorage.getItem(FK))||{}}catch(e){return{}}};
const hash=s=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)%2000000000+1};

async function notifState(){
  try{
    const ln=LN();
    if(NATIVE&&ln){
      const p=await ln.checkPermissions();let ex=null;
      try{ex=(await ln.checkExactNotificationSetting()).exact_alarm}catch(e){}
      return{ok:p.display==='granted',exact:ex};
    }
    if('Notification' in window)return{ok:Notification.permission==='granted',exact:null,blocked:Notification.permission==='denied'};
  }catch(e){}
  return{ok:false,exact:null,none:true};
}
/* asks the phone for permission (notifications + exact alarms) and re-plans every reminder once it is granted */
async function requestNotif(){
  let ok=false;
  try{
    const ln=LN();
    if(NATIVE&&ln){
      let p=await ln.checkPermissions();
      if(p.display!=='granted')p=await ln.requestPermissions();
      ok=p.display==='granted';
      if(ok){
        try{const e=await ln.checkExactNotificationSetting();if(e.exact_alarm!=='granted'){toast(t('notif_exact'));await ln.changeExactNotificationSetting()}}catch(e){}
        scheduleNotifs();
      }
    }else if('Notification' in window){ok=(await Notification.requestPermission())==='granted'}
  }catch(e){}
  toast(t(ok?'notif_ok':'notif_denied_help'));
  fillNotif();
  return ok;
}
let askedOnce=false;
async function ensureNotif(){
  const s=await notifState();
  if(s.ok){scheduleNotifs();return}
  if(askedOnce||s.blocked||s.none)return;
  askedOnce=true;requestNotif();
}
async function fillNotif(){
  const el=$('#nstat');if(!el)return;
  const s=await notifState();
  const el2=$('#nstat');if(!el2)return;
  el2.className='nstat '+(s.ok?'ok':'off');
  el2.innerHTML='<i></i>'+esc(s.ok?t('notif_on'):t('notif_off'));
  const h=$('#nhint');
  if(h){if(s.ok&&s.exact&&s.exact!=='granted'){h.textContent=t('notif_exact');h.hidden=false}else h.hidden=true}
}
/* web/PWA: Chrome on Android forbids new Notification(); the service worker must show it */
async function webNotify(title,body){
  try{
    if('serviceWorker' in navigator){
      const reg=await navigator.serviceWorker.getRegistration()||await navigator.serviceWorker.ready;
      if(reg&&reg.showNotification){await reg.showNotification(title,{body,icon:'icon-192.png',badge:'icon-192.png',vibrate:[200,100,200],tag:'nobino'});return true}
    }
    new Notification(title,{body,icon:'icon-192.png'});return true;
  }catch(e){return false}
}
async function testNotif(){
  const s=await notifState();
  if(!s.ok){await requestNotif();return}
  try{
    const ln=LN();
    if(NATIVE&&ln){
      await ln.schedule({notifications:[{id:TEST_ID,title:t('app'),body:t('notif_test_body'),schedule:{at:new Date(Date.now()+4000),allowWhileIdle:true},channelId:'nobino'}]});
    }else if(!(await webNotify(t('app'),t('notif_test_body'))))throw new Error(t('notif_denied_help'));
    toast(t('notif_test_sent'));
  }catch(e){toast(String(e&&e.message||e))}
}
let schedQ=Promise.resolve();
function scheduleNotifs(){schedQ=schedQ.then(doSchedule).catch(()=>{});return schedQ}
async function doSchedule(){
  const ln=LN();if(!NATIVE||!ln)return;
  const st=await ln.checkPermissions();if(st.display!=='granted')return;
  const pend=await ln.getPending();
  const old=(pend.notifications||[]).filter(n=>n.id!==TEST_ID);
  if(old.length)await ln.cancel({notifications:old.map(n=>({id:n.id}))});
  const now=Date.now(),was=readFired(),seen={},items=[];
  for(const a of S.appts){
    if(a.status!=='booked'||!a.remind)continue;
    const key=a.id+'|'+a.date+'|'+a.time+'|'+a.remind;
    const first=!was[key];seen[key]=1;
    let at=apptTs(a)-a.remind*60000;
    if(at<=now){
      /* reminder moment already passed: if this booking is new and still ahead, remind right away once */
      if(first&&apptTs(a)>now)at=now+3000;else continue;
    }
    const c=cust(a.cid);
    items.push({id:hash(a.id),title:t('app'),body:t('remind_msg',{name:c?c.name:'',time:fd(a.time)})+' · '+svcName(a.svc),schedule:{at:new Date(at),allowWhileIdle:true},channelId:'nobino',extra:{id:a.id}});
  }
  try{localStorage.setItem(FK,JSON.stringify(seen))}catch(e){}
  items.sort((x,y)=>x.schedule.at-y.schedule.at);
  if(items.length)await ln.schedule({notifications:items.slice(0,200)});
}
const fired=new Set();
function webReminders(){
  if(NATIVE)return;const now=Date.now();
  for(const a of S.appts){
    if(a.status!=='booked'||!a.remind||fired.has(a.id+a.date+a.time))continue;
    const at=apptTs(a)-a.remind*60000;
    if(now>=at&&now<apptTs(a)+3600000){
      fired.add(a.id+a.date+a.time);const c=cust(a.cid);
      const msg=t('remind_msg',{name:c?c.name:'',time:fd(a.time)});
      toast('🔔 '+msg);
      if('Notification' in window&&Notification.permission==='granted')webNotify(t('app'),msg);
    }
  }
}

/* ================= money ================= */
const money=n=>new Intl.NumberFormat(LANG==='fa'?'fa-IR':'en-US').format(Math.round(n||0));
const moneyU=n=>money(n)+(t('cur')?' '+t('cur'):'');

/* ================= report (day / week / month / year, with previous periods) ================= */
const REP={mode:'week',anchor:null,metric:'income'};
const isJ=()=>LANG==='fa';
const WSTART=()=>({fa:6,ar:6,en:0,tr:1,fr:1,zh:1})[LANG];
const g2iso=g=>iso(new Date(g[0],g[1]-1,g[2]));
const dayDiff=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
function jOf(d){const p=parse(d);return toJ(p.getFullYear(),p.getMonth()+1,p.getDate())}
function rRange(m,a){
  const d=parse(a);
  if(m==='day')return{from:a,to:a};
  if(m==='week'){const f=addDays(a,-((d.getDay()-WSTART()+7)%7));return{from:f,to:addDays(f,6)}}
  if(m==='month'){
    if(isJ()){const[jy,jm]=jOf(a);const f=g2iso(jToG(jy,jm,1));return{from:f,to:addDays(f,jLen(jy,jm)-1)}}
    return{from:iso(new Date(d.getFullYear(),d.getMonth(),1)),to:iso(new Date(d.getFullYear(),d.getMonth()+1,0))};
  }
  if(isJ()){const[jy]=jOf(a);return{from:g2iso(jToG(jy,1,1)),to:addDays(g2iso(jToG(jy+1,1,1)),-1)}}
  return{from:iso(new Date(d.getFullYear(),0,1)),to:iso(new Date(d.getFullYear(),11,31))};
}
function rShift(m,a,n){
  if(m==='day')return addDays(a,n);
  if(m==='week')return addDays(a,7*n);
  const d=parse(a);
  if(m==='month'){
    if(isJ()){let[jy,jm]=jOf(a);jm+=n;while(jm>12){jm-=12;jy++}while(jm<1){jm+=12;jy--}return g2iso(jToG(jy,jm,1))}
    return iso(new Date(d.getFullYear(),d.getMonth()+n,1));
  }
  if(isJ()){const[jy]=jOf(a);return g2iso(jToG(jy+n,1,1))}
  return iso(new Date(d.getFullYear()+n,0,1));
}
function rLabel(m,from,to){
  if(m==='day')return dateLabel(from);
  if(m==='week')return fmtDate(from,{day:'numeric',month:'short'})+' – '+fmtDate(to,{day:'numeric',month:'short',year:'numeric'});
  if(m==='month')return fmtDate(addDays(from,14),{month:'long',year:'numeric'});
  return fmtDate(addDays(from,180),{year:'numeric'});
}
const moOf=d=>isJ()?jOf(d)[1]:parse(d).getMonth()+1;
function rBuckets(m,from,to){
  const out=[],days=dayDiff(from,to)+1;
  if(m==='week'||m==='month'){
    for(let i=0;i<days;i++){const d=addDays(from,i);out.push({lab:m==='week'?fmtDate(d,{weekday:'short'}):(i===0||(i+1)%5===0?fd(i+1):''),v:0,n:0})}
  }else{
    let last=-1;
    for(let i=0;i<days;i++){const d=addDays(from,i),mo=moOf(d);if(mo!==last){last=mo;out.push({mo,lab:fd(mo),v:0,n:0})}}
  }
  return out;
}
function openReport(){REP.anchor=todayISO();openSheet('L1','<div id="rep"></div>');drawReport()}
function drawReport(){
  const host=$('#rep');if(!host)return;
  const m=REP.mode,{from,to}=rRange(m,REP.anchor);
  const isCur=rRange(m,todayISO()).from===from;
  const l=S.appts.filter(a=>a.date>=from&&a.date<=to);
  const dn=l.filter(a=>a.status==='done');
  const inc=dn.reduce((x,a)=>x+(+a.price||0),0);
  const cx=l.filter(a=>a.status==='cancelled').length,bk=l.filter(a=>a.status==='booked').length;
  const avg=dn.length?inc/dn.length:0;
  const metric=REP.metric;
  let body='';
  if(!l.length){
    body=empty('chart',t('empty_period'));
  }else if(m==='day'){
    const rows=l.slice().sort(cmp).map(a=>{const c=cust(a.cid)||{name:'—'};
      return `<div class="inv ${a.status}"><b class="it">${fd(a.time)}</b><div class="im"><div class="nm">${esc(c.name)}</div><div class="sv">${I(svcIcon(a.svc))}<span>${esc(svcName(a.svc))}</span><span class="chip ${a.status}">${t(a.status)}</span></div></div><b class="ip">${a.price?esc(money(a.price)):'—'}</b></div>`}).join('');
    body=`<div class="sec">${t('invoice')}</div><div class="card inv-box">${rows}<div class="inv-sum"><span>${t('sum_total')}</span><b>${esc(moneyU(inc))}</b></div></div>`;
  }else{
    const bs=rBuckets(m,from,to);
    for(const a of dn){
      const b=m==='year'?bs.find(x=>x.mo===moOf(a.date)):bs[dayDiff(from,a.date)];
      if(b){b.v+=+a.price||0;b.n++}
    }
    const mx=Math.max(1,...bs.map(b=>metric==='income'?b.v:b.n));
    const bars=bs.map(b=>{const v=metric==='income'?b.v:b.n;const h=v?Math.max(6,Math.round(v/mx*100)):0;return `<div class="bc ${v?'has':''}"><div class="bt"><i style="height:${h}%"></i></div><span>${esc(b.lab)}</span></div>`}).join('');
    body=`<div class="card chart"><div class="seg rp mini">${['income','count'].map(k=>`<button type="button" data-a="rmet" data-v="${k}" class="${metric===k?'on':''}">${t('m_'+k)}</button>`).join('')}</div><div class="bars ${m}">${bars}</div></div>`;
    const grp=(keyFn)=>{const o={};for(const a of dn){const k=keyFn(a);(o[k]=o[k]||{n:0,v:0});o[k].n++;o[k].v+=+a.price||0}return Object.entries(o).sort((x,y)=>y[1].v-x[1].v||y[1].n-x[1].n)};
    const rows=(arr)=>arr.map(([k,o])=>`<div class="brk"><span class="bn">${esc(k)}</span><span class="bq">${fd(o.n)}×</span><b>${esc(moneyU(o.v))}</b></div>`).join('');
    const sv=grp(a=>svcName(a.svc)),cu=grp(a=>(cust(a.cid)||{name:'—'}).name).slice(0,5);
    if(dn.length)body+=`<div class="sec">${t('by_service')}</div><div class="card brks">${rows(sv)}</div><div class="sec">${t('top_cust')}</div><div class="card brks">${rows(cu)}</div>`;
  }
  host.innerHTML=`<h2 class="ph">${I('chart')}${t('report')}</h2>
  <div class="seg rp s4">${['day','week','month','year'].map(k=>`<button type="button" data-a="rmode" data-v="${k}" class="${m===k?'on':''}">${t('p_'+k)}</button>`).join('')}</div>
  <div class="rnav"><button class="circ" type="button" data-a="rnav" data-v="-1" aria-label="‹">${I('chev','pv')}</button><button type="button" class="rlab" ${m==='day'?'data-a="rpick"':''}>${esc(rLabel(m,from,to))}</button><button class="circ" type="button" data-a="rnav" data-v="1" aria-label="›">${I('chev','nx')}</button></div>
  ${isCur?'':`<div class="rnowrow"><button type="button" class="fl on" data-a="rnow">${t('go_now')}</button></div>`}
  <div class="rsum"><div class="big"><small>${t('income')}</small><b>${esc(moneyU(inc))}</b><span>${t('avg')}: ${esc(moneyU(avg))}</span></div>
    <div><b>${fd(dn.length)}</b><span>${t('done')}</span></div><div><b class="er">${fd(cx)}</b><span>${t('cancelled')}</span></div><div><b class="pm">${fd(bk)}</b><span>${t('upcoming')}</span></div></div>
  ${body}`;
}

/* ================= welcome guide (character) ================= */
const WSTEPS=[{img:'body',k:1},{img:'face0',k:2},{img:'face2',k:3,perm:1},{img:'face1',k:4},{img:'face5',k:5}];
let WI=0;
const WEL=()=>$('#welcome');
function openWelcome(i){WI=i||0;renderWelcome();requestAnimationFrame(()=>WEL().classList.add('open'))}
function closeWelcome(){WEL().classList.remove('open');if(!S.set.welcomed){S.set.welcomed=true;save()}}
function renderWelcome(){
  const s=WSTEPS[WI],last=WI===WSTEPS.length-1;
  WEL().innerHTML=`<div class="w-top"><div class="w-dots">${WSTEPS.map((_,i)=>`<i class="${i===WI?'on':i<WI?'past':''}"></i>`).join('')}</div><button class="w-skip" type="button" data-a="wskip">${t('w_skip')}</button></div>
  <div class="w-stage"><i class="w-glow"></i><img class="w-char ${s.img==='body'?'full':'head'}" src="img/${s.img}.webp" alt="" draggable="false"></div>
  <div class="w-card liquid-glass"><h2>${t('w'+s.k+'_t')}</h2><p>${t('w'+s.k+'_p')}</p>
    ${WI===0?`<div class="wl">${LANGS.map(l=>`<button class="lg ${l.c===LANG?'on':''}" type="button" data-a="lang" data-v="${l.c}" dir="${l.dir}">${l.n}</button>`).join('')}</div>`:''}
    ${s.perm?`<button class="btn w-perm" type="button" data-a="wperm">${I('bell')}${t('notif_allow')}</button>`:''}
    <div class="btns">${WI>0?`<button class="btn" type="button" data-a="wback">${t('w_back')}</button>`:''}<button class="btn pri" type="button" data-a="wnext">${last?t('w_start'):t('w_next')}</button></div></div>`;
}

/* ================= icons move softly only when you tap them ================= */
document.addEventListener('pointerdown',e=>{
  const el=e.target.closest('button,a,.hero-i,.empty,.card,h3,.ph,.w-char');
  if(!el||!(el.matches('.w-char')||el.querySelector('.ic')))return;
  el.classList.remove('go');void el.offsetWidth;el.classList.add('go');
  clearTimeout(el._g);el._g=setTimeout(()=>el.classList.remove('go'),1300);
},{passive:true});

/* ================= boot ================= */
applyLang();render();
if(!S.set.welcomed)openWelcome(0);
setInterval(()=>{webReminders();if(tab==='today'&&!stack.length&&!document.hidden){/* keep "today" correct after midnight */const h=$('.hero-t h2');if(h&&h.textContent!==fmtDate(todayISO(),{weekday:'long',day:'numeric',month:'long'}))renderView()}},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){webReminders();if(!stack.length)renderView()}});
setTimeout(()=>{const s=$('#splash');s.classList.add('out');setTimeout(()=>s.remove(),700)},1100);

(async()=>{
  try{
    const ln=LN();
    if(NATIVE&&ln){await ln.createChannel({id:'nobino',name:'Nobino',description:t('reminder'),importance:4,visibility:1,vibration:true});scheduleNotifs()}
    const sb=Plug('StatusBar');if(NATIVE&&sb){sb.setBackgroundColor({color:'#10130D'});sb.setStyle({style:'DARK'})}
    const app=Plug('App');
    if(NATIVE&&app&&app.addListener){
      app.addListener('backButton',()=>{
        if(WEL().classList.contains('open')){if(WI>0){WI--;renderWelcome()}else closeWelcome();return}
        if(stack.length)closeTop();else if(tab!=='today')go('today');else app.exitApp();
      });
      app.addListener('resume',()=>{scheduleNotifs();if(tab==='settings'&&!stack.length)fillNotif()});
    }
  }catch(e){}
})();
if(!NATIVE&&'serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
