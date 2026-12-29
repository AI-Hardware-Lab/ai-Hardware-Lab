/* Local application QA, Node 22+ and an installed Chromium-based browser. */
'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {setTimeout:pause}=require('node:timers/promises');

function installed(){
  return [
    process.env.PULSE_BROWSER,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/chromium', '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].find(p=>p&&fs.existsSync(p));
}
async function browser(run,filename){
  const executable=installed();
  if(!executable) throw Error('No browser found. Set PULSE_BROWSER to an Edge or Chrome executable.');
  const tmp=path.resolve(os.tmpdir());
  const profile=fs.mkdtempSync(path.join(tmp,'pulselab-test-'));
  const child=spawn(executable,['--headless','--disable-gpu','--no-first-run','--no-default-browser-check',
    '--disable-default-apps','--disable-extensions','--disable-background-networking','--disable-sync',
    '--disable-component-update','--disable-features=msEdgeSidebarV2',
    '--user-data-dir='+profile,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','about:blank'],
    {windowsHide:true,stdio:'ignore'});
  let ws;
  try{
    const portFile=path.join(profile,'DevToolsActivePort');
    for(let i=0;i<140&&!fs.existsSync(portFile);i++)await pause(100);
    const port=fs.readFileSync(portFile,'utf8').split(/\r?\n/)[0];
    let page;
    for(let i=0;i<50&&!page;i++){
      const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
      page=pages.find(p=>p.type==='page'&&p.url==='about:blank');
      if(!page)await pause(100);
    }
    if(!page)throw Error('Headless browser startup timed out');
    ws=new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
    const waiting=new Map(),errors=[],events=[];
    let i=0;
    ws.onmessage=e=>{
      const r=JSON.parse(e.data);
      if(r.id!=null){
        const handlers=waiting.get(r.id);
        if(handlers){waiting.delete(r.id);r.error?handlers.reject(Error(JSON.stringify(r.error))):handlers.resolve(r.result)}
      }else if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.exception?.description||r.params.exceptionDetails.text);
      else if(r.method==='Runtime.consoleAPICalled'&&r.params.type==='error')errors.push(r.params.args.map(a=>a.value).join(' '));
      else if(r.method?.startsWith('Page.download'))events.push(r);
    };
    const send=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++i;
      const timer=setTimeout(()=>{waiting.delete(id);reject(Error('No reply for '+method))},15000);
      waiting.set(id,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});
      ws.send(JSON.stringify({id,method,params}));
    });
    const evaluate=async expression=>{
      const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
      return r.result?.value;
    };
    const resize=async (width,height,deviceScaleFactor=1)=>{
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false});
      await pause(100);
    };
    const shot=async file=>{
      const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      fs.writeFileSync(file,Buffer.from(data,'base64'));
    };
    const center=async selector=>evaluate('(()=>{const el=document.querySelector('+JSON.stringify(selector)+');if(!el)throw Error("Missing element");el.scrollIntoView({block:"nearest",inline:"nearest"});const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()');
    const mouse=async (type,p,button='left',buttons=type==='mouseReleased'?0:1,clickCount=1)=>{
      const pt=typeof p==='string'?await center(p):p;
      return send('Input.dispatchMouseEvent',{type,...pt,button,buttons,clickCount});
    };
    const click=async (target,button='left')=>{
      const p=typeof target==='string'?await center(target):target;
      await mouse('mouseMoved',p,'none',0,0);await mouse('mousePressed',p,button);await mouse('mouseReleased',p,button);
      await pause(30);
    };
    const drag=async (from,to)=>{
      const a=typeof from==='string'?await center(from):from,b=typeof to==='string'?await center(to):to;
      await mouse('mouseMoved',a,'none',0,0);await mouse('mousePressed',a);
      for(let i=1;i<=8;i++)await mouse('mouseMoved',{x:a.x+(b.x-a.x)*i/8,y:a.y+(b.y-a.y)*i/8});
      await mouse('mouseReleased',b);await pause(35);
    };
    const key=async (key,modifiers=0)=>{
      for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,modifiers});
    };
    const load=async (file=filename||path.join(__dirname,'..','index.html'))=>{
      await send('Page.navigate',{url:pathToFileURL(path.resolve(file)).href});
      await pause(250);
      for(let j=0;j<50;j++){
        if(await evaluate('document.readyState==="complete"&&document.querySelector("#project")!==null'))return;
        await pause(40);
      }
      throw Error('File load failed');
    };
    await send('Page.enable');await send('Runtime.enable');
    await resize(1440,900);await load();
    try{
      await run({evaluate,send,resize,shot,click,mouse,drag,key,center,load,pause,errors,events,profile});
    }finally{
      if(errors.length)console.error(errors);
    }
    if(errors.length)throw Error('Browser reported '+errors.length+' error(s)');
  }finally{
    if(ws?.readyState===1)ws.send(JSON.stringify({id:991111,method:'Browser.close'}));
    for(let i=0;i<30&&child.exitCode==null;i++)await pause(100);
    ws?.close();
    if(child.exitCode==null)child.kill();
    if(path.dirname(profile)===tmp&&/^pulselab-test-[a-z0-9]{6}$/i.test(path.basename(profile))){
      try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200})}catch{console.warn('Temporary test profile retained:',profile)}
    }
  }
}
module.exports={browser,installed};
