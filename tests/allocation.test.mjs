import {test} from "node:test";
import assert from "node:assert/strict";
globalThis.HTMLElement=class {};
globalThis.customElements={get:()=>undefined,define:()=>{}};
const {partitionWeights,rebalanceWeights}=await import("../allocation-balance/allocation-balance.js");
test("largest fractional remainder ties are stable; zero peers split evenly",()=>{
 assert.deepEqual(partitionWeights([1,1,1],100),[34,33,33]);
 assert.deepEqual(partitionWeights([0,0,0],5),[2,2,1]);
 assert.deepEqual(partitionWeights([3,7],0),[0,0]);
});
test("deterministic allocation invariants hold for all selected positions and many weights",()=>{
 for(let k=0;k<450;k++){
  const length=2+(k%5);
  const base=partitionWeights(Array.from({length},(_,i)=>(k*53+i*29)%97),100);
  const source=base.map((weight,i)=>({id:String(i),weight,label:String(i),locked:(i*13+k)%4===0}));
  for(let index=0;index<length;index++){
   const actual=rebalanceWeights(source,String(index),k%145-18);
   assert.equal(actual.reduce((sum,item)=>sum+item.weight,0),100);
   assert.ok(actual.every((item,i)=>Number.isInteger(item.weight)&&item.weight>=0&&(!source[i].locked||source[i].weight===item.weight)));
  }
 }
});

const {toleranceResult}=await import("../tolerance-gauge/tolerance-gauge.js");
test("hundredth-millimeter boundaries are exact, inclusive, and work below zero",()=>{
 assert.deepEqual(toleranceResult({target:3.3,tolerance:.1,reading:3.4}),{lower:3.2,upper:3.4,deviation:.1,status:"within"});
 assert.equal(toleranceResult({target:3.3,tolerance:.1,reading:3.41}).status,"above");
 assert.equal(toleranceResult({target:-3.3,tolerance:.1,reading:-3.41}).status,"below");
 assert.equal(toleranceResult({target:-3.3,tolerance:0,reading:-3.3}).status,"within");
});
