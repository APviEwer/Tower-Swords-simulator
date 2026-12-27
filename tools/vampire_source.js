(function(){"use strict";
/* 03 自動結果：吸血鬼傷害（只在自動條件有設吸血鬼時顯示；以層數堆滿計算）。
   遊戲：每層 +0.5%，每條吸血鬼上限 100 層，最多計 3 條；乘在暴擊／超額暴擊之後。 */
const I18N={
 "zh-Hant":{title:"吸血鬼傷害（層數全滿）",both:"超額暴擊＋吸血鬼傷害",name:"吸血鬼",pcs:"條",stacks:"層",mul:"倍率",over:"超額暴擊"},
 en:{title:"Vampire Damage (full stacks)",both:"Overcritical + Vampire Damage",name:"Vampire",pcs:"pcs",stacks:"stacks",mul:"Multiplier",over:"Overcritical"},
 ko:{title:"뱀파이어 피해 (중첩 최대)",both:"초과 치명타 + 뱀파이어 피해",name:"뱀파이어",pcs:"개",stacks:"중첩",mul:"배율",over:"초과 치명타"},
 ja:{title:"ヴァンパイアダメージ（スタック最大）",both:"超過クリティカル＋ヴァンパイアダメージ",name:"ヴァンパイア",pcs:"件",stacks:"スタック",mul:"倍率",over:"超過クリティカル"}
};
const OVER=[1,1.75,2.5,3.5];
const LANG=()=>{const v=document.querySelector(".lang-btn.active")?.dataset.lang||document.documentElement.lang||"zh-Hant";return v==="tw"||v==="zh"||v==="zh-TW"?"zh-Hant":v==="kr"?"ko":v==="jp"?"ja":(I18N[v]?v:"zh-Hant")};
function chosenOf(record,name){
  const sel=Array.from(document.querySelectorAll("#autoTraitGrid select[data-r9-gear]")).filter(el=>el.value===name);
  const ok=sel.every(el=>{const gear=el.dataset.r9Gear;const slots=(el.dataset.r9Slots||"").split(",");return slots.some(slot=>Array.isArray(record.eq?.[gear]?.[slot])&&record.eq[gear][slot][0]===name)});
  return ok?sel.length:-1;
}
function fmt(n){return typeof formatDamageR==="function"?formatDamageR(n):Math.round(n).toLocaleString()}
function install(){
  const pane=document.getElementById("autoPane");const result=pane?.querySelector(".result");
  if(!pane||!result||!document.getElementById("autoDamage"))return false;
  let block=document.getElementById("claude-vampire-summary");
  if(!block){block=document.createElement("div");block.id="claude-vampire-summary";block.hidden=true;
    block.innerHTML='<div class="cv-title"></div><strong class="cv-value"></strong><div class="cv-details"></div><div class="cv-both" hidden><div class="cv-title cv-both-title"></div><strong class="cv-value cv-both-value"></strong><div class="cv-details cv-both-details"></div></div>';}
  function place(){const over=document.getElementById("r68-overcritical-summary");const anchor=over&&over.parentNode===result?over:null;
    if(anchor){if(anchor.nextSibling!==block)anchor.after(block)}else if(block.parentNode!==result||result.lastElementChild!==block)result.appendChild(block)}
  function set(el,t){if(el.textContent!==t)el.textContent=t}
  function vis(el,v){if(el.hidden!==!v)el.hidden=!v}
  function update(){
    place();
    const record=window.__r66AutoResultValid===false?null:window.__r33LastAutoResult;
    const crit=Number(record?.critDamage);
    if(!record||record.status!=="dynamic"||!record.eq||!Number.isFinite(crit)){vis(block,false);return}
    const vc=chosenOf(record,"吸血鬼");
    if(vc<=0){vis(block,false);return}
    const n=Math.min(3,vc),mul=1+0.5*n,w=I18N[LANG()];
    set(block.querySelector(".cv-title"),w.title);
    set(block.querySelector(".cv-value"),fmt(crit*mul));
    set(block.querySelector(".cv-details"),`${w.name} ${n} ${w.pcs} · ${n*100} ${w.stacks} · ${w.mul} ×${mul.toFixed(1)}`);
    const both=block.querySelector(".cv-both");
    const oc=chosenOf(record,"超額暴擊");const rawCrit=Number(record.rawCrit??record.crit);
    if(oc>0&&Number.isFinite(rawCrit)&&rawCrit>100){
      const om=OVER[Math.min(3,oc)];
      set(block.querySelector(".cv-both-title"),w.both);
      set(block.querySelector(".cv-both-value"),fmt(crit*om*mul));
      set(block.querySelector(".cv-both-details"),`${w.over} ×${om} · ${w.name} ×${mul.toFixed(1)}`);
      vis(both,true);
    }else vis(both,false);
    vis(block,true);
  }
  let queued=false;function req(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;update()})}
  new MutationObserver(recs=>{if(recs.some(m=>!block.contains(m.target)&&m.target!==block))req()}).observe(pane,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["value","class","hidden"]});
  document.getElementById("autoTraitGrid")?.addEventListener("change",req);
  document.querySelectorAll(".lang-btn").forEach(el=>el.addEventListener("click",()=>setTimeout(req,0)));
  window.addEventListener("tower-language-changed",req);
  window.__claudeRefreshVampireSummary=req;req();return true;
}
function boot(){if(install())return;const obs=new MutationObserver(()=>{if(install())obs.disconnect()});obs.observe(document.documentElement,{childList:true,subtree:true})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
