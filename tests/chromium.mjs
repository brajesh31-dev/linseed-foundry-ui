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
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1240,height:960,deviceScaleFactor:1,mobile:false});
  await open('/');
  assert.equal(await run("['allocation-balance','specimen-tally','tolerance-gauge'].every(n=>!!document.querySelector('linseed-'+n)?.shadowRoot)"),true);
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
  const mouse=async(type,[x,y],buttons)=>cdp('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,clickCount:1});
  await mouse('mousePressed',await run('pos(40)'),1);
  assert.deepEqual(await run('committed()'),[40,25,20,15]);
  assert.equal(await run('root.querySelector("section").hasAttribute("data-draft")'),true);
  const sampleDraft=async(expected, send)=> {
    await send();
    let rendered=await run('visible()');
    for(let attempt=0;attempt<12&&rendered.join(',')!==expected.join(',');attempt++){
      await delay(40);
      if(attempt%3===2)await send();
      rendered=await run('visible()');
    }
    assert.deepEqual(rendered,expected);
  };
  await sampleDraft([67,8,20,5],async()=>mouse('mouseMoved',await run('pos(67)'),1));
  assert.deepEqual(await run('committed()'),[40,25,20,15]);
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
  await touch('touchStart',40);await sampleDraft([60,13,20,7],()=>touch('touchMove',60));
  assert.deepEqual(await run('committed()'),[40,25,20,15]);
  await touch('touchCancel');
  assert.deepEqual(await run('visible()'),[40,25,20,15]);
  assert.deepEqual(await run('ev'),[['linseed-input',[60,13,20,7],100,true,true],['linseed-cancel',[40,25,20,15],100,true,true]]);
  await run('ev.length=0');
  await touch('touchStart',40);await sampleDraft([50,19,20,11],()=>touch('touchMove',50));await touch('touchEnd');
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
  const tapAt=async ([x,y])=>{
    await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:0}]});
    await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await delay(60);
  };
  const locate=`el=>(el.scrollIntoView({block:'center'}),[el.getBoundingClientRect().x+el.offsetWidth/2,el.getBoundingClientRect().y+el.offsetHeight/2])`;
  await open('/specimen-tally/');
  assert.equal(await run('!!customElements.get("linseed-specimen-tally")&&!customElements.get("linseed-allocation-balance")'),true);
  await run(`window.tally=document.querySelector('linseed-specimen-tally');window.ts=tally.shadowRoot;
    window.accept=ts.querySelector('[data-key=accepted]');window.review=ts.querySelector('[data-key=review]');
    window.undo=ts.querySelector('.undo');window.tallyEvents=[];window.locate=${locate};
    tally.addEventListener('linseed-tally',e=>tallyEvents.push([e.detail,e.bubbles,e.composed]));accept.focus();`);
  assert.equal(await run('undo.disabled'),true);
  await key(' ','Space',32);
  assert.deepEqual(await run('tally.counts'),{accepted:1,review:0,rejected:0});
  assert.match(await run('accept.getAttribute("aria-label")'),/1 recorded/);
  await tapAt(await run('locate(review)'));
  assert.deepEqual(await run('tally.counts'),{accepted:1,review:1,rejected:0});
  await tapAt(await run('locate(undo)'));
  assert.deepEqual(await run('tally.counts'),{accepted:1,review:0,rejected:0});
  assert.deepEqual(await run('tallyEvents.map(([e,b,c])=>[e.outcome,e.delta,e.total,b,c])'),[
   ['accepted',1,1,true,true],['review',1,2,true,true],['review',-1,1,true,true]
  ]);
  assert.equal(await run('ts.querySelector("[role=status]").value'),'Last review count undone.');
  await run('tally.counts={accepted:999,review:3,rejected:4}');
  assert.equal(await run('accept.disabled&&undo.disabled'),true);
  assert.equal(await run('tallyEvents.length'),3);
  assert.equal(await run('ts.getAnimations().length'),0);
  assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true);

  await open('/tolerance-gauge/');
  assert.equal(await run('!!customElements.get("linseed-tolerance-gauge")&&!customElements.get("linseed-specimen-tally")'),true);
  await run(`window.gauge=document.querySelector('linseed-tolerance-gauge');window.gs=gauge.shadowRoot;
    window.measureField=gs.querySelector('[name=reading]');window.gaugeEvents=[];
    gauge.addEventListener('linseed-tolerance',e=>gaugeEvents.push([e.detail,e.bubbles,e.composed]));
    gauge.values={target:3.3,tolerance:.1,reading:3.4};measureField.focus();`);
  assert.deepEqual(await run('gauge.result'),{lower:3.2,upper:3.4,deviation:.1,status:'within'});
  await key('ArrowUp','ArrowUp',38);await key('Tab','Tab',9);
  assert.deepEqual(await run('gauge.result'),{lower:3.2,upper:3.4,deviation:.11,status:'above'});
  assert.deepEqual(await run('gaugeEvents'),[[{values:{target:3.3,tolerance:.1,reading:3.41},result:{lower:3.2,upper:3.4,deviation:.11,status:'above'}},true,true]]);
  assert.equal(await run('gs.querySelector("output").value'),'Above upper limit');
  await run('gauge.values={target:-3.3,tolerance:.1,reading:-3.41}');
  assert.equal(await run('gauge.result.status'),'below');
  assert.equal(await run('gaugeEvents.length'),1);
  assert.equal(await run('(getComputedStyle(gs.querySelector(".measure")).transform,gs.getAnimations().length)'),0);
  assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true);

  await cdp('Emulation.setDeviceMetricsOverride',{width:1080,height:936,deviceScaleFactor:1,mobile:false});
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:false});
  const photo=async n=>{
    if(process.env.SCREENSHOT_DIR){
      const {data}=await cdp('Page.captureScreenshot',{format:'png'});
      await import('node:fs/promises').then(fs=>fs.writeFile(join(process.env.SCREENSHOT_DIR,n+".png"),Buffer.from(data,"base64")));
    }
  };
  await open('/specimen-tally/');
  const drop=await run(`(()=>{
   const r=document.querySelector('linseed-specimen-tally').shadowRoot;
   const stone=r.querySelector('.crystal'),ring=r.querySelector('.ripple');r.querySelector('[data-key=accepted]').click();
   const a=stone.getAnimations().find(x=>!x.transitionProperty),b=ring.getAnimations()[0];if(!a||!b)return null;
   a.pause();b.pause();a.currentTime=95;b.currentTime=95;
   const moved=getComputedStyle(stone).transform,quiet=Number(getComputedStyle(ring).opacity);
   b.currentTime=255;const ripple=Number(getComputedStyle(ring).opacity);
   a.finish();b.finish();return {moved,quiet,ripple};
  })()`);
  assert.ok(drop&&drop.moved!=='none'&&drop.quiet===0&&drop.ripple>0);
  await photo('linseed-tally');
  await open('/tolerance-gauge/');
  const travel=await run(`(()=>{
   const gauge=document.querySelector('linseed-tolerance-gauge'),needle=gauge.shadowRoot.querySelector('.measure');
   const read=()=>getComputedStyle(needle).transform;
   const prior=read();gauge.values={target:50,tolerance:.25,reading:49.4};read();
   const a=needle.getAnimations().find(x=>x.transitionProperty==='transform');if(!a)return null;
   a.pause();a.currentTime=240;const between=read();a.finish();return [prior,between,read()];
  })()`);
  assert.equal(new Set(travel).size,3);
  await photo('linseed-gauge');
  assert.deepEqual(exceptions,[]);
  console.log('Verified actual gallery and isolated route, keyboard strict totals with pins, pointer previews and commits both desktop and touch, touch cancellation, specimen keyboard/touch and undo, exact tolerance edge behavior, helper animation, and reduced motion.');
}finally{
  ws?.close();
  if(chrome.exitCode===null)chrome.kill();
  server.close();
  await delay(180);
  await rm(profile,{recursive:true,force:true,maxRetries:3});
}
