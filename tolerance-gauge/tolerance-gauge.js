const tag="linseed-tolerance-gauge";
const initial={target:50,tolerance:.25,reading:50.12};
const fields=["target","tolerance","reading"];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const cents=n=>Math.round(n*100);
const fmt=n=>(Object.is(n,-0)?0:n).toFixed(2);
const mid=360,extent=237;
const nudge=Array.from({length:29},(_,i)=>
 `<path d="M${mid+(i-14)*16} 124v${i%7===0?10:i%2===0?7:4}" opacity="${i%7===0?.89:.4}"/>`).join("");
export function toleranceResult({target,tolerance,reading}){
 const t=cents(target),p=cents(tolerance),r=cents(reading);
 const delta=r-t;
 return {lower:(t-p)/100,upper:(t+p)/100,deviation:delta/100,status:delta< -p?"below":delta>p?"above":"within"};
}
export class ToleranceGauge extends HTMLElement{
 #values={...initial};#inputs;#root;#panel;#low;#high;#read;#band;#out;#bounds;#delta;#flash;
 #reduce=matchMedia("(prefers-reduced-motion: reduce)");
 constructor(){
  super();this.#root=this.attachShadow({mode:"open"});
  this.#root.innerHTML=`<style>
   :host{display:block;min-width:0;color:#f5ebd2;font:15px/1.45 system-ui,sans-serif}
   section{border:1px solid #967d68;background:linear-gradient(140deg,#53483c,#393a30);border-radius:.92rem;overflow:hidden;box-shadow:0 1rem 2.1rem #31291d2a}
   .art{background:#332e26;padding:.32rem .58rem 0}.art svg{display:block;width:100%;height:auto;max-height:262px;margin:auto}
   .slider{transform:translateX(var(--x,360px));transition:transform 360ms cubic-bezier(.21,.71,.3,1)}
   .measure{transition-duration:435ms;transition-delay:42ms}
   .band{transition:fill 180ms;fill:#a6b38b}
   [data-result=above] .measure path,[data-result=below] .measure path{fill:#be8a70}
   .body{padding:.74rem clamp(.7rem,3.5vw,1.19rem) .95rem}.heading{display:flex;align-items:baseline;justify-content:space-between;gap:.33rem 1rem;flex-wrap:wrap}
   h2{font:600 1.28rem Georgia,serif;margin:0}.result{font:750 .83rem ui-monospace,monospace;color:#e6deb0}
   [data-result=above] .result,[data-result=below] .result{color:#ffd6a8}
   .controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,7.75rem),1fr));gap:.5rem .7rem;margin-top:.65rem}
   label{font-weight:700;font-size:.82rem}input{display:block;box-sizing:border-box;width:100%;min-height:44px;padding:.35rem .53rem;color:#f9e9c0;background:#484539;border:1px solid #a89777;border-radius:.42rem;font:inherit;margin-top:.17rem}
   input:focus-visible{outline:2px solid #fff0b8;outline-offset:3px}
   .details{display:flex;justify-content:space-between;gap:.2rem .65rem;flex-wrap:wrap;margin:.65rem 0 0;padding-top:.5rem;border-top:1px solid #756d56;color:#e3d4aa;font:700 .76rem ui-monospace,monospace}
   .note{margin:.47rem 0 .04rem;color:#dbcaab;font-size:.8rem}
   @media(prefers-reduced-motion:reduce){.slider,.band{transition:none}}
  </style><section><div class="art"><svg viewBox="0 0 720 227" aria-hidden="true"><defs>
   <linearGradient id="body" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#786955"/><stop offset=".55" stop-color="#625440"/><stop offset="1" stop-color="#49483c"/></linearGradient>
   <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c9b394"/><stop offset=".49" stop-color="#98896e"/><stop offset="1" stop-color="#75674f"/></linearGradient>
   <linearGradient id="ruler" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#646c53"/><stop offset=".5" stop-color="#7a8462"/><stop offset="1" stop-color="#62674e"/></linearGradient>
   <pattern id="jaw-cut" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 1l4-4M0 6l6-6" fill="none" stroke="#e2c99b" stroke-opacity=".37" stroke-width=".6"/></pattern>
  </defs>
  <path d="M65 27H656L680 50V175L656 201H64L39 176V51Z" fill="#332e27" stroke="#a28d70" stroke-width="1.3"/>
  <path d="M69 34H650L673 54V173L652 194H69L46 173V55Z" fill="url(#body)" stroke="#d1b58c" stroke-opacity=".67"/>
  <path d="M93 82H627V158H93Z" fill="#3f463a" stroke="#dbc69b" stroke-opacity=".61"/>
  <path d="M109 107H612V147H109Z" fill="url(#ruler)" stroke="#aaa580" stroke-width="1.05"/>
  <rect class="band" y="139" height="6" fill-opacity=".64"/>
  <g stroke="#edddad" stroke-width="1.1">${nudge}</g>
  <path d="M360 114V153" stroke="#e7d2a4" stroke-opacity=".8" stroke-width="1.2"/>
  <g class="slider low-jaw"><path d="M-15 76H9V114L7 123H0V98H-15Z" fill="url(#metal)" stroke="#e6cca0"/><path d="M-12 79H6V93H-12Z" fill="url(#jaw-cut)"/><path d="M0 96V135" fill="none" stroke="#e2d6a9" stroke-opacity=".68"/></g>
  <g class="slider high-jaw"><path d="M15 76H-9V114L-7 123H0V98H15Z" fill="url(#metal)" stroke="#e6cca0"/><path d="M12 79H-6V93H12Z" fill="url(#jaw-cut)"/><path d="M0 96V135" fill="none" stroke="#e2d6a9" stroke-opacity=".68"/></g>
  <g class="slider measure"><path d="M-9 145H9L11 151V163L5 168H-5L-11 163V151Z" fill="#a0af80" stroke="#f4dfa6" stroke-width="1.25"/><path d="M0 145V163" stroke="#f8efc3" stroke-width="1.3"/><circle class="flash" r="9" cy="155" fill="none" stroke="#ffecbe" opacity="0" stroke-width="1.3"/></g>
  <path d="M119 89H216M505 89H604M119 158H213M506 158H604" stroke="#e1d1a4" stroke-opacity=".33" stroke-dasharray="2 5"/>
  <g fill="#e9cf9f" font-family="monospace" font-size="9" letter-spacing="1.04"><text x="113" y="67">LOWER JAW</text><text x="607" y="67" text-anchor="end">UPPER JAW</text><text x="360" y="70" text-anchor="middle">NOMINAL</text></g>
  <g fill="#464135" stroke="#c5a783"><circle cx="62" cy="55" r="3.4"/><circle cx="658" cy="55" r="3.4"/><circle cx="62" cy="174" r="3.4"/><circle cx="658" cy="174" r="3.4"/></g>
  <text x="360" y="215" text-anchor="middle" font-family="monospace" font-size="8.7" fill="#e1c697" letter-spacing="1.78">CALIPER RAIL / SYMMETRIC TOLERANCE</text>
  </svg></div><div class="body">
  <div class="heading"><h2>Tolerance Gauge</h2><output class="result" role="status"></output></div>
  <div class="controls"><label>Nominal (mm)<input name="target" type="number" step=".01" min="-9999.99" max="9999.99"></label>
  <label>Tolerance ± (mm)<input name="tolerance" type="number" step=".01" min="0" max="9999.99"></label>
  <label>Reading (mm)<input name="reading" type="number" step=".01" min="-9999.99" max="9999.99"></label></div>
  <div class="details"><span class="bounds"></span><span class="delta"></span></div>
  <p class="note">Limits are inclusive. The illustrated rail adjusts its scale to the current reading.</p>
  </div></section>`;
  this.#panel=this.#root.querySelector("section");this.#inputs=[...this.#root.querySelectorAll("input")];
  this.#low=this.#root.querySelector(".low-jaw");this.#high=this.#root.querySelector(".high-jaw");this.#read=this.#root.querySelector(".measure");this.#band=this.#root.querySelector(".band");
  this.#out=this.#root.querySelector("output");this.#bounds=this.#root.querySelector(".bounds");this.#delta=this.#root.querySelector(".delta");this.#flash=this.#root.querySelector(".flash");
  this.#inputs.forEach(input=>input.addEventListener("change",()=>{
   const n=input.valueAsNumber,old=this.#values[input.name];
   if(!Number.isFinite(n)){this.#render();return;}
   this.values={...this.values,[input.name]:n};
   if(this.#values[input.name]===old)return;
   if(!this.#reduce.matches){
    this.#flash.getAnimations().forEach(a=>a.cancel());
    this.#flash.animate([{r:"8px",opacity:.63},{r:"16px",opacity:0}],{duration:340,delay:210,easing:"ease-out"});
   }
   this.dispatchEvent(new CustomEvent("linseed-tolerance",{bubbles:true,composed:true,detail:{values:this.values,result:this.result}}));
  }));
  this.#render();
 }
 get values(){return {...this.#values};}
 set values(raw){
  if(!raw||!fields.every(k=>Number.isFinite(raw[k])))return;
  this.#values=Object.fromEntries(fields.map(k=>[k,cents(clamp(raw[k],k==="tolerance"?0:-9999.99,9999.99))/100]));
  this.#render();
 }
 get result(){return toleranceResult(this.#values);}
 #render(){
  const {lower,upper,deviation,status}=this.result,p=this.#values.tolerance;
  const range=Math.max(.05,p*1.55,Math.abs(deviation)*1.17);
  const low=mid-p/range*extent,high=mid+p/range*extent,x=mid+deviation/range*extent;
  this.#band.setAttribute("x",String(low));this.#band.setAttribute("width",String(high-low));
  this.#low.style.setProperty("--x",low+"px");this.#high.style.setProperty("--x",high+"px");this.#read.style.setProperty("--x",x+"px");
  this.#panel.dataset.result=status;
  this.#out.value=status==="within"?"Within tolerance":status==="below"?"Below lower limit":"Above upper limit";
  this.#bounds.textContent=`Limits ${fmt(lower)} to ${fmt(upper)} mm`;
  this.#delta.textContent=`Deviation ${deviation>0?"+":""}${fmt(deviation)} mm`;
  this.#inputs.forEach(input=>{input.value=String(this.#values[input.name]);});
 }
}
if(!customElements.get(tag))customElements.define(tag,ToleranceGauge);
