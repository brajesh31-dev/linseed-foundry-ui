import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
const all=["allocation-balance","specimen-tally","tolerance-gauge"];
const call=(cmd,args,cwd)=>{
  const r=spawnSync(cmd,args,{cwd,encoding:"utf8"});
  if(r.status!==0)throw Error(r.stderr||r.stdout||String(r.error));
  return r.stdout;
};
for(const slug of ["",...all]){
  const dir=mkdtempSync(join(tmpdir(),"linseed-package-"));
  try{
    const [pack]=JSON.parse(call("npm",["pack","--json","--pack-destination",dir],resolve(slug||".")));
    const file=join(dir,pack.filename);
    assert.match(pack.integrity,/^sha512-/);
    writeFileSync(join(dir,"package.json"),'{"name":"linseed-offline-smoke","private":true,"type":"module"}');
    call("npm",["install","--offline","--ignore-scripts","--no-audit","--no-fund",file],dir);
    const expected=(slug?[slug]:all).map(x=>"linseed-"+x).sort();
    const seen=JSON.parse(call(process.execPath,["--input-type=module","-e",`
      globalThis.HTMLElement=class {};
      const tags=new Map();
      globalThis.customElements={get:n=>tags.get(n),define:(n,c)=>tags.set(n,c)};
      await import(${JSON.stringify(pack.name)});
      console.log(JSON.stringify([...tags.keys()].sort()));
    `],dir));
    assert.deepEqual(seen,expected);
    console.log(pack.id+" packed and imported offline; registered "+seen.join(", "));
  }finally{rmSync(dir,{recursive:true,force:true});}
}
