import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve('.');
const browser=process.env.CHROME_PATH||process.env.CHROMIUM_BIN||'chromium';
const profile=await mkdtemp(join(tmpdir(),'linseed-browser-'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const server=createServer(async(req,res)=>{
  try{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+sep))return res.writeHead(403).end();
    const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
    const bytes=await readFile(file);
    res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)]||'text/plain'}).end(bytes);
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const chrome=spawn(browser,['--no-sandbox','--headless','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='',launchError,ws;
chrome.stderr.on('data',data=>{stderr=(stderr+data).slice(-4000);});
chrome.on('error',error=>{launchError=error;});
try{
  let port;
  for(let i=0;i<300 && !port;i++){
    if(launchError)throw launchError;
    if(chrome.exitCode!==null)throw Error('Chromium exited: '+stderr);
    await delay(100);
    port=(await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>'' )).split('\n')[0];
  }
  assert(port,'Chromium did not start: '+stderr);
  const [tab]=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',fail,{once:true});});
  let id=0;const queue=new Map(),exceptions=[];
  ws.addEventListener('message',event=>{
    const data=JSON.parse(event.data),slot=queue.get(data.id);
    if(data.method==='Runtime.exceptionThrown')exceptions.push(data.params.exceptionDetails.text);
    if(!slot)return;
    queue.delete(data.id);
    if(data.error)slot.reject(new Error(data.error.message));else slot.resolve(data.result);
  });
  const cdp=(method,params={})=>new Promise((resolve,reject)=>{
    queue.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
  });
  const run=async expression=>{
    const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  const open=async path=>{
    await cdp('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+path});
    for(let i=0;i<100;i++){
      await delay(40);
      if(await run('location.pathname==='+JSON.stringify(path)+'&&document.readyState==="complete"'))return;
    }
    throw Error('Page never loaded: '+path);
  };
  await cdp('Runtime.enable');await open('/');
  assert.equal(await run("!!document.querySelector('linseed-allocation-balance')?.shadowRoot"),true);
  await open('/allocation-balance/');
  await cdp('Page.bringToFront');await cdp('Emulation.setFocusEmulationEnabled',{enabled:true});
  const setup=`window.control=document.querySelector('linseed-allocation-balance');window.root=control.shadowRoot;
    window.chart=root.querySelector('svg');window.slider=root.querySelector('input[type=range]');window.pinned=root.querySelector('input[data-id=spare]');
    window.committed=()=>control.items.map(item=>item.weight);window.visible=()=>[...root.querySelectorAll('.pct')].map(n=>parseInt(n.textContent,10));
    window.ev=[];for(const type of ['linseed-input','linseed-allocation','linseed-cancel'])control.addEventListener(type,e=>ev.push([type,e.detail.items.map(i=>i.weight),e.detail.total,e.bubbles,e.composed]));
    window.pos=value=>{const p=new DOMPoint(102+5.16*value,236).matrixTransform(chart.getScreenCTM());return [p.x,p.y];};
    window.scrollChart=()=>chart.scrollIntoView({block:'center'});`;
  await run(setup);
  assert.deepEqual(await run('committed()'),[40,25,20,15]);
  const key=async(key,code,id)=>{
    for(const type of ['rawKeyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:id});
  };
  await run('slider.focus()');await key('ArrowRight','ArrowRight',39);
  assert.deepEqual(await run('committed()'),[41,24,20,15]);
  assert.deepEqual(await run('ev'),[['linseed-input',[41,24,20,15],100,true,true],['linseed-allocation',[41,24,20,15],100,true,true]]);
  assert.equal(await run('(control.selected="spare",slider.disabled)'),true);
  await run('control.selected="work";control.setWeight("work",40);ev.length=0;scrollChart()');
  const mouse=async(type,[x,y],buttons)=>cdp('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',buttons,clickCount:1});
  await mouse('mousePressed',await run('pos(40)'),1);
  assert.deepEqual(await run('committed()'),[40,25,20,15]);
  assert.equal(await run('root.querySelector("section").hasAttribute("data-draft")'),true);
  await mouse('mouseMoved',await run('pos(67)'),1);
  await run('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  assert.deepEqual(await run('visible()'),[67,8,20,5]);assert.deepEqual(await run('committed()'),[40,25,20,15]);
  await mouse('mouseReleased',await run('pos(67)'),0);
  assert.deepEqual(await run('committed()'),[67,8,20,5]);
  assert.deepEqual(await run('ev'),[['linseed-input',[67,8,20,5],100,true,true],['linseed-allocation',[67,8,20,5],100,true,true]]);
  assert.equal(await run('root.querySelector(".flash").getAnimations().length'),1);
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await open('/allocation-balance/');await run(setup);await run('scrollChart()');
  const touch=async(type,value)=>{
    const [x,y]=value===undefined?[]:await run('pos('+value+')');
    await cdp('Input.dispatchTouchEvent',{type,touchPoints:value===undefined?[]:[{x,y,id:0}]});
  };
  await touch('touchStart',40);await touch('touchMove',60);
  await run('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  assert.deepEqual(await run('visible()'),[60,13,20,7]);assert.deepEqual(await run('committed()'),[40,25,20,15]);
  await touch('touchCancel');
  assert.deepEqual(await run('visible()'),[40,25,20,15]);
  assert.deepEqual(await run('ev'),[['linseed-input',[60,13,20,7],100,true,true],['linseed-cancel',[40,25,20,15],100,true,true]]);
  await run('ev.length=0');
  await touch('touchStart',40);await touch('touchMove',50);await touch('touchEnd');
  const set=await run('committed()');
  assert.deepEqual(set,[50,19,20,11]);
  assert.deepEqual(await run('ev'),[['linseed-input',set,100,true,true],['linseed-allocation',set,100,true,true]]);
  assert.equal(await run('root.getAnimations().length'),0);
  assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.match(await run('root.querySelector("[role=status]").value'),/Fabrication now 50 percent/);
  if(process.env.SCREENSHOT){
    const {data}=await cdp('Page.captureScreenshot',{format:'png'});
    await import('node:fs/promises').then(fs=>fs.writeFile(process.env.SCREENSHOT,Buffer.from(data,'base64')));
  }
  assert.deepEqual(exceptions,[]);
  console.log('Verified actual gallery and isolated route, keyboard strict totals with pins, pointer previews and commits both desktop and touch, touch cancellation, and reduced motion.');
}finally{
  ws?.close();
  if(chrome.exitCode===null)chrome.kill();
  server.close();
  await delay(180);
  await rm(profile,{recursive:true,force:true,maxRetries:3});
}
