(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))i(s);new MutationObserver(s=>{for(const n of s)if(n.type==="childList")for(const o of n.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&i(o)}).observe(document,{childList:!0,subtree:!0});function e(s){const n={};return s.integrity&&(n.integrity=s.integrity),s.referrerPolicy&&(n.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?n.credentials="include":s.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function i(s){if(s.ep)return;s.ep=!0;const n=e(s);fetch(s.href,n)}})();/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const T=globalThis,J=T.ShadowRoot&&(T.ShadyCSS===void 0||T.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Z=Symbol(),Y=new WeakMap;let ut=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==Z)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o;const e=this.t;if(J&&t===void 0){const i=e!==void 0&&e.length===1;i&&(t=Y.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&Y.set(e,t))}return t}toString(){return this.cssText}};const xt=r=>new ut(typeof r=="string"?r:r+"",void 0,Z),ft=(r,...t)=>{const e=r.length===1?r[0]:t.reduce((i,s,n)=>i+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+r[n+1],r[0]);return new ut(e,r,Z)},At=(r,t)=>{if(J)r.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(const e of t){const i=document.createElement("style"),s=T.litNonce;s!==void 0&&i.setAttribute("nonce",s),i.textContent=e.cssText,r.appendChild(i)}},tt=J?r=>r:r=>r instanceof CSSStyleSheet?(t=>{let e="";for(const i of t.cssRules)e+=i.cssText;return xt(e)})(r):r;/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const{is:St,defineProperty:wt,getOwnPropertyDescriptor:Et,getOwnPropertyNames:Ot,getOwnPropertySymbols:Pt,getPrototypeOf:Ct}=Object,y=globalThis,et=y.trustedTypes,Dt=et?et.emptyScript:"",I=y.reactiveElementPolyfillSupport,D=(r,t)=>r,j={toAttribute(r,t){switch(t){case Boolean:r=r?Dt:null;break;case Object:case Array:r=r==null?r:JSON.stringify(r)}return r},fromAttribute(r,t){let e=r;switch(t){case Boolean:e=r!==null;break;case Number:e=r===null?null:Number(r);break;case Object:case Array:try{e=JSON.parse(r)}catch{e=null}}return e}},Q=(r,t)=>!St(r,t),st={attribute:!0,type:String,converter:j,reflect:!1,useDefault:!1,hasChanged:Q};Symbol.metadata??(Symbol.metadata=Symbol("metadata")),y.litPropertyMetadata??(y.litPropertyMetadata=new WeakMap);let w=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??(this.l=[])).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=st){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){const i=Symbol(),s=this.getPropertyDescriptor(t,i,e);s!==void 0&&wt(this.prototype,t,s)}}static getPropertyDescriptor(t,e,i){const{get:s,set:n}=Et(this.prototype,t)??{get(){return this[e]},set(o){this[e]=o}};return{get:s,set(o){const l=s==null?void 0:s.call(this);n==null||n.call(this,o),this.requestUpdate(t,l,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??st}static _$Ei(){if(this.hasOwnProperty(D("elementProperties")))return;const t=Ct(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(D("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(D("properties"))){const e=this.properties,i=[...Ot(e),...Pt(e)];for(const s of i)this.createProperty(s,e[s])}const t=this[Symbol.metadata];if(t!==null){const e=litPropertyMetadata.get(t);if(e!==void 0)for(const[i,s]of e)this.elementProperties.set(i,s)}this._$Eh=new Map;for(const[e,i]of this.elementProperties){const s=this._$Eu(e,i);s!==void 0&&this._$Eh.set(s,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){const e=[];if(Array.isArray(t)){const i=new Set(t.flat(1/0).reverse());for(const s of i)e.unshift(tt(s))}else t!==void 0&&e.push(tt(t));return e}static _$Eu(t,e){const i=e.attribute;return i===!1?void 0:typeof i=="string"?i:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){var t;this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),(t=this.constructor.l)==null||t.forEach(e=>e(this))}addController(t){var e;(this._$EO??(this._$EO=new Set)).add(t),this.renderRoot!==void 0&&this.isConnected&&((e=t.hostConnected)==null||e.call(t))}removeController(t){var e;(e=this._$EO)==null||e.delete(t)}_$E_(){const t=new Map,e=this.constructor.elementProperties;for(const i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){const t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return At(t,this.constructor.elementStyles),t}connectedCallback(){var t;this.renderRoot??(this.renderRoot=this.createRenderRoot()),this.enableUpdating(!0),(t=this._$EO)==null||t.forEach(e=>{var i;return(i=e.hostConnected)==null?void 0:i.call(e)})}enableUpdating(t){}disconnectedCallback(){var t;(t=this._$EO)==null||t.forEach(e=>{var i;return(i=e.hostDisconnected)==null?void 0:i.call(e)})}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){var n;const i=this.constructor.elementProperties.get(t),s=this.constructor._$Eu(t,i);if(s!==void 0&&i.reflect===!0){const o=(((n=i.converter)==null?void 0:n.toAttribute)!==void 0?i.converter:j).toAttribute(e,i.type);this._$Em=t,o==null?this.removeAttribute(s):this.setAttribute(s,o),this._$Em=null}}_$AK(t,e){var n,o;const i=this.constructor,s=i._$Eh.get(t);if(s!==void 0&&this._$Em!==s){const l=i.getPropertyOptions(s),a=typeof l.converter=="function"?{fromAttribute:l.converter}:((n=l.converter)==null?void 0:n.fromAttribute)!==void 0?l.converter:j;this._$Em=s;const c=a.fromAttribute(e,l.type);this[s]=c??((o=this._$Ej)==null?void 0:o.get(s))??c,this._$Em=null}}requestUpdate(t,e,i,s=!1,n){var o;if(t!==void 0){const l=this.constructor;if(s===!1&&(n=this[t]),i??(i=l.getPropertyOptions(t)),!((i.hasChanged??Q)(n,e)||i.useDefault&&i.reflect&&n===((o=this._$Ej)==null?void 0:o.get(t))&&!this.hasAttribute(l._$Eu(t,i))))return;this.C(t,e,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:s,wrapped:n},o){i&&!(this._$Ej??(this._$Ej=new Map)).has(t)&&(this._$Ej.set(t,o??e??this[t]),n!==!0||o!==void 0)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),s===!0&&this._$Em!==t&&(this._$Eq??(this._$Eq=new Set)).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}const t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){var i;if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??(this.renderRoot=this.createRenderRoot()),this._$Ep){for(const[n,o]of this._$Ep)this[n]=o;this._$Ep=void 0}const s=this.constructor.elementProperties;if(s.size>0)for(const[n,o]of s){const{wrapped:l}=o,a=this[n];l!==!0||this._$AL.has(n)||a===void 0||this.C(n,void 0,o,a)}}let t=!1;const e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),(i=this._$EO)==null||i.forEach(s=>{var n;return(n=s.hostUpdate)==null?void 0:n.call(s)}),this.update(e)):this._$EM()}catch(s){throw t=!1,this._$EM(),s}t&&this._$AE(e)}willUpdate(t){}_$AE(t){var e;(e=this._$EO)==null||e.forEach(i=>{var s;return(s=i.hostUpdated)==null?void 0:s.call(i)}),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&(this._$Eq=this._$Eq.forEach(e=>this._$ET(e,this[e]))),this._$EM()}updated(t){}firstUpdated(t){}};w.elementStyles=[],w.shadowRootOptions={mode:"open"},w[D("elementProperties")]=new Map,w[D("finalized")]=new Map,I==null||I({ReactiveElement:w}),(y.reactiveElementVersions??(y.reactiveElementVersions=[])).push("2.1.2");/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const U=globalThis,it=r=>r,L=U.trustedTypes,rt=L?L.createPolicy("lit-html",{createHTML:r=>r}):void 0,$t="$lit$",m=`lit$${Math.random().toFixed(9).slice(2)}$`,gt="?"+m,Ut=`<${gt}>`,A=document,k=()=>A.createComment(""),z=r=>r===null||typeof r!="object"&&typeof r!="function",G=Array.isArray,kt=r=>G(r)||typeof(r==null?void 0:r[Symbol.iterator])=="function",F=`[ 	
\f\r]`,C=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,nt=/-->/g,ot=/>/g,_=RegExp(`>|${F}(?:([^\\s"'>=/]+)(${F}*=${F}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),at=/'/g,lt=/"/g,mt=/^(?:script|style|textarea|title)$/i,zt=r=>(t,...e)=>({_$litType$:r,strings:t,values:e}),p=zt(1),O=Symbol.for("lit-noChange"),d=Symbol.for("lit-nothing"),ht=new WeakMap,v=A.createTreeWalker(A,129);function yt(r,t){if(!G(r)||!r.hasOwnProperty("raw"))throw Error("invalid template strings array");return rt!==void 0?rt.createHTML(t):t}const Mt=(r,t)=>{const e=r.length-1,i=[];let s,n=t===2?"<svg>":t===3?"<math>":"",o=C;for(let l=0;l<e;l++){const a=r[l];let c,u,h=-1,f=0;for(;f<a.length&&(o.lastIndex=f,u=o.exec(a),u!==null);)f=o.lastIndex,o===C?u[1]==="!--"?o=nt:u[1]!==void 0?o=ot:u[2]!==void 0?(mt.test(u[2])&&(s=RegExp("</"+u[2],"g")),o=_):u[3]!==void 0&&(o=_):o===_?u[0]===">"?(o=s??C,h=-1):u[1]===void 0?h=-2:(h=o.lastIndex-u[2].length,c=u[1],o=u[3]===void 0?_:u[3]==='"'?lt:at):o===lt||o===at?o=_:o===nt||o===ot?o=C:(o=_,s=void 0);const g=o===_&&r[l+1].startsWith("/>")?" ":"";n+=o===C?a+Ut:h>=0?(i.push(c),a.slice(0,h)+$t+a.slice(h)+m+g):a+m+(h===-2?l:g)}return[yt(r,n+(r[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),i]};class M{constructor({strings:t,_$litType$:e},i){let s;this.parts=[];let n=0,o=0;const l=t.length-1,a=this.parts,[c,u]=Mt(t,e);if(this.el=M.createElement(c,i),v.currentNode=this.el.content,e===2||e===3){const h=this.el.content.firstChild;h.replaceWith(...h.childNodes)}for(;(s=v.nextNode())!==null&&a.length<l;){if(s.nodeType===1){if(s.hasAttributes())for(const h of s.getAttributeNames())if(h.endsWith($t)){const f=u[o++],g=s.getAttribute(h).split(m),H=/([.?@])?(.*)/.exec(f);a.push({type:1,index:n,name:H[2],strings:g,ctor:H[1]==="."?Rt:H[1]==="?"?Ht:H[1]==="@"?Tt:q}),s.removeAttribute(h)}else h.startsWith(m)&&(a.push({type:6,index:n}),s.removeAttribute(h));if(mt.test(s.tagName)){const h=s.textContent.split(m),f=h.length-1;if(f>0){s.textContent=L?L.emptyScript:"";for(let g=0;g<f;g++)s.append(h[g],k()),v.nextNode(),a.push({type:2,index:++n});s.append(h[f],k())}}}else if(s.nodeType===8)if(s.data===gt)a.push({type:2,index:n});else{let h=-1;for(;(h=s.data.indexOf(m,h+1))!==-1;)a.push({type:7,index:n}),h+=m.length-1}n++}}static createElement(t,e){const i=A.createElement("template");return i.innerHTML=t,i}}function P(r,t,e=r,i){var o,l;if(t===O)return t;let s=i!==void 0?(o=e._$Co)==null?void 0:o[i]:e._$Cl;const n=z(t)?void 0:t._$litDirective$;return(s==null?void 0:s.constructor)!==n&&((l=s==null?void 0:s._$AO)==null||l.call(s,!1),n===void 0?s=void 0:(s=new n(r),s._$AT(r,e,i)),i!==void 0?(e._$Co??(e._$Co=[]))[i]=s:e._$Cl=s),s!==void 0&&(t=P(r,s._$AS(r,t.values),s,i)),t}class Nt{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){const{el:{content:e},parts:i}=this._$AD,s=((t==null?void 0:t.creationScope)??A).importNode(e,!0);v.currentNode=s;let n=v.nextNode(),o=0,l=0,a=i[0];for(;a!==void 0;){if(o===a.index){let c;a.type===2?c=new N(n,n.nextSibling,this,t):a.type===1?c=new a.ctor(n,a.name,a.strings,this,t):a.type===6&&(c=new jt(n,this,t)),this._$AV.push(c),a=i[++l]}o!==(a==null?void 0:a.index)&&(n=v.nextNode(),o++)}return v.currentNode=A,s}p(t){let e=0;for(const i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}}class N{get _$AU(){var t;return((t=this._$AM)==null?void 0:t._$AU)??this._$Cv}constructor(t,e,i,s){this.type=2,this._$AH=d,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=s,this._$Cv=(s==null?void 0:s.isConnected)??!0}get parentNode(){let t=this._$AA.parentNode;const e=this._$AM;return e!==void 0&&(t==null?void 0:t.nodeType)===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=P(this,t,e),z(t)?t===d||t==null||t===""?(this._$AH!==d&&this._$AR(),this._$AH=d):t!==this._$AH&&t!==O&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):kt(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==d&&z(this._$AH)?this._$AA.nextSibling.data=t:this.T(A.createTextNode(t)),this._$AH=t}$(t){var n;const{values:e,_$litType$:i}=t,s=typeof i=="number"?this._$AC(t):(i.el===void 0&&(i.el=M.createElement(yt(i.h,i.h[0]),this.options)),i);if(((n=this._$AH)==null?void 0:n._$AD)===s)this._$AH.p(e);else{const o=new Nt(s,this),l=o.u(this.options);o.p(e),this.T(l),this._$AH=o}}_$AC(t){let e=ht.get(t.strings);return e===void 0&&ht.set(t.strings,e=new M(t)),e}k(t){G(this._$AH)||(this._$AH=[],this._$AR());const e=this._$AH;let i,s=0;for(const n of t)s===e.length?e.push(i=new N(this.O(k()),this.O(k()),this,this.options)):i=e[s],i._$AI(n),s++;s<e.length&&(this._$AR(i&&i._$AB.nextSibling,s),e.length=s)}_$AR(t=this._$AA.nextSibling,e){var i;for((i=this._$AP)==null?void 0:i.call(this,!1,!0,e);t!==this._$AB;){const s=it(t).nextSibling;it(t).remove(),t=s}}setConnected(t){var e;this._$AM===void 0&&(this._$Cv=t,(e=this._$AP)==null||e.call(this,t))}}class q{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,s,n){this.type=1,this._$AH=d,this._$AN=void 0,this.element=t,this.name=e,this._$AM=s,this.options=n,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=d}_$AI(t,e=this,i,s){const n=this.strings;let o=!1;if(n===void 0)t=P(this,t,e,0),o=!z(t)||t!==this._$AH&&t!==O,o&&(this._$AH=t);else{const l=t;let a,c;for(t=n[0],a=0;a<n.length-1;a++)c=P(this,l[i+a],e,a),c===O&&(c=this._$AH[a]),o||(o=!z(c)||c!==this._$AH[a]),c===d?t=d:t!==d&&(t+=(c??"")+n[a+1]),this._$AH[a]=c}o&&!s&&this.j(t)}j(t){t===d?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}}class Rt extends q{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===d?void 0:t}}class Ht extends q{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==d)}}class Tt extends q{constructor(t,e,i,s,n){super(t,e,i,s,n),this.type=5}_$AI(t,e=this){if((t=P(this,t,e,0)??d)===O)return;const i=this._$AH,s=t===d&&i!==d||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,n=t!==d&&(i===d||s);s&&this.element.removeEventListener(this.name,this,i),n&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){var e;typeof this._$AH=="function"?this._$AH.call(((e=this.options)==null?void 0:e.host)??this.element,t):this._$AH.handleEvent(t)}}class jt{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){P(this,t)}}const V=U.litHtmlPolyfillSupport;V==null||V(M,N),(U.litHtmlVersions??(U.litHtmlVersions=[])).push("3.3.3");const Lt=(r,t,e)=>{const i=(e==null?void 0:e.renderBefore)??t;let s=i._$litPart$;if(s===void 0){const n=(e==null?void 0:e.renderBefore)??null;i._$litPart$=s=new N(t.insertBefore(k(),n),n,void 0,e??{})}return s._$AI(r),s};/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const x=globalThis;class E extends w{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){var e;const t=super.createRenderRoot();return(e=this.renderOptions).renderBefore??(e.renderBefore=t.firstChild),t}update(t){const e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=Lt(e,this.renderRoot,this.renderOptions)}connectedCallback(){var t;super.connectedCallback(),(t=this._$Do)==null||t.setConnected(!0)}disconnectedCallback(){var t;super.disconnectedCallback(),(t=this._$Do)==null||t.setConnected(!1)}render(){return O}}var pt;E._$litElement$=!0,E.finalized=!0,(pt=x.litElementHydrateSupport)==null||pt.call(x,{LitElement:E});const K=x.litElementPolyfillSupport;K==null||K({LitElement:E});(x.litElementVersions??(x.litElementVersions=[])).push("4.2.2");/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const _t=r=>(t,e)=>{e!==void 0?e.addInitializer(()=>{customElements.define(r,t)}):customElements.define(r,t)};/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const Bt={attribute:!0,type:String,converter:j,reflect:!1,hasChanged:Q},qt=(r=Bt,t,e)=>{const{kind:i,metadata:s}=e;let n=globalThis.litPropertyMetadata.get(s);if(n===void 0&&globalThis.litPropertyMetadata.set(s,n=new Map),i==="setter"&&((r=Object.create(r)).wrapped=!0),n.set(e.name,r),i==="accessor"){const{name:o}=e;return{set(l){const a=t.get.call(this);t.set.call(this,l),this.requestUpdate(o,a,r,!0,l)},init(l){return l!==void 0&&this.C(o,void 0,r,l),l}}}if(i==="setter"){const{name:o}=e;return function(l){const a=this[o];t.call(this,l),this.requestUpdate(o,a,r,!0,l)}}throw Error("Unsupported decorator location: "+i)};function R(r){return(t,e)=>typeof e=="object"?qt(r,t,e):((i,s,n)=>{const o=s.hasOwnProperty(n);return s.constructor.createProperty(n,i),o?Object.getOwnPropertyDescriptor(s,n):void 0})(r,t,e)}/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function X(r){return R({...r,state:!0,attribute:!1})}const It=.9;function vt(r,t){return t<=0?1:r/t}function Ft(r,t){return vt(r,t)>=It}function Vt(r){const t=r.filter(n=>!n.exported),e=t.length===1?t[0].id:null,i=t.length>0?t[t.length-1].id:null,s=[];for(const n of r){if(n.exported){s.push({snapshot:n,reason:"已导出，可安全清理"});continue}n.id===e||n.id===i||s.push({snapshot:n,reason:"存在更新的未导出版本"})}return s}function Kt(r,t){const e=r.find(i=>i.id===t);return e?!e.exported&&r.filter(s=>!s.exported).length<=1?"该版本是唯一未导出版本，禁止清理，请先导出":null:"快照不存在"}function W(r){const t=r.filter(e=>!e.exported);return t.length>0?`仍有 ${t.length} 个未导出版本，请先执行"导出"策略`:null}function b(r){return r<1024?`${r} B`:r<1024*1024?`${(r/1024).toFixed(1)} KB`:`${(r/(1024*1024)).toFixed(2)} MB`}let dt=0;function ct(){return dt+=1,`snap-${Date.now()}-${dt}`}function Wt(r){return new TextEncoder().encode(r).length}class Jt{constructor(t){this.snapshots=[],this.draft="",this.draftDirty=!1,this.saveStatus={kind:"idle"},this.failedOperation=null,this.listeners=new Set,this.quota=t}subscribe(t){return this.listeners.add(t),t(this.getState()),()=>this.listeners.delete(t)}getState(){const t=this.usedBytes();return{quota:this.quota,used:t,snapshots:[...this.snapshots],draft:this.draft,draftDirty:this.draftDirty,saveStatus:this.saveStatus,failedOperation:this.failedOperation,degraded:Ft(t,this.quota)||this.failedOperation!==null}}usedBytes(){return this.snapshots.reduce((t,e)=>t+e.size,0)}emit(){const t=this.getState();for(const e of this.listeners)e(t)}updateDraft(t){this.draft=t,this.draftDirty=!0,this.saveStatus.kind==="saved"&&(this.saveStatus={kind:"dirty"}),this.emit()}commitDraft(){const t=Wt(this.draft),e=this.quota-this.usedBytes();if(this.saveStatus={kind:"saving"},t>e){const i=`空间不足：需要 ${t} B，仅剩 ${e} B（未保存）`;return this.saveStatus={kind:"save-failed",reason:i,at:Date.now()},this.failedOperation={kind:"commit-draft",failedAt:Date.now(),reason:i},this.emit(),!1}return this.snapshots.push({id:ct(),label:`版本 ${this.snapshots.length+1}`,createdAt:Date.now(),size:t,exported:!1,content:this.draft}),this.draftDirty=!1,this.saveStatus={kind:"saved",at:Date.now()},this.failedOperation=null,this.emit(),!0}retryFailedOperation(){return this.failedOperation?this.commitDraft():!1}exportSnapshot(t){const e=this.snapshots.find(i=>i.id===t);return e?(e.exported=!0,this.emit(),{filename:`${e.id}.json`,payload:JSON.stringify(e,null,2)}):null}exportAllUnexported(){const t=[];for(const e of this.snapshots)e.exported||(e.exported=!0,t.push({filename:`${e.id}.json`,payload:JSON.stringify(e,null,2)}));return this.emit(),t}deleteSnapshots(t){let e=0;const i=[];for(const s of t){const n=Kt(this.snapshots,s);if(n){i.push(`${s}: ${n}`);continue}const o=this.snapshots.findIndex(l=>l.id===s);o>=0&&(e+=this.snapshots[o].size,this.snapshots.splice(o,1))}return this.emit(),this.afterSpaceMaybeFreed(e),{freed:e,rejected:i}}keepOnlyDraft(){const t=W(this.snapshots);if(t)return{ok:!1,freed:0,reason:t};const e=this.usedBytes();return this.snapshots=[],this.emit(),this.afterSpaceMaybeFreed(e),{ok:!0,freed:e}}afterSpaceMaybeFreed(t){t>0&&this.failedOperation&&this.retryFailedOperation()}setQuota(t){this.quota=t,this.emit()}fillSpace(t){const e={id:ct(),label:"其他应用数据",createdAt:Date.now(),size:t,exported:!0,content:""};this.snapshots.push(e),this.emit()}}var Zt=Object.defineProperty,Qt=Object.getOwnPropertyDescriptor,S=(r,t,e,i)=>{for(var s=i>1?void 0:i?Qt(t,e):t,n=r.length-1,o;n>=0;n--)(o=r[n])&&(s=(i?o(t,e,s):o(s))||s);return i&&s&&Zt(t,e,s),s};let $=class extends E{constructor(){super(...arguments),this.used=0,this.quota=0,this.snapshots=[],this.failedOperation=null,this.selected=new Set,this.notice=""}emit(r,t={}){this.dispatchEvent(new CustomEvent(r,{detail:t,bubbles:!0,composed:!0}))}onExport(){this.emit("strategy-export"),this.notice="已导出全部未导出版本，现在可以安全清理。"}onDeleteSelected(){this.selected.size!==0&&(this.emit("strategy-clean-snapshots",{ids:[...this.selected]}),this.selected=new Set,this.notice="已清理所选快照，释放的空间可用于继续保存。")}onKeepOnlyDraft(){const r=W(this.snapshots);if(r){this.notice=r;return}this.emit("strategy-keep-only-draft"),this.notice="已删除全部快照，仅保留当前未提交内容。"}toggle(r,t){const e=new Set(this.selected);t?e.add(r):e.delete(r),this.selected=e}render(){const r=vt(this.used,this.quota),t=Vt(this.snapshots),e=new Set(t.map(n=>n.snapshot.id)),i=this.snapshots.filter(n=>!e.has(n.id)),s=W(this.snapshots);return p`
      <h2>⚠ 存储空间接近上限，已进入降级模式</h2>
      <div class="meter ${r>=1?"critical":""}">
        <div style="width: ${Math.min(100,r*100)}%"></div>
      </div>
      <div class="usage">
        已用 ${b(this.used)} / ${b(this.quota)}
        （${(r*100).toFixed(1)}%）
      </div>

      ${this.failedOperation?p`<div class="failed">
            上次保存失败：${this.failedOperation.reason}。
            当前草稿未丢失，释放空间后将自动重试。
          </div>`:d}

      <div class="strategies">
        <button class="primary" @click=${this.onExport}>① 导出未导出版本</button>
        <button
          @click=${this.onDeleteSelected}
          ?disabled=${this.selected.size===0}
        >
          ② 清理所选快照（${this.selected.size}）
        </button>
        <button
          class="danger"
          @click=${this.onKeepOnlyDraft}
          ?disabled=${s!==null}
          title=${s??""}
        >
          ③ 仅保留未提交内容
        </button>
      </div>
      ${s?p`<div class="hint">策略③ 暂不可用：${s}</div>`:d}

      ${t.length>0?p`<ul class="candidates">
            ${t.map(({snapshot:n,reason:o})=>p`
                <li>
                  <input
                    type="checkbox"
                    .checked=${this.selected.has(n.id)}
                    @change=${l=>this.toggle(n.id,l.target.checked)}
                  />
                  <span>${n.label}</span>
                  <span>（${b(n.size)}）</span>
                  <span class="hint">${o}</span>
                </li>
              `)}
          </ul>`:p`<div class="hint">暂无可清理的快照，请先导出。</div>`}

      ${i.map(n=>p`
          <div class="protected">
            🔒 ${n.label}（${b(n.size)}）：唯一/最新未导出版本，受保护不可清理
          </div>
        `)}

      ${this.notice?p`<div class="notice">${this.notice}</div>`:d}
    `}};$.styles=ft`
    :host {
      display: block;
      border: 1px solid #f0a020;
      border-radius: 10px;
      background: #fff8ec;
      padding: 16px 20px;
      max-width: 720px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 17px;
      color: #8a5a00;
    }
    .meter {
      height: 10px;
      border-radius: 5px;
      background: #eee;
      overflow: hidden;
      margin: 6px 0 4px;
    }
    .meter > div {
      height: 100%;
      background: #f0a020;
    }
    .meter.critical > div {
      background: #d03050;
    }
    .usage {
      font-size: 13px;
      color: #666;
      margin-bottom: 12px;
    }
    .failed {
      background: #fde8ec;
      border: 1px solid #d03050;
      color: #a02340;
      border-radius: 6px;
      padding: 8px 10px;
      font-size: 13px;
      margin-bottom: 12px;
    }
    .strategies {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    button {
      border: 1px solid #d0d3d9;
      background: #fff;
      border-radius: 6px;
      padding: 7px 14px;
      font-size: 13px;
      cursor: pointer;
    }
    button.primary {
      background: #2b5aed;
      border-color: #2b5aed;
      color: #fff;
    }
    button.danger {
      border-color: #d03050;
      color: #d03050;
    }
    button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    ul.candidates {
      list-style: none;
      margin: 0 0 12px;
      padding: 0;
      max-height: 180px;
      overflow: auto;
    }
    ul.candidates li {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 2px;
      font-size: 13px;
      border-bottom: 1px dashed #eee;
    }
    .protected {
      color: #8a5a00;
      font-size: 12px;
      padding: 5px 2px;
    }
    .notice {
      font-size: 13px;
      color: #2b5aed;
      margin-top: 6px;
    }
    .hint {
      font-size: 12px;
      color: #999;
      margin-top: 4px;
    }
  `;S([R({type:Number})],$.prototype,"used",2);S([R({type:Number})],$.prototype,"quota",2);S([R({type:Array})],$.prototype,"snapshots",2);S([R({type:Object})],$.prototype,"failedOperation",2);S([X()],$.prototype,"selected",2);S([X()],$.prototype,"notice",2);$=S([_t("degradation-panel")],$);var Gt=Object.defineProperty,Xt=Object.getOwnPropertyDescriptor,bt=(r,t,e,i)=>{for(var s=i>1?void 0:i?Xt(t,e):t,n=r.length-1,o;n>=0;n--)(o=r[n])&&(s=(i?o(t,e,s):o(s))||s);return i&&s&&Gt(t,e,s),s};let B=class extends E{constructor(){super(...arguments),this.store=new Jt(64*1024),this.state=this.store.getState()}connectedCallback(){super.connectedCallback(),this.store.subscribe(r=>{this.state=r})}onInput(r){this.store.updateDraft(r.target.value)}onSave(){this.store.commitDraft()}onExportAll(){for(const r of this.store.exportAllUnexported())this.download(r.filename,r.payload)}download(r,t){const e=new Blob([t],{type:"application/json"}),i=URL.createObjectURL(e),s=document.createElement("a");s.href=i,s.download=r,s.click(),URL.revokeObjectURL(i)}statusView(){const r=this.state.saveStatus;switch(r.kind){case"saved":return p`<span class="status saved">✓ 已保存 ${new Date(r.at).toLocaleTimeString()}</span>`;case"save-failed":return p`<span class="status failed">✗ 保存失败：${r.reason}</span>`;case"saving":return p`<span class="status">保存中…</span>`;case"dirty":return p`<span class="status dirty">有未保存的修改</span>`;default:return this.state.draftDirty?p`<span class="status dirty">有未保存的修改</span>`:p`<span class="status">空闲</span>`}}render(){const r=this.state;return p`
      <h1>文档编辑器（本地快照存储）</h1>
      <textarea
        placeholder="在此编辑草稿…"
        .value=${r.draft}
        @input=${this.onInput}
      ></textarea>
      <div class="bar">
        <button class="primary" @click=${this.onSave}>保存快照</button>
        ${this.statusView()}
        <span class="status">用量 ${b(r.used)} / ${b(r.quota)}</span>
      </div>

      ${r.degraded?p`<div class="panel-wrap">
            <degradation-panel
              .used=${r.used}
              .quota=${r.quota}
              .snapshots=${r.snapshots}
              .failedOperation=${r.failedOperation}
              @strategy-export=${this.onExportAll}
              @strategy-clean-snapshots=${t=>this.store.deleteSnapshots(t.detail.ids)}
              @strategy-keep-only-draft=${()=>this.store.keepOnlyDraft()}
            ></degradation-panel>
          </div>`:d}

      <ul class="snapshots">
        ${r.snapshots.map(t=>p`
            <li>
              ${t.label} — ${b(t.size)}
              ${t.exported?"（已导出）":"（未导出）"}
            </li>
          `)}
      </ul>

      <div class="demo">
        Demo 操作：
        <button @click=${()=>this.store.fillSpace(56*1024)}>填充 56KB 占用</button>
        <button @click=${()=>this.store.setQuota(512*1024)}>扩容到 512KB</button>
      </div>
    `}};B.styles=ft`
    :host {
      display: block;
      max-width: 760px;
      margin: 24px auto;
      padding: 0 16px;
    }
    h1 {
      font-size: 20px;
    }
    textarea {
      width: 100%;
      min-height: 120px;
      box-sizing: border-box;
      border: 1px solid #d0d3d9;
      border-radius: 8px;
      padding: 10px;
      font-size: 14px;
      resize: vertical;
    }
    .bar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 10px 0 16px;
    }
    button {
      border: 1px solid #d0d3d9;
      background: #fff;
      border-radius: 6px;
      padding: 7px 14px;
      font-size: 13px;
      cursor: pointer;
    }
    button.primary {
      background: #2b5aed;
      border-color: #2b5aed;
      color: #fff;
    }
    .status {
      font-size: 13px;
    }
    .status.saved {
      color: #1a7f37;
    }
    .status.failed {
      color: #d03050;
      font-weight: 600;
    }
    .status.dirty {
      color: #8a5a00;
    }
    .panel-wrap {
      margin: 16px 0;
    }
    .snapshots {
      font-size: 13px;
      color: #555;
    }
    .snapshots li {
      padding: 3px 0;
    }
    .demo {
      margin-top: 20px;
      padding-top: 12px;
      border-top: 1px solid #e3e5e8;
      display: flex;
      gap: 8px;
      font-size: 12px;
      color: #999;
      align-items: center;
    }
  `;bt([X()],B.prototype,"state",2);B=bt([_t("storage-app")],B);
