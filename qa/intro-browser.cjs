// SANGRAM Upgrade 01 only: deterministic intro regression check.
// Node + Playwright; no external site navigation, payment flow, or deployed changes.
// Usage: node qa/intro-browser.cjs [--baseline] [--site path]
// Optional: set PLAYWRIGHT_EXECUTABLE_PATH for a locally installed Chromium.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const baseline = args.includes('--baseline');
const siteIndex = args.indexOf('--site');
const root = path.resolve(siteIndex >= 0 ? args[siteIndex + 1] : path.join(__dirname, '..'));
const KEY = 'sangram-motion-logo-intro-v1';
const ACTIVE = 'sangram-motion-logo-active';
const FINISHED = 'sangram-motion-logo-finished';
const FIXED = Date.parse('2026-12-26T00:00:00+05:30');
const mime = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end(); return;
  }
  res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store'});
  fs.createReadStream(file).pipe(res);
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const snapshot = page => page.evaluate(({ACTIVE,FINISHED,KEY}) => {
  const img = document.querySelector('.identity .logo');
  return { active:img.classList.contains(ACTIVE), finished:img.classList.contains(FINISHED),
    settling:img.classList.contains('sangram-motion-logo-settling'), opacity:Number(getComputedStyle(img).opacity),
    hidden:document.hidden, date:Date.now(), mode:document.documentElement.dataset.sangramMotion,
    session:sessionStorage.getItem(KEY), loaded:img.complete && img.naturalWidth > 0,
    links:document.querySelectorAll('.quick-link').length,
    nativeCanvas:document.querySelectorAll('canvas.sangram-motion-canvas').length };
}, {ACTIVE,FINISHED,KEY});
async function poll(fn, label, timeout=5000) {
  const end = Date.now()+timeout;
  do {
    const value = await fn();
    if(value) return value;
    await sleep(30);
  } while(Date.now()<end);
  throw new Error('Timeout: ' + label);
}
async function run() {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const exe = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  const browser = await chromium.launch({headless: process.env.HEADED !== '1', ...(exe ? {executablePath:exe} : {})});
  console.log('Playwright',require('playwright/package.json').version,'Chromium',browser.version(), 'mode',baseline?'BASELINE':'FIXED');
  const errors = [];
  let failures=0;
  async function setup({ reduced=false, mobile=false, noCanvas=false, fakeClock=false, noFrames=false, slowFrames=false, lateObserver=false, noJs=false }={}) {
    const context = await browser.newContext({
      viewport:mobile?{width:390,height:844}:{width:1366,height:768},
      deviceScaleFactor:1, javaScriptEnabled:!noJs, reducedMotion:reduced?'reduce':'no-preference',
      ...(mobile?{isMobile:true,hasTouch:true}:{})
    });
    // Network-independent functional test: fonts are deliberately not measured.
    await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    await context.addInitScript(({mobile,noCanvas,lateObserver})=>{
      // Keep desktop test in full motion mode regardless of host core allocation.
      Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8});
      Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});
      if(!mobile) Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:0});
      if(noCanvas) HTMLCanvasElement.prototype.getContext = () => null;
      if(lateObserver) {
        const IO = window.IntersectionObserver;
        window.IntersectionObserver = class extends IO {
          constructor(callback, options) {
            super((entries, observer)=>{
              if(entries.some(e=>e.target.matches('.identity .logo'))) {
                setTimeout(()=>callback(entries, observer),1100);
              } else callback(entries,observer);
            },options);
          }
        };
      }
    },{mobile,noCanvas,lateObserver});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    if(fakeClock) {
      await page.clock.install({time:new Date(FIXED)});
      await page.clock.pauseAt(new Date(FIXED+1000));
    } else {
      await page.clock.setFixedTime(new Date(FIXED));
    }
    await page.goto(origin,{waitUntil:'load'});
    await page.bringToFront();
    if(!reduced&&!noCanvas&&!lateObserver&&!noJs) {
      // Observer is native; give it a chance to register and measure the box.
      // Clock is explicitly advanced in small steps only while waiting for activation.
      await poll(async()=>{
        if(fakeClock) await page.clock.runFor(16);
        return (await snapshot(page)).active;
      },'intro activation');
    }
    if(noFrames || slowFrames) await page.evaluate(({noFrames,slowFrames})=>{
      const raf=window.requestAnimationFrame.bind(window);
      const timeout=window.setTimeout.bind(window);
      // Suppress or throttle only the named Phase 1 canvas render callback;
      // leave navigation, clock, doors, currency and other rAF users alone.
      window.requestAnimationFrame=cb=>{
        if(cb.name!=='render') return raf(cb);
        if(noFrames) return 987654321;
        return timeout(()=>cb(performance.now()),250);
      };
    },{noFrames,slowFrames});
    return {context,page};
  }
  async function test(name,opts,fn) {
    let context;
    try {
      const setupResult=await setup(opts); context=setupResult.context;
      const initial=await snapshot(setupResult.page);
      assert.equal(initial.hidden,false,'foreground document');
      assert(initial.loaded,'native image loaded');
      assert.equal(initial.links,4);
      if(!opts.mobile&&!opts.reduced&&!opts.noCanvas&&!opts.noJs) assert.equal(initial.mode,'full');
      await fn(setupResult.page,initial);
      console.log('PASS',name);
    } catch(err) {
      failures++; console.log('FAIL',name,err.message);
    } finally { await context?.close(); }
  }
  async function crisp(page,reason) {
    const state=await poll(async()=>{
      const s=await snapshot(page); return (!s.active && s.opacity>=.99)?s:false;
    },reason,2000);
    assert(!state.active); return state;
  }
  try {
    await test('foreground normal: fixed civil clock, native animation timing',{},async(page,start)=>{
      const began=performance.now();
      const s=await poll(async()=>{const state=await snapshot(page); return !state.active&&state.opacity>=.99?state:false;},'normal completion',3800);
      assert.equal(s.date,start.date,'Date is fixed');
      assert.equal(s.session,'1'); console.log('  observed completion after',Math.round(performance.now()-began),'ms from first active sample');
    });
    for(const [label,opts] of [
      ['frozen JS clock: frame callbacks suppressed', {fakeClock:true,noFrames:true}],
      ['frozen JS clock: Phase 1 render throttled to 4 fps', {fakeClock:true,slowFrames:true}]
    ]) await test(label,opts,async(page,start)=>{
      await page.clock.runFor(3500);
      const s=await snapshot(page);
      console.log('  elapsed virtual ms',s.date-start.date,'active',s.active,'finished',s.finished,'opacity',s.opacity,'hidden',s.hidden);
      if(baseline) assert(s.active,'expected original frame-dependent defect');
      else {assert(!s.active&&s.finished,'timer must clean intro state without render'); assert.equal(s.opacity,1);}
    });
    await test('visibilitychange while active (synthetic hidden state)',{fakeClock:true,noFrames:true},async(page)=>{
      await page.evaluate(()=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'));
      });
      let s=await snapshot(page);
      if(baseline) assert(s.active,'baseline pauses but does not complete');
      else {assert(!s.active&&s.finished); assert.equal(s.opacity,1);}
      await page.evaluate(()=>{
        delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));
      });
      s=await snapshot(page);
      assert.equal(s.hidden,false);
      if(!baseline) assert(!s.active&&s.opacity===1);
    });
    await test('pointer skip, session persistence and reload',{fakeClock:true,noFrames:true},async(page)=>{
      await page.locator('.identity .logo').dispatchEvent('pointerdown',{pointerType:'mouse'});
      const s=await crisp(page,'pointer skip');
      assert.equal(s.session,'1');
      await page.reload({waitUntil:'load'});
      await page.clock.runFor(1200);
      const reloaded=await snapshot(page);
      assert.equal(reloaded.active,false); assert.equal(reloaded.session,'1');
    });
    await test('keyboard skip without waiting for frames',{fakeClock:true,noFrames:true},async(page)=>{
      await page.keyboard.press('Tab');
      const s=await crisp(page,'keyboard skip'); assert.equal(s.session,'1');
    });
    await test('reduced motion skips intro',{reduced:true},async(page)=>{
      const s=await crisp(page,'reduced motion static logo'); assert.equal(s.mode,'off'); assert.equal(s.session,null);
    });
    await test('canvas unavailable: native logo fade',{noCanvas:true},async(page)=>{
      const s=await crisp(page,'native logo fallback'); assert.equal(s.nativeCanvas,0); assert.equal(s.session,null);
    });
    await test('mobile lite intro, frozen clock plus suppressed frames',{mobile:true,fakeClock:true,noFrames:true},async(page,start)=>{
      assert.equal(start.mode,'lite');
      await page.clock.runFor(2000);
      const s=await snapshot(page);
      if(baseline) assert(s.active); else assert(!s.active&&s.finished&&s.opacity===1);
      // Synthetic click checks the existing mobile exclusive-open handler.
      const cards=page.locator('.room-card');
      await cards.nth(0).dispatchEvent('click');
      assert((await cards.nth(0).getAttribute('class')).includes('door-open'));
      await cards.nth(1).dispatchEvent('click');
      assert(!(await cards.nth(0).getAttribute('class')).includes('door-open'));
      assert((await cards.nth(1).getAttribute('class')).includes('door-open'));
      assert.equal(await page.locator('.money-note').count(),7);
      assert.equal(await page.locator('.money-coin').count(),7);
    });
    // CSS-only safeguard: keep fake JS time paused with an active intro.
    // CSS animations use the browser's independent rendering timeline.
    await test('CSS failsafe with JS timers and rAF frozen',{fakeClock:true},async(page,start)=>{
      await sleep(3700);
      const s=await snapshot(page); assert.equal(s.date,start.date);
      console.log('  fake clock unchanged, active',s.active,'opacity',s.opacity);
      if(baseline) assert(s.active&&s.opacity<.01);
      else {
        assert(s.opacity>=.99,'CSS alone must expose original logo');
        await page.clock.runFor(3500);
        const resumed=await snapshot(page);
        assert(!resumed.active&&resumed.finished&&resumed.opacity===1,'watchdog cleans on resumption');
      }
    });
    await test('late logo observer: do not hide already-visible logo',{lateObserver:true,fakeClock:true},async(page)=>{
      // Advance native observation plus its deliberately delayed callback.
      for(let i=0;i<15;i++){await page.clock.runFor(100);await sleep(15);}
      const s=await snapshot(page);
      if(baseline) assert(s.active,'baseline starts late');
      else {assert(!s.active,'fixed build skips delayed intro'); assert.equal(s.session,null);}
    });
    await test('logo and primary content have no JS dependency',{noJs:true},async(page)=>{
      const data=await page.evaluate(()=>{
        const title=document.querySelector('.hero-title');
        const logo=document.querySelector('.identity .logo');
        return {title:Number(getComputedStyle(title).opacity),logo:Number(getComputedStyle(logo).opacity),
          text:document.querySelector('.price-number').textContent.trim()};
      });
      assert.deepEqual(data,{title:1,logo:1,text:'1,499'});
    });
    await test('motion preference change while intro active',{fakeClock:true,noFrames:true},async(page)=>{
      await page.emulateMedia({reducedMotion:'reduce'});
      const s=await crisp(page,'preference handler'); assert(s.finished);
    });
    await test('desktop scope regression: controls, amounts, currency and countdown',{fakeClock:true,noFrames:true},async(page)=>{
      const initial = await page.evaluate(()=>{
        const registration=document.querySelector('.quick-link.register-link');
        const r=registration.getBoundingClientRect();
        return {
          clickable:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('a')===registration,
          links:[...document.querySelectorAll('.quick-link')].map(el=>el.getAttribute('href')),
          notes:document.querySelectorAll('.money-note').length,
          coins:document.querySelectorAll('.money-coin').length,
          fee:document.querySelector('.price-number').textContent.trim(),
          contacts:[...document.querySelectorAll('a[href^="tel:"]')].map(el=>el.textContent.trim()).join(' '),
          seconds:document.getElementById('seconds').textContent
        };
      });
      assert(initial.clickable,'intro does not intercept registration');
      assert.deepEqual(initial.links,[
        'https://nexus.funology.club/c/sangram-the-battle-to-become',
        'https://docs.google.com/spreadsheets/d/1wAB6bQ1Z7pRXznxALDfKHx411tn_uwGtwBaGgcRsh3s/edit?usp=drivesdk',
        'https://forms.gle/DKsEYQ6pahNcpHiz8',
        'https://www.instagram.com/thebattletobecome?lqvp=bjJhemh0eHYzMmxz'
      ]);
      assert.equal(initial.notes,13); assert.equal(initial.coins,13); assert.equal(initial.fee,'1,499');
      assert(initial.contacts.includes('Srishti')&&initial.contacts.includes('Piyush'));
      await page.clock.runFor(1000);
      assert.notEqual(await page.locator('#seconds').textContent(),initial.seconds);
      const first=page.locator('.room-card').first();
      await first.press('Enter'); assert((await first.getAttribute('class')).includes('door-open'));
      await first.press('Escape'); assert(!(await first.getAttribute('class')).includes('door-open'));
      assert.equal(await page.locator('.money-note').count(),13);
      assert.equal(await page.locator('.money-coin').count(),13);
      await page.evaluate(()=>document.querySelector('.awards-section').scrollIntoView({behavior:'instant'}));
      const animation=await poll(async()=>{
        await page.clock.runFor(16);
        return await page.evaluate(()=>{
          const n=getComputedStyle(document.querySelector('.money-note'));
          const c=getComputedStyle(document.querySelector('.money-coin'));
          return n.animationPlayState==='running'&&c.animationPlayState==='running'?
            {note:n.animationName,coin:c.animationName}:false;
        });
      },'currency in-view playback');
      console.log('  currency animation names',JSON.stringify(animation));
    });
    assert.equal(errors.length,0,'uncaught page errors: '+errors.join('; '));
    console.log('PAGE ERRORS',errors.length,'FAILED CASES',failures);
    if(failures) process.exitCode=1;
  } finally {await browser.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>server.close());
