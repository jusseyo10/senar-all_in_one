// @ts-nocheck
/* eslint-disable */
/**
 * 도감·스탯 DB 화면 엔진.
 * docs/ui-mapping/mockup-encyclopedia.html 목업의 화면 그리기 코드를 그대로 옮긴 것.
 * 바뀐 점: 데이터(D)는 실제 DB(API)에서 만들어 넘겨받고, 그림은 파일 경로로 쓰며,
 * 스킬 카드 아래 "발동 옵션" 자리는 React 쪽 SkillMicroOpsPanel 이 들어갈 빈 칸(mo-slot)으로 바뀜.
 */
import * as G from "@/lib/growth";
import { sortRingFamiliesOfficial } from "@/lib/guideCatalog";
import { compareHeroes } from "./heroReleaseDates";
import { drawnSparkleSvg, SPARK_GLOW, sparkToneOf, starBandHtml } from "@/components/heroes/heroIconParts";

export interface EncyclopediaHooks {
  /** 스킬 목록을 다시 그릴 때마다 호출. host 에 Micro-Ops 패널을 붙인다. */
  onSkills: (info: { heroId: string; formId: string; formName?: string; tr: number; slots: Array<{ skillId: string; host: HTMLElement }> }) => void;
  /** 왼쪽 위 도구 칸(tools)·프로필 아래 칸(prof) 자리. React 화면을 여기에 붙인다 */
  onHosts?: (hosts: Record<string, HTMLElement>) => void;
}

const A = "/encyclopedia/assets/";

export const ENCYCLOPEDIA_SKELETON = `<div id="app">
  <aside id="left" class="panel">
    <div id="lefttools"></div>
    <div id="roles"></div>
    <div id="rarf"></div>
    <input id="search" placeholder="영웅 이름 검색">
    <div id="kwf"></div>
    <div id="count"></div>
    <div id="list"></div>
  </aside>
  <main id="right">
    <section id="top">
      <div id="prof" class="panel"></div>
      <div id="scol"><div id="stat" class="panel"></div><div id="equip" class="panel"></div></div>
    </section>
    <section id="kwbar" class="panel"></section>
    <section id="bottom">
      <div id="skills" class="panel"></div>
    </section>
  </main>
</div>
<div id="kwpop" class="panel"></div>
<div id="tip"></div>
<div id="ddpop"></div>`;

export function mountEncyclopedia(root: HTMLElement, D: any, hooks: EncyclopediaHooks) {
"use strict";
root.innerHTML = ENCYCLOPEDIA_SKELETON;
const $ = (id) => root.querySelector("#" + id);
const listeners = [];
const on = (t, type, fn, opt) => { t.addEventListener(type, fn, opt); listeners.push(() => t.removeEventListener(type, fn, opt)); };
const moHosts = new Map();
let DIRTY = new Set(D.dirtyHeroIds || []);
const PRIORITY_OPT_HERO_IDS = new Set([
  "101196", "101226", "101206", "101256", "101216",
  "100586", "101896", "101696", "100566", "kr-bael",
  "101876", "101476", "101686", "kr-zenitsu", "101826",
  "100596", "101486", "100536", "101776", "101906",
  "kr-eve", "kr-judas", "kr-tanjiro", "101786", "kr-shinobu",
  "101796", "kr-giyu", "101886",
]);
const slotHosts = new Map();
function attachSlot(container, key) {
  const slot = container.querySelector(`.r-slot[data-key="${CSS.escape(key)}"]`);
  if (!slot) return;
  let host = slotHosts.get(key);
  if (!host) { host = document.createElement("div"); host.className = "r-host r-host-" + key; slotHosts.set(key, host); }
  slot.replaceWith(host);
  hooks.onHosts && hooks.onHosts({ [key]: host });
}
function attachMo() {
  const { h, f } = cur();
  const slots = [];
  root.querySelectorAll("#skills .mo-slot").forEach((slot) => {
    const id = slot.dataset.skill;
    let host = moHosts.get(id);
    if (!host) { host = document.createElement("div"); host.className = "mo-host"; moHosts.set(id, host); }
    slot.replaceWith(host);
    slots.push({ skillId: id, host });
  });
  hooks.onSkills({ heroId: h.id, formId: f.id, formName: f.form, tr: S.tr, slots });
}

/* 영웅 목록 순서(등급 → 각성 → 최신 출시)와 출시일 표: heroReleaseDates.ts */
D.heroes.sort(compareHeroes);
/* 그림 주소는 사이트 안(/...) 또는 https 만 허용하고, 따옴표 등은 이스케이프 */
const IMG=v=>typeof v==='string'&&/^(\/(?!\/)|https:\/\/)/.test(v)?esc(v):'';
const E=D.effects;
const ROLES=['공격형','마법형','방어형','지원형','만능형'];
const SLOT_LABEL={basic:'기본 공격',skill1:'스킬 1',skill2:'스킬 2',skill3:'스킬 3',skill4:'스킬 4',passive:'패시브',passive_2:'패시브 2',awakening:'각성기'};
const QLABEL={Pre:'선행',Interrupt:'끼어들기',Enqueue:'적재'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// 영웅별 키워드 모음 (모든 형태 합산)
D.heroes.forEach(h=>{h.kws=new Set();h.forms.forEach(f=>f.skills.forEach(s=>s.kw.forEach(k=>h.kws.add(k))))});

const S={glOpen:new Set(),rar:'all',slotSets:['','','',''],excl:false,exOpts:null as any,acc:{main:'',mainG:6,ref:'',refG:6},ringPop:'' as ''|'main'|'ref',ringCat:'전체',petLv:3,petPot:[{statKey:'',value:0},{statKey:'',value:0},{statKey:'',value:0},{statKey:'',value:0}],chg:'green',upOff:new Set(),pot:{attack:-1,defense:-1,hp:-1},lv:30,enh:5,role:'all',q:'',filter:new Set(),hero:D.heroes[0].id,form:0,tr:6,gearOn:true,petOpen:false,eqOpen:false,set:'set_6',pet:'',
  presetTab:0,presetsByHero:D.gearPresetsByHero||{},directDraft:null,presetLabel:'',presetStatus:'',presetCompactSubs:[] as Array<{key:string;count:number}>,
  pinned:new Set(),hover:null,open:null,ex:new Set(),off:new Set(),q2:{}};

function exOptsForCur(){
  const {h}=cur();
  if(!S.exOpts||S.exOpts.length!==4)S.exOpts=G.createDefaultExclusiveOptions(h.role);
  return S.exOpts;
}
const SET_DEFAULTS: Record<string,{mains:string[];subs:string[]}>={
  set_1:{mains:['crit_rate','crit_rate','attack_pct','attack_pct'],subs:['speed','attack_flat','attack_pct','crit_rate']}, // 선봉장
  set_2:{mains:['weak_attack_rate','crit_rate','attack_pct','attack_pct'],subs:['speed','weak_attack_rate','crit_rate','crit_damage']}, // 추적자
  set_3:{mains:['defense_pct','defense_pct','damage_reduction','damage_reduction'],subs:['defense_pct','hp_pct','block_rate','effect_resist']}, // 성기사
  set_4:{mains:['defense_pct','defense_pct','damage_reduction','damage_reduction'],subs:['defense_pct','hp_pct','block_rate','effect_resist']}, // 수문장
  set_5:{mains:['defense_pct','defense_pct','damage_reduction','damage_reduction'],subs:['defense_pct','hp_pct','block_rate','effect_resist']}, // 수호자
  set_6:{mains:['weak_attack_rate','crit_rate','attack_pct','attack_pct'],subs:['speed','weak_attack_rate','crit_rate','crit_damage']}, // 암살자
  set_7:{mains:['crit_rate','crit_damage','attack_pct','attack_pct'],subs:['attack_pct','weak_attack_rate','crit_rate','crit_damage']}, // 복수자
  set_8:{mains:['crit_rate','crit_rate','effect_resist','effect_resist'],subs:['speed','crit_rate','effect_hit','effect_resist']}, // 주술사
  set_9:{mains:['defense_pct','defense_pct','damage_reduction','damage_reduction'],subs:['defense_pct','hp_pct','block_rate','effect_resist']}, // 조율자
};
function applySetDefaults(setId:string, overwriteAll:boolean){
  const def=SET_DEFAULTS[setId];
  if(!def)return;
  const gs=gearState();
  if(overwriteAll){
    for(let i=0;i<4;i++)gs[i].main=def.mains[i];
    S.presetCompactSubs=def.subs.map(k=>({key:k,count:4}));
  }else if(!S.presetCompactSubs.length){
    for(let i=0;i<4;i++)gs[i].main=def.mains[i];
    S.presetCompactSubs=def.subs.map(k=>({key:k,count:4}));
  }
}
function defaultCompactSubs4(){
  return [
    {key:'speed',count:4},
    {key:'crit_rate',count:4},
    {key:'crit_damage',count:4},
    {key:'attack_pct',count:4},
  ];
}
function syncCompactSubsToGear(){
  const gs=gearState();
  if(!S.presetCompactSubs.length){
    for(let i=0;i<4;i++)gs[i].subs=[];
    return;
  }
  const dist=G.distributeCompactSubsTo4Gear(S.presetCompactSubs as any);
  for(let i=0;i<4;i++){
    gs[i].subs=dist[i].map(x=>({key:x.key,rolls:x.rolls}));
  }
}
function ensureGearSubsConsistency(){
  const hasAny=[0,1,2,3].some(i=>!!slotSet(i));
  if(!hasAny){
    S.presetCompactSubs=[];
    syncCompactSubsToGear();
    return;
  }
  if(!S.presetCompactSubs.length){
    S.presetCompactSubs=defaultCompactSubs4();
  }else{
    const list=[...S.presetCompactSubs];
    const used=new Set(list.map(x=>x.key));
    while(list.length<4){
      const avail=G.GEAR_SUB_OPTION_SPECS.find(o=>!used.has(o.key));
      if(!avail)break;
      used.add(avail.key);
      list.push({key:avail.key,count:4});
    }
    const norm=G.normalizeSubOptionCounts(list.map(x=>x.count||1));
    S.presetCompactSubs=list.slice(0,6).map((x,i)=>({key:x.key,count:norm[i]}));
  }
  syncCompactSubsToGear();
}
function gearToCompactSubs(){
  const gs=gearState();const m=new Map<string,number>();
  for(let i=0;i<4;i++){
    if(!slotSet(i))continue;
    for(const sb of gs[i].subs){m.set(sb.key,(m.get(sb.key)||0)+1+(sb.rolls||0))}
  }
  return Array.from(m.entries()).map(([key,count])=>({key,count}));
}
function snapEquip(){
  return{
    slotSets:[...S.slotSets],
    excl:!!S.excl,
    exclusiveOptions:exOptsForCur().map(x=>({...x})),
    gear:gearState().map(g=>({main:g.main,subs:g.subs.map(x=>({key:x.key,rolls:x.rolls}))})),
    compactSubOptions:S.presetCompactSubs.map(x=>({...x})),
    acc:{...S.acc},
  };
}
function resetEmptyEquip(){
  S.slotSets=['','','',''];
  S.excl=false;
  S.exOpts=null;
  S.presetCompactSubs=[];
  syncCompactSubsToGear();
  S.acc={main:'',mainG:6,ref:'',refG:6};
}
function applySnap(p){
  if(!p){resetEmptyEquip();return}
  S.slotSets=Array.isArray(p.slotSets)?[...p.slotSets]:['','','',''];
  S.excl=!!p.excl;
  if(Array.isArray(p.exclusiveOptions)&&p.exclusiveOptions.length===4){
    S.exOpts=p.exclusiveOptions.map(x=>({...x}));
  }else{S.exOpts=null}
  if(Array.isArray(p.gear)&&p.gear.length===4){
    S.gear=p.gear.map(g=>({main:g.main,subs:(g.subs||[]).map(x=>({key:x.key,rolls:Number(x.rolls||0)}))}));
  }
  if(S.slotSets.every(s=>!s)){
    S.presetCompactSubs=[];
    syncCompactSubsToGear();
  }else if(Array.isArray(p.compactSubOptions)&&p.compactSubOptions.length>0){
    S.presetCompactSubs=p.compactSubOptions.map(x=>({key:x.key,count:Number(x.count||0)}));
    ensureGearSubsConsistency();
  }else{
    S.presetCompactSubs=gearToCompactSubs();
    ensureGearSubsConsistency();
  }
  S.acc=p.acc?{...p.acc}:{main:'',mainG:6,ref:'',refG:6};
}
function switchPresetTab(nextTab){
  const {h}=cur();
  if(S.presetTab===0&&nextTab!==0){S.directDraft=snapEquip()}
  S.presetTab=nextTab;S.presetStatus='';
  if(nextTab===0){
    if(S.directDraft)applySnap(S.directDraft);
    else resetEmptyEquip();
    S.presetLabel='';
  }else{
    const saved=(S.presetsByHero[h.id]||{})[nextTab];
    if(saved){applySnap(saved);S.presetLabel=saved.label||`프리셋 ${nextTab}`}
    else{
      resetEmptyEquip();
      S.presetLabel=`추천 세팅 ${nextTab}`;
    }
  }
  renderEquip();renderStats();
}

/* 영웅 카드: 크롭 사진 + 직접 그린 반짝이 (+ 옵션 별 줄). 초월 pill 은 없앰 → 상세는 별 줄 (사용자 2026-12-10). 배경은 그대로(밝은 회색) */
function cardHTML(h,{img,stars,sel,big}){
  const tone=sparkToneOf(h.rar);
  const st=stars?starBandHtml(stars.tr,stars.aw,18):'';
  return `<div class="hslot${sel?' sel':''}" data-id="${esc(h.id)}"><div class="ph${h.rc<4?' rare':''}${st?' hasst':''}"><img class="por" src="${IMG(img)}" alt="">
  ${tone?`<div class="glow" style="--g:${SPARK_GLOW[tone]}"></div><div class="spk">${drawnSparkleSvg(tone)}</div>`:''}
  <img class="role" src="${IMG(D.roleIcons[h.role])}"></div>${st}${big?'':`<div class="hn">${esc(h.name)}</div>`}</div>`;
}

/* ---------------- 왼쪽 ---------------- */
const RARS=['구세나','전설 스페셜','전설','희귀'];
function renderRar(){
  const el=$('rarf');
  el.innerHTML=`<span class="lab">등급</span>`+['all',...RARS].map(r=>`<button class="rchip${S.rar===r?' on':''}" data-r="${r}">${r==='all'?'전체':esc(r)}</button>`).join('');
  el.onclick=e=>{const b=e.target.closest('.rchip');if(!b)return;S.rar=b.dataset.r;renderRar();renderList()};
}
function renderRoles(){
  const el=$('roles');
  el.innerHTML=`<button class="rbtn all${S.role==='all'?' on':''}" data-r="all" data-t="전체">전체</button>`+
    ROLES.map(r=>`<button class="rbtn${S.role===r?' on':''}" data-r="${r}" data-t="${r}"><img src="${IMG(D.roleIcons[r])}"></button>`).join('');
  el.onclick=e=>{const b=e.target.closest('.rbtn');if(!b)return;S.role=b.dataset.r;renderRoles();renderList()};
}
function matchHero(h){
  if(S.role!=='all'&&h.role!==S.role)return false;
  if(S.rar!=='all'&&h.rar!==S.rar)return false;
  if(S.q&&!h.name.includes(S.q)&&!(h.fac||'').includes(S.q))return false;
  for(const k of S.filter)if(!h.kws.has(k))return false;
  if(S.dirtyOnly&&!DIRTY.has(h.id))return false;
  if(S.prioOnly&&!PRIORITY_OPT_HERO_IDS.has(h.id))return false;
  return true;
}
function renderKwFilter(){
  const el=$('kwf');
  el.innerHTML=`<span class="lab">키워드</span>`+[...S.filter].map(k=>`<span class="chip on" data-k="${esc(k)}">${effIcon(E[k].n,E[k].c)}${esc(E[k].n)} <span class="x">✕</span></span>`).join('')+
   `<span class="chip add" id="kwadd">＋ 키워드로 찾기</span>`;
  el.onclick=e=>{
    if(e.target.closest('#kwadd')){togglePop();return}
    const c=e.target.closest('.chip.on');if(c){S.filter.delete(c.dataset.k);afterFilter()}
  };
}
function togglePop(force){
  const p=$('kwpop');
  const open=force!==undefined?force:!p.classList.contains('open');
  p.classList.toggle('open',open);if(open)renderPop();
}
function renderPop(){
  const cnt={};D.heroes.forEach(h=>h.kws.forEach(k=>cnt[k]=(cnt[k]||0)+1));
  const cats={};Object.entries(E).forEach(([id,e])=>{(cats[e.c]=cats[e.c]||{o:e.co,l:[]}).l.push(id)});
  const p=$('kwpop');
  p.innerHTML=`<div style="display:flex;justify-content:space-between;margin-bottom:10px"><h2>키워드로 영웅 찾기</h2><span class="sub">여러 개 고르면 모두 가진 영웅만 · 숫자는 영웅 수</span></div>`+
   Object.entries(cats).sort((a,b)=>a[1].o-b[1].o).map(([c,v])=>`<div class="cat"><b>${esc(c)}</b><div>`+
     v.l.sort((a,b)=>(cnt[b]||0)-(cnt[a]||0)).map(k=>`<span class="chip${S.filter.has(k)?' on':''}" data-k="${esc(k)}">${effIcon(E[k].n,E[k].c)}${esc(E[k].n)} <span class="n">${cnt[k]||0}</span></span>`).join('')+`</div></div>`).join('');
  p.onclick=e=>{e.stopPropagation();const c=e.target.closest('.chip');if(!c)return;const k=c.dataset.k;S.filter.has(k)?S.filter.delete(k):S.filter.add(k);renderPop();afterFilter()};
}
function afterFilter(){
  renderKwFilter();renderList();
}
function renderList(){
  const hs=D.heroes.filter(matchHero);
  $('count').innerHTML=`<span>${esc(`영웅 ${hs.length}명`+(S.filter.size?` · 키워드 ${S.filter.size}개 모두 가진 영웅`:''))}</span><span style="display:flex;align-items:center;gap:8px"><label class="dfil" title="우선 최적화 대상 영웅 28인만 보기"><input type="checkbox" class="pfil-ck" ${S.prioOnly?'checked':''}> 최적화 (${PRIORITY_OPT_HERO_IDS.size})</label><label class="dfil" title="Micro-Ops 를 고쳐서 검토가 필요한 영웅만"><input type="checkbox" class="dfil-ck" ${S.dirtyOnly?'checked':''}> 검토 (${DIRTY.size})</label></span>`;
  $('count').querySelector('.pfil-ck').onchange=e=>{S.prioOnly=e.target.checked;renderList()};
  $('count').querySelector('.dfil-ck').onchange=e=>{S.dirtyOnly=e.target.checked;renderList()};
  const el=$('list');
  el.innerHTML=hs.map(h=>`<div class="hrow${h.id===S.hero?' sel':''}" data-id="${esc(h.id)}">${cardHTML(h,{img:h.img,big:1})}<div class="txt2"><div class="nm">${esc(h.name)}${h.forms.some(f=>f.form==='각성')?'<span class="aw">각성</span>':''}${PRIORITY_OPT_HERO_IDS.has(h.id)?'<span title="우선 최적화 대상 영웅 28인" style="margin-left:4px;padding:1px 5px;border-radius:999px;background:#eef2ff;border:1px solid #c7d2fe;color:#4338ca;font-size:10px;font-weight:800;vertical-align:middle">최적화</span>':''}${DIRTY.has(h.id)?'<span class="dty" title="Micro-Ops 검토 필요">DIRTY</span>':''}</div><div class="sb">${esc(h.rar)} · ${esc(h.role)} · ${esc(h.atk)}</div></div></div>`).join('')||'<div class="empty">조건에 맞는 영웅이 없어요.</div>';
  el.onclick=e=>{const c=e.target.closest('.hrow');if(c)selectHero(c.dataset.id)};
}
function selectHero(id){
  S.hero=id;S.form=0;S.pot={attack:-1,defense:-1,hp:-1};S.hover=null;S.ex.clear();
  S.pinned=new Set(S.filter);       // 목록에서 고른 키워드를 상세에 그대로 고정
  const h=cur().h,f=cur().f;
  let first=null;
  if(S.pinned.size){first=f.skills.find(s=>s.kw.some(k=>S.pinned.has(k)));if(first)S.ex.add(first.id)}
  togglePop(false);
  root.querySelectorAll('#list .hrow').forEach(n=>n.classList.toggle('sel',n.dataset.id===id));
  renderDetail();
  $('right').scrollTop=0;
  if(innerWidth<=860&&S.ready)$('right').scrollIntoView({behavior:'smooth'});
  if(first&&S.ready)setTimeout(()=>{const n=root.querySelector(`.sk[data-id="${CSS.escape(first.id)}"]`);if(n)n.scrollIntoView({behavior:'smooth',block:'start'})},60);
}

/* ---------------- 오른쪽 ---------------- */
function cur(){const h=D.heroes.find(x=>x.id===S.hero);return{h,f:h.forms[Math.min(S.form,h.forms.length-1)]}}
function potMax(f){return G.maxPotentialLevel(f.pot,S.tr)}
function renderProfile(){
  const {h,f}=cur();
  const pm=potMax(f);for(const t in S.pot)if(S.pot[t]<0||S.pot[t]>pm)S.pot[t]=pm;
  const aw=f.form==='각성';
  $('prof').innerHTML=cardHTML(h,{img:f.img,stars:{tr:S.tr,aw},big:1})+
   `<div class="meta"><b>${esc(h.name)}</b>${PRIORITY_OPT_HERO_IDS.has(h.id)?' <span title="우선 최적화 대상 영웅 28인" style="padding:1px 6px;border-radius:999px;background:#eef2ff;border:1px solid #c7d2fe;color:#4338ca;font-size:10px;font-weight:800;vertical-align:middle">최적화 대상</span>':''}<br>${esc(h.rar)} · ${esc(h.role)} · ${esc(h.atk)}<br>${esc(h.fac)}</div>
   <div class="ctl">
    ${h.forms.length>1?`<div class="seg" id="formseg">${h.forms.map((x,i)=>`<button data-i="${i}" class="${i===S.form?'on':''}">${esc(x.form)}</button>`).join('')}</div>`:''}
    ${slider('lv','레벨',1,30,S.lv,'Lv.'+S.lv)}
    ${slider('enh','강화',0,5,S.enh,'+'+S.enh)}
    ${slider('tr','초월',0,12,S.tr,S.tr+'초월')}
    <div class="potgrp"><div class="pott">잠재력</div>${[['attack','공격력'],['defense','방어력'],['hp','생명력']].map(([t,l])=>slider('pot-'+t,l,0,pm,S.pot[t],S.pot[t]+'/'+pm)).join('')}</div>
   </div><div class="r-slot" data-key="prof"></div>`;
  attachSlot($('prof'),'prof');
  const p=$('prof');
  p.onclick=e=>{const fb=e.target.closest('#formseg button');if(fb){S.form=+fb.dataset.i;renderDetail()}};
  p.oninput=e=>{
    const r=e.target.closest('input[type=range]');if(!r)return;const k=r.dataset.k,v=+r.value;
    if(k==='tr'){const om=potMax(f);S.tr=v;const pm=potMax(f);
      for(const t in S.pot){S.pot[t]=S.pot[t]===om?pm:Math.min(S.pot[t],pm);const pr=p.querySelector('input[data-k=pot-'+t+']');pr.max=pm;pr.value=S.pot[t];setSl(pr,S.pot[t]+'/'+pm)}
      {const hs=p.querySelector('.hstars');if(hs)hs.outerHTML=starBandHtml(S.tr,f.form==='각성',18)}setSl(r,S.tr+'초월');renderSkills()}
    else if(k.startsWith('pot-')){S.pot[k.slice(4)]=v;setSl(r,v+'/'+potMax(f))}
    else if(k==='lv'){S.lv=v;setSl(r,'Lv.'+v)}
    else if(k==='enh'){S.enh=v;setSl(r,'+'+v)}
    renderStats();
  };
}
function slider(k,label,min,max,val,txt){return `<div class="sl"><div class="slh"><span>${label}</span><b>${txt}</b></div><input type="range" data-k="${esc(k)}" min="${min}" max="${max}" step="1" value="${val}" style="--p:${max>min?(val-min)/(max-min)*100:0}%"></div>`}
function setSl(r,txt){r.parentElement.querySelector('b').textContent=txt;const mn=+r.min,mx=+r.max;r.style.setProperty('--p',(mx>mn?(r.value-mn)/(mx-mn)*100:0)+'%')}
const STATS=[
  ['ATK','공격력','swords',0,1],['defense','방어력','shield',0,1],['hp','생명력','heart',0,1],['speed','속공','speed',0,1],
  ['crit_rate','치명타 확률','crit',1],['crit_damage','치명타 피해','critDamage',1],['weak_attack_rate','약점 공격 확률','target',1],['block_rate','막기 확률','block',1],
  ['effect_hit','효과 적중','stars',1],['effect_resist','효과 저항','resist',1],['damage_reduction','받는 피해 감소','reduce',1],['damage_amplification','피해 증폭','amplify',1],
  ['shred','파쇄','shred',1],['resilience','탄성','resilience',1],['regeneration','재생','regen',1]];
function calc(){
  const {h,f}=cur();
  const sel={...S.pot};
  const scaledBase=G.scaleBaseStatsForLevelAndEnh(f.base,h.wt,S.lv,S.enh);
  const common={weaponType:h.wt,baseStats:scaledBase,transcendenceStats:f.trans,potentials:f.pot,transcendence:S.tr,potentialSelections:sel};
  /* 장비·펫 제외: DB 는 파쇄를 penetration 으로 저장하므로 shred 로 옮겨 준다 (장비 포함 계산과 같은 방식) */
  if(!S.gearOn){const g=G.calculateHeroStats(common);const st={...g.stats};if(st.shred==null)st.shred=Number(st.penetration??0);return{stats:st,base:scaledBase,atkField:g.attackField,res:null}}
  const lo=G.createDefaultLoadout();
  const gs=gearState();const slots=[...lo.weapons,...lo.armors];
  slots.forEach((s,i)=>{const sid=slotSet(i);
    if(!sid){s.setId='';s.mainOptionKey='';s.mainOptionValue=0;s.subRolls=[];return}
    s.setId=sid;s.mainOptionKey=gs[i].main;s.mainOptionValue=mainOpt(i,gs[i].main).defaultValue;s.subRolls=gs[i].subs.map(x=>({key:x.key,rolls:x.rolls}))});
  lo.subOptions=G.computeGearSubTotals(slots);
  lo.exclusiveEquipped=S.excl;
  lo.exclusiveOptions=exOptsForCur();
  lo.heroRole=h.role;lo.petId=S.pet;lo.petSkillLevel=S.petLv;lo.petPotentials=S.petPot.map(x=>({...x}));
  lo.mainAccessoryId=accId(S.acc.main,S.acc.mainG);lo.refinedAccessoryId=accId(S.acc.ref,S.acc.refG);
  const r=G.calculateFinalHeroStats({...common,loadout:lo,gearSets:D.gear,accessories:D.accessories||[],pets:D.pets});
  /* 계산 라이브러리는 무기2·방어구2 의 기초 스탯(공격력·방어력·생명력)을 항상 더하므로, 미착용 부위만큼 빼 준다 */
  const eW=[0,1].filter(i=>!slotSet(i)).length,eA=[2,3].filter(i=>!slotSet(i)).length,FX=G.GEAR_MAX_FIXED;
  if(eW)r.finalStats[r.attackField]-=eW*FX.weaponAtk;
  if(eA){r.finalStats.defense-=eA*FX.armorDef;r.finalStats.hp-=eA*FX.armorHp}
  return{stats:r.finalStats,base:scaledBase,atkField:r.attackField,res:r,lo};
}
function fmt(v,pct){if(v==null||isNaN(v))return'-';return pct?(Math.round(v*10)/10)+'%':Math.round(v).toLocaleString()}
const CAP100=new Set(['crit_rate','weak_attack_rate','effect_hit','effect_resist','block_rate']);
const OVER_SVG='<svg viewBox="0 0 12 14" width="11" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 7l4-4 4 4"/><path d="M2 12l4-4 4 4"/></svg>';
function optKeyToStatRowKey(key){
  if(key==='attack_pct'||key==='attack_flat')return 'ATK';
  if(key==='defense_pct'||key==='defense_flat')return 'defense';
  if(key==='hp_pct'||key==='hp_flat')return 'hp';
  return key||'';
}
function computeStatWeights(){
  const w={};
  if(!S.gearOn)return w;
  const add=(rawKey,pts)=>{const rk=optKeyToStatRowKey(rawKey);if(!rk||pts<=0)return;w[rk]=(w[rk]||0)+pts};
  const gs=gearState();
  for(let i=0;i<4;i++){if(slotSet(i))add(gs[i].main,6)}
  for(const sb of S.presetCompactSubs){add(sb.key,sb.count||0)}
  if(S.excl){for(const eo of exOptsForCur()){if(!eo?.key)continue;add(eo.key,eo.tier==='전설'?4:eo.tier==='희귀'?3:2)}}
  const setCounts=new Map();
  for(let i=0;i<4;i++){const sid=slotSet(i);if(sid)setCounts.set(sid,(setCounts.get(sid)||0)+1)}
  for(const [sid,cnt] of setCounts.entries()){
    const gset=(D.gear||[]).find(g=>g.id===sid);
    if(!gset)continue;
    const statsMap=cnt>=4?gset.four_set_stats:cnt>=2?gset.two_set_stats:null;
    if(!statsMap)continue;
    for(const [sk,sv] of Object.entries(statsMap)){
      if(!sv)continue;
      const sp=G.GEAR_SUB_OPTION_SPECS.find(x=>x.key===sk);
      add(sk,Math.max(2,Math.round(Number(sv)/(sp?.perRoll||4))));
    }
  }
  return w;
}
function renderStats(){
  const {h,f}=cur();const c=calc();const b=c.base;
  const weights=computeStatWeights();
  const rowList=STATS.map(([k,l,ic,pct])=>{
    const key=k==='ATK'?c.atkField:k;
    const label=k==='ATK'?(c.atkField==='magic_attack'?'마법 공격력':'물리 공격력'):l;
    const raw=c.stats[key];const over=CAP100.has(key)&&raw>100;const v=over?100:raw;const base=Number((key==='shred'?(b.shred??b.penetration):b[key])||0);const d=(v||0)-base;
    const dd=pct?Math.round(d*10)/10:Math.round(d);
    const pts=weights[k]||0;
    let rowStyle='';let rowTitle='';
    if(pts>0){
      const t=Math.min(1,Math.pow(Math.min(36,pts)/36,0.82));
      const aL=(0.04+t*0.46).toFixed(3),aM=(0.02+t*0.32).toFixed(3),aR=(0.01+t*0.16).toFixed(3),aB=(0.16+t*0.72).toFixed(3);
      rowStyle=` style="background-image:linear-gradient(90deg,rgba(79,70,229,${aL}) 0%,rgba(99,102,241,${aM}) 55%,rgba(129,140,248,${aR}) 100%);border:1px solid rgba(79,70,229,${aB});border-radius:8px;padding-left:6px;padding-right:6px"`;
      rowTitle=` title="${esc(label)} 옵션 집중도: ${pts}pt"`;
    }
    return `<div class="srow${pct?'':' big'}"${rowStyle}${rowTitle}><img src="${IMG(D.statIcons[ic])}"><span class="l">${label}</span><span class="v">${over?`<span class="ovr" title="실제 ${fmt(raw,pct)} (100% 초과)">${OVER_SVG}+${Math.round((raw-100)*10)/10}%</span>`:''}${fmt(v,pct)}</span><span class="b">${fmt(base,pct)}</span><span class="p${dd>0?'':' z'}">${dd>0?'+'+(pct?dd+'%':dd.toLocaleString()):'+0'}</span></div>`;
  });
  const half=Math.ceil(rowList.length/2);
  const SHD='<div class="shd"><span class="l">스탯</span><span class="v">합산</span><span class="b">기초</span><span class="p">추가</span></div>';
  const rows=`<div class="scol">${SHD}${rowList.slice(0,half).join('')}</div><div class="scol">${SHD}${rowList.slice(half).join('')}</div>`;
  $('stat').innerHTML=`<div class="hd"><h2>Stat</h2><label><input type="checkbox" id="gearOn" ${S.gearOn?'checked':''}> 장비·펫 포함</label></div>
   <div id="sgrid">${rows}</div>
   ${S.lv<30&&!f.base.growth_formula?`<div class="warn" style="color:#64748b">Lv.${S.lv} 표준 레벨 비례 적용 중</div>`:''}
`;
  $('gearOn').onchange=e=>{S.gearOn=e.target.checked;renderStats();renderEquip()};
}

function activeKws(){return S.hover?new Set([S.hover]):S.pinned}
function renderKwBar(){
  const {f}=cur();
  const ks=[...new Set(f.skills.flatMap(s=>s.kw))].sort((a,b)=>(E[a].co-E[b].co)||(E[a].eo-E[b].eo));
  const el=$('kwbar');
  el.innerHTML=`<span class="lab">Keywords</span>`+ks.map(k=>`<span class="chip${S.pinned.has(k)?' on':''}" data-k="${esc(k)}">${effIcon(E[k].n,E[k].c)}${esc(E[k].n)}</span>`).join('')+
   (S.pinned.size?`<button class="clr">고정 해제</button>`:'')+`<span class="hint">마우스를 올리면 해당 스킬 강조 · 클릭하면 고정/해제</span>`;
  el.onmouseover=e=>{const c=e.target.closest('.chip');if(c&&S.hover!==c.dataset.k){S.hover=c.dataset.k;applyHL()}};
  el.onmouseleave=()=>{S.hover=null;applyHL()};
  el.onclick=e=>{
    if(e.target.closest('.clr')){S.pinned.clear();renderKwBar();applyHL();return}
    const c=e.target.closest('.chip');if(!c)return;const k=c.dataset.k;
    S.pinned.has(k)?S.pinned.delete(k):S.pinned.add(k);
    S.hover=null;renderKwBar();applyHL();
  };
}
/* ===== 스킬 카드: 포털 SkillCardDisplay / SkillMicroOpsPanel 양식을 그대로 옮김 ===== */
/* 원본 데이터에 수치가 빠진 초월/강화 문장 보정 (사용자 제공 값) */
const CC_FIX={'아리스|효과 상승 : 지룡의 격노':'효과 상승 : 지룡의 격노 주는 피해량 6%, 물리 공격력 6%'};
D.heroes.forEach(h=>h.forms.forEach(f=>f.skills.forEach(s=>s.cc.forEach(c=>{const k=h.name+'|'+c[3];if(CC_FIX[k])c[3]=CC_FIX[k]}))));
const GLOSS=D.glossary.map(([name,tpl,al,cat])=>({name,detail_template:tpl,aliases:al||[],cat}));
/* 임시 효과 아이콘: 분류(카테고리)별 색·모양. 사용자가 속성별 정확한 아이콘을 주면 EFF_ICON_IMG 에 이름→그림을 넣어 교체 */
const EFF_ICON_IMG={'모든 피해 무효화':A+'eff-dmg-nullify.webp','효과 저항 감소':A+'eff-resist-down.webp'};
const CAT_KIND={'능력치 증가':'buff','스탯 비례 버프':'buff','특수 버프':'buff','생존':'buff','회복&보호막':'heal','디버프 면역&해제':'imm','지속 피해 면역':'imm','행동 제어 면역':'imm',
 '능력치 감소':'debuff','특수 디버프':'debuff','버프 해제':'debuff','지속 피해':'dot','행동 제어':'cc','특수 공격':'atk','피해량 종류':'atk','영웅 고유 효과':'uniq'};
const KIND_STYLE={buff:['#2f9e44','M12 5l6 7h-4v7h-4v-7H6z'],heal:['#0ca678','M10 5h4v5h5v4h-5v5h-4v-5H5v-4h5z'],imm:['#1c7ed6','M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z'],
 debuff:['#e03131','M12 19l-6-7h4V5h4v7h4z'],dot:['#d9480f','M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z'],cc:['#7048e8','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1 4h2v6h-2zm0 8h2v2h-2z'],
 atk:['#f08c00','M5 19l9-9-1-3 4-2 2 2-2 4-3-1-9 9z'],uniq:['#ae3ec9','M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z']};
let CATOF=null;function catOf(n){if(!CATOF){CATOF=new Map();GLOSS.forEach(g=>{if(!g.cat)return;CATOF.set(normKey(g.name),g.cat);g.aliases.forEach(a=>CATOF.set(normKey(String(a)),g.cat))})}return CATOF.get(normKey(n))}
function effKind(name,cat){cat=cat||catOf(String(name));
  if(cat&&CAT_KIND[cat])return CAT_KIND[cat];const n=String(name);if(/감소|하락|저하/.test(n))return 'debuff';if(/증가|상승|강화/.test(n))return 'buff';if(/회복|보호막/.test(n))return 'heal';return 'uniq'}
function effIcon(name,cat){const im=EFF_ICON_IMG[name];if(im)return `<img class="eic" src="${im}" alt="">`;
  const [c,d]=KIND_STYLE[effKind(name,cat)];return `<span class="eic" style="background:${c}"><svg viewBox="0 0 24 24" fill="#fff"><path d="${d}"/></svg></span>`}
/* 대상 아이콘: 자신 / 아군 / 적군 (임시) */
function tgtKind(t){t=String(t||'');if(/적/.test(t))return 'enemy';if(/자신|본인/.test(t)&&!/아군/.test(t))return 'self';return 'ally'}
function tgtIcon(t){const k=tgtKind(t);
  if(k==='self')return '<svg class="tic" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';
  if(k==='ally')return '<svg class="tic" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.4"/><circle cx="17" cy="9" r="2.8"/><path d="M2 20c0-3.8 3.1-6 7-6s7 2.2 7 6z"/><path d="M15.5 14.2c3.7-.3 6.5 1.8 6.5 5.8h-4.5c0-2.4-.7-4.3-2-5.8z"/></svg>';
  return '<svg class="tic" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C7 2 4 5.5 4 10c0 2.6 1.2 4.3 2.5 5.3V19h3v-2h1.5v2h2v-2h1.5v2h3v-3.7C18.8 14.3 20 12.6 20 10c0-4.5-3-8-8-8zm-3.5 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm7 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/></svg>'}
const normKey=n=>(n||'').replace(/\s*\(중첩\)\s*$/,'').replace(/[\[\]\s]/g,'').trim();
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function extractGloss(raw){
  if(!raw)return[];const i=raw.indexOf('부가효과 상세내용');if(i<0)return[];
  const out=[];let c=null;
  for(const r of raw.slice(i+9).split(/\r?\n/)){const ln=r.replace('[ 펼치기 · 접기 ]','').trim();if(!ln)continue;
    if(ln.startsWith('-')){if(c)out.push(c);const t=ln.replace(/^-+\s*/,'').trim();c={name:t,key:normKey(t),lines:[]}}else if(c)c.lines.push(ln)}
  if(c)out.push(c);return out.filter(e=>e.name&&e.lines.length);
}
const NUM="(?<![\\w가-힣.])[-+]?\\d[\\d,]*(?:\\.\\d+)?\\s*(?:%|회|턴|중첩|명|개|초|단계|배)?";
function hl(text,keys){
  if(!text)return'';
  const sorted=[...keys].filter(k=>k.length>=2).sort((a,b)=>b.length-a.length);
  const alt=sorted.map(reEsc).join('|');
  const re=alt?new RegExp(`(\\[[^\\]]+\\]|${alt})|(${NUM})`,'g'):new RegExp(`(${NUM})`,'g');
  let out='',last=0,m;
  while((m=re.exec(text))!==null){
    if(m[0]===''){re.lastIndex++;continue}
    out+=esc(text.slice(last,m.index));const t=m[0];
    if(alt&&m[1]){
      if(t.startsWith('[')&&/(확률|지속|상시|피격|최대|쿨타임)/.test(t))out+=`<span class="c-meta">${hl(t,[])}</span>`;
      else{const ck=t.replace(/^\[|\]$/g,'').replace(/[\uE000-\uE003]/g,'').trim();out+=`<span class="c-eff" data-key="${esc(normKey(ck))}">${esc(t)}</span>`}
    }else out+=`<span class="c-num">${esc(t)}</span>`;
    last=m.index+t.length;
  }
  return out+esc(text.slice(last));
}
function resolveTpl(tpl,texts,name){
  if(!tpl.includes('{{'))return tpl;
  let v=null;
  for(let i=texts.length-1;i>=0;i--){const m=new RegExp(`(?<![가-힣])${reEsc(name)}([^\\n,;]{0,40})`).exec(texts[i]);if(!m)continue;const a=m[1]||'';
    const f={percent:(a.match(/(\d+(?:\.\d+)?)\s*%/)||[])[1],turns:(a.match(/(\d+)\s*턴/)||[])[1],seconds:(a.match(/(\d+)\s*초/)||[])[1],hits:(a.match(/(\d+)\s*회/)||[])[1],stacks:(a.match(/(\d+)\s*중첩/)||[])[1]};
    if(f.percent||f.turns||f.seconds||f.hits||f.stacks){v=f;break}}
  if(!v)return null;let r=tpl;
  if(v.percent)r=r.replace(/\{\{percentage_1\}\}/g,v.percent);if(v.turns)r=r.replace(/\{\{duration_turns_1\}\}/g,v.turns);
  if(v.seconds)r=r.replace(/\{\{seconds_1\}\}/g,v.seconds);if(v.hits)r=r.replace(/\{\{hit_count_1\}\}/g,v.hits);if(v.stacks)r=r.replace(/\{\{stack_count_1\}\}/g,v.stacks);
  return r.includes('{{')?null:r;
}
function glossaryCards(s,upOn=true){
  const C=s.cc.map(([section,lv,target,text])=>({section,lv,target,text}));
  const isAct=c=>c.section==='transcendence'?(c.lv||0)<=S.tr:c.section==='upgrade'?upOn:true;
  const act=C.filter(isAct),lock=C.filter(c=>!isAct(c));
  const at=act.map(c=>c.text),aj=at.join('\n'),lt=lock.map(c=>c.text);
  const has=(t,rn,key)=>t.includes(rn)||t.replace(/\s+/g,'').includes(key);
  const why=(rn,key)=>{const ls=lock.filter(c=>has(c.text,rn,key));if(!ls.length)return null;
    if(ls.some(c=>c.section==='upgrade'))return '스킬 강화 필요';return Math.min(...ls.map(c=>c.lv||2))+'초월 필요'};
  const from=extractGloss(s.raw).map(e=>{const rn=e.name.replace(/\s*\(중첩\)\s*$/,'').replace(/^\[|\]$/g,'').trim();
    if(has(aj,rn,e.key))return e;const w=why(rn,e.key);return w?{...e,lock:w}:e});
  const seen=new Set(from.map(g=>g.key));const out=[...from];
  for(const it of [...GLOSS].sort((a,b)=>b.name.length-a.name.length)){
    const tpl=(it.detail_template||'').trim();if(!tpl)continue;
    if(['회복','고정 피해','방어력 비례 피해','최대 생명력 비례 피해'].includes(it.name))continue;
    const nk=normKey(it.name),ak=it.aliases.map(a=>normKey(String(a)));
    if(seen.has(nk)||ak.some(k=>seen.has(k)))continue;
    const re=new RegExp(`(?<![가-힣])${reEsc(it.name)}`);let r=null,lk=null;
    if(re.test(aj))r=resolveTpl(tpl,at,it.name);
    else if(lt.some(t=>re.test(t))){r=resolveTpl(tpl,lt,it.name);lk=why(it.name,nk)}
    if(!r)continue;
    seen.add(nk);ak.forEach(k=>seen.add(k));out.push(lk?{name:it.name,key:nk,lines:[r],lock:lk}:{name:it.name,key:nk,lines:[r]});
  }
  return [...out.filter(g=>!g.lock),...out.filter(g=>g.lock)];
}
const ICON_CLOCK='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const ICON_ZAP='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>';
const ICON_SPARK=c=>`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/></svg>`;
const TR_ICON={2:A+'tr2.webp',6:A+'tr6.webp'};
const OP_KIND={damage:'데미지',buff_dispel:'버프 해제',debuff_dispel:'디버프 해제',turn_reduce:'턴제 감소',cd_shift:'쿨타임 증감',hp_conversion:'생명력 전환',heal:'회복',shield:'보호막',revive:'부활',status_cc:'행동제어(CC)',status_dot:'지속피해(DoT)',stat_mod:'스탯 버프/디버프',survival:'생존기',passive_trigger:'패시브/연속 발동',custom:'기타'};
const TR_TAG={base:['기본/공통','t-base'],t2_add:['2초월 추가','t-t2'],t6_add:['6초월 추가','t-t6'],t12_add:['12초월 추가','t-t12'],t_variant:['초월 변경(분기)','t-var']};

/* 초월로 바뀌는 값을 기본 스킬 설명에 반영 (보라색). … 로 감싼 부분이 바뀐 값 */
const LOCK_IMG=A+'lock.png';
const TRC_A='',TRC_B='';
const TRC_NUM=/(\d[\d,]*(?:\.\d+)?)\s*(%|턴|회|개|초|레벨|중첩|명)?/g;
const TRC_STOP=new Set(['효과','상승','변경','지속','확률','증가','감소','추가','적용','만큼','피해','대상','자신','적군','아군','모든','시전자','경우']);
function trcWords(t){return (String(t).match(/[가-힣A-Za-z]{2,}/g)||[]).map(w=>w.length>2?w.replace(/(으로|이|가|의|을|를|은|는|로)$/,''):w).filter(w=>w.length>=2&&!TRC_STOP.has(w))}
function trcNums(t){const out=[];let m;TRC_NUM.lastIndex=0;while((m=TRC_NUM.exec(t))){
  const after=t.slice(m.index+m[0].length,m.index+m[0].length+6),before=t.slice(Math.max(0,m.index-8),m.index);
  out.push({i:m.index,len:m[1].length,ulen:m[0].length-m[1].length,v:m[1].replace(/,/g,''),u:m[2]||'',prob:/^\s*확률/.test(after)&&/\[\s*$/.test(before)||/^%?\s*확률\]/.test(t.slice(m.index+m[1].length)),before,after})}return out}
function sufMatch(a,b){a=a.replace(/\s+/g,'');b=b.replace(/\s+/g,'');let k=0;while(k<a.length&&k<b.length&&a[a.length-1-k]===b[b.length-1-k])k++;return k}
function trcEntries(C,upOn){return [...(upOn?C.filter(c=>c.section==='upgrade').map(c=>({...c,isUp:true})):[]),...C.filter(c=>c.section==='transcendence'&&(c.lv||0)<=S.tr)]}
const TRC_KIND=/(상승|변경|피해량증가)$/;
/* 부가효과 카드 수치도 강화(녹색)·초월(보라) 상승값으로 바꿈 */
function adjGloss(gc,C,upOn){
  const ents=trcEntries(C,upOn).map(t=>{const m=t.text.match(/^\s*([가-힣 ]+?)\s*:\s*(.+)$/);const kd=m&&m[1].replace(/\s+/g,'');return m&&TRC_KIND.test(kd)&&kd!=='확률상승'?{body:m[2].trim(),up:!!t.isUp}:null}).filter(Boolean);
  for(const g of gc){const nm=g.name.replace(/\s*\(중첩\)\s*$/,'').replace(/^\[|\]$/g,'').trim();if(nm.length<2)continue;
    const marks=g.lines.map(()=>[]);
    for(const e of ents){const k=e.body.indexOf(nm);if(k<0)continue;const tail=e.body.slice(k+nm.length);
      const ns=trcNums(tail).map(n=>({...n,inc:/^\s*증가/.test(n.after.replace(/^(%|턴|회|개|초|레벨|중첩|명)/,''))}));
      const all=[];g.lines.forEach((l,li)=>trcNums(l).forEach(x=>all.push({...x,li,l})));const taken=new Set();
      ns.forEach((n,ni)=>{const w=(n.before.match(/([가-힣]{2,})[^가-힣]*$/)||[])[1];
        let x=w?all.find(x=>x.u===n.u&&!taken.has(x)&&x.l.slice(Math.max(0,x.i-12),x.i).includes(w)):null;
        if(!x&&!n.inc&&ni===0&&/^\s*$/.test(tail.slice(0,n.i)))x=all.find(x=>x.u===n.u&&!taken.has(x));if(!x)return;taken.add(x);if(x.v===n.v)return;
        marks[x.li]=marks[x.li].filter(r=>r[0]!==x.i);marks[x.li].push([x.i,x.len+x.ulen,n.v+x.l.substr(x.i+x.len,x.ulen),e.up])});
    }
    g.lines=g.lines.map((l,li)=>{let t=l;marks[li].sort((a,b)=>b[0]-a[0]).forEach(([i,len,v,u])=>{t=t.slice(0,i)+(u?'\uE002':TRC_A)+v+(u?'\uE003':TRC_B)+t.slice(i+len)});return t});
  }
}
function applyTrc(C,upOn){
  const tr=trcEntries(C,upOn);
  const base=C.filter(c=>!c.section||c.section==='base').map(c=>({...c,ttext:c.target,mark:[]}));
  for(const t of tr){
    const m=t.text.match(/^\s*([가-힣 ]+?)\s*:\s*(.+)$/);if(!m)continue;const kind=m[1].replace(/\s+/g,''),body=m[2].trim();
    if(kind==='대상수변경'){
      const side=/적/.test(body)?'적':(/아군/.test(body)?'아군':'');
      let gs=base.filter(b=>b.target===t.target&&(!side||b.target.includes(side)));
      if(!gs.length)gs=base.filter(b=>side&&b.target.includes(side)&&/(\d+명|단일|전체|1명)/.test(b.target));
      const seen=new Set();for(const b of gs){if(seen.has(b.target))continue;seen.add(b.target)}
      for(const b of base)if(seen.has(b.target)){
        const nn=body.match(/(\d+)명/),on=b.target.match(/(\d+)명/);
        if(nn&&on&&/^(적군|아군)\s*\d+명/.test(b.target)&&/^(적군|아군)\s*\d+명$/.test(body))b.ttext=b.target.replace(/\d+명/,(t.isUp?'\uE002':TRC_A)+nn[1]+'명'+(t.isUp?'\uE003':TRC_B));
        else b.ttext=(t.isUp?'\uE002':TRC_A)+body+(t.isUp?'\uE003':TRC_B)+(b.target.match(/\(.*\)$/)&&!/\(/.test(body)?b.target.match(/\(.*\)$/)[0]:'');
      }
      continue;
    }
    const inl=body.match(/^(관통|방어 무시)(\s*\d+%)?$/);
    if(kind==='효과추가'&&inl){const word=inl[1];
      for(const b of base){const re=/(\d+회\s*|추가\s*)(?=(?:(?:관통|방어 무시)\s*)*피해)/g;let mm;while((mm=re.exec(b.text))){if(b.text.slice(mm.index,mm.index+mm[0].length+10).includes(word+' 피해')||b.text.slice(mm.index,mm.index+mm[0].length+6).includes(word))continue;const pos=mm.index+mm[1].length;if(!b.mark.some(r=>r[0]===pos&&r[2]===word))b.mark.push([pos,0,word,t.isUp])}}
      continue}
    if(kind==='효과변경'){
      const rn=body.match(/^([가-힣A-Za-z ]+?)(?:이|가)\s.*\[([^\]]+)\]\s*(?:으로|로)\s*변경$/);
      if(rn){const X=rn[1].trim(),Y='['+rn[2].trim()+']';
        for(const b of base){const re=new RegExp(`(?<![가-힣\\[])${reEsc(X)}(?![가-힣])`,'g');let mm;while((mm=re.exec(b.text)))b.mark.push([mm.index,X.length,Y,t.isUp])}
        continue}
      if(!/변경$/.test(body)){let best=null,bs=0;
        for(const b of base){const o=b.text;let k=0;while(k<o.length&&k<body.length&&o[o.length-1-k]===body[body.length-1-k])k++;
          const core=o.slice(o.length-k).replace(/[\s\[\]]/g,'');if(core.length>bs&&core.length>=4&&k<o.length){bs=core.length;best={b,k}}}
        if(best){const o=best.b.text;let p=0;while(p<o.length-best.k&&p<body.length-best.k&&o[p]===body[p])p++;
          best.b.mark.push([p,o.length-best.k-p,body.slice(p,body.length-best.k).trim(),t.isUp])}
        continue}
    }
    if(!TRC_KIND.test(kind))continue;
    const prob=kind==='확률상승';
    const bn=trcNums(body).filter(n=>!/^\s*증가/.test(n.after.replace(/^(%|턴|회|개|초|레벨|중첩|명)/,'')));if(!bn.length)continue;
    const ws=trcWords(body),tw=trcWords(t.target);
    let best=0,cands=[];
    for(const b of base){let sc=ws.filter(w=>b.text.includes(w)).length*2+tw.filter(w=>b.text.includes(w)).length+(b.target===t.target?1:0);
      if(sc>best){best=sc;cands=[b]}else if(sc===best)cands.push(b)}
    if(best<2)continue;
    for(const b of cands){const ln=trcNums(b.text);
      const used=new Set();
      const ctx=(n,x)=>sufMatch(n.before,x.before)+((x.before.match(/([가-힣]{2,})[\s\[(]*$/)||[])[1]&&body.includes(x.before.match(/([가-힣]{2,})[\s\[(]*$/)[1])?3:0);
      const rest=bn.filter(n=>{const eq=ln.find(x=>x.u===n.u&&x.prob===prob&&x.v===n.v&&!used.has(x.i)&&ctx(n,x)>=2);if(eq){used.add(eq.i);return false}return true});
      for(const n of rest){let pick=null,ps=-1;
        for(const x of ln){if(x.u!==n.u||x.prob!==prob||x.v===n.v||used.has(x.i))continue;const sc=ctx(n,x);if(sc>ps){ps=sc;pick=x}}
        if(pick&&!prob&&pick.u!=='턴'&&ps<1&&!(pick.u===''&&pick.v.length>=4))pick=null;
        if(pick)used.add(pick.i);
        if(pick)b.mark=b.mark.filter(r=>r[0]!==pick.i);
        if(pick)b.mark.push([pick.i,pick.len+pick.ulen,n.v.replace(/\B(?=(\d{3})+(?!\d))/g,pick.len>3&&/,/.test(b.text.substr(pick.i,pick.len))?',':'')+b.text.substr(pick.i+pick.len,pick.ulen),t.isUp])}}
  }
  for(const b of base){let t=b.text;b.mark.sort((x,y)=>y[0]-x[0]).forEach(([i,l,v,u])=>{t=t.slice(0,i)+(!l&&i>0&&!/\s/.test(t[i-1])?' ':'')+(u?'\uE002':TRC_A)+v+(u?'\uE003':TRC_B)+(l?'':' ')+t.slice(i+l)});b.text=t;b.changed=b.mark.length>0}
  return base;
}
function trcHTML(h){return h.replace(/\uE000/g,'<span class="trc" title="초월 효과로 변경된 값">').replace(/\uE002/g,'<span class="trc upc" title="스킬 강화로 추가된 효과">').replace(/[\uE001\uE003]/g,'</span>')}
function skillCard(s){
  const upOn=!S.upOff.has(s.id);const keys=new Set();const gc=glossaryCards(s,upOn);
  gc.forEach(g=>{keys.add(g.key);keys.add(g.name.replace(/\s*\(중첩\)\s*$/,'').trim())});GLOSS.forEach(e=>keys.add(e.name));
  const K=[...keys];
  const C=s.cc.map(([section,lv,target,text])=>({section,lv,target,text}));
  const upAdds=(upOn?C.filter(c=>c.section==='upgrade').map(c=>{const m=c.text.match(/^\s*([가-힣 ]{1,10}?)\s*[:：]\s*(.+)$/);
    if(m){if(!/추가$/.test(m[1].replace(/\s+/g,''))||/^(관통|방어 무시)(\s*\d+%)?$/.test(m[2].trim()))return null;return {...c,section:'base',text:m[2].trim(),up:true}}return {...c,section:'base',up:true}}).filter(Boolean):[]);
  C.filter(c=>c.section==='transcendence'&&(c.lv||0)<=S.tr).forEach(c=>{const m=c.text.match(/^\s*([가-힣 ]{1,10}?)\s*[:：]\s*(.+)$/);if(m&&/추가$/.test(m[1].replace(/\s+/g,''))&&!/^(관통|방어 무시)(\s*\d+%)?$/.test(m[2].trim()))upAdds.push({...c,section:'base',text:m[2].trim(),trAdd:c.lv})});
  const merged=applyTrc(C,upOn);for(const u of upAdds){let at=-1;merged.forEach((b,i)=>{if(b.target===u.target)at=i});const it={...u,ttext:u.target,mark:[]};if(at<0)merged.push(it);else merged.splice(at+1,0,it)}
  const groups=[];for(const c of merged){const t=c.target||'대상';const p=groups[groups.length-1];if(p&&p.target===t)p.items.push(c);else groups.push({target:t,ttext:c.ttext||t,isEnemy:t.includes('적'),items:[c]})}
  const ups=C.filter(c=>c.section==='upgrade');
  const tm=new Map();C.filter(c=>c.section==='transcendence').forEach(c=>{const lv=c.lv||2;(tm.get(lv)||tm.set(lv,[]).get(lv)).push(c)});
  const trs=[...tm.entries()].sort((a,b)=>a[0]-b[0]);
  const body=groups.map(g=>`<div class="c-grp"><div class="c-tgt ${g.isEnemy?'enemy':'ally'}">${tgtIcon(g.target)}<span>${trcHTML(esc(g.ttext))}</span></div><ul>${g.items.map(it=>{const note=it.text.startsWith('*');return `<li class="${note?'note':''}${it.up?' upli':''}${it.trAdd?' trli':''}"${it.up?' title="스킬 강화로 추가된 효과"':it.trAdd?` title="${esc(it.trAdd)}초월로 추가된 효과"`:''}>${note?'':`<span class="dash${it.up?' up':it.trAdd?' trn':''}">-</span>`}${trcHTML(hl(it.text,K))}</li>`}).join('')}</ul></div>`).join('')+
   (ups.length?`<div class="c-up${upOn?'':' off'}"><div class="c-uph"><span>스킬 강화 효과</span><button class="uptg${upOn?' on':''}" title="${upOn?'스킬 강화 적용 중 (끄기)':'스킬 강화 미적용 (켜기)'}"><i></i></button></div><div class="c-pad">${ups.map(u=>{const pre=groups.length>1&&u.target&&u.target!==groups[0]?.target;return `<div class="c-ln"><span class="dash up">-</span>${pre?`<span class="c-pre">[${esc(u.target)}]</span>`:''}${hl(u.text,K)}</div>`}).join('')}</div></div>`:'')+
   trs.map(([lv,items])=>{const un=S.tr>=lv;return `<div class="c-tr ${un?'on':'off'}"><div class="c-trh"><span>${TR_ICON[lv]?`<img class="c-tri${un?'':' off'}" src="${TR_ICON[lv]}" alt="">`:ICON_SPARK(un?'#ffd43b':'#64748b')} ${esc(lv)}초월 효과</span>${un?'':`<img class="c-lock" src="${LOCK_IMG}" alt="미해금" title="미해금 (${esc(lv)}초월 필요)">`}</div><div class="c-pad">${items.map(t=>`<div class="c-ln"><span class="dash ${un?'trn':''}">-</span>${un?hl(t.text,K):esc(t.text)}</div>`).join('')}</div></div>`}).join('');
  adjGloss(gc,C,upOn);
  /* 부가효과: 좁으면 설명 아래에 접힌 막대(눌러서 펼침), 카드가 충분히 넓으면 CSS 가 옆에 펼쳐 놓음 (encyclopedia.css .gl-*) */
  const glOpen=S.glOpen.has(s.id);
  const gloss=gc.length?`<div class="c-gl${glOpen?' open':''}"><button type="button" class="gl-bar" title="부가효과 상세내용 펼치기/접기"><span class="c-glt">부가효과 상세내용 (${gc.length})</span><span class="gl-names">${gc.map(g=>esc(g.name)).join(' · ')}</span><span class="gl-tg">${glOpen?'접기 ▲':'펼치기 ▼'}</span></button><div class="gl-body">${gc.map(g=>`<div class="c-gc${g.lock?' off':''}" data-key="${esc(g.key)}" data-name="${esc(g.name)}"><div class="c-gn">${effIcon(g.name)}${esc(g.name)}${g.lock?`<span class="gl-lock" title="${g.lock}"><img src="${LOCK_IMG}" alt="">${g.lock}</span>`:''}</div><div class="c-gd">${g.lines.map(l=>`<p>${trcHTML(hl(l,[]))}</p>`).join('')}</div></div>`).join('')}</div></div>`:'';
  const ops=s.ops.map((op,idx)=>{
    const tag=op.transcendenceTag||'base';const tg=TR_TAG[tag]||TR_TAG.base;
    const rows=op.variants&&op.variants.length?op.variants:[{minTranscendence:0,name:op.name,target:op.target,chancePct:op.chancePct,condition:op.condition,coeffOrValue:op.coeffOrValue}];
    let av=0;rows.forEach((r,i)=>{if(S.tr>=r.minTranscendence)av=i});
    const inact=(tag==='t2_add'&&S.tr<2)||(tag==='t6_add'&&S.tr<6)||(tag==='t12_add'&&S.tr<12);
    const multi=!!(op.variants&&op.variants.length);const q=S.q2[op.id]||op.queueType||'Pre';
    return `<div class="o-blk${inact?' off':''}"><div class="o-hd"><span class="o-no">#${idx+1}</span>
      <select data-op="${esc(op.id)}">${[['Pre','Pre (사전)'],['Interrupt','Interrupt (끼어들기)'],['Enqueue','Enqueue (후속)']].map(([k,l])=>`<option value="${k}"${k===q?' selected':''}>${l}</option>`).join('')}</select>
      <span class="o-kind">${esc(OP_KIND[op.opKind]||op.opKind||'')}</span><span class="o-tag ${tg[1]}">${tg[0]}</span>${inact?`<span class="o-na">(현재 T${S.tr} 미적용)</span>`:''}</div>
      ${rows.map((r,vi)=>{const on=!inact&&(!multi||vi===av);return `<div class="o-row${multi&&on?' sel':''}">${multi?`<div class="o-f w2"><label>적용 초월 ${on?'(선택됨)':''}</label><b>${r.minTranscendence}초월+</b></div>`:''}
        <div class="o-f w3"><label>효과명</label><b>${esc(r.name)}</b></div><div class="o-f w2"><label>대상</label><b>${esc(r.target)}</b></div><div class="o-f w1"><label>확률</label><b>${esc(r.chancePct??'')}%</b></div><div class="o-f w2"><label>조건</label><b>${esc(r.condition)}</b></div><div class="o-f w3"><label>계수/수치</label><b>${esc(r.coeffOrValue)}</b></div></div>`}).join('')}</div>`}).join('');
  const lab=s.kind;
  return `<div class="sk" data-id="${esc(s.id)}"><div class="scard"><div class="c-grid${gc.length?' two':''}"><div class="c-main">
    <div class="c-head"><div class="c-hl"><img class="c-ic" src="${IMG(s.icon)}" alt=""><div><div class="c-tags"><span class="c-kind">${esc(lab)}</span>${s.cd!=null?`<span class="c-cd">${ICON_CLOCK} ${s.cd}초</span>`:''}${s.cost!=null?`<span class="c-aw">${ICON_ZAP} 각성 게이지 ${s.cost}</span>`:''}</div><h4>${esc(s.name)}</h4></div></div>
    </div>
    <div class="c-body">${body}</div></div>${gloss}</div></div>
    <div class="mo-slot" data-skill="${esc(s.id)}"></div></div>`;
}
function effMatches(key,kwIds){for(const k of kwIds){const e=E[k];if(!e)continue;if(normKey(e.n)===key||(e.a||[]).some(a=>normKey(a)===key))return true}return false}
function applyHL(){
  const a=activeKws();const {f}=cur();
  root.querySelectorAll('.sk').forEach(n=>{
    const s=f.skills.find(x=>x.id===n.dataset.id);const hit=a.size&&s.kw.some(k=>a.has(k));
    n.classList.toggle('hit',!!hit);n.classList.toggle('dim',a.size>0&&!hit);
    n.querySelectorAll('.c-eff').forEach(m=>m.classList.toggle('pin',a.size>0&&effMatches(m.dataset.key,a)));
    n.querySelectorAll('.c-gc').forEach(m=>m.classList.toggle('pin',a.size>0&&effMatches(m.dataset.key,a)));
  });
}
function setActiveGloss(card,key){
  card.querySelectorAll('.c-gc').forEach(g=>{const gk=g.dataset.key,gn=g.dataset.name;
    g.classList.toggle('active',key!==null&&(gk===key||gn.includes(key)||key.includes(gk)))});
}
function renderSkills(){
  const {f}=cur();
  const el=$('skills');
  el.classList.toggle('chg-green',S.chg==='green');
  el.innerHTML=`<div class="skhd"><h2>Skill</h2><div class="chgsw" title="초월·스킬 강화로 기존 문장이 바뀐 부분 표시 방식"><span>변경 표시</span><button data-chg="green" class="${S.chg==='green'?'on':''}">글자색</button><button data-chg="hl" class="${S.chg==='hl'?'on':''}">하이라이트</button></div></div><div class="sklist">${f.skills.map(skillCard).join('')}</div>`;
  el.onclick=e=>{
    const cb=e.target.closest('[data-chg]');if(cb){S.chg=cb.dataset.chg;renderSkills();return}
    const sk=e.target.closest('.sk');if(!sk)return;const id=sk.dataset.id;
    if(e.target.closest('.uptg')){S.upOff.has(id)?S.upOff.delete(id):S.upOff.add(id);renderSkills();return}
    if(e.target.matches('.c-use input')){e.target.checked?S.off.delete(id):S.off.add(id);return}
    const gb=e.target.closest('.gl-bar');
    if(gb){const w=gb.parentElement;const on=!w.classList.contains('open');w.classList.toggle('open',on);on?S.glOpen.add(id):S.glOpen.delete(id);gb.querySelector('.gl-tg').textContent=on?'접기 ▲':'펼치기 ▼';return}
    const bar=e.target.closest('.o-bar');
    if(bar){const w=bar.parentElement;const on=!w.classList.contains('ex');w.classList.toggle('ex',on);on?S.ex.add(id):S.ex.delete(id);bar.querySelector('.o-tg').textContent=on?'접기 ▲':'펼치기 ▼';return}
    const ef=e.target.closest('.c-eff');
    if(ef){const card=sk;const k=ef.dataset.key;card._sticky=card._sticky===k?null:k;setActiveGloss(card,card._sticky);
      /* 접혀 있던 부가효과는 효과 이름을 누르면 같이 펼친다 */
      const w=card.querySelector('.c-gl');if(card._sticky&&w&&!w.classList.contains('open')){w.classList.add('open');S.glOpen.add(id);const t=w.querySelector('.gl-tg');if(t)t.textContent='접기 ▲'}}
  };
  el.onmouseover=e=>{const sk=e.target.closest('.sk');if(!sk)return;const ef=e.target.closest('.c-eff'),gc=e.target.closest('.c-gc');
    if(ef)setActiveGloss(sk,ef.dataset.key);else if(gc)setActiveGloss(sk,gc.dataset.key);else setActiveGloss(sk,sk._sticky||null)};
  el.onmouseleave=()=>root.querySelectorAll('.sk').forEach(sk=>setActiveGloss(sk,sk._sticky||null));
  el.onchange=e=>{const s=e.target.closest('select[data-op]');if(s)S.q2[s.dataset.op]=s.value};
  attachMo();
  applyHL();
}
// 키워드 설명 팝업 (키워드 줄·필터 칩)
on(document,'mouseover',e=>{
  const k=e.target.closest('#kwbar .chip,#kwpop .chip,#kwf .chip.on');const tip=$('tip');
  if(!k||!k.dataset.k){tip.style.display='none';return}
  const ef=E[k.dataset.k];let desc='';const {f}=cur();
  for(const sk of f.skills){const g=extractGloss(sk.raw).find(x=>x.key===normKey(ef.n));if(g){desc=g.lines.join(' ');break}}
  if(!desc)desc=(ef.d||'').replace(/\{\{[^}]+\}\}/g,'N');
  tip.innerHTML=`<b>${esc(ef.n)}</b>${esc(desc)}<br><i>${esc(ef.c)}</i>`;tip.style.display='block';
  const r=k.getBoundingClientRect();tip.style.left=Math.min(innerWidth-330,r.left)+'px';tip.style.top=(r.bottom+6)+'px';
});

on(document,'click',e=>{if(S.petOpen&&!e.target.closest('.plist,.ppic')){S.petOpen=false;renderEquip()}});
function cheerParts(p){
  const tg=(p.cheer_target||'').split(/\s*\/\s*/);
  let parts=p.cheer_text.includes('\n')?p.cheer_text.split('\n'):p.cheer_text.split(/,\s*(?![^(]*\))/);
  parts=parts.map(s=>s.trim()).filter(Boolean);
  return parts.map((s,i)=>{let n,d;const m=s.match(/^([^:]+):\s*(.+)$/);
    if(m){n=m[1].trim();d=m[2].trim()}else{n=s.replace(/\s*[\d.]+%?.*$/,'').trim()||s;d=s}
    return {n,d,t:tg.length>1?(tg[i]||tg[tg.length-1]):tg[0]}});
}
/* 장신구: 이름(계열) + 등급(4~6성) 으로 고름 — 예전 영웅 DB 탭과 같은 방식 */
function accFams(){const m=new Map();for(const a of (D.accessories||[])){let f=m.get(a.base_name);if(!f){f={name:a.base_name,cat:a.category,by:{}};m.set(a.base_name,f)}f.by[a.grade]=a}return m}
function accId(name,g){if(!name)return '';const f=accFams().get(name);if(!f)return '';const a=f.by[g]||f.by[6]||Object.values(f.by)[0];return a?a.id:''}
function accHTML(){
  const fams=[...accFams().values()];if(!fams.length)return '';
  const row=(k,label,hint)=>{const nm=S.acc[k],g=S.acc[k+'G'];const a=nm?(D.accessories||[]).find(x=>x.id===accId(nm,g)):null;
    return `<div class="accbox"><div class="c-glt">${label} <span class="sub">${hint}</span></div><div class="accsel">
      <select class="accn" data-k="${esc(k)}"><option value="">-- 미착용 --</option>${fams.map(f=>`<option value="${esc(f.name)}"${f.name===nm?' selected':''}>[${esc(String(f.cat||'').replace(' 장신구',''))}] ${esc(f.name)}</option>`).join('')}</select>
      <select class="accg" data-k="${esc(k)}"${nm?'':' disabled'}>${[6,5,4].map(x=>`<option value="${x}"${x===g?' selected':''}>${x}성</option>`).join('')}</select></div>
      ${a?`<div class="accd">${esc(a.effect_text_6star||'')}</div>`:''}</div>`};
  return `<div class="accrow">${row('main','메인 장신구','6성 10% · 5성 7% · 4성 5%')}${row('ref','세공 장신구','부가 효과만 적용')}</div>`;
}
function petExtraHTML(pet){
  if(!pet)return '';
  const vals=(D.petPotentials||[]).filter(pp=>pp.pet_rarity===pet.rarity&&pp.stat_key==='attack_pct').map(pp=>Number(pp.value)).sort((a,b)=>a-b);
  const ch=vals.length?vals:pet.rarity==='전설'?[7,9,11,13,15,18]:[3,4,5,6,8,10];const mx=ch[ch.length-1];
  const lvs=Object.keys(pet.skill_levels||{}).map(Number).filter(n=>!isNaN(n)).sort((a,b)=>b-a);
  return `<div class="petx"><div class="petxh"><span class="c-glt">펫 스킬 강화</span>
    <select class="petlv">${(lvs.length?lvs:[3,2,1,0]).map(l=>`<option value="${l}"${l===S.petLv?' selected':''}>${l}강</option>`).join('')}</select>
    <span class="c-glt" style="margin-left:10px">펫 잠재능력 4슬롯 <span class="sub">(${esc(pet.rarity)} · ${pet.rarity==='전설'?'별의 결정':'별의 조각'} ${ch[0]}~${mx}%)</span></span>
    <button class="ppmax" data-v="${mx}">올공 ${mx}%×4</button><button class="ppclr">초기화</button></div>
    <div class="ppgrid">${S.petPot.map((sl,i)=>`<div class="ppslot"><select class="ppk" data-i="${i}"><option value="">슬롯 ${i+1}</option>${[['attack_pct','모공%'],['defense_pct','방어%'],['hp_pct','생명%']].map(([k,l])=>`<option value="${k}"${k===sl.statKey?' selected':''}>${l}</option>`).join('')}</select>
      <select class="ppv" data-i="${i}" data-ch="${ch.join(',')}"${sl.statKey?'':' disabled'}>${ch.map(v=>`<option value="${v}"${v===(sl.value||ch[0])?' selected':''}>+${v}%</option>`).join('')}</select></div>`).join('')}</div></div>`;
}
function badgesHTML(c){
  if(!c.res)return '';
  const sets=c.res.activeSets.map(x=>`<span class="bset">${esc(x.set.name)} ${x.pieces}세트: ${esc(String(x.text||'').replace(/\n/g,' · '))}</span>`);
  const bs=c.res.activePassiveBadges.map(b=>`<span class="bpas">[${esc(b.source)}] ${esc(b.label)} — ${esc(String(b.detail||'').replace(/\n/g,' '))}</span>`);
  if(!sets.length&&!bs.length)return '';
  return `<div class="badges"><div class="c-glt">적용 중인 세트·장신구·펫 효과</div><div class="bwrap">${sets.join('')}${bs.join('')}</div></div>`;
}
function petHTML(pet,g){
  const pic=pet?`<img src="${IMG(pet.img)}" alt="">`:'<span class="pnone">+</span>';
  const st=pet?[['swords','공격력',pet.attack_bonus],['shield','방어력',pet.defense_bonus],['heart','생명력',pet.hp_bonus]]
    .map(([ic,l,v])=>`<div class="pst"><img src="${IMG(D.statIcons[ic])}"><span>${l}</span><b>${Number(v||0).toLocaleString()}</b></div>`).join(''):'<div class="sub">펫을 고르면 기초 스탯이 보여요</div>';
  const ch=pet?cheerParts(pet).map(c=>`<div class="c-gc"><div class="c-gn">${effIcon(c.n)}${esc(c.n)}</div><div class="c-gd"><p><span class="ptg ${tgtKind(c.t)}">${tgtIcon(c.t)}${esc(c.t)}</span> ${hl(c.d,[])}</p></div></div>`).join(''):'';
  const list=S.petOpen?`<div class="plist">${['',...D.pets.map(p=>p.id)].map(id=>{const p=D.pets.find(x=>x.id===id);
    return `<button class="popt${(S.pet||'')===id?' on':''}" data-p="${esc(id)}">${p?`<img src="${IMG(p.img)}" alt="">`:'<span class="pnone">×</span>'}<span>${p?esc(p.name):'펫 없음'}</span>${p?`<i>${esc(p.rarity)}</i>`:''}</button>`}).join('')}</div>`:'';
  return `<div class="petrow"><div class="pcol"><div class="c-glt">펫</div><button class="ppic" title="펫 고르기">${pic}</button><div class="pname">${pet?esc(pet.name):'펫 없음'}${pet?` <i>${esc(pet.rarity)}</i>`:''}</div></div>
   <div class="pstats"><div class="c-glt">기초 스탯</div>${st}</div>
   <div class="pcheer"><div class="c-glt">응원 효과</div>${ch||'<div class="sub">없음</div>'}</div>
${list}</div>`;
}
function mainList(i){return i<2?G.WEAPON_MAIN_OPTIONS:G.ARMOR_MAIN_OPTIONS}
function mainOpt(i,k){return mainList(i).find(o=>o.key===k)||mainList(i)[0]}
const SUBSHORT={speed:'속공',attack_pct:'공격%',defense_pct:'방어%',hp_pct:'생명%',crit_rate:'치확',crit_damage:'치피',weak_attack_rate:'약공',block_rate:'막기',effect_hit:'효적',effect_resist:'효저',attack_flat:'공격',defense_flat:'방어',hp_flat:'생명'};
function SICON(p){const k=(p||'').replace(/^.*stat-|\.png$/g,'');return D.statIcons[k]!=null?IMG(D.statIcons[k]):''}
function ddBtn(i,j,o,short){return `<button class="dd" data-g="${i}"${j!=null?` data-s="${j}"`:''} title="${esc(o.label)}"><img src="${SICON(o.iconPath)}" alt=""><span>${esc(short||o.label)}</span><i>▾</i></button>`}
function openDD(btn){
  const i=+btn.dataset.g,j=btn.dataset.s!=null?+btn.dataset.s:null;const gs=gearState()[i];
  let opts,cur;
  if(j==null){opts=mainList(i);cur=gs.main}else{const taken=new Set(gs.subs.filter((_,x)=>x!==j).map(x=>x.key));opts=G.GEAR_SUB_OPTION_SPECS.filter(o=>!taken.has(o.key));cur=gs.subs[j].key}
  const pop=$('ddpop');
  pop.innerHTML=opts.map(o=>{const v=j==null?o.defaultValue:o.perRoll;const u=o.unit==='%'?'%':'';
    return `<button class="ddo${o.key===cur?' on':''}" data-k="${o.key}"><img src="${SICON(o.iconPath)}" alt=""><span>${esc(o.label)}</span><em>${j==null?'':'1회 '}${v.toLocaleString()}${u}</em></button>`}).join('');
  const r=btn.getBoundingClientRect();pop.style.display='block';
  const w=Math.max(r.width,190);let left=Math.min(r.left,window.innerWidth-w-8);
  let top=r.bottom+4;const h=Math.min(pop.scrollHeight,320);if(top+h>window.innerHeight-8)top=Math.max(8,r.top-h-4);
  Object.assign(pop.style,{left:left+'px',top:top+'px',width:w+'px'});
  pop.onclick=e=>{const b=e.target.closest('.ddo');if(!b)return;if(j==null)gs.main=b.dataset.k;else gs.subs[j].key=b.dataset.k;pop.style.display='none';renderEquip();renderStats()};
}
on(document,'click',e=>{const pop=$('ddpop');if(!pop||pop.style.display!=='block')return;if(!e.target.closest('#ddpop,.dd'))pop.style.display='none'});
on(window,'scroll',()=>{const p=$('ddpop');if(p)p.style.display='none'},true);
function subSpec(k){return G.GEAR_SUB_OPTION_SPECS.find(s=>s.key===k)}
function gearState(){
  if(!S.gear){const d=G.createDefaultLoadout();const m=[...d.weapons,...d.armors].map(s=>s.mainOptionKey);
    S.gear=m.map(k=>({main:k,subs:G.createDefaultSubRolls('dps').map(x=>({...x}))}))}
  return S.gear;
}
function gearCard(i,g){
  const gs=gearState()[i];const mo=mainOpt(i,gs.main);const used=gs.subs.reduce((a,b)=>a+b.rolls,0);
  const fv=(v,u)=>u==='%'?v+'%':v.toLocaleString();
  const subs=gs.subs.map((s,j)=>{const sp=subSpec(s.key);const taken=new Set(gs.subs.filter((_,x)=>x!==j).map(x=>x.key));
    return `<div class="gsub">${ddBtn(i,j,sp,SUBSHORT[s.key])}
      <select data-g="${i}" data-s="${j}" class="gsr" title="강화 횟수">${[0,1,2,3,4,5].map(r=>`<option value="${r}"${r===s.rolls?' selected':''}${r-s.rolls>5-used?' disabled':''}>+${r}</option>`).join('')}</select>
      <b>${fv(sp.perRoll*(1+s.rolls),sp.unit)}</b></div>`}).join('');
  const sid=slotSet(i);const sg=sid?D.gear.find(x=>x.id===sid):null;
  const sel=`<select class="gsetsel" data-g="${i}" title="이 부위 세트 (미착용 가능 · 2+2 세트 등)"><option value=""${sid?'':' selected'}>미착용</option>${D.gear.map(x=>`<option value="${esc(x.id)}"${x.id===sid?' selected':''}>${esc(x.name)}</option>`).join('')}</select>`;
  const nm=i<2?'무기 '+(i+1):'방어구 '+(i-1);
  if(!sg)return `<div class="gcard empty"><div class="ghd"><span class="gimg0"></span><b>${nm}</b>${sel}</div><div class="gempty">미착용</div></div>`;
  return `<div class="gcard"><div class="ghd"><img src="${IMG(sg.icon)}"><b>${nm}</b>${sel}<span class="grl">강화 ${used}/5</span></div>
    <div class="glab">기초 스탯</div><div class="gbase">${(i<2?[['swords','공격력',G.GEAR_MAX_FIXED.weaponAtk]]:[['shield','방어력',G.GEAR_MAX_FIXED.armorDef],['heart','생명력',G.GEAR_MAX_FIXED.armorHp]]).map(([ic,l,v])=>`<span title="${l}"><img src="${IMG(D.statIcons[ic])}" alt="">${l} <b>${v.toLocaleString()}</b></span>`).join('')}</div>
    <div class="glab">주옵션</div>
    <div class="gmain">${ddBtn(i,null,mo)}<b>${fv(mo.defaultValue,mo.unit)}</b></div>
    <div class="glab">부옵션</div>${subs}</div>`;
}
/* 부위별 장비 세트 ('' = 미착용) */
function slotSet(i){return S.slotSets[i]||''}
function setSummary(g){
  const ids=[0,1,2,3].map(slotSet).filter(Boolean);if(!ids.length)return '<span class="gnone">장비 없음</span>';const cnt={};ids.forEach(id=>cnt[id]=(cnt[id]||0)+1);
  return Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(([id,n])=>{const x=D.gear.find(y=>y.id===id)||g;return `<img src="${IMG(x.icon)}" alt="">${esc(x.name)} ${n}세트`}).join(' + ');
}
function renderEquip(){
  const {h}=cur();const c=calc();
  const lo=c.lo||G.createDefaultLoadout();
  const g=D.gear.find(x=>x.id===S.set)||D.gear[0];
  const OPT={crit_rate:'치명타 확률',crit_damage:'치명타 피해',damage_reduction:'받는 피해 감소',hp_pct:'생명력%'};
  const slot=(n,s)=>`<div class="eq"><img src="${IMG(g.icon)}"><div><b>${n}</b>${esc(g.name)} · ${OPT[s.mainOptionKey]||s.mainOptionKey} ${s.mainOptionValue}%</div></div>`;
  const pet=D.pets.find(p=>p.id===S.pet);
  const badges=c.res?c.res.activePassiveBadges.map(b=>`<div class="badge"><b>${esc(b.source)}</b>${esc(b.label)} — ${esc(b.detail)}</div>`).join(''):'';
  $('equip').className='panel';
  const gsum=gearState().map((x,i)=>{if(!slotSet(i))return '';const o=mainOpt(i,x.main);return `<span class="gchip" title="${i<2?'무기 '+(i+1):'방어구 '+(i-1)}: ${esc(o.label)}"><img src="${SICON(o.iconPath)}" alt="">${esc(o.label)} <b>${o.unit==='%'?o.defaultValue+'%':o.defaultValue.toLocaleString()}</b></span>`}).join('');
  const heroPresets=S.presetsByHero[h.id]||{};
  const presetBarHTML=`<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;padding:8px 10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0">
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
      <button type="button" class="ep-tab" data-ptab="0" style="padding:4px 10px;border-radius:7px;font-size:12px;font-weight:700;border:1px solid ${S.presetTab===0?'#334155':'#cbd5e1'};background:${S.presetTab===0?'#0f172a':'#fff'};color:${S.presetTab===0?'#fff':'#334155'}">직접 세팅 (1회성)</button>
      ${[1,2,3].map(n=>{const has=Boolean(heroPresets[n]);const on=S.presetTab===n;
        return `<button type="button" class="ep-tab" data-ptab="${n}" style="padding:4px 10px;border-radius:7px;font-size:12px;font-weight:700;border:1px solid ${on?'#4f46e5':has?'#a5b4fc':'#cbd5e1'};background:${on?'#4f46e5':has?'#eef2ff':'#fff'};color:${on?'#fff':has?'#3730a3':'#475569'}">프리셋 ${n}${has?` · ${esc(heroPresets[n].label||'저장됨')}`:''}</button>`}).join('')}
    </div>
    ${S.presetTab>0?`<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
      <input type="text" class="ep-lbl" value="${esc(S.presetLabel||'')}" placeholder="프리셋 이름 (예: PvP 속공)" style="padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;font-size:12px;width:155px;background:#fff">
      <button type="button" class="ep-save" style="padding:4px 10px;border-radius:6px;background:#4f46e5;color:#fff;font-size:12px;font-weight:700;border:none;cursor:pointer">프리셋 ${S.presetTab} 저장</button>
      ${heroPresets[S.presetTab]?`<button type="button" class="ep-del" style="padding:4px 8px;border-radius:6px;background:#fff1f2;color:#be123c;font-size:12px;font-weight:700;border:1px solid #fecdd3;cursor:pointer">삭제</button>`:''}
      ${S.presetStatus?`<span style="font-size:11px;font-weight:700;color:#059669">${esc(S.presetStatus)}</span>`:''}
    </div>`:'<span style="font-size:11px;color:#64748b">1회성 테스트용 (DB에 저장되지 않음)</span>'}
  </div>`;

  const ringBgCss=(cat:string)=>{
    if(cat.includes('전설 생존'))return 'linear-gradient(180deg,#fcd34d 0%,#fbbf24 50%,#f97316 100%)';
    if(cat.includes('특수 패시브'))return 'linear-gradient(180deg,#c084fc 0%,#9333ea 50%,#3730a3 100%)';
    if(cat.includes('기본 공격'))return 'linear-gradient(180deg,#34d399 0%,#10b981 50%,#065f46 100%)';
    return 'linear-gradient(180deg,#e2e8f0 0%,#cbd5e1 100%)';
  };
  const famsMap=accFams();
  const sortedRings=sortRingFamiliesOfficial(Array.from(famsMap.values()).map((f:any)=>({base_name:f.name,category:f.cat,byGrade:f.by})));
  const ringBtn=(target:'main'|'ref',badge:string)=>{
    const nm=S.acc[target];const gr=S.acc[target+'G']||6;
    const fam=nm?famsMap.get(nm):null;
    const item=fam?(fam.by[gr]||fam.by[6]||Object.values(fam.by)[0]):null;
    const active=S.ringPop===target;
    const bg=fam?ringBgCss(fam.cat):'#fff';
    return `<button type="button" class="ring-btn" data-rt="${target}" title="${target==='main'?'메인 장신구':'세공 장신구'}${nm?` (${gr}성 ${nm})`:' (미착용)'}" style="position:relative;width:42px;height:42px;border-radius:10px;border:2px solid ${active?'#4f46e5':fam?'#fbbf24':'#cbd5e1'};background:${bg};display:flex;align-items:center;justify-content:center;padding:3px;cursor:pointer;flex-shrink:0">
      <span style="position:absolute;top:-5px;left:-5px;background:${target==='main'?'#1e293b':'#475569'};color:#fff;font-size:9px;font-weight:900;padding:1px 4px;border-radius:4px;line-height:1.1">${badge}</span>
      ${item&&item.image_path?`<img src="${esc(item.image_path)}" alt="${esc(nm)}" style="width:100%;height:100%;object-fit:contain">`:`<span style="font-size:15px;font-weight:800;color:#94a3b8">+</span>`}
      ${fam?`<span style="position:absolute;bottom:-4px;right:-4px;background:#0f172a;color:#fbbf24;font-size:9px;font-weight:900;padding:1px 4px;border-radius:4px;line-height:1.1">${gr}★</span>`:''}
    </button>`;
  };
  const ringPickerHTML=()=>{
    if(!S.ringPop)return '';
    const target=S.ringPop;
    const curG=S.acc[target+'G']||6;
    const curNm=S.acc[target];
    const cats=[{id:'전체',label:'전체'},{id:'전설 생존 장신구',label:'전설'},{id:'특수 패시브 장신구',label:'희귀'},{id:'기본 공격 효과 장신구',label:'고급'},{id:'능력치·유틸 장신구',label:'일반'}];
    return `<div style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px;box-shadow:0 10px 25px rgba(15,23,42,0.08)">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px">
        <span style="font-size:12px;font-weight:800;color:#1e293b">${target==='main'?'메인 장신구 선택':'세공 장신구 선택'}</span>
        <div style="display:flex;align-items:center;gap:4px">
          ${[6,5,4].map(g=>`<button type="button" class="ring-grade" data-rg="${g}" style="padding:2px 8px;border-radius:5px;border:none;font-size:11px;font-weight:800;cursor:pointer;background:${curG===g?'#f59e0b':'#f1f5f9'};color:${curG===g?'#fff':'#475569'}">${g}성</button>`).join('')}
          <button type="button" class="ring-clear" style="padding:2px 8px;border-radius:5px;border:1px solid #fecdd3;background:#fff1f2;color:#be123c;font-size:11px;font-weight:700;cursor:pointer">해제</button>
          <button type="button" class="ring-close" style="padding:2px 6px;border:none;background:transparent;color:#64748b;font-size:13px;font-weight:800;cursor:pointer">✕</button>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px">
        ${cats.map(c=>`<button type="button" class="ring-cat" data-rc="${esc(c.id)}" style="padding:2px 8px;border-radius:5px;border:none;font-size:11px;font-weight:700;cursor:pointer;background:${S.ringCat===c.id?'#4f46e5':'#f1f5f9'};color:${S.ringCat===c.id?'#fff':'#475569'}">${c.label}</button>`).join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px;max-height:210px;overflow-y:auto;padding-right:2px">
        ${sortedRings.filter((rf:any)=>S.ringCat==='전체'||rf.category===S.ringCat).map((rf:any)=>{
          const isPicked=curNm===rf.base_name;
          const item=rf.byGrade[curG]||rf.byGrade[6]||Object.values(rf.byGrade)[0];
          const desc=item?.effect_text_6star||'';
          return `<button type="button" class="ring-pick" data-rn="${esc(rf.base_name)}" title="${curG}성 ${esc(rf.base_name)}${desc?' — '+esc(desc):''}" style="aspect-ratio:1/1;border-radius:8px;border:${isPicked?'2px solid #f59e0b':'1px solid rgba(255,255,255,0.45)'};box-shadow:${isPicked?'0 0 0 2px rgba(245,158,11,0.35)':'none'};background:${ringBgCss(rf.category)};display:flex;align-items:center;justify-content:center;padding:4px;cursor:pointer">
            ${item?.image_path?`<img src="${esc(item.image_path)}" alt="${esc(rf.base_name)}" style="width:100%;height:100%;object-fit:contain">`:`<span style="font-size:11px;font-weight:800;color:#fff">${esc(rf.base_name.slice(0,2))}</span>`}
          </button>`;
        }).join('')}
      </div>
    </div>`;
  };

  const presetGearBuilderHTML=()=>{
    const gs=gearState();
    const hasAnyGear=[0,1,2,3].some(i=>!!slotSet(i));
    const countsArr=S.presetCompactSubs.map(x=>x.count||1);
    const totalRolls=countsArr.reduce((a,b)=>a+b,0);
    const enhRolls=Math.max(0,totalRolls-16);
    const usedKeys=new Set(S.presetCompactSubs.map(x=>x.key));
    const exList=exOptsForCur();
    const exTiers=['전설','희귀','고급'];
    const isSupTank=h.role==='방어형'||h.role==='지원형';
    const atkLabel=h.wt===102?'마법 공격력':'물리 공격력';
    const tierStyle=(t)=>t==='전설'?'background:#fefce8;border-color:#fde047;color:#a16207':t==='희귀'?'background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8':'background:#f0fdf4;border-color:#bbf7d0;color:#15803d';
    return `<div style="border:1px solid #c7d2fe;border-radius:10px;padding:10px;background:#f8fafc;margin-bottom:10px">
      <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:6px">세트 &amp; 장신구 (세트 클릭 시 4부위 일괄 적용 · 오른쪽 주/세 클릭 시 반지 선택)</div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <div class="sets" style="margin-bottom:0"><button data-s="" data-t="모두 미착용" class="${!hasAnyGear?'on':''} none">✕</button>${D.gear.map(x=>`<button data-s="${esc(x.id)}" data-t="${esc(x.name)}" class="${[0,1,2,3].every(i=>slotSet(i)===x.id)?'on':''}"><img src="${IMG(x.icon)}"></button>`).join('')}</div>
        <div style="display:flex;align-items:center;gap:8px">${ringBtn('main','주')}${ringBtn('ref','세')}</div>
      </div>
      ${ringPickerHTML()}
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:10px">
        ${[0,1,2,3].map(i=>{const nm=i<2?'무기 '+(i+1):'방어구 '+(i-1);const sid=slotSet(i);
          return `<div style="background:${sid?'#fff':'#f1f5f9'};border:1px solid #e2e8f0;border-radius:8px;padding:6px;opacity:${sid?1:0.75}">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:700;color:#64748b;margin-bottom:4px"><span>${nm}</span>
              <select class="gsetsel" data-g="${i}" style="font-size:10px;border:1px solid #cbd5e1;border-radius:4px;padding:1px 3px;background:#fff"><option value=""${sid?'':' selected'}>미착용</option>${D.gear.map(x=>`<option value="${esc(x.id)}"${x.id===sid?' selected':''}>${esc(x.name)}</option>`).join('')}</select>
            </div>
            ${sid?`<select class="pmain" data-g="${i}" style="width:100%;font-size:11px;font-weight:700;border:1px solid #cbd5e1;border-radius:5px;padding:3px 4px;background:#fff">
              ${mainList(i).map(o=>`<option value="${esc(o.key)}"${o.key===gs[i].main?' selected':''}>${esc(o.label)} +${o.defaultValue}${o.unit==='%'?'%':''}</option>`).join('')}
            </select>`:`<div style="font-size:11px;color:#94a3b8;font-weight:600;padding:4px 2px">미착용</div>`}
          </div>`}).join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start;border-top:1px solid #e2e8f0;padding-top:10px">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px">
            <span style="font-size:11px;font-weight:800;color:${!hasAnyGear?'#64748b':totalRolls===36?'#15803d':'#475569'}">${!hasAnyGear?'부옵션 0종 · 장비 미착용':`부옵션 ${S.presetCompactSubs.length}종 · 합계 ${totalRolls}/36 (기본 16 + 강화 ${enhRolls}/20)`}</span>
            ${hasAnyGear&&S.presetCompactSubs.length<6?`<button type="button" class="psub-add" style="padding:2px 8px;border-radius:6px;border:1px solid #a5b4fc;background:#eef2ff;color:#3730a3;font-size:10px;font-weight:800;cursor:pointer;flex-shrink:0">+ 부옵션 추가 (${S.presetCompactSubs.length}/6)</button>`:''}
          </div>
          ${!hasAnyGear?`<div style="background:#fff;border:1px dashed #cbd5e1;border-radius:8px;padding:14px 10px;text-align:center;font-size:11px;color:#64748b">위 세트를 선택하면 부옵션 4종이 자동으로 세팅됩니다.</div>`:`
          <div style="display:flex;flex-direction:column;gap:5px">
            ${S.presetCompactSubs.map((sb,si)=>{const sp=subSpec(sb.key)||G.GEAR_SUB_OPTION_SPECS[0];const val=sp.perRoll*sb.count;
              const bounds=G.getSubOptionCountBounds(countsArr,si);
              const decTest=[...countsArr];decTest[si]=sb.count-1;const canDec=sb.count>bounds.min&&G.isValidSubOptionCounts(decTest);
              const incTest=[...countsArr];incTest[si]=sb.count+1;const canInc=sb.count<bounds.max&&G.isValidSubOptionCounts(incTest);
              const barPct=Math.min(100,Math.round((sb.count/24)*100));
              return `<div title="현재 ${S.presetCompactSubs.length}종 선택 기준 허용 범위: 최소 ${bounds.min} ~ 최대 ${bounds.max}" style="position:relative;overflow:hidden;display:flex;align-items:center;gap:5px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:4px 7px">
                <div style="position:absolute;inset:0 auto 0 0;width:${barPct}%;background:rgba(99,102,241,0.08);pointer-events:none"></div>
                <img src="${esc(sp.iconPath)}" alt="" style="position:relative;width:14px;height:14px;object-fit:contain;opacity:0.85;flex-shrink:0">
                <select class="psub-k" data-si="${si}" style="position:relative;flex:1;min-width:0;font-size:11px;font-weight:700;border:none;background:transparent">
                  ${G.GEAR_SUB_OPTION_SPECS.map(o=>`<option value="${esc(o.key)}"${o.key===sb.key?' selected':''}${o.key!==sb.key&&usedKeys.has(o.key)?' disabled':''}>${esc(o.label)}</option>`).join('')}
                </select>
                <button type="button" class="psub-dec" data-si="${si}"${canDec?'':' disabled'} style="position:relative;width:20px;height:20px;border-radius:5px;border:1px solid #cbd5e1;background:#f8fafc;font-weight:800;cursor:${canDec?'pointer':'not-allowed'};opacity:${canDec?1:0.3};flex-shrink:0">-</button>
                <span style="position:relative;width:20px;text-align:center;font-size:11px;font-weight:800;color:#4f46e5;flex-shrink:0">${sb.count}</span>
                <button type="button" class="psub-inc" data-si="${si}"${canInc?'':' disabled'} style="position:relative;width:20px;height:20px;border-radius:5px;border:1px solid #cbd5e1;background:#eef2ff;color:#312e81;font-weight:800;cursor:${canInc?'pointer':'not-allowed'};opacity:${canInc?1:0.3};flex-shrink:0">+</button>
                <b style="position:relative;width:48px;text-align:right;font-size:11px;color:#0f172a;flex-shrink:0">+${sp.unit==='%'?val+'%':val.toLocaleString()}</b>
                ${S.presetCompactSubs.length>4?`<button type="button" class="psub-del" data-si="${si}" title="이 부옵션 제외 (최소 4종 유지)" style="position:relative;border:none;background:transparent;color:#94a3b8;font-weight:800;cursor:pointer;flex-shrink:0">✕</button>`:''}
              </div>`}).join('')}
          </div>`}
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:11px;font-weight:800;color:#475569">전용장비 (+15강)</span>
              <button type="button" class="ex-toggle" style="padding:2px 8px;border-radius:5px;font-size:10px;font-weight:800;border:1px solid ${S.excl?'#c7d2fe':'#cbd5e1'};background:${S.excl?'#eef2ff':'#f1f5f9'};color:${S.excl?'#4338ca':'#64748b'};cursor:pointer">${S.excl?'장착 중':'미장착'}</button>
            </div>
            ${S.excl?`<span style="font-size:10px;font-weight:700;color:#475569">${isSupTank?`방어 +${G.GEAR_MAX_FIXED.exclusiveDef} · 생명 +${G.GEAR_MAX_FIXED.exclusiveHp}`:`${atkLabel} +${G.GEAR_MAX_FIXED.exclusiveAtk}`}</span>`:''}
          </div>
          ${S.excl?`<div style="display:flex;flex-direction:column;gap:5px">${exList.map((eo,ei)=>{
            const tier=exTiers.includes(eo.tier)?eo.tier:'전설';
            const sp=G.EXCLUSIVE_EQUIP_OPTION_SPECS.find(x=>x.key===eo.key)||G.EXCLUSIVE_EQUIP_OPTION_SPECS[0];
            const val=sp.values[tier]??0;
            return `<div style="display:flex;gap:5px;align-items:center;background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:4px 7px">
              <select class="ex-tier" data-ei="${ei}" style="font-size:10px;font-weight:800;border:1px solid;border-radius:5px;padding:2px 3px;${tierStyle(tier)}">${exTiers.map(t=>`<option value="${t}"${t===tier?' selected':''}>${t}</option>`).join('')}</select>
              <img src="${esc(sp.iconPath)}" alt="" style="width:14px;height:14px;object-fit:contain;opacity:0.85;flex-shrink:0">
              <select class="ex-key" data-ei="${ei}" style="flex:1;min-width:0;font-size:11px;font-weight:700;border:none;background:transparent">${G.EXCLUSIVE_EQUIP_OPTION_SPECS.map(s=>`<option value="${esc(s.key)}"${s.key===sp.key?' selected':''}>${esc(s.label)}</option>`).join('')}</select>
              <b style="width:42px;text-align:right;font-size:11px;color:#0f172a;flex-shrink:0">+${val}%</b>
            </div>`}).join('')}</div>`:`<div style="background:#fff;border:1px dashed #cbd5e1;border-radius:8px;padding:14px 10px;text-align:center;font-size:11px;color:#64748b">전용장비 미장착 (위 버튼을 눌러 장착)</div>`}
        </div>
      </div>
    </div>`;
  };

  $('equip').innerHTML=`<h2>Equipment &amp; Pet</h2>
   ${presetBarHTML}
   ${presetGearBuilderHTML()}
   ${petHTML(pet,g)}
   ${petExtraHTML(pet)}
   ${badgesHTML(c)}
   ${S.gearOn?'':'<div class="sub">※ 지금은 스탯에 장비·펫을 빼고 보는 중</div>'}
   `;
  const el=$('equip');
  el.onchange=e=>{const x=e.target;
    if(x.classList.contains('ep-lbl')){S.presetLabel=x.value;return}
    if(x.classList.contains('pmain')){gearState()[+x.dataset.g].main=x.value;renderEquip();renderStats();return}
    if(x.classList.contains('psub-k')){S.presetCompactSubs[+x.dataset.si].key=x.value;syncCompactSubsToGear();renderEquip();renderStats();return}
    if(x.classList.contains('ex-tier')){exOptsForCur()[+x.dataset.ei].tier=x.value;renderEquip();renderStats();return}
    if(x.classList.contains('ex-key')){exOptsForCur()[+x.dataset.ei].key=x.value;renderEquip();renderStats();return}
    if(x.classList.contains('accn')){S.acc[x.dataset.k]=x.value;renderEquip();renderStats();return}
    if(x.classList.contains('accg')){S.acc[x.dataset.k+'G']=+x.value;renderEquip();renderStats();return}
    if(x.classList.contains('petlv')){S.petLv=+x.value;renderEquip();renderStats();return}
    if(x.classList.contains('ppk')){const i=+x.dataset.i,sl=S.petPot[i];const ch=(x.parentElement.querySelector('.ppv').dataset.ch||'').split(',').map(Number);
      S.petPot[i]={statKey:x.value,value:x.value?(sl.value&&ch.includes(sl.value)?sl.value:ch[ch.length-1]):0};renderEquip();renderStats();return}
    if(x.classList.contains('ppv')){S.petPot[+x.dataset.i].value=+x.value;renderEquip();renderStats();return}
    if(x.classList.contains('gsetsel')){const i=+x.dataset.g;const wasEmpty=[0,1,2,3].every(idx=>!slotSet(idx));S.slotSets[i]=x.value;if(x.value){S.set=x.value;if(wasEmpty)applySetDefaults(x.value,false)}ensureGearSubsConsistency();renderEquip();renderStats();return}
    if(x.classList.contains('exclck')){S.excl=x.checked;renderEquip();renderStats();return}
    if(!x.dataset.g)return;const gs=gearState()[+x.dataset.g];
    if(x.classList.contains('gm'))gs.main=x.value;
    else if(x.classList.contains('gsk'))gs.subs[+x.dataset.s].key=x.value;
    else if(x.classList.contains('gsr'))gs.subs[+x.dataset.s].rolls=+x.value;
    renderEquip();renderStats()};
  el.onclick=e=>{
    const tabB=e.target.closest('.ep-tab');if(tabB){switchPresetTab(Number(tabB.dataset.ptab));return}
    if(e.target.closest('.ep-save')&&S.presetTab>0){
      const slot=S.presetTab;const snap=snapEquip();
      const body={action:'save',heroId:h.id,slot,preset:{label:(S.presetLabel||`프리셋 ${slot}`).trim(),...snap}};
      S.presetStatus='저장 중...';renderEquip();
      fetch('/api/heroes/gear-presets',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
        .then(r=>r.json()).then(res=>{if(res&&res.presets){S.presetsByHero[h.id]=res.presets;S.presetStatus='저장됨 ✓';renderEquip()}})
        .catch(()=>{S.presetStatus='저장 실패';renderEquip()});
      return;
    }
    if(e.target.closest('.ep-del')&&S.presetTab>0){
      const slot=S.presetTab;
      fetch('/api/heroes/gear-presets',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete',heroId:h.id,slot})})
        .then(r=>r.json()).then(res=>{if(res&&res.presets){S.presetsByHero[h.id]=res.presets;S.presetStatus='삭제됨';renderEquip()}});
      return;
    }
    const rb=e.target.closest('.ring-btn');if(rb){const t=rb.dataset.rt as 'main'|'ref';S.ringPop=S.ringPop===t?'':t;renderEquip();return}
    const rg=e.target.closest('.ring-grade');if(rg&&S.ringPop){S.acc[S.ringPop+'G']=+rg.dataset.rg;renderEquip();renderStats();return}
    if(e.target.closest('.ring-clear')&&S.ringPop){S.acc[S.ringPop]='';S.ringPop='';renderEquip();renderStats();return}
    if(e.target.closest('.ring-close')){S.ringPop='';renderEquip();return}
    const rc=e.target.closest('.ring-cat');if(rc){S.ringCat=rc.dataset.rc;renderEquip();return}
    const rp=e.target.closest('.ring-pick');if(rp&&S.ringPop){S.acc[S.ringPop]=rp.dataset.rn;if(!S.acc[S.ringPop+'G'])S.acc[S.ringPop+'G']=6;S.ringPop='';renderEquip();renderStats();return}
    if(e.target.closest('.ex-toggle')){
      S.excl=!S.excl;renderEquip();renderStats();return;
    }
    if(e.target.closest('.psub-add')){
      const used=new Set(S.presetCompactSubs.map(x=>x.key));
      const avail=G.GEAR_SUB_OPTION_SPECS.find(o=>!used.has(o.key));
      if(avail&&S.presetCompactSubs.length<6){
        const rawNext=[...S.presetCompactSubs.map(c=>c.count),1];
        const norm=G.normalizeSubOptionCounts(rawNext);
        S.presetCompactSubs=[...S.presetCompactSubs.map((c,i)=>({key:c.key,count:norm[i]})),{key:avail.key,count:norm[norm.length-1]}];
        syncCompactSubsToGear();renderEquip();renderStats();
      }
      return;
    }
    const pInc=e.target.closest('.psub-inc');
    if(pInc){
      if(holdDidRepeat){holdDidRepeat=false;return}
      stepPresetSub(+pInc.dataset.si,1);
      return;
    }
    const pDec=e.target.closest('.psub-dec');
    if(pDec){
      if(holdDidRepeat){holdDidRepeat=false;return}
      stepPresetSub(+pDec.dataset.si,-1);
      return;
    }
    const pDel=e.target.closest('.psub-del');
    if(pDel){
      if(S.presetCompactSubs.length<=4)return;
      const filtered=S.presetCompactSubs.filter((_,i)=>i!==+pDel.dataset.si);
      const norm=G.normalizeSubOptionCounts(filtered.map(f=>f.count));
      S.presetCompactSubs=filtered.map((f,i)=>({key:f.key,count:norm[i]}));
      syncCompactSubsToGear();renderEquip();renderStats();return;
    }
    if(e.target.closest('.gearhd')){S.eqOpen=!S.eqOpen;renderEquip();return}
    const dd=e.target.closest('.dd');if(dd){const p=$('ddpop');if(p.style.display==='block'&&p.dataset.src===dd.dataset.g+'_'+dd.dataset.s){p.style.display='none';return}p.dataset.src=dd.dataset.g+'_'+dd.dataset.s;openDD(dd);return}
    
    if(e.target.closest('.gsetsel')||e.target.closest('.exck'))return;
    const pm=e.target.closest('.ppmax');if(pm){const v=+pm.dataset.v;S.petPot=[0,1,2,3].map(()=>({statKey:'attack_pct',value:v}));renderEquip();renderStats();return}
    if(e.target.closest('.ppclr')){S.petPot=[0,1,2,3].map(()=>({statKey:'',value:0}));renderEquip();renderStats();return}
    if(e.target.closest('.ppic')){S.petOpen=!S.petOpen;renderEquip();return}
    const po=e.target.closest('.popt');if(po){S.pet=po.dataset.p;S.petOpen=false;renderEquip();renderStats();return}const b=e.target.closest('.sets button');if(b){const v=b.dataset.s;S.slotSets=[v,v,v,v];if(v){S.set=v;applySetDefaults(v,true)}ensureGearSubsConsistency();renderEquip();renderStats()}};
  el.onpointerdown=e=>{
    const btn=e.target.closest('.psub-inc,.psub-dec');
    if(!btn||btn.disabled)return;
    stopHold();
    const si=+btn.dataset.si;
    const dir=btn.classList.contains('psub-inc')?1:-1;
    holdDidRepeat=false;
    holdTimer=window.setTimeout(()=>{
      holdDidRepeat=true;
      if(!stepPresetSub(si,dir)){stopHold();return}
      holdInt=window.setInterval(()=>{
        if(!stepPresetSub(si,dir))stopHold();
      },65);
    },320);
  };
  
}
let holdTimer=0,holdInt=0,holdDidRepeat=false;
function stopHold(){
  if(holdTimer){clearTimeout(holdTimer);holdTimer=0}
  if(holdInt){clearInterval(holdInt);holdInt=0}
}
function stepPresetSub(si:number,delta:number){
  if(!S.presetCompactSubs[si])return false;
  const countsArr=S.presetCompactSubs.map(x=>x.count||1);
  const test=[...countsArr];test[si]+=delta;
  if(!G.isValidSubOptionCounts(test))return false;
  S.presetCompactSubs[si].count=test[si];
  syncCompactSubsToGear();renderEquip();renderStats();
  return true;
}
function renderDetail(){
  const {h}=cur();
  if(S.presetTab>0){
    const saved=(S.presetsByHero[h.id]||{})[S.presetTab];
    if(saved){applySnap(saved);S.presetLabel=saved.label||`프리셋 ${S.presetTab}`}
    else{resetEmptyEquip();S.presetLabel=`추천 세팅 ${S.presetTab}`}
  }
  renderProfile();renderStats();renderKwBar();renderSkills();renderEquip();
}

$('search').oninput=e=>{S.q=e.target.value.trim();renderList()};
on(document,'click',e=>{if(!e.target.closest('#kwpop')&&!e.target.closest('#kwadd'))togglePop(false)});
on(document,'pointerup',stopHold);
on(document,'pointercancel',stopHold);
renderRoles();renderRar();renderKwFilter();renderList();
hooks.onHosts&&hooks.onHosts({tools:$('lefttools')});


const startHero = D.heroes.find(h=>h.name==='선란')||D.heroes[0];
if (startHero) selectHero(startHero.id);
S.ready=1;

return {
  /** 영웅 정보·스킬을 고친 뒤 화면 데이터 바꾸기 (선택 상태는 유지) */
  replaceHero(hero) {
    const i = D.heroes.findIndex((x) => x.id === hero.id); if (i < 0) return;
    hero.forms.forEach((f) => f.skills.forEach((sk) => sk.cc.forEach((c) => { const k = hero.name + '|' + c[3]; if (CC_FIX[k]) c[3] = CC_FIX[k]; })));
    hero.kws = new Set(); hero.forms.forEach((f) => f.skills.forEach((sk) => sk.kw.forEach((k) => hero.kws.add(k))));
    D.heroes[i] = hero; renderList(); if (S.hero === hero.id) { const keepEx = new Set(S.ex); renderDetail(); S.ex = keepEx; }
  },
  current() { const { h, f } = cur(); return { heroId: h.id, formId: f.id, formName: f.form }; },
  /** Micro-Ops 저장 등으로 '검토 필요' 영웅이 바뀌었을 때 */
  setDirty(ids) { DIRTY = new Set(ids); renderList(); },
  destroy() { listeners.forEach((off) => off()); listeners.length = 0; root.innerHTML = ""; moHosts.clear(); },
  /** 다른 화면(효과 사전 등)에서 특정 영웅·형태·스킬로 바로 이동 */
  focus(heroId, formName, skillId) {
    if (!D.heroes.some((x) => x.id === heroId)) return;
    if (S.role !== 'all' || S.q || S.filter.size) { S.role = 'all'; S.q = ''; S.filter.clear(); const si = $('search'); if (si) si.value = ''; renderRoles(); renderKwFilter(); renderList(); }
    selectHero(heroId);
    if (formName) { const i = cur().h.forms.findIndex((x) => x.form === formName); if (i >= 0 && i !== S.form) { S.form = i; renderDetail(); } }
    const row = root.querySelector(`#list .hrow[data-id="${CSS.escape(heroId)}"]`); if (row) row.scrollIntoView({ block: 'center' });
    if (skillId) setTimeout(() => { const n = root.querySelector(`.sk[data-id="${CSS.escape(skillId)}"]`); if (n) { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); n.classList.add('focus'); setTimeout(() => n.classList.remove('focus'), 2600); } }, 120);
  },
};
}
