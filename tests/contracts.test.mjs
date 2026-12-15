import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const root=new URL("../",import.meta.url);
const read=f=>readFile(new URL(f,root),"utf8");
const slugs=["allocation-balance","specimen-tally","tolerance-gauge"];
test("actual gallery and isolated entries share the same module surfaces",async()=>{
  const [gallery,entry]=await Promise.all(["index.html","linseed-foundry-ui.js"].map(read));
  assert.match(gallery,/src="\.\/linseed-foundry-ui\.js"/);
  for(const slug of slugs){
    const demo=await read(slug+"/index.html");
    assert.ok(demo.includes('src="./'+slug+'.js"'));
    assert.ok(entry.includes('./'+slug+'/'+slug+'.js'));
    for(const html of [gallery,demo]){
      assert.ok(html.includes("<linseed-"+slug));
      assert.doesNotMatch(html,/<(?:script|link)[^>]+(?:src|href)="https?:/i);
    }
  }
});
test("umbrella and focused components export local, dependency-free MIT source",async()=>{
  const license=await read("LICENSE");
  for(const dir of ["",...slugs.map(s=>s+"/")]){
    const pkg=JSON.parse(await read(dir+"package.json"));
    assert.equal(pkg.dependencies,undefined);
    for(const source of Object.values(pkg.exports)){
      assert.ok(pkg.files.includes(source.slice(2)));
      assert.match(await read(dir+source),/export /);
    }
    assert.equal(await read(dir+"LICENSE"),license);
  }
});
