var k=Object.defineProperty;var L=(d,r,e)=>r in d?k(d,r,{enumerable:!0,configurable:!0,writable:!0,value:e}):d[r]=e;var h=(d,r,e)=>L(d,typeof r!="symbol"?r+"":r,e);(function(){const r=document.createElement("link").relList;if(r&&r.supports&&r.supports("modulepreload"))return;for(const t of document.querySelectorAll('link[rel="modulepreload"]'))s(t);new MutationObserver(t=>{for(const n of t)if(n.type==="childList")for(const o of n.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&s(o)}).observe(document,{childList:!0,subtree:!0});function e(t){const n={};return t.integrity&&(n.integrity=t.integrity),t.referrerPolicy&&(n.referrerPolicy=t.referrerPolicy),t.crossOrigin==="use-credentials"?n.credentials="include":t.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function s(t){if(t.ep)return;t.ep=!0;const n=e(t);fetch(t.href,n)}})();const b=[{id:"cs101",code:"CS101",name:"程序设计基础",credits:4,department:"计算机",prereqIds:[]},{id:"cs102",code:"CS102",name:"数据结构",credits:4,department:"计算机",prereqIds:["cs101"]},{id:"ma101",code:"MA101",name:"微积分 I",credits:5,department:"数学",prereqIds:[]},{id:"ma102",code:"MA102",name:"微积分 II",credits:5,department:"数学",prereqIds:["ma101"]},{id:"ma201",code:"MA201",name:"线性代数",credits:3,department:"数学",prereqIds:["ma101"]},{id:"ma210",code:"MA210",name:"概率论",credits:3,department:"数学",prereqIds:["ma102"]},{id:"cs201",code:"CS201",name:"离散数学",credits:3,department:"计算机",prereqIds:["cs101","ma101"]},{id:"cs210",code:"CS210",name:"算法设计与分析",credits:4,department:"计算机",prereqIds:["cs102","cs201"]},{id:"cs220",code:"CS220",name:"计算机组成原理",credits:4,department:"计算机",prereqIds:["cs101"]},{id:"cs230",code:"CS230",name:"操作系统",credits:4,department:"计算机",prereqIds:["cs102","cs220"]},{id:"cs240",code:"CS240",name:"数据库系统",credits:3,department:"计算机",prereqIds:["cs102"]},{id:"cs310",code:"CS310",name:"编译原理",credits:4,department:"计算机",prereqIds:["cs210","cs220"]},{id:"cs320",code:"CS320",name:"计算机网络",credits:3,department:"计算机",prereqIds:["cs230"]},{id:"cs330",code:"CS330",name:"分布式系统",credits:4,department:"计算机",prereqIds:["cs230","cs320"]},{id:"ai201",code:"AI201",name:"机器学习导论",credits:4,department:"人工智能",prereqIds:["cs102","ma201","ma210"]},{id:"ai301",code:"AI301",name:"深度学习",credits:4,department:"人工智能",prereqIds:["ai201","cs210"]},{id:"ai310",code:"AI310",name:"自然语言处理",credits:3,department:"人工智能",prereqIds:["ai301"]},{id:"ai320",code:"AI320",name:"计算机视觉",credits:3,department:"人工智能",prereqIds:["ai301"]},{id:"ds201",code:"DS201",name:"数据挖掘",credits:3,department:"数据科学",prereqIds:["cs240","ma210"]},{id:"ds301",code:"DS301",name:"大数据系统",credits:4,department:"数据科学",prereqIds:["cs330","ds201"]},{id:"se301",code:"SE301",name:"软件工程",credits:3,department:"计算机",prereqIds:["cs210","cs240"]},{id:"cs401",code:"CS401",name:"毕业设计",credits:6,department:"计算机",prereqIds:["cs310","se301","ai301"]}],p=new Map(b.map(d=>[d.id,d])),x=new Map;function y(d){if(x.size===0)for(const r of b)for(const e of r.prereqIds){const s=x.get(e)??[];s.push(r.id),x.set(e,s)}return x.get(d)??[]}function E(d){const r=new Map,e=new Set;function s(t){const n=r.get(t);if(n)return n;if(e.has(t))return[t];e.add(t);const o=p.get(t);let i=[],a=-1;for(const f of(o==null?void 0:o.prereqIds)??[]){const u=s(f),m=u.reduce((w,g)=>{var q;return w+(((q=p.get(g))==null?void 0:q.credits)??0)},0);m>a&&(a=m,i=u)}e.delete(t);const l=[...i,t];return r.set(t,l),l}return s(d)}function P(d){const r=new Map,e=new Set;function s(t){const n=r.get(t);if(n)return n;if(e.has(t))return[t];e.add(t);let o=[],i=-1;for(const l of y(t)){const f=s(l),u=f.reduce((m,w)=>{var g;return m+(((g=p.get(w))==null?void 0:g.credits)??0)},0);u>i&&(i=u,o=f)}e.delete(t);const a=[t,...o];return r.set(t,a),a}return s(d)}function A(d){const r=E(d),e=P(d);return new Set([...r,...e])}function F(d){var e;let r=0;for(const s of d)r+=((e=p.get(s))==null?void 0:e.credits)??0;return r}class R{constructor(){h(this,"state",{selectedId:null,expandedPrereq:new Set,expandedDependents:new Set,pinnedIds:[],filter:{keyword:"",department:""},showCriticalPath:!1});h(this,"listeners",new Set);h(this,"focusBeforeFilter",null);h(this,"pendingFocusId",null)}subscribe(r){return this.listeners.add(r),()=>this.listeners.delete(r)}emit(){for(const r of this.listeners)r()}get snapshot(){return this.state}get criticalPath(){return!this.state.showCriticalPath||!this.state.selectedId?new Set:A(this.state.selectedId)}select(r){this.state.selectedId=r,this.emit()}togglePrereq(r){this.toggle(this.state.expandedPrereq,r)}toggleDependents(r){this.toggle(this.state.expandedDependents,r)}toggle(r,e){r.has(e)?r.delete(e):r.add(e),this.emit()}togglePin(r){const e=this.state.pinnedIds,s=e.indexOf(r);s>=0?e.splice(s,1):e.push(r),this.emit()}toggleCriticalPath(){this.state.showCriticalPath=!this.state.showCriticalPath,this.emit()}setFilter(r){const e=this.isFilterActive();this.state.filter={...this.state.filter,...r};const s=this.isFilterActive();!e&&s&&(this.focusBeforeFilter=this.state.selectedId??this.focusBeforeFilter),e&&!s&&this.focusBeforeFilter&&(this.pendingFocusId=this.focusBeforeFilter,this.state.selectedId=this.focusBeforeFilter,this.focusBeforeFilter=null),this.emit()}clearFilter(){this.setFilter({keyword:"",department:""})}isFilterActive(){const r=this.state.filter;return r.keyword.trim()!==""||r.department!==""}isVisible(r){if(!this.isFilterActive()||this.matches(r))return!0;const e=new Set([r]),s=[r];for(;s.length>0;){const t=s.pop(),n=p.get(t);if(!n)continue;const o=[...n.prereqIds,...this.dependents(t)];for(const i of o)if(!e.has(i)){if(this.matches(i))return!0;e.add(i),s.push(i)}}return!1}dependents(r){const e=[];for(const s of p.values())s.prereqIds.includes(r)&&e.push(s.id);return e}matches(r){const e=p.get(r);if(!e)return!1;const{keyword:s,department:t}=this.state.filter;if(t&&e.department!==t)return!1;const n=s.trim().toLowerCase();return!(n&&!`${e.code} ${e.name}`.toLowerCase().includes(n))}}const c=new R,I=document.createElement("template");I.innerHTML=`
  <style>
    :host { display: block; font-family: system-ui, sans-serif; }
    .card {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
      border: 1px solid #d0d7de; border-radius: 8px;
      padding: 6px 10px; margin: 4px 0; background: #fff;
      cursor: pointer; transition: background 0.15s, border-color 0.15s;
    }
    .card:hover { background: #f6f8fa; }
    :host(.selected) .card { border-color: #0969da; background: #ddf4ff; }
    :host(.on-critical-path) .card { border-color: #bf8700; box-shadow: 0 0 0 2px #fff8c5; }
    :host(.dimmed) .card { opacity: 0.35; }
    :host(.flash) .card { animation: flash 1.2s ease; }
    @keyframes flash {
      0%, 60% { background: #fff8c5; border-color: #bf8700; }
      100% { background: #ddf4ff; }
    }
    .code { font-weight: 600; color: #0969da; }
    .name { flex: 1; min-width: 120px; }
    .meta { color: #57606a; font-size: 12px; }
    button {
      border: 1px solid #d0d7de; background: #f6f8fa; border-radius: 6px;
      padding: 2px 8px; font-size: 12px; cursor: pointer;
    }
    button:hover { background: #eaeef2; }
    button.active { background: #0969da; color: #fff; border-color: #0969da; }
    button.pinned { background: #bf8700; color: #fff; border-color: #bf8700; }
    .children { margin-left: 24px; border-left: 2px solid #d0d7de; padding-left: 12px; }
    .ref {
      font-size: 12px; color: #57606a; font-style: italic;
      padding: 2px 8px; border: 1px dashed #d0d7de; border-radius: 6px;
    }
  </style>
  <div class="card" part="card">
    <span class="code"></span>
    <span class="name"></span>
    <span class="meta"></span>
    <button class="toggle-prereq" title="展开/收起前置课程"></button>
    <button class="toggle-deps" title="展开/收起后续课程"></button>
    <button class="pin" title="固定到对比面板">📌</button>
  </div>
  <div class="children prereq-children" hidden></div>
  <div class="children dep-children" hidden></div>
`;class M extends HTMLElement{constructor(){super(...arguments);h(this,"unsubscribe",null)}static get observedAttributes(){return["course-id","trail"]}connectedCallback(){this.shadowRoot||this.attachShadow({mode:"open"}).appendChild(I.content.cloneNode(!0)),this.unsubscribe=c.subscribe(()=>this.render()),this.shadowRoot.querySelector(".card").addEventListener("click",e=>{e.target.tagName!=="BUTTON"&&c.select(this.courseId)}),this.shadowRoot.querySelector(".toggle-prereq").addEventListener("click",()=>{this.courseId&&c.togglePrereq(this.courseId)}),this.shadowRoot.querySelector(".toggle-deps").addEventListener("click",()=>{this.courseId&&c.toggleDependents(this.courseId)}),this.shadowRoot.querySelector(".pin").addEventListener("click",()=>{this.courseId&&c.togglePin(this.courseId)}),this.render()}disconnectedCallback(){var e;(e=this.unsubscribe)==null||e.call(this)}attributeChangedCallback(){this.shadowRoot&&this.render()}get courseId(){return this.getAttribute("course-id")}get trail(){const e=this.getAttribute("trail");return e?e.split(","):[]}flash(){this.classList.add("flash"),setTimeout(()=>this.classList.remove("flash"),1300)}render(){const e=this.courseId,s=e?p.get(e):void 0;if(!e||!s||!this.shadowRoot)return;const t=c.snapshot,n=this.shadowRoot;n.querySelector(".code").textContent=s.code,n.querySelector(".name").textContent=s.name,n.querySelector(".meta").textContent=`${s.department} · ${s.credits} 学分`;const o=n.querySelector(".toggle-prereq"),i=s.prereqIds.length;o.textContent=`◀ 前置 ${i}`,o.disabled=i===0,o.classList.toggle("active",t.expandedPrereq.has(e));const a=y(e),l=n.querySelector(".toggle-deps");l.textContent=`后续 ${a.length} ▶`,l.disabled=a.length===0,l.classList.toggle("active",t.expandedDependents.has(e)),n.querySelector(".pin").classList.toggle("pinned",t.pinnedIds.includes(e)),this.classList.toggle("selected",t.selectedId===e),this.classList.toggle("on-critical-path",c.criticalPath.has(e)),this.classList.toggle("dimmed",!c.isVisible(e));const u=this.trail,m=[...u,e].join(",");this.renderChildren(n.querySelector(".prereq-children"),t.expandedPrereq.has(e)?s.prereqIds:[],u,m),this.renderChildren(n.querySelector(".dep-children"),t.expandedDependents.has(e)?a:[],u,m)}renderChildren(e,s,t,n){e.innerHTML="",e.toggleAttribute("hidden",s.length===0);for(const o of s){if(t.includes(o)){const a=document.createElement("span");a.className="ref";const l=p.get(o);a.textContent=`↩ ${(l==null?void 0:l.code)??o}（已在上方展开）`,e.appendChild(a);continue}const i=document.createElement("course-node");i.setAttribute("course-id",o),i.setAttribute("trail",n),e.appendChild(i)}}}customElements.define("course-node",M);const v=document.createElement("template");v.innerHTML=`
  <style>
    :host { display: block; font-family: system-ui, sans-serif; }
    .bar {
      display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
      padding: 10px; background: #f6f8fa; border: 1px solid #d0d7de;
      border-radius: 8px;
    }
    input, select {
      padding: 6px 10px; border: 1px solid #d0d7de; border-radius: 6px;
      font-size: 14px;
    }
    input { width: 200px; }
    button {
      padding: 6px 12px; border: 1px solid #d0d7de; border-radius: 6px;
      background: #fff; cursor: pointer; font-size: 14px;
    }
    button:hover { background: #eaeef2; }
    button.active { background: #bf8700; color: #fff; border-color: #bf8700; }
    .hint { font-size: 12px; color: #57606a; }
  </style>
  <div class="bar">
    <input type="search" placeholder="搜索课程代码 / 名称…" />
    <select>
      <option value="">全部院系</option>
    </select>
    <button class="clear">清除过滤</button>
    <button class="critical">关键路径</button>
    <span class="hint"></span>
  </div>
`;class T extends HTMLElement{constructor(){super(...arguments);h(this,"unsubscribe",null)}connectedCallback(){if(!this.shadowRoot){this.attachShadow({mode:"open"}).appendChild(v.content.cloneNode(!0));const t=this.shadowRoot.querySelector("select"),n=[...new Set(b.map(o=>o.department))];for(const o of n){const i=document.createElement("option");i.value=o,i.textContent=o,t.appendChild(i)}}const e=this.shadowRoot.querySelector("input"),s=this.shadowRoot.querySelector("select");e.addEventListener("input",()=>c.setFilter({keyword:e.value})),s.addEventListener("change",()=>c.setFilter({department:s.value})),this.shadowRoot.querySelector(".clear").addEventListener("click",()=>{e.value="",s.value="",c.clearFilter()}),this.shadowRoot.querySelector(".critical").addEventListener("click",()=>{c.toggleCriticalPath()}),this.unsubscribe=c.subscribe(()=>this.render()),this.render()}disconnectedCallback(){var e;(e=this.unsubscribe)==null||e.call(this)}render(){if(!this.shadowRoot)return;const e=c.snapshot;this.shadowRoot.querySelector(".critical").classList.toggle("active",e.showCriticalPath);const s=this.shadowRoot.querySelector(".hint");if(c.isFilterActive()){const t=b.filter(n=>c.matches(n.id)).length;s.textContent=`过滤中：匹配 ${t} 门课程（清除后焦点回到原课程）`}else e.showCriticalPath&&e.selectedId?s.textContent="高亮显示选中课程的最长先修链与后续链":s.textContent=""}}customElements.define("filter-bar",T);const C=document.createElement("template");C.innerHTML=`
  <style>
    :host { display: block; font-family: system-ui, sans-serif; }
    .board { border: 1px solid #d0d7de; border-radius: 8px; padding: 10px; background: #fffdf5; }
    h3 { margin: 0 0 8px; font-size: 14px; color: #57606a; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 4px 8px; border-bottom: 1px solid #eaeef2; }
    th { color: #57606a; font-weight: 600; }
    tr { cursor: pointer; }
    tr:hover { background: #fff8c5; }
    .empty { color: #57606a; font-size: 13px; }
    .unpin { border: none; background: none; cursor: pointer; }
  </style>
  <div class="board">
    <h3>📌 固定对比（点击行定位课程）</h3>
    <div class="content"></div>
  </div>
`;class $ extends HTMLElement{constructor(){super(...arguments);h(this,"unsubscribe",null)}connectedCallback(){this.shadowRoot||this.attachShadow({mode:"open"}).appendChild(C.content.cloneNode(!0)),this.unsubscribe=c.subscribe(()=>this.render()),this.render()}disconnectedCallback(){var e;(e=this.unsubscribe)==null||e.call(this)}render(){var n;const e=(n=this.shadowRoot)==null?void 0:n.querySelector(".content");if(!e)return;const s=c.snapshot.pinnedIds;if(s.length===0){e.innerHTML='<p class="empty">尚未固定课程。点击课程卡片上的 📌 固定到此对比。</p>';return}const t=s.map(o=>{const i=p.get(o);if(!i)return"";const a=i.prereqIds.map(l=>{var f;return((f=p.get(l))==null?void 0:f.code)??l}).join(", ")||"—";return`<tr data-id="${o}">
          <td>${i.code}</td><td>${i.name}</td><td>${i.department}</td>
          <td>${i.credits}</td><td>${a}</td>
          <td><button class="unpin" data-id="${o}" title="取消固定">✕</button></td>
        </tr>`}).join("");e.innerHTML=`
      <table>
        <thead><tr><th>代码</th><th>名称</th><th>院系</th><th>学分</th><th>直接前置</th><th></th></tr></thead>
        <tbody>${t}</tbody>
        <tfoot><tr><td colspan="3">合计</td><td>${F(s)}</td><td colspan="2"></td></tr></tfoot>
      </table>`,e.querySelectorAll("tr[data-id]").forEach(o=>{o.addEventListener("click",i=>{i.target.classList.contains("unpin")||c.select(o.dataset.id)})}),e.querySelectorAll(".unpin").forEach(o=>{o.addEventListener("click",()=>c.togglePin(o.dataset.id))})}}customElements.define("pin-board",$);const S=document.createElement("template");S.innerHTML=`
  <style>
    :host { display: block; font-family: system-ui, sans-serif; max-width: 960px; margin: 0 auto; padding: 16px; }
    h1 { font-size: 20px; }
    .layout { display: grid; grid-template-columns: 1fr; gap: 12px; }
    .tree { border: 1px solid #d0d7de; border-radius: 8px; padding: 10px; }
    .tree h2 { font-size: 14px; color: #57606a; margin: 0 0 8px; }
    @media (min-width: 800px) {
      .layout { grid-template-columns: 2fr 1fr; }
    }
  </style>
  <h1>课程先修关系树浏览器</h1>
  <filter-bar></filter-bar>
  <div class="layout">
    <div class="tree">
      <h2>先修关系树（◀ 前置 / 后续 ▶ 可双向展开）</h2>
      <div class="roots"></div>
    </div>
    <pin-board></pin-board>
  </div>
`;class N extends HTMLElement{constructor(){super(...arguments);h(this,"unsubscribe",null)}connectedCallback(){if(!this.shadowRoot){this.attachShadow({mode:"open"}).appendChild(S.content.cloneNode(!0));const e=this.shadowRoot.querySelector(".roots");for(const s of b.filter(t=>t.prereqIds.length===0)){const t=document.createElement("course-node");t.setAttribute("course-id",s.id),e.appendChild(t)}}this.unsubscribe=c.subscribe(()=>this.restoreFocus()),this.restoreFocus()}disconnectedCallback(){var e;(e=this.unsubscribe)==null||e.call(this)}restoreFocus(){const e=c.pendingFocusId;e&&(c.pendingFocusId=null,this.expandPathTo(e),requestAnimationFrame(()=>{const s=this.findNode(e);s&&(s.scrollIntoView({behavior:"smooth",block:"center"}),s.flash())}))}expandPathTo(e){const s=b.filter(i=>i.prereqIds.length===0).map(i=>i.id),t=new Map,n=[...s];for(const i of s)t.set(i,null);for(;n.length>0&&!t.has(e);){const i=n.shift();for(const a of y(i))t.has(a)||(t.set(a,i),n.push(a))}if(!t.has(e))return;let o=t.get(e);for(;o;)c.snapshot.expandedDependents.add(o),o=t.get(o)??null}findNode(e){for(const s of this.shadowRoot.querySelectorAll("course-node")){const t=this.findInNode(s,e);if(t)return t}return null}findInNode(e,s){if(e.courseId===s)return e;const t=e.shadowRoot;if(!t)return null;for(const n of t.querySelectorAll("course-node")){const o=this.findInNode(n,s);if(o)return o}return null}}customElements.define("course-explorer",N);
