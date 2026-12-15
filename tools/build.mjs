import {copyFile,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
const controls=['allocation-balance','specimen-tally','tolerance-gauge'];
const sha=process.env.GITHUB_SHA??null;
if(sha!==null&&!/^[0-9a-f]{40}$/.test(sha))throw new Error('Invalid source revision');
const {version}=JSON.parse(await readFile('package.json','utf8'));
await rm('dist',{recursive:true,force:true});
await mkdir('dist/docs',{recursive:true});
await mkdir('dist/assets');
for(const f of ['index.html','gallery.css','linseed-foundry-ui.js','LICENSE','NOTICE.md','README.md','docs/ARCHITECTURE.md','docs/ACCESSIBILITY.md','assets/balance-study.svg','CONTRIBUTING.md','SECURITY.md','CHANGELOG.md','RELEASE.md','llm.txt','llms.txt'])await copyFile(f,'dist/'+f);
for(const control of controls){
  await mkdir('dist/'+control);
  for(const f of ['index.html',control+'.js','README.md','LICENSE'])await copyFile(control+'/'+f,'dist/'+control+'/'+f);
}
await writeFile('dist/.nojekyll','');
await writeFile('dist/version.json',JSON.stringify({version,sha})+'\n');
