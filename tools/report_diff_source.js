(function(){"use strict";
/* 04 頁「手動配裝方案／自動最佳化配置」差異標示：
   以實際詞條資料（種類＋數值）比對，同一件裝備內 Basic 與 Plus 各自配對；
   只是同件內換位置不算不同；特性與「未指定」不比較。兩欄都標示。 */
const ORDER=["主武","武2","武3","頭盔","盔甲","鞋子","戒1","戒2","項鍊","耳環"];
const TRAITS=new Set((typeof R9_TRAITS!=="undefined"?R9_TRAITS:[]).map(x=>x[0]));
const LEGEND={"zh-Hant":"金色底色＝手動與自動不同的詞條（同一件裝備內只是位置不同不標示；特性不比較）",
 en:"Gold = affixes that differ between manual and auto (same affix in another slot of the same item is not marked; traits are not compared)",
 ko:"금색 = 수동과 자동이 다른 옵션 (같은 장비 안에서 위치만 다른 경우와 특성은 표시하지 않음)",
 ja:"金色＝手動と自動で異なるオプション（同じ装備内の位置違いと特性は対象外）"};
const lang=()=>{const l=document.querySelector(".lang-btn.active")?.dataset.lang;return LEGEND[l]?l:"zh-Hant"};
function items(slots){
 const out=[];for(const [slot,pair] of Object.entries(slots||{})){
  if(!Array.isArray(pair))continue;const type=String(pair[0]||""),value=Number(pair[1]||0);
  if(!type||type==="未指定"||TRAITS.has(type))continue;
  out.push({slot,group:/^Plus/.test(slot)?"P":"B",key:type+"|"+value});
 }return out;
}
function diffSlots(a,b){ // 回傳 a 中在 b 找不到對應的格子
 const pool=new Map();for(const x of b){const k=x.group+"#"+x.key;pool.set(k,(pool.get(k)||0)+1)}
 const out=new Set();for(const x of a){const k=x.group+"#"+x.key;const n=pool.get(k)||0;if(n>0)pool.set(k,n-1);else out.add(x.slot)}
 return out;
}
function mark(host,gearIndex,set){
 const row=host?.querySelectorAll(".auto-eq-row")[gearIndex];if(!row)return;
 row.querySelectorAll(".auto-slot").forEach(cell=>{const k=cell.querySelector("b")?.textContent.trim().replace(/\s/g,"");cell.classList.toggle("claude-affix-diff",!!(k&&set.has(k)))});
}
function legend(){
 const auto=document.getElementById("reportAutoGear");const sec=auto?.closest("section,.report-section,.card");if(!sec)return;
 let el=sec.querySelector(":scope > .claude-diff-legend");
 if(!el){el=document.createElement("p");el.className="claude-diff-legend";const h=sec.querySelector(":scope > h3");if(h)h.after(el);else sec.prepend(el)}
 const t=LEGEND[lang()];if(el.textContent!==t)el.textContent=t;
}
let busy=false;
function run(){
 busy=false;
 const man=document.getElementById("reportManualGear"),auto=document.getElementById("reportAutoGear");if(!man||!auto)return;
 const r=window.__r66AutoResultValid!==false?window.__r33LastAutoResult:null;
 const autoEq=r&&r.status==="dynamic"&&r.eq?r.eq:null;
 let manualEq=null;try{manualEq=typeof betaManualEq==="function"?betaManualEq():null}catch(_){manualEq=null}
 const nM=man.querySelectorAll(".auto-eq-row").length,nA=auto.querySelectorAll(".auto-eq-row").length;
 ORDER.forEach((g,i)=>{
  if(!autoEq||!manualEq||nM!==ORDER.length||nA!==ORDER.length){mark(man,i,new Set);mark(auto,i,new Set);return}
  const a=items(autoEq[g]),m=items(manualEq[g]);
  mark(auto,i,diffSlots(a,m));mark(man,i,diffSlots(m,a));
 });
 legend();
}
function schedule(){if(!busy){busy=true;requestAnimationFrame(run)}}
function boot(){
 const obs=new MutationObserver(schedule);
 const attach=()=>{for(const id of["reportManualGear","reportAutoGear"]){const n=document.getElementById(id);if(n&&!n.dataset.claudeDiff){n.dataset.claudeDiff="1";obs.observe(n,{childList:true,subtree:true,characterData:true})}}};
 attach();schedule();
 document.addEventListener("click",e=>{if(e.target.closest("nav.steps .step,.p10-r21-side-nav button,.lang-btn,#p10-r43-run"))setTimeout(()=>{attach();schedule()},120)},{passive:true});
 window.addEventListener("tower-language-changed",schedule);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();