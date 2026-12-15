const tag="linseed-allocation-balance";
const total=100;
const defaults=[
 {id:"work",label:"Fabrication",weight:40,locked:false},
 {id:"check",label:"Quality checks",weight:25,locked:false},
 {id:"spare",label:"Contingency",weight:20,locked:true},
 {id:"store",label:"Storage",weight:15,locked:false}
];
const clone=items=>items.map(item=>({...item}));
const palette=["#b88264","#b8a273","#86a293","#c99e80","#978caa","#cebc92"];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));

export function partitionWeights(weights,budget){
 if(!Array.isArray(weights)||!weights.length||typeof budget!=="number"||!Number.isFinite(budget))return [];
 budget=Math.max(0,Math.round(budget));
 const clean=weights.map(w=>Number.isFinite(w)?clamp(w,0,1e9):0);
 const sum=clean.reduce((a,b)=>a+b,0);
 const exact=clean.map(w=>sum?w*budget/sum:budget/clean.length);
 const base=exact.map(Math.floor);
 const ordered=exact.map((n,i)=>({i,f:n-base[i]})).sort((a,b)=>b.f-a.f||a.i-b.i);
 const remaining=budget-base.reduce((a,b)=>a+b,0);
 for(let j=0;j<remaining;j++)base[ordered[j%ordered.length].i]++;
 return base;
}

export function rebalanceWeights(items,id,requested){
 const next=clone(items),index=next.findIndex(item=>item.id===id);
 if(index<0||next[index].locked||!Number.isFinite(requested))return next;
 const available=total-next.filter(item=>item.locked).reduce((n,item)=>n+item.weight,0);
 const peers=next.map((item,i)=>!item.locked&&i!==index?i:-1).filter(i=>i>=0);
 const result=peers.length?clamp(Math.round(requested),0,available):available;
 const distribution=partitionWeights(peers.map(i=>next[i].weight),available-result);
 next[index].weight=result;peers.forEach((i,j)=>{next[i].weight=distribution[j];});
 return next;
}
const changed=(a,b)=>a.some((item,i)=>item.weight!==b[i]?.weight||item.locked!==b[i]?.locked||item.id!==b[i]?.id);
const grain=Array.from({length:32},(_,i)=>{
 const y=58+i*6;return `<path d="M66 ${y}Q201 ${y-13} 350 ${y+5}T655 ${y-3}" opacity="${i%4===0?.48:.22}"/>`;
}).join("");
const ticks=Array.from({length:21},(_,i)=>`<path d="M${102+i*25.8} 247v${i%2===0?8:4}" opacity="${i%2===0?.84:.45}"/>`).join("");

export class AllocationBalance extends HTMLElement{
 #items=clone(defaults);#id=defaults[0].id;#draft=null;#native=null;#drag=null;
 #panel;#map;#range;#chooser;#pins;#lever;#left;#right;#needle;#rail;#flash;#percent;#status;#bars;#total;
 #reduce=matchMedia("(prefers-reduced-motion: reduce)");
 constructor(){
  super();const root=this.attachShadow({mode:"open"});
  root.innerHTML=`<style>
   :host{display:block;min-width:0;color:#f4edd0;font:15px/1.46 system-ui,sans-serif}
   section{background:linear-gradient(142deg,#4b4733,#30362a);border:1px solid #8e8566;border-radius:.95rem;overflow:hidden;box-shadow:0 1rem 2.4rem #332b182b}
   .bay{padding:.35rem .55rem 0;background:#342d26}.bay svg{display:block;width:100%;height:auto;touch-action:pan-y}
   .edit{cursor:ew-resize;touch-action:none;user-select:none}[data-locked] .edit{cursor:not-allowed}
   .lever{transition:transform 270ms cubic-bezier(.19,.77,.26,1);transform-origin:360px 100px;transform-box:view-box;transform:rotate(var(--tilt,0deg))}
   .pan{transition:transform 390ms cubic-bezier(.23,.81,.33,1) 48ms;transform:translateY(var(--hang,0px))}
   .needle{transform:translateX(var(--pos,102px));transition:transform 250ms cubic-bezier(.25,.8,.3,1)}
   .pin-head{transition:transform 165ms;transform-box:fill-box;transform-origin:center}
   [data-draft] .pin-head{transform:scale(1.23)}
   .body{padding:.73rem clamp(.7rem,4vw,1.22rem) 1rem}
   .top{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:.3rem 1rem}
   h2{font:600 1.28rem Georgia,serif;margin:.05rem 0 .3rem}.total{font:700 .77rem ui-monospace,monospace;color:#ecd9a7}
   .editor{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:.5rem .8rem;padding:.66rem 0 .4rem}
   label{display:block;font-size:.83rem;font-weight:710}
   select{display:block;width:100%;padding:.35rem .59rem;color:#f4e1b2;background:#424837;border:1px solid #909776;border-radius:.4rem;font:inherit;min-height:44px}
   input[type=range]{width:100%;min-width:0;min-height:44px;accent-color:#d2b787;margin:0;display:block}
   :is(input,select):focus-visible{outline:2px solid #fff0b8;outline-offset:3px}
   .weights{margin:.9rem 0 .4rem;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));gap:.42rem}
   li{padding:.4rem .48rem;border:1px solid #83826b;border-radius:.44rem;min-width:0}
   .row{display:flex;align-items:baseline;justify-content:space-between;gap:.25rem .5rem}.caption{overflow-wrap:anywhere;font-weight:700}.pct{font:700 .82rem ui-monospace,monospace;color:#ebd4a6}
   .track{display:block;background:#282d25;width:100%;height:.35rem;margin:.25rem 0;border-radius:1rem;overflow:hidden}
   .bar{height:100%;display:block;background:var(--sample);border-radius:1rem;transition:width 310ms ease}
   .pin{display:flex;align-items:center;gap:.4rem;min-height:44px}.pin input{accent-color:#e2c88b}
   .hint{margin:.44rem 0 .14rem;color:#e0d5ac;font-size:.82rem}
   .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
   @media(prefers-reduced-motion:reduce){.lever,.pan,.needle,.pin-head,.bar{transition:none}}
  </style><section><div class="bay"><svg viewBox="0 0 720 314" aria-hidden="true"><defs>
   <linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#755945"/><stop offset=".52" stop-color="#574536"/><stop offset="1" stop-color="#3e372a"/></linearGradient>
   <linearGradient id="bronze" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1cb91"/><stop offset=".28" stop-color="#ae8863"/><stop offset=".64" stop-color="#685b48"/><stop offset="1" stop-color="#b79668"/></linearGradient>
   <radialGradient id="well"><stop stop-color="#617766"/><stop offset=".6" stop-color="#495d50"/><stop offset="1" stop-color="#384a41"/></radialGradient>
   <linearGradient id="warm" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#be8d65"/><stop offset="1" stop-color="#e1b77f"/></linearGradient>
   <clipPath id="instrument"><path d="M71 44H649L673 67V246L650 269H69L47 247V68Z"/></clipPath>
  </defs>
   <path d="M64 30H656L685 59V253L657 282H63L35 253V59Z" fill="#302821" stroke="#aa916e" stroke-width="1.25"/>
   <path d="M70 39H651L678 64V249L650 275H70L42 249V64Z" fill="url(#wood)" stroke="#d6ab7b" stroke-opacity=".71"/>
   <g clip-path="url(#instrument)" fill="none" stroke="#b09872" stroke-width=".82">${grain}</g>
   <path d="M86 64H635V213H86Z" fill="#514634" stroke="#b29d76"/>
   <path d="M96 73H625V206H96Z" fill="url(#well)" stroke="#282e26" stroke-width="2"/>
   <path d="M104 86H616M104 195H616" stroke="#bcc596" stroke-opacity=".45" stroke-dasharray="2 6"/>
   <path d="M345 197L352 108H368L375 197Z" fill="url(#bronze)" stroke="#766347" stroke-width="1.3"/>
   <path d="M327 197H393L404 203H317Z" fill="url(#bronze)" stroke="#baa17d"/>
   <g class="lever"><path d="M203 94L349 89H371L518 94V104L371 103H349L203 105Z" fill="url(#bronze)" stroke="#f0c48d" stroke-width="1.2"/><path d="M224 99H494" stroke="#f9d6a3" stroke-opacity=".5" stroke-width=".85"/></g>
   <g class="pan left-pan"><path d="M207 100L178 147M207 100L237 147" fill="none" stroke="#f2cf9f" stroke-opacity=".68"/>
    <path d="M164 148H252L244 162H174Z" fill="url(#bronze)" stroke="#ecc68c" stroke-width="1.1"/>
    <path d="M174 147L183 137L192 141L201 126L213 139L224 133L241 147Z" fill="#cd9b72" stroke="#825f48" stroke-width="1.2"/></g>
   <g class="pan right-pan"><path d="M513 100L483 147M513 100L544 147" fill="none" stroke="#f2cf9f" stroke-opacity=".68"/>
    <path d="M470 148H558L550 162H480Z" fill="url(#bronze)" stroke="#ecc68c" stroke-width="1.1"/>
    <path d="M478 147L487 135L499 141L507 130L527 141L536 134L547 147Z" fill="#9daa85" stroke="#596659" stroke-width="1.2"/></g>
   <circle cx="360" cy="100" r="12" fill="#584e38" stroke="#eaca97" stroke-width="1.6"/><circle cx="360" cy="100" r="6" fill="url(#bronze)"/>
   <g fill="#f3d5a3" text-anchor="middle" font-family="monospace" font-size="9" letter-spacing="1.15"><text x="204" y="185">SELECTED</text><text x="514" y="185">REMAINDER</text></g>
   <path d="M101 231H619V244H101Z" fill="#302e27" stroke="#d3bb86" stroke-opacity=".8"/>
   <rect class="rail-segment" x="102" y="233" height="9" rx="2" fill="url(#warm)"/>
   <g stroke="#e9d5a8">${ticks}</g>
   <g class="needle"><g class="pin-head"><path d="M-8 222H8L12 230V243L7 249H-7L-12 243V230Z" fill="#64584a" stroke="#ffe0a6" stroke-width="1.3"/><path d="M0 227V243" stroke="#f3d2a6" stroke-width="1.4"/></g><circle class="flash" cy="236" r="9" fill="none" stroke="#ffe5b0" opacity="0" stroke-width="2"/></g>
   <rect class="edit" x="80" y="213" width="560" height="57" fill="transparent"/>
   <g fill="#e4d3a6" stroke="#625146" stroke-width="1"><circle cx="65" cy="65" r="3.2"/><circle cx="655" cy="65" r="3.2"/><circle cx="65" cy="246" r="3.2"/><circle cx="655" cy="246" r="3.2"/></g>
   <text x="360" y="300" fill="#e0caa2" text-anchor="middle" font-size="9" font-family="monospace" letter-spacing="1.87">ALLOCATION / BALANCED TO 100</text>
  </svg></div><div class="body">
  <div class="top"><h2>Allocation Balance</h2><output class="total" aria-hidden="true"></output></div>
  <div class="editor"><label>Selected category<select></select></label><div><label for="weight">Selected weight <span class="percentage" aria-hidden="true"></span></label><input type="range" id="weight" min="0" step="1" aria-describedby="allocation-hint"></div></div>
  <ul class="weights" role="list"></ul><p class="hint" id="allocation-hint">Adjust the selected weight; unpinned categories share the balance. Drag the brass rail for a cancelable preview.</p><output class="sr" role="status"></output>
  </div></section>`;
  this.#panel=root.querySelector("section");this.#map=root.querySelector("svg");this.#rail=root.querySelector(".rail-segment");
  this.#range=root.querySelector("input[type=range]");this.#chooser=root.querySelector("select");this.#pins=root.querySelector("ul");
  this.#lever=root.querySelector(".lever");this.#left=root.querySelector(".left-pan");this.#right=root.querySelector(".right-pan");
  this.#needle=root.querySelector(".needle");this.#flash=root.querySelector(".flash");this.#percent=root.querySelector(".percentage");
  this.#status=root.querySelector("[role=status]");this.#total=root.querySelector(".total");
  this.#chooser.addEventListener("change",()=>{this.#finishNative();this.selected=this.#chooser.value;});
  this.#range.addEventListener("input",()=>{
   this.#native??=clone(this.#items);
   this.#applyDraft(this.#native,this.#range.valueAsNumber);
  });
  this.#range.addEventListener("change",()=>this.#finishNative());
  this.#range.addEventListener("blur",()=>this.#finishNative());
  this.#pins.addEventListener("change",event=>{
   if(event.target.type!=="checkbox")return;
   this.#finishNative();
   const item=this.#items.find(item=>item.id===event.target.dataset.id);
   if(!item)return;
   item.locked=event.target.checked;
   this.#render();
   this.#status.value=`${item.label} ${item.locked?"pinned":"unpinned"}.`;
   this.#emit("linseed-allocation");
  });
  this.#map.addEventListener("pointerdown",event=>this.#start(event));
  this.#map.addEventListener("pointermove",event=>this.#move(event));
  this.#map.addEventListener("pointerup",event=>this.#finish(event,false));
  this.#map.addEventListener("pointercancel",event=>this.#finish(event,true));
  this.#map.addEventListener("lostpointercapture",event=>this.#finish(event,true));
  this.#build();this.#render();
 }
 disconnectedCallback(){if(this.#drag)this.#finish({pointerId:this.#drag.id},true);}
 get items(){return clone(this.#items);}
 set items(raw){
  if(!Array.isArray(raw))return;
  const keys=new Set(),list=[];
  for(const item of raw){
   if(!item||typeof item.id!=="string"||!item.id||keys.has(item.id)||typeof item.label!=="string"||!item.label||!Number.isFinite(item.weight)||item.weight<0)continue;
   keys.add(item.id);list.push({id:item.id,label:item.label,weight:item.weight,locked:Boolean(item.locked)});
   if(list.length===6)break;
  }
  if(list.length<2)return;
  const weights=partitionWeights(list.map(item=>item.weight),total);
  this.#items=list.map((item,i)=>({...item,weight:weights[i]}));this.#draft=this.#native=null;
  if(!keys.has(this.selected))this.#id=list[0].id;
  this.#build();this.#render();
 }
 get selected(){return this.#id;}
 set selected(id){if(this.#items.some(item=>item.id===id)){this.#id=id;this.#render();}}
 setWeight(id,weight){
  const updated=rebalanceWeights(this.#items,id,weight),didChange=changed(this.#items,updated);
  if(didChange){this.#items=updated;this.#render();}
  return didChange;
 }
 #start(event){
  if(this.#drag||this.#range.disabled||!event.target.classList.contains("edit")||!event.isPrimary||event.button!==0)return;
  this.#finishNative();this.#drag={id:event.pointerId,before:clone(this.#items)};
  this.#draft=clone(this.#items);this.#render();
  this.#map.setPointerCapture(event.pointerId);event.preventDefault();
 }
 #move(event){
  if(event.pointerId!==this.#drag?.id)return;
  const matrix=this.#map.getScreenCTM();if(!matrix)return;
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  this.#applyDraft(this.#drag.before,(p.x-102)*100/516);
 }
 #finish(event,cancel){
  if(event.pointerId!==this.#drag?.id)return;
  const prior=this.#drag.before;if(!cancel)this.#move(event);
  this.#drag=null;
  if(cancel){
   const moved=this.#draft&&changed(prior,this.#draft);this.#draft=null;this.#render();
   if(moved)this.#emit("linseed-cancel");
  }else this.#commit(prior);
 }
 #finishNative(){if(this.#native){const prior=this.#native;this.#native=null;this.#commit(prior);}}
 #applyDraft(before,value){
  const next=rebalanceWeights(before,this.selected,value);
  const different=changed(this.#draft??this.#items,next);
  this.#draft=next;this.#render();
  if(different)this.#emit("linseed-input",next);
 }
 #commit(prior){
  this.#items=this.#draft??this.#items;this.#draft=null;this.#render();
  if(!changed(prior,this.#items))return;
  if(!this.#reduce.matches){
   this.#flash.getAnimations().forEach(a=>a.cancel());
   this.#flash.animate([{r:"8px",opacity:.7},{r:"18px",opacity:0}],{duration:310,easing:"ease-out"});
  }
  const current=this.#items.find(item=>item.id===this.selected);
  this.#status.value=`${current.label} now ${current.weight} percent. Total 100 percent.`;
  this.#emit("linseed-allocation");
 }
 #emit(type,list=this.#items){this.dispatchEvent(new CustomEvent(type,{bubbles:true,composed:true,detail:{items:clone(list),selected:this.selected,total}}));}
 #build(){
  this.#chooser.replaceChildren(...this.#items.map(item=>{const opt=document.createElement("option");opt.value=item.id;opt.textContent=item.label;return opt;}));
  this.#pins.replaceChildren(...this.#items.map((item,i)=>{
   const row=document.createElement("li"),line=document.createElement("div"),name=document.createElement("span"),pct=document.createElement("span");
   const track=document.createElement("span"),bar=document.createElement("span"),label=document.createElement("label"),check=document.createElement("input");
   row.style.setProperty("--sample",palette[i]);line.className="row";name.className="caption";name.textContent=item.label;
   pct.className="pct";line.append(name,pct);track.className="track";track.setAttribute("aria-hidden","true");bar.className="bar";track.append(bar);
   label.className="pin";check.type="checkbox";check.dataset.id=item.id;label.append(check,document.createTextNode("Pin "+item.label));row.append(line,track,label);return row;
  }));
 }
 #render(){
  const list=this.#draft??this.#items,selected=list.find(item=>item.id===this.selected),value=selected.weight;
  const pinned=list.filter(item=>item.locked).reduce((sum,item)=>sum+item.weight,0);
  const blocked=selected.locked||list.filter(item=>!item.locked).length<2;
  this.#chooser.value=this.selected;this.#range.disabled=blocked;this.#range.max=selected.locked?100:100-pinned;this.#range.value=value;this.#range.setAttribute("aria-valuetext",value+" percent");
  this.#panel.toggleAttribute("data-locked",blocked);this.#panel.toggleAttribute("data-draft",this.#draft!==null);
  this.#percent.textContent=value+"%";
  const tilt=(50-value)*.18,offset=Math.sin(tilt*Math.PI/180)*153,mark=value*5.16;
  this.#lever.style.setProperty("--tilt",tilt+"deg");this.#left.style.setProperty("--hang",-offset+"px");this.#right.style.setProperty("--hang",offset+"px");
  this.#needle.style.setProperty("--pos",(102+mark)+"px");this.#rail.setAttribute("width",String(mark));
  this.#total.value="TOTAL "+list.reduce((a,b)=>a+b.weight,0)+"%";
  [...this.#pins.children].forEach((row,i)=>{
   const item=list[i];row.querySelector(".pct").textContent=item.weight+"%";row.querySelector(".bar").style.width=item.weight+"%";
   row.querySelector("input").checked=item.locked;
  });
 }
}
if(!customElements.get(tag))customElements.define(tag,AllocationBalance);
