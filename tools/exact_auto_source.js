(function(){"use strict";
/* 精確最佳化：在既有自動最佳化結果之後，對同一組條件（主要人工製品、套裝、暴擊／冷卻門檻、特性指定）
   做完整搜尋，保證找到詞條配置的最大傷害。結果一律交給 betaEvaluateEquipmentEq 驗算後才採用。 */
if(typeof optimizeMax!=="function"||typeof betaAutoSlotDefs!=="function"||typeof betaEvaluateEquipmentEq!=="function")return;
const previous=optimizeMax;
const MAGIC="所有魔法等級";
const TRAITS=new Set((typeof R9_TRAITS!=="undefined"?R9_TRAITS:[]).map(x=>x[0]));
const isSpecial=t=>t===MAGIC||TRAITS.has(t);
const SET_SLOTS=["weapon","weapon2","weapon3","armor","helmet","boots","ring","ring2","necklace","earrings"];
const memo=new WeakMap();

function withScope(primary,layout,fn){
 const sys=state.system||(state.system={});const p0=sys.artifactPrimary;const l0=window.__r56OptimizationSetOverride;
 sys.artifactPrimary=primary;
 if(layout)window.__r56OptimizationSetOverride=layout;else delete window.__r56OptimizationSetOverride;
 try{return fn()}finally{sys.artifactPrimary=p0;if(l0===undefined)delete window.__r56OptimizationSetOverride;else window.__r56OptimizationSetOverride=l0}
}
// 與既有「溢出等級」最佳化相同：Basic2～4 也可放魔法等級（數值依 r10MagicValue）
function slotDefs(){
 const defs=betaAutoSlotDefs();const pinned=(typeof r9SavedTraits==="function")?r9SavedTraits():{};
 for(const d of defs){
  if(!/^Basic[234]$/.test(d.slot)||typeof r10MagicValue!=="function")continue;
  const v=r10MagicValue(d.gear,d.slot);if(!v||pinned[d.key])continue;
  if(typeof r9BasicSlots==="function"&&r9BasicSlots(d.gear).some(s=>s!==d.slot&&pinned[d.gear+"|"+s]))continue;
  if(!d.opts.some(o=>o.type===MAGIC))d.opts.push(betaAutoOpt(MAGIC,v));
 }
 return defs;
}
const num=x=>Number(x||0);
function prune2(points){ // [{e,s,...}] -> Pareto front (e desc, s asc)
 points.sort((a,b)=>b.e-a.e||b.s-a.s);const out=[];let best=-Infinity;
 for(const p of points){if(p.s>best){out.push(p);best=p.s}}return out;
}
const dpCache=new Map();
function runDP(gearList,needC,needD,needL){
 const D1=needD+1,L1=needL+1,K=(needC+1)*D1*L1;
 let curE=new Int32Array([0]),curS=new Int32Array([0]),curK=new Int32Array([0]);
 const layers=[];
 for(const gl of gearList){
  const n=curE.length,m=gl.opts.length,tot=n*m;
  const cE=new Int32Array(tot),cS=new Int32Array(tot),cK=new Int32Array(tot),cP=new Int32Array(tot),cO=new Int16Array(tot);
  let t=0;
  for(let i=0;i<n;i++){const k=curK[i],l=k%L1,r=(k-l)/L1,d=r%D1,c=(r-d)/D1;
   for(let j=0;j<m;j++){const v=gl.opts[j].v;
    const nc=c+v[2]>needC?needC:c+v[2],nd=d+v[3]>needD?needD:d+v[3],nl=l+v[4]>needL?needL:l+v[4];
    cE[t]=curE[i]+v[0];cS[t]=curS[i]+v[1];cK[t]=(nc*D1+nd)*L1+nl;cP[t]=i;cO[t]=j;t++}}
  // 兩段計數排序：先依元素由大到小，再依狀態（穩定），之後一次掃描取前緣
  let emin=Infinity,emax=-Infinity;for(let i=0;i<tot;i++){const e=cE[i];if(e<emin)emin=e;if(e>emax)emax=e}
  const R=emax-emin+1,ce=new Int32Array(R+1);for(let i=0;i<tot;i++)ce[emax-cE[i]+1]++;for(let r=0;r<R;r++)ce[r+1]+=ce[r];
  const o1=new Int32Array(tot);for(let i=0;i<tot;i++)o1[ce[emax-cE[i]]++]=i;
  const ck=new Int32Array(K+1);for(let i=0;i<tot;i++)ck[cK[i]+1]++;for(let k=0;k<K;k++)ck[k+1]+=ck[k];
  const o2=new Int32Array(tot);for(let q=0;q<tot;q++){const i=o1[q];o2[ck[cK[i]]++]=i}
  const oE=new Int32Array(tot),oS=new Int32Array(tot),oK=new Int32Array(tot),oP=new Int32Array(tot),oO=new Int16Array(tot);
  let w=0,lastK=-1,bestS=0;
  for(let q=0;q<tot;q++){const i=o2[q],k=cK[i];if(k!==lastK){lastK=k;bestS=-1e9}
   if(cS[i]>bestS){bestS=cS[i];oE[w]=cE[i];oS[w]=cS[i];oK[w]=k;oP[w]=cP[i];oO[w]=cO[i];w++}}
  curE=oE.slice(0,w);curS=oS.slice(0,w);curK=oK.slice(0,w);
  layers.push({parent:oP.slice(0,w),opt:oO.slice(0,w)});
 }
 const byL=new Map();
 for(let i=0;i<curE.length;i++){const k=curK[i],l=k%L1,r=(k-l)/L1;
  if(!byL.has(l))byL.set(l,new Map());const mm=byL.get(l);if(!mm.has(r))mm.set(r,[]);mm.get(r).push({e:curE[i],s:curS[i],idx:i})}
 return{byL,layers,gears:gearList};
}
const gearCache=new Map();
function prep(args,pre){
 const sys=betaAutoMaxSystemStats(),sk=activeSkill(),mx=betaAutoMaxElementInfo(sys);
 const setBonus=typeof r36SetDamageBonus==="function"?r36SetDamageBonus(mx.key):{elementPct:0};
 const targetCrit=Math.max(0,Math.min(200,num(args.minCrit))),targetCd=Math.max(0,Math.min(100,num(args.minCooldown)));
 const U=x=>Math.round(num(x)*1e3);
 const needC=Math.max(0,Math.ceil((U(targetCrit)-U(sys.crit))/1e3)),needD=Math.max(0,Math.ceil((U(targetCd)-U(sys.cooldown))/1e3));
 const cap=num(r10SkillMax(sk));const lvMemo=new Map();const lvAt=l=>{if(!lvMemo.has(l))lvMemo.set(l,num(r10AutoSkillLevel(sk,{skillLv:l})));return lvMemo.get(l)};
 let needL=0;while(needL<200&&lvAt(needL)<cap)needL++;
 const eb=num(mx.value)+num(setBonus.elementPct),sb=num(sys.spell);
 let gc,sig;
 if(pre){gc=pre.gc;sig=pre.sig;
  const eff0=betaAutoEffectiveAtkResult(0n,sys),effA=betaAutoEffectiveAtkResult(BigInt(Math.round(pre.maxAtkOpt)),sys);
  if(!eff0.valid||!effA.valid||effA.effectiveAtk/eff0.effectiveAtk-1>=pre.minAlt(eb,sb))return null;
 }else{
 const defs=slotDefs();
 const eff0=betaAutoEffectiveAtkResult(0n,sys);if(!eff0.valid)return null;
 let maxE=eb,maxS=sb;for(const d of defs){let me=0,ms=0;for(const o of d.opts){me=Math.max(me,num(o.elem));ms=Math.max(ms,num(o.spell))}maxE+=me;maxS+=ms}
 let atkDominated=true;
 for(const d of defs){const atk=d.opts.filter(o=>num(o.atk)>0);if(!atk.length)continue;
  const alt=Math.max(...d.opts.map(o=>Math.max(num(o.elem)/(100+maxE),num(o.spell)/(100+maxS))));
  for(const o of atk){const r=betaAutoEffectiveAtkResult(BigInt(Math.round(num(o.atk))),sys);if(!r.valid||r.effectiveAtk/eff0.effectiveAtk-1>=alt)atkDominated=false}}
 if(!atkDominated)return null;
 sig=JSON.stringify(defs.map(d=>[d.key,d.opts.filter(o=>num(o.atk)===0).map(o=>[o.type,o.value])]));
 gc=gearCache.get(sig);
 if(!gc){gc=buildGears(defs);gearCache.set(sig,gc);if(gearCache.size>4)gearCache.delete(gearCache.keys().next().value)}
 if(!gc)return null;
 }
 const skillCache=new Map();const skillAtkOf=l=>{if(!skillCache.has(l))skillCache.set(l,num(skillAtkAtLevel(sk.id,Math.min(cap,lvAt(l)))));return skillCache.get(l)};
 return{needC,needD,needL,eb,sb,skillAtkOf,gc,sig,lv0:lvAt(0),cap,skillId:sk.id};
}
function buildGears(defs){
 const usable=o=>num(o.atk)===0;
 const gears=new Map();for(const d of defs){if(!gears.has(d.gear))gears.set(d.gear,{b:[],p:[]});(/^Plus/.test(d.slot)?gears.get(d.gear).p:gears.get(d.gear).b).push(d)}
 const plusGroups=new Map();
 for(const [g,x] of gears)for(const d of x.p){
  const opts=d.opts.filter(o=>usable(o)&&o.type!=="未指定");
  const sig=JSON.stringify(opts.map(o=>[o.type,o.value]));
  if(!plusGroups.has(sig))plusGroups.set(sig,{opts,slots:[]});plusGroups.get(sig).slots.push(d);
 }
 const groups=[...plusGroups.values()].map(gp=>{
  const pick=f=>gp.opts.find(o=>num(o[f])>0&&["atk","elem","spell","crit","cd","skillLv"].filter(k=>num(o[k])>0).length===1);
  return{...gp,n:gp.slots.length,E:pick("elem"),S:pick("spell"),C:pick("crit"),D:pick("cd")};
 }).sort((a,b)=>a.n-b.n);
 if(groups.some(g=>g.opts.some(o=>![g.E,g.S,g.C,g.D].includes(o))))return null;
 const gearList=[];
 for(const [g,x] of gears){
  if(!x.b.length)continue;
  const choices=x.b.map(d=>d.opts.filter(usable));
  const map=new Map();
  const walk=(i,acc,sp,pick)=>{
   if(i===choices.length){const k=acc.join(",");if(!map.has(k))map.set(k,{v:acc.slice(),pick:pick.slice()});return}
   for(const o of choices[i]){const s2=sp+(isSpecial(o.type)?1:0);if(s2>1)continue;
    const a=[acc[0]+num(o.elem),acc[1]+num(o.spell),acc[2]+num(o.crit),acc[3]+num(o.cd),acc[4]+num(o.skillLv)];
    pick.push(o);walk(i+1,a,s2,pick);pick.pop()}
  };
  walk(0,[0,0,0,0,0],0,[]);
  const all=[...map.values()];
  const keep=all.filter(a=>!all.some(b=>b!==a&&b.v.every((x,i)=>x>=a.v[i])&&b.v.some((x,i)=>x>a.v[i])));
  gearList.push({gear:g,defs:x.b,opts:keep});
 }
 gearList.sort((x,y)=>x.opts.length-y.opts.length);
 return{gears,groups,gearList};
}
function getDP(gc,sig,capC,capD,capL){
 const key=sig+"|"+capC+"|"+capD+"|"+capL;
 let dp=dpCache.get(key);
 if(!dp){dp=runDP(gc.gearList,capC,capD,capL);dp.capC=capC;dp.capD=capD;dp.capL=capL;dpCache.set(key,dp);if(dpCache.size>4)dpCache.delete(dpCache.keys().next().value)}
 return dp;
}
function splitBestFn(G){
 const ev=G.map(g=>g.E?num(g.E.elem):0),sv=G.map(g=>g.S?num(g.S.spell):0),last=G.length-1;
 const ks=new Array(G.length).fill(0),bk=new Array(G.length).fill(0);
 const fn=(A,B,free,want)=>{let bestV=-1;
  const go=(gi,a,b)=>{const n=free[gi];
   if(gi===last){const e=ev[gi],s2=sv[gi],bb=b+s2*n;let kk=e&&s2?Math.round((e*bb-s2*a)/(2*e*s2)):(e?n:0);
    for(let t=-1;t<=1;t++){const k=kk+t;if(k<0||k>n)continue;const v=(a+e*k)*(bb-s2*k);if(v>bestV){bestV=v;if(want){ks[gi]=k;for(let q=0;q<=gi;q++)bk[q]=ks[q]}}}
    for(const k of[0,n]){const v=(a+e*k)*(bb-s2*k);if(v>bestV){bestV=v;if(want){ks[gi]=k;for(let q=0;q<=gi;q++)bk[q]=ks[q]}}}
    return}
   for(let k=0;k<=n;k++){ks[gi]=k;go(gi+1,a+ev[gi]*k,b+sv[gi]*(n-k))}};
  go(0,A,B);return want?{v:bestV,k:bk.slice()}:bestV};
 return fn;
}
// 上限（忽略暴擊／冷卻門檻、附加全給元素／法傷）
function upperBound(P,dp){
 const G=P.gc.groups,sb2=splitBestFn(G),all=G.map(g=>g.n);let ub=0;
 for(const [l,m] of dp.byL){const sa=P.skillAtkOf(l);if(!(sa>0))continue;
  if(!dp.levelFront)dp.levelFront=new Map();let lf=dp.levelFront.get(l);if(!lf){const pts=[];for(const arr of m.values())for(const p of arr)pts.push(p);lf=prune2(pts);dp.levelFront.set(l,lf)}
  for(const p of lf){const v=sa*sb2(100+P.eb+p.e,100+P.sb+p.s,all,false);if(v>ub)ub=v}}
 return ub;
}
function enumerate(P,dp,floorVal){
 const {needC,needD,eb,sb}=P,G=P.gc.groups,capC=dp.capC,capD=dp.capD,D1=capD+1;const sb2=splitBestFn(G);
 const levels=[...dp.byL.keys()].sort((a,b)=>b-a);
 let best=floorVal>0?{val:floorVal,none:true}:null;
 for(const l of levels){const m=dp.byL.get(l);const sa=P.skillAtkOf(l);if(!(sa>0))continue;
  if(!dp.levelFront)dp.levelFront=new Map();let lf=dp.levelFront.get(l);
  if(!lf){const pts=[];for(const arr of m.values())for(const p of arr)pts.push(p);lf=prune2(pts);dp.levelFront.set(l,lf)}
  if(best){let ub=0;const all=G.map(g=>g.n);for(const p of lf){const v=sb2(100+eb+p.e,100+sb+p.s,all,false);if(v>ub)ub=v}if(sa*ub<=best.val)continue}
  if(!dp.suf)dp.suf=new Map();let suf=dp.suf.get(l);
  if(!suf){suf=new Array((capC+1)*D1);
   for(let c=capC;c>=0;c--)for(let d=capD;d>=0;d--){
    let pts=(m.get(c*D1+d)||[]).slice();
    if(c<capC)pts=pts.concat(suf[(c+1)*D1+d]);if(d<capD)pts=pts.concat(suf[c*D1+d+1]);
    suf[c*D1+d]=prune2(pts);
   }dp.suf.set(l,suf)}
  const ranges=G.map(g=>{const out=[];const cv=g.C?num(g.C.crit):0,dv=g.D?num(g.D.cd):0;
   for(let x=0;x<=g.n;x++){if(x>0&&(!cv||(x-1)*cv>=needC))break;
    for(let y=0;x+y<=g.n;y++){if(y>0&&(!dv||(y-1)*dv>=needD))break;out.push([x,y])}}
   return out});
  if(G.length===2){ // 大、小兩群附加詞條的快速路徑
   const g0=G[0],g1=G[1],n0=g0.n,n1=g1.n;
   const e0=g0.E?num(g0.E.elem):0,s0=g0.S?num(g0.S.spell):0,c0v=g0.C?num(g0.C.crit):0,d0v=g0.D?num(g0.D.cd):0;
   const e1=g1.E?num(g1.E.elem):0,s1=g1.S?num(g1.S.spell):0,c1v=g1.C?num(g1.C.crit):0,d1v=g1.D?num(g1.D.cd):0;
   for(const [x0,y0] of ranges[0])for(const [x1,y1] of ranges[1]){
    const fr=suf[Math.max(0,needC-x0*c0v-x1*c1v)*D1+Math.max(0,needD-y0*d0v-y1*d1v)];if(!fr||!fr.length)continue;
    const f0=n0-x0-y0,f1=n1-x1-y1;
    for(let pi=0;pi<fr.length;pi++){const p=fr[pi];const A=100+eb+p.e,B=100+sb+p.s;
     for(let j=0;j<=f0;j++){const a=A+e0*j,b=B+s0*(f0-j)+s1*f1;
      let k=e1&&s1?Math.round((e1*b-s1*a)/(2*e1*s1)):(e1?f1:0);if(k<0)k=0;else if(k>f1)k=f1;
      let bk=k,bv=(a+e1*k)*(b-s1*k);
      if(k>0){const v=(a+e1*(k-1))*(b-s1*(k-1));if(v>bv){bv=v;bk=k-1}}
      if(k<f1){const v=(a+e1*(k+1))*(b-s1*(k+1));if(v>bv){bv=v;bk=k+1}}
      const val=sa*bv;
      if(!best||val>best.val)best={val,l,p,chosen:[[x0,y0],[x1,y1]],split:[j,bk]};
     }}
   }
   continue;
  }
  const rec=(gi,cAcc,dAcc,chosen)=>{
   if(gi===G.length){
    const fr=suf[Math.max(0,needC-cAcc)*D1+Math.max(0,needD-dAcc)];if(!fr||!fr.length)return;
    const free=G.map((g,i)=>g.n-chosen[i][0]-chosen[i][1]);
    for(const p of fr){const v=sb2(100+eb+p.e,100+sb+p.s,free,false);const val=sa*v;
     if(!best||val>best.val){const r=sb2(100+eb+p.e,100+sb+p.s,free,true);best={val,l,p,chosen:chosen.map(x=>x.slice()),split:r.k}}}
    return}
   const g=G[gi];
   for(const [x,y] of ranges[gi]){chosen.push([x,y]);rec(gi+1,cAcc+x*(g.C?num(g.C.crit):0),dAcc+y*(g.D?num(g.D.cd):0),chosen);chosen.pop()}
  };
  rec(0,0,0,[]);
 }
 if(!best||best.none)return null;
 const {gears}=P.gc;const eq={};for(const g of gears.keys())eq[g]={};
 {let li=dp.layers.length-1,idx=best.p.idx;while(li>=0){const L=dp.layers[li];const oi=L.opt[idx];const gl=dp.gears[li];gl.opts[oi].pick.forEach((o,i)=>{eq[gl.gear][gl.defs[i].slot]=[o.type,o.value]});idx=L.parent[idx];li--}}
 G.forEach((g,i)=>{const [x,y]=best.chosen[i],k=best.split[i];const list=[];
  for(let n=0;n<k;n++)list.push(g.E);for(let n=0;n<x;n++)list.push(g.C);for(let n=0;n<y;n++)list.push(g.D);
  while(list.length<g.n)list.push(g.S);
  g.slots.forEach((d,j)=>{const o=list[j];eq[d.gear][d.slot]=[o.type,o.value]});
 });
 for(const g of Object.keys(eq))if(!Object.keys(eq[g]).length)delete eq[g];
 return{eq,val:best.val};
}
function solve(args,caps){
 const P=prep(args);if(!P)return null;
 const dp=getDP(P.gc,P.sig,Math.max(P.needC,caps?.c||0),Math.max(P.needD,caps?.d||0),Math.max(P.needL,caps?.l||0));
 const r=enumerate(P,dp,0);if(r)r.info={needC:P.needC,needD:P.needD,needL:P.needL,eb:P.eb,sb:P.sb};return r;
}
function rawLevel(eq){let t=num(weaponBaseSkillLv())+num(betaAutoMaxSystemStats().skillLv);for(const s of Object.values(eq||{}))for(const p of Object.values(s||{}))if(Array.isArray(p)&&p[0]===MAGIC)t+=num(p[1]);return Math.round(t)}
function matchingLayout(base){
 const el=skillElementKey(activeSkill());const t=el==="normal"?"0":el==="fire"?"2":el==="ice"?"3":null;if(t===null)return null;
 const l={...(base||{})};for(const s of SET_SLOTS)l[s]="";l.weapon=t;for(const s of["armor","helmet","boots","ring","ring2","necklace","earrings"])l[s]=t;return l;
}
function currentLayout(){try{return JSON.parse(localStorage.getItem("tower-swords-r28-set-preview")||"{}")||{}}catch(_){return{}}}
function polish(base,args){
 if(!base||base.status!=="dynamic"||!base.eq)return base;
 const t0=performance.now();
 const owned=(systemData?.artifacts||[]).filter(a=>{const lv=num(state.system?.artifacts?.[a.id]);return lv>0&&!!artifactLevelData(a.id,lv)}).map(a=>a.id);
 const primaries=[null];for(const id of owned)if(!primaries.some(x=>String(x)===String(id)))primaries.push(id);
 const layouts=[];const addL=l=>{if(!l)return;const k=JSON.stringify(l);if(!layouts.some(x=>JSON.stringify(x)===k))layouts.push(l)};
 addL(base.setLayout);addL(currentLayout());addL(matchingLayout(currentLayout()));
 const calib={minCrit:0,minCooldown:0};
 const baseHasAtk=Object.values(base.eq).some(sl=>Object.values(sl||{}).some(p=>Array.isArray(p)&&p[0]==="ATK"&&num(p[1])>0));
 if(baseHasAtk)return{...base,exactChecked:false};
 const tot=betaEquipmentTotalsFromEq(base.eq);
 // 1) 每個候選的門檻、元素／法傷基礎值與換算係數；完全相同者合併
 const groups=new Map();let sig=null,gc=null,bad=false;
 // 詞條表與 ATK 劣勢判斷所需資料只算一次（與主要人工製品無關）
 const pre=withScope(base.autoArtifactPrimary??null,base.setLayout,()=>{const P=prep(args);if(!P)return null;const defs=slotDefs();
  let maxAtkOpt=0;const rows=defs.map(d=>{let me=0,ms=0,ma=0,alt=0;for(const o of d.opts){me=Math.max(me,num(o.elem));ms=Math.max(ms,num(o.spell));ma=Math.max(ma,num(o.atk))}maxAtkOpt=Math.max(maxAtkOpt,ma);return{me,ms,ma,elems:d.opts.map(o=>num(o.elem)),spells:d.opts.map(o=>num(o.spell))}});
  const sumE=rows.reduce((t,r)=>t+r.me,0),sumS=rows.reduce((t,r)=>t+r.ms,0);
  const minAlt=(eb,sb)=>{let m=Infinity;for(const r of rows){if(!r.ma)continue;const a=Math.max(...r.elems.map(v=>v/(100+eb+sumE)),...r.spells.map(v=>v/(100+sb+sumS)));if(a<m)m=a}return m};
  return{gc:P.gc,sig:P.sig,maxAtkOpt,minAlt}});
 if(!pre)return{...base,exactChecked:false};
 for(const id of primaries)for(const layout of layouts){
  withScope(id,layout,()=>{const P=prep(args,pre);if(!P){bad=true;return}
   if(sig===null){sig=P.sig;gc=P.gc}else if(P.sig!==sig){bad=true;return}
   const key=skillElementKey(activeSkill());const v=betaEvaluateEquipmentEq(base.eq,calib);if(!v||!Number.isFinite(num(v.critDamage))){bad=true;return}
   const prod=P.skillAtkOf(num(tot.skillLv))*(100+P.eb+num(tot[key]))*(100+P.sb+num(tot.spell));if(!(prod>0)){bad=true;return}
   const F=num(v.critDamage)/prod;
   const gk=[P.needC,P.needD,P.needL,P.eb,P.sb,P.lv0,P.cap,P.skillId].join("|");
   if(!groups.has(gk))groups.set(gk,{P,members:[]});groups.get(gk).members.push({id,layout,F});
  });
  if(bad)break;
 }
 if(bad||!groups.size)return{...base,exactChecked:false};
 const TT={prep:performance.now()-t0};window.__tsExactPolishT=TT;
 const G=[...groups.values()];for(const g of G)g.Fmax=Math.max(...g.members.map(m=>m.F));
 const capC=Math.max(...G.map(g=>g.P.needC)),capD=Math.max(...G.map(g=>g.P.needD)),capL=Math.max(...G.map(g=>g.P.needL));
 const dp=getDP(gc,sig,capC,capD,capL);TT.dp=performance.now()-t0;TT.classes=0;
 let best={score:num(base.critDamage),result:base,primary:base.autoArtifactPrimary,layout:base.setLayout};let solved=0,evals=0;
 // 2) 分組上限：把一批組合成「最理想」參數，上限贏不了目前最佳就整批排除
 const domP=list=>{const P0=list[0].P;if(list.length===1)return P0;
  const needC=Math.min(...list.map(g=>g.P.needC)),needD=Math.min(...list.map(g=>g.P.needD));
  return{...P0,needC,needD,eb:Math.max(...list.map(g=>g.P.eb)),sb:Math.max(...list.map(g=>g.P.sb)),skillAtkOf:l=>Math.max(...list.map(g=>g.P.skillAtkOf(l)))}};
 const visit=list=>{
  const Fmax=Math.max(...list.map(g=>g.Fmax));const P=domP(list);
  const e=enumerate(P,dp,best.score/Fmax*(1+1e-12));solved++;
  if(!e)return; // 這批不可能超過目前最佳
  if(list.length>1){const mid=Math.ceil(list.length/2);const sorted=list.slice().sort((a,b)=>b.Fmax*b.P.eb*b.P.sb-a.Fmax*a.P.eb*a.P.sb);visit(sorted.slice(0,mid));visit(sorted.slice(mid));return}
  for(const m of list[0].members){
   const r=withScope(m.id,m.layout,()=>{const v=betaEvaluateEquipmentEq(e.eq,args);evals++;return v&&v.status==="dynamic"?{...v,eq:e.eq}:null});
   if(r&&num(r.critDamage)>best.score*(1+1e-12))best={score:num(r.critDamage),result:r,primary:m.id,layout:m.layout};
  }
 };
 // 依門檻分類，同類才合併估上限
 const byNeeds=new Map();for(const g of G){const k=[g.P.needC,g.P.needD,g.P.needL].join(",");if(!byNeeds.has(k))byNeeds.set(k,[]);byNeeds.get(k).push(g)}
 const classes=[...byNeeds.values()].map(list=>list.sort((a,b)=>b.Fmax-a.Fmax));
 classes.sort((a,b)=>b[0].Fmax-a[0].Fmax);
 TT.nclasses=classes.length;for(const list of classes)visit(list);TT.visit=performance.now()-t0;
 const ms=Math.round(performance.now()-t0);
 const info={exactChecked:true,exactCandidates:primaries.length*layouts.length,exactGroups:G.length,exactSolved:solved,exactMs:ms,autoArtifactGlobalOptimal:true};
 if(best.result===base)return{...base,...info};
 const out={...base,...best.result,...info,eq:best.result.eq,setLayout:best.layout,autoArtifactPrimary:best.primary,source:"exact-affix-search",exactImproved:true,exactPrevious:num(base.critDamage)};
 try{const rep=window.TS_OVERFLOW_LAST;if(rep&&rep.active){window.TS_OVERFLOW_LAST={...rep,finalRaw:withScope(best.primary,best.layout,()=>rawLevel(out.eq)),finalDamage:out.critDamage,improved:true}}}catch(_){}
 return out;
}
optimizeMax=function(args={}){
 const base=previous(args);
 if(!base||typeof base!=="object")return base;
 if(memo.has(base))return memo.get(base);
 let out=base;
 try{out=polish(base,args)}catch(e){console.warn("exact affix search skipped",e);out=base}
 memo.set(base,out);return out;
};
window.__tsExactAffixSolve=solve;window.__tsExactAffixPolish=polish;
})();