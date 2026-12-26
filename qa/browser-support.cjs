// Local-only HTTP and Chromium fixture; no external navigation or submission.
'use strict';
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8','.xml':'application/xml'};
const fixedTime=Date.parse('2026-12-26T00:00:00+05:30');

async function startServer(){
  const server=http.createServer((req,res)=>{
    try{
      const u=new URL(req.url,'http://127.0.0.1');
      const relative=decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname);
      const file=path.resolve(root,'.'+relative);
      const allowed=file.startsWith(root+path.sep)&&!relative.split('/').some(p=>p.startsWith('.')||p==='node_modules'||p==='qa');
      if(!allowed||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(file).pipe(res);
    }catch{res.writeHead(400).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {origin:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
async function launchBrowser(){
  const executablePath=process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  return chromium.launch({headless:process.env.HEADED!=='1',...(executablePath?{executablePath}:{})});
}
async function openPage(browser,origin,options={}){
  const {date=fixedTime,fakeClock=false,mobile=false,...contextOptions}=options;
  const context=await browser.newContext({
    viewport:mobile?{width:390,height:844}:{width:1366,height:768},
    deviceScaleFactor:1,...(mobile?{isMobile:true,hasTouch:true}:{}),...contextOptions
  });
  const errors=[],localFailures=[];
  try{
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    await context.addInitScript(({mobile})=>{
      // Isolate runtime classification from CI core allocation.
      Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8});
      Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});
      if(!mobile)Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:0});
    },{mobile});
    const page=await context.newPage();
    page.on('pageerror',err=>errors.push(err.message));
    page.on('response',res=>{const u=new URL(res.url());if(u.origin===origin&&res.status()>=400)localFailures.push(res.status()+' '+u.pathname);});
    page.on('requestfailed',req=>{const u=new URL(req.url());if(u.origin===origin)localFailures.push('request failed '+u.pathname+' '+req.failure()?.errorText);});
    if(fakeClock){await page.clock.install({time:new Date(date-1000)});await page.clock.pauseAt(new Date(date));}
    else if(contextOptions.javaScriptEnabled!==false)await page.clock.setFixedTime(new Date(date));
    const response=await page.goto(origin+'/',{waitUntil:'load'});
    assert.equal(response.status(),200,'Local landing page returns 200');
    await page.bringToFront();
    return {page,context,assertClean(){assert.deepEqual(errors,[],'Uncaught page errors');assert.deepEqual(localFailures,[],'Local HTTP/request failures');}};
  }catch(error){await context.close();throw error;}
}
// A no-JS semantic snapshot protects source copy, existing links and artwork.
// Head metadata is deliberately not included (SEO gets its own upgrade).
async function readContract(page){
  return page.evaluate(()=>{
    const textOf=el=>{
      const copy=el.cloneNode(true);
      copy.querySelectorAll('br').forEach(br=>br.replaceWith(' '));
      return copy.textContent.replace(/\s+/g,' ').trim();
    };
    return {
      sections:[...document.querySelectorAll('main > section')].map(el=>({id:el.id,text:textOf(el)})),
      masthead:textOf(document.querySelector('main > header')),
      footer:textOf(document.querySelector('main > footer')),
      links:[...document.querySelectorAll('body a[href]')].map(el=>({text:textOf(el),href:el.getAttribute('href'),target:el.getAttribute('target'),rel:el.getAttribute('rel')})),
      images:[...document.querySelectorAll('main img')].map(el=>({src:el.getAttribute('src'),srcset:el.getAttribute('srcset'),alt:el.getAttribute('alt'),width:el.getAttribute('width'),height:el.getAttribute('height')}))
    };
  });
}
module.exports={root,fixedTime,startServer,launchBrowser,openPage,readContract};
