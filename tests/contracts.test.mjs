import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const root=new URL("../",import.meta.url);
const read=f=>readFile(new URL(f,root),"utf8");
test("gallery and standalone route use the same source without external assets",async()=>{
 const [gallery,demo]=await Promise.all(["index.html","allocation-balance/index.html"].map(read));
 for(const html of [gallery,demo]){
  assert.match(html,/<linseed-allocation-balance\b/);
  assert.doesNotMatch(html,/<(?:script|link)[^>]+(?:src|href)="https?:/i);
 }
 assert.match(gallery,/\.\/allocation-balance\/allocation-balance\.js/);
 assert.match(demo,/\.\/allocation-balance\.js/);
});
test("standalone and root export their runnable entry points and MIT license",async()=>{
 for(const dir of ["","allocation-balance/"]){
  const pkg=JSON.parse(await read(dir+"package.json"));
  assert.equal(pkg.dependencies,undefined);
  assert.ok(pkg.files.includes(pkg.exports["."].slice(2)));
  assert.match(await read(dir+pkg.exports["."]),/export class AllocationBalance/);
  assert.equal(await read(dir+"LICENSE"),await read("LICENSE"));
 }
});
