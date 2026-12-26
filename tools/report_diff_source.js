(function(){"use strict";
/* 04 頁「手動配裝方案／自動最佳化配置」差異標示：
   以實際詞條資料（種類＋數值）比對，同一件裝備內 Basic 與 Plus 各自配對；
   只是同件內換位置不算不同；特性與「未指定」不比較。兩欄都標示。 */
const ORDER=["主武","武2","武3","頭盔","盔甲","鞋子","戒1","戒2","項鍊","耳環"];
const TRAITS=new Set((typeof R9_TRAITS!=="undefined"?R9_TRAITS:[]).map(x=>x[0]));
const LEGEND={"zh-Hant":"金色底色＝要調整的詞條：只標出手動配裝要改成自動結果所需更改的格子；整體合計相同、只是換部位或換位置的詞條不標示（特性不比較）",
 en:"Gold = affixes to change: only the slots your manual build must change to match the auto result. Affixes with the same overall total, just on other items or slots, are not marked (traits are not compared).",
 ko:"금색 = 조정할 옵션: 수동 빌드를 자동 결과로 바꾸는 데 필요한 칸만 표시합니다. 전체 합계가 같고 장비나 위치만 다른 옵션과 특성은 표시하지 않습니다.",
 ja:"金色＝変更が必要なオプション：手動構成を自動結果に合わせるために変える枠だけを表示します。合計が同じで装備や位置が違うだけのオプションと特性は対象外です。"};
const lang=()=>{const l=document.querySelector(".lang-btn.active")?.dataset.lang;return LEGEND[l]?l:"zh-Hant"};
function items(slots){
 const out=[];for(const [slot,pair] of Object.entries(slots||{})){
  if(!Array.isArray(pair))continue;const type=String(pair[0]||""),value=Number(pair[1]||0);
  if(!type||type==="未指定"||TRAITS.has(type))continue;
  out.push({slot,group:/^Plus/.test(slot)?"P":"B",key:type+"|"+value});
 }return out;
}
// 整體比較：合計相同的詞條種類不標；其餘依「同部位同格→同部位→跨部位」配對，配不到的才標
function globalDiff(manualEq,autoEq){
 const M=[],A=[];
 ORDER.forEach(g=>{for(const x of items(manualEq[g]))M.push({...x,gear:g});for(const x of items(autoEq[g]))A.push({...x,gear:g})});
 const total=list=>{const t=new Map;for(const x of list){const [type,v]=x.key.split("|");t.set(type,(t.get(type)||0)+Number(v))}return t};
 const tm=total(M),ta=total(A);const types=new Set([...tm.keys(),...ta.keys()]);
 const same=new Set([...types].filter(t=>Math.abs((tm.get(t)||0)-(ta.get(t)||0))<1e-9));
 const m=M.filter(x=>!same.has(x.key.split("|")[0])),a=A.filter(x=>!same.has(x.key.split("|")[0]));
 const usedM=new Set,usedA=new Set;
 const pass=test=>{a.forEach((y,j)=>{if(usedA.has(j))return;const i=m.findIndex((x,k)=>!usedM.has(k)&&x.key===y.key&&test(x,y));if(i>=0){usedM.add(i);usedA.add(j)}})};
 pass((x,y)=>x.gear===y.gear&&x.slot===y.slot);pass((x,y)=>x.gear===y.gear);pass(()=>true);
 const out={m:new Map,a:new Map};
 m.forEach((x,i)=>{if(!usedM.has(i)){if(!out.m.has(x.gear))out.m.set(x.gear,new Set);out.m.get(x.gear).add(x.slot)}});
 a.forEach((y,j)=>{if(!usedA.has(j)){if(!out.a.has(y.gear))out.a.set(y.gear,new Set);out.a.get(y.gear).add(y.slot)}});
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
 const ok=autoEq&&manualEq&&nM===ORDER.length&&nA===ORDER.length;
 const d=ok?globalDiff(manualEq,autoEq):null;
 ORDER.forEach((g,i)=>{mark(man,i,d?.m.get(g)||new Set);mark(auto,i,d?.a.get(g)||new Set)});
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