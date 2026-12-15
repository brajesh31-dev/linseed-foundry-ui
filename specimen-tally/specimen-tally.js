const tag="linseed-specimen-tally";
const outcomes=[["accepted","Accepted","#8fa68b"],["review","Review","#ddba7b"],["rejected","Rejected","#bd8579"]];
const chips=[
 "M-14 1L-5-12L12-14L19 0L7 14L-11 12Z",
 "M0-15L15-4L12 11L-2 15L-15 2L-11-9Z",
 "M-15-9L1-15L13-4L15 12L-4 14L-13 7Z"
];
const panel=(key,name,color,index)=>{
 const x=144+index*216;
 return `<g class="well" data-well="${key}" transform="translate(${x} 105)">
   <ellipse rx="79" ry="66" fill="#413f37" stroke="#b2a37b" stroke-width="1.05"/>
   <ellipse rx="69" ry="56" fill="url(#inset)" stroke="#2a3029" stroke-width="4"/>
   <ellipse rx="61" ry="49" fill="none" stroke="${color}" stroke-opacity=".49" stroke-width=".8"/>
   <path d="M-47 -16Q-29 -43 6 -43M16 40Q42 32 50 13" fill="none" stroke="#ead9ae" stroke-opacity=".34"/>
   <g class="crystal"><path d="${chips[index]}" fill="${color}" stroke="#f2d6ac" stroke-width="1"/><path d="M-5 -4L5 -7L10 1M1 7L6 4" fill="none" stroke="#4f5146" stroke-opacity=".69"/></g>
   <circle class="ripple" r="25" opacity="0" fill="none" stroke="#f6d9a8" stroke-width="1.1"/>
   <text class="written" y="4" text-anchor="middle" fill="#fff2cb" font-family="monospace" font-size="9" opacity="0"></text>
   <text x="0" y="86" text-anchor="middle" fill="#edddb3" font-size="10" font-family="monospace" letter-spacing="1.1">${name.toUpperCase()}</text>
 </g>`;
};
export class SpecimenTally extends HTMLElement{
 #tallies={accepted:0,review:0,rejected:0};#history=[];#root;#undo;#total;#status;#counts;
 #reduce=matchMedia("(prefers-reduced-motion: reduce)");
 constructor(){
  super();this.#root=this.attachShadow({mode:"open"});
  this.#root.innerHTML=`<style>
   :host{display:block;min-width:0;color:#f3e9cc;font:15px/1.45 system-ui,sans-serif}
   section{border:1px solid #968472;background:linear-gradient(135deg,#4d4335,#37372e);border-radius:.9rem;overflow:hidden;box-shadow:0 .95rem 1.9rem #372a1d27}
   .art{padding:.3rem .5rem 0;background:#352d27}.art svg{display:block;width:100%;height:auto;max-height:228px;margin:auto}
   .crystal{opacity:.53;transition:opacity 220ms}.well[data-counted] .crystal{opacity:.97}
   .body{padding:.73rem clamp(.72rem,3vw,1.2rem) .95rem}
   .heading{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:.3rem 1rem}
   h2{font:600 1.24rem Georgia,serif;margin:.05rem 0}.total{font:700 .76rem ui-monospace,monospace;color:#ebd3a7}
   .actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.48rem;margin:.55rem 0 .6rem}
   button{display:block;min-height:44px;width:100%;padding:.42rem .48rem;color:#fae9c5;background:#584936;border:1px solid #a9986e;border-radius:.4rem;font:700 .86rem system-ui,sans-serif;cursor:pointer;overflow-wrap:anywhere}
   .actions button{min-height:58px}.actions button[data-key=accepted]{border-color:#9ea583}.actions button[data-key=rejected]{border-color:#be9481}
   button:disabled{opacity:.57;cursor:default}
   button:focus-visible{outline:2px solid #ffe7af;outline-offset:3px}
   .count{display:block;color:#f1d6a3;font:800 1.12rem ui-monospace,monospace}
   .undo{width:auto;min-width:5.8rem}.note{color:#e0cbab;font-size:.8rem}
   .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
   @media(max-width:320px){.actions{grid-template-columns:1fr}}
   @media(prefers-reduced-motion:reduce){.crystal{transition:none}}
  </style><section><div class="art"><svg viewBox="0 0 720 220" aria-hidden="true"><defs>
   <linearGradient id="board" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8b7054"/><stop offset=".55" stop-color="#65523f"/><stop offset="1" stop-color="#4b4338"/></linearGradient>
   <radialGradient id="inset" cx=".44" cy=".36" r=".66"><stop stop-color="#657262"/><stop offset=".52" stop-color="#4b5a4d"/><stop offset="1" stop-color="#354038"/></radialGradient>
  </defs>
  <path d="M57 24H664L681 45V176L662 197H57L40 176V45Z" fill="#39372f" stroke="#927e5e" stroke-width="1.3"/>
  <path d="M61 29H659L674 48V172L658 190H61L47 174V48Z" fill="url(#board)" stroke="#c5ab81"/>
  <path d="M54 64H665M54 82H665M54 103H665M54 122H665M54 143H665M54 167H665" stroke="#ead0a5" stroke-opacity=".13"/>
  ${outcomes.map(([k,l,c],i)=>panel(k,l,c,i)).join("")}
  <g fill="#4e4435" stroke="#e0ba90"><circle cx="61" cy="45" r="3.3"/><circle cx="659" cy="45" r="3.3"/><circle cx="61" cy="173" r="3.3"/><circle cx="659" cy="173" r="3.3"/></g>
  <text x="360" y="210" text-anchor="middle" fill="#dec69f" font-size="8.6" font-family="monospace" letter-spacing="1.45">SPECIMEN WELLS / INSPECTION COUNT</text>
  </svg></div><div class="body">
   <div class="heading"><h2>Specimen Tally</h2><output class="total"></output></div>
   <div class="actions">${outcomes.map(([key,label])=>`<button type="button" data-key="${key}" aria-label="Add one ${label.toLowerCase()}"><span class="count" aria-hidden="true">0</span>+${label}</button>`).join("")}</div>
   <button type="button" class="undo">Undo last</button><p class="note">Count one specimen at a time. Undo restores the most recent recorded action.</p><output role="status" class="sr"></output>
  </div></section>`;
  this.#counts=[...this.#root.querySelectorAll("[data-key]")];this.#total=this.#root.querySelector(".total");
  this.#status=this.#root.querySelector('[role="status"]');this.#undo=this.#root.querySelector(".undo");
  this.#counts.forEach(button=>button.addEventListener("click",()=>this.#record(button.dataset.key)));
  this.#undo.addEventListener("click",()=>this.undo(true));
  this.#render();
 }
 get counts(){return {...this.#tallies};}
 set counts(values){
  if(!values||!outcomes.every(([key])=>Number.isFinite(values[key])))return;
  this.#tallies=Object.fromEntries(outcomes.map(([key])=>[key,Math.min(999,Math.max(0,Math.round(values[key])))]));
  this.#history=[];this.#render();
 }
 get total(){return Object.values(this.#tallies).reduce((a,b)=>a+b,0);}
 undo(user=false){
  const key=this.#history.pop();if(!key)return false;
  this.#tallies[key]--;this.#render();
  if(user){this.#announce(`Last ${key} count undone.`);this.#emit(key,-1);}
  return true;
 }
 #record(key){
  if(this.#tallies[key]>=999)return;
  this.#tallies[key]++;this.#history.push(key);
  if(this.#history.length>100)this.#history.shift();
  this.#render();
  const well=this.#root.querySelector('[data-well="'+key+'"]');
  if(!this.#reduce.matches){
   const crystal=well.querySelector(".crystal"),ripple=well.querySelector(".ripple");
   crystal.getAnimations().forEach(a=>a.cancel());ripple.getAnimations().forEach(a=>a.cancel());
   crystal.animate([{transform:"translateY(-22px)",opacity:.62},{transform:"translateY(3px)",opacity:1,offset:.6},{transform:"translateY(0)",opacity:.98}],{duration:365,easing:"cubic-bezier(.28,.63,.34,1)"});
   ripple.animate([{r:"15px",opacity:.73},{r:"43px",opacity:0}],{duration:300,delay:190,easing:"ease-out"});
  }
  this.#announce(`${this.#tallies[key]} ${key}. Total ${this.total}.`);this.#emit(key,1);
 }
 #announce(msg){this.#status.value=msg;}
 #emit(key,delta){this.dispatchEvent(new CustomEvent("linseed-tally",{bubbles:true,composed:true,detail:{outcome:key,delta,counts:this.counts,total:this.total}}));}
 #render(){
  this.#counts.forEach(button=>{
   const key=button.dataset.key,n=this.#tallies[key];
   button.disabled=n>=999;button.querySelector(".count").textContent=String(n);
   button.setAttribute("aria-label",`Add one ${key}; ${n} recorded`);
   this.#root.querySelector('[data-well="'+key+'"]').toggleAttribute("data-counted",n>0);
  });
  this.#undo.disabled=this.#history.length===0;
  this.#total.value=`TOTAL ${this.total}`;
 }
}
if(!customElements.get(tag))customElements.define(tag,SpecimenTally);
