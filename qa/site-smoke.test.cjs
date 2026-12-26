// Focused Upgrade 02 smoke suite; real Chromium, local-only traffic.
// This is functional regression coverage, not a Lighthouse/Axe or FPS audit.
'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {startServer,launchBrowser,openPage,readContract}=require('./browser-support.cjs');
const contract=require('./site-contract.json');
let server,browser;
before(async()=>{
  server=await startServer();
  browser=await launchBrowser();
  console.log('Chromium',browser.version(),'Playwright',require('playwright/package.json').version,'External requests blocked');
});
after(async()=>{await browser?.close();await server?.close();});

async function withPage(options,fn){
  const fixture=await openPage(browser,server.origin,options);
  try{await fn(fixture.page,fixture.context);fixture.assertClean();}
  finally{await fixture.context.close();}
}
const wait=(page,fn,arg)=>page.waitForFunction(fn,arg,{timeout:6000,polling:100});
const countdown=page=>page.evaluate(()=>({
  digits:['days','hours','minutes','seconds'].map(id=>document.getElementById(id).textContent),
  status:document.getElementById('countdown-status').textContent
}));
const beforeText='UNTIL THE BATTLE BEGINS · 09 JANUARY 2027';
const liveText='THE BATTLE IS LIVE · SANGRAM 2027';
const endText='THE BATTLE HAS ENDED · THANK YOU FOR BEING PART OF SANGRAM';
const moneyState=page=>page.evaluate(()=>{
  const n=document.querySelector('.money-note'),c=document.querySelector('.money-coin');
  return {notes:document.querySelectorAll('.money-note').length,coins:document.querySelectorAll('.money-coin').length,
    note:getComputedStyle(n).animationName,coin:getComputedStyle(c).animationName,
    paused:getComputedStyle(n).animationPlayState,coinPaused:getComputedStyle(c).animationPlayState};
});
const emblem=idx=>({idx,selector:'.room-card .committee-emblem'});
async function expectDoor(page,idx,open){
  await wait(page,({idx,selector,open})=>{
    const el=document.querySelectorAll(selector)[idx];const opacity=Number(getComputedStyle(el).opacity);
    const transform=getComputedStyle(el.parentElement.querySelector('.door-left')).transform;
    return open?opacity>=.99&&transform!=='none':opacity<=.01&&transform==='none';
  },{...emblem(idx),open});
}

test('no-JS source contract, all existing links and local assets', {timeout:30000},async()=>{
  await withPage({javaScriptEnabled:false},async(page,context)=>{
    assert.deepEqual(await readContract(page),contract.content,'Protected section text, links, or artwork references changed; review explicitly before updating contract.');
    const report=await page.evaluate(()=>{
      const ids=[...document.querySelectorAll('[id]')].map(el=>el.id);
      const links=[...document.querySelectorAll('body a[href]')].map(el=>({href:el.getAttribute('href'),target:el.target,rel:el.rel}));
      const refs=[...document.querySelectorAll('script[src],link[href],img[src]')].map(el=>el.getAttribute('src')||el.getAttribute('href'));
      for(const el of document.querySelectorAll('[srcset]'))for(const v of el.getAttribute('srcset').split(','))refs.push(v.trim().split(/\s+/)[0]);
      return {ids,links,refs,broken:links.filter(l=>l.href.startsWith('#')&&!document.getElementById(decodeURIComponent(l.href.slice(1)))),
        logo:document.querySelector('.identity .logo').getAttribute('alt'),
        heading:getComputedStyle(document.querySelector('.hero-title')).opacity,
        logoOpacity:getComputedStyle(document.querySelector('.identity .logo')).opacity,
        enhanced:document.documentElement.classList.contains('loaded'),
        fee:document.querySelector('.price-number').textContent.trim()};
    });
    assert.equal(new Set(report.ids).size,report.ids.length,'Duplicate static IDs');
    assert.deepEqual(report.broken,[],'Broken internal anchors');
    assert.equal(report.enhanced,false,'Runtime JS actually disabled');assert.equal(report.heading,'1');assert.equal(report.logoOpacity,'1');assert.equal(report.fee,'1,499');assert(report.logo);
    for(const link of report.links){
      if(link.href.startsWith('#'))continue;
      if(link.href.startsWith('tel:')){assert.match(link.href.replace(/\s/g,''),/^tel:\+91\d{10}$/);continue;}
      assert.equal(new URL(link.href).protocol,'https:');
      assert.equal(link.target,'_blank');
      const rel=new Set(link.rel.split(/\s+/));
      assert(rel.has('noopener')&&rel.has('noreferrer'),'Missing safe new-tab rel at '+link.href);
    }
    const paths=[...new Set(report.refs.map(ref=>new URL(ref,server.origin)).filter(u=>u.origin===server.origin).map(u=>u.pathname))];
    for(const url of paths){
      const res=await context.request.get(server.origin+url,{maxRedirects:0});
      assert.equal(res.status(),200,url);
      assert((await res.body()).length>0,'Empty asset '+url);
      await res.dispose();
    }
    console.log('  protected '+report.links.length+' link instances; '+paths.length+' distinct local asset URLs returned 200');
  });
});

test('desktop: actual hover, keyboard doors, running and paused currency', {timeout:30000},async()=>{
  await withPage({reducedMotion:'no-preference'},async(page)=>{
    assert.deepEqual(await countdown(page),{digits:['14','00','00','00'],status:beforeText});
    const before=await moneyState(page);
    assert.equal(before.notes,13);assert.equal(before.coins,13);
    assert.equal(before.note,'note-drift');assert.equal(before.coin,'coin-drift');
    await wait(page,()=>getComputedStyle(document.querySelector('.money-note')).animationPlayState==='paused');
    const card=page.locator('.room-card').first();
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    await expectDoor(page,0,true);
    await page.mouse.move(1,1);
    await expectDoor(page,0,false);
    await card.focus();
    await card.press('Enter');
    assert((await card.getAttribute('class')).includes('door-open'));
    // The existing keyboard visual conflict is tracked in the explicit TODO
    // immediately below. Keep the original state and closure checks gating.
    await card.press('Escape');
    assert(!(await card.getAttribute('class')).includes('door-open'));
    await expectDoor(page,0,false);
    // Actual scrolling triggers the original IntersectionObserver.
    await page.evaluate(()=>document.querySelector('#awards').scrollIntoView({behavior:'instant',block:'start'}));
    await wait(page,()=>getComputedStyle(document.querySelector('.money-note')).animationPlayState==='running'&&getComputedStyle(document.querySelector('.money-coin')).animationPlayState==='running');
    const current=await page.evaluate(()=>document.querySelector('.money-note').getAnimations().find(a=>a.animationName==='note-drift').currentTime);
    await wait(page,t=>document.querySelector('.money-note').getAnimations().find(a=>a.animationName==='note-drift').currentTime>t+80,current);
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await wait(page,()=>getComputedStyle(document.querySelector('.money-note')).animationPlayState==='paused');
    assert.equal(await page.locator('.money-note').count(),13);
    assert.equal(await page.locator('.money-coin').count(),13);
  });
});

// This assertion ran and failed on the exact pre-Upgrade-02 code. Do not
// disguise it as a successful keyboard-visual test. Remove TODO when the
// later, separately approved door upgrade fixes the listener ordering.
test('known baseline defect: Enter must visibly open a focused desktop door',
  {timeout:20000,todo:'Existing b2-door-dismissed class conflicts with door-open; fix in the door upgrade'},
  async()=>{
    await withPage({reducedMotion:'no-preference'},async(page)=>{
      const card=page.locator('.room-card').first();
      await card.focus();
      await card.press('Enter');
      assert((await card.getAttribute('class')).includes('door-open'),'Original key handler toggles door-open');
      // The conflicting state persists after the CSS transition. Include
      // actual classes and computed opacity in the diagnostic on failure.
      try { await expectDoor(page,0,true); }
      catch(error) {
        const state=await card.evaluate(el=>({
          classes:el.className,emblemOpacity:getComputedStyle(el.querySelector('.committee-emblem')).opacity
        }));
        assert.fail('Desktop keyboard visual opening failed: '+JSON.stringify(state)+'; '+error.message);
      }
    });
  });

test('touch-emulated mobile: menu navigation, exclusive doors and currency counts', {timeout:30000},async()=>{
  await withPage({mobile:true,reducedMotion:'no-preference'},async(page)=>{
    assert.equal(await page.evaluate(()=>matchMedia('(hover:none)').matches),true);
    const menu=page.locator('.menu-toggle');
    await menu.tap();
    assert.equal(await menu.getAttribute('aria-expanded'),'true');
    await page.locator('#section-navigation a[href="#committees"]').tap();
    await page.waitForURL('**/#committees');
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    const cards=page.locator('.room-card');
    await cards.nth(0).scrollIntoViewIfNeeded();
    await cards.nth(0).tap();
    assert((await cards.nth(0).getAttribute('class')).includes('door-open'));
    await expectDoor(page,0,true);
    await cards.nth(1).scrollIntoViewIfNeeded();
    await cards.nth(1).tap();
    assert(!(await cards.nth(0).getAttribute('class')).includes('door-open'));
    assert((await cards.nth(1).getAttribute('class')).includes('door-open'));
    await expectDoor(page,1,true);
    await expectDoor(page,0,false);
    assert.equal(await page.locator('.money-note').count(),7);
    assert.equal(await page.locator('.money-coin').count(),7);
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await menu.tap();
    await page.keyboard.press('Escape');
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    assert.equal(await menu.evaluate(el=>document.activeElement===el),true);
  });
});

test('reduced motion, skip link and all seven native FAQ disclosures', {timeout:30000},async()=>{
  await withPage({reducedMotion:'reduce'},async(page)=>{
    await wait(page,()=>Number(getComputedStyle(document.querySelector('.identity .logo')).opacity)>=.99);
    assert.equal(await page.locator('canvas.sangram-motion-canvas').count(),0);
    assert.equal(await page.locator('.money-note,.money-coin').count(),0);
    assert.equal(await page.locator('html').getAttribute('data-sangram-motion'),'off');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.skip-link').evaluate(el=>document.activeElement===el),true);
    await page.keyboard.press('Enter');
    await page.waitForURL('**/#main');
    const items=page.locator('.faq-list details');
    assert.equal(await items.count(),7);
    for(let i=0;i<7;i++){
      const item=items.nth(i),summary=item.locator('summary');
      await summary.press('Enter');
      assert.equal(await item.evaluate(el=>el.open),true);
      assert.equal(await item.locator('p').isVisible(),true);
      await summary.press('Enter');
      assert.equal(await item.evaluate(el=>el.open),false);
    }
  });
});

test('real countdown DOM: one-second tick crosses exact IST start', {timeout:20000},async()=>{
  await withPage({reducedMotion:'reduce',fakeClock:true,date:Date.parse('2027-01-08T23:59:59+05:30')},async(page)=>{
    assert.deepEqual(await countdown(page),{digits:['00','00','00','01'],status:beforeText});
    await page.clock.runFor(1000);
    assert.deepEqual(await countdown(page),{digits:['00','00','00','00'],status:liveText});
  });
});

test('real countdown DOM: the exact end instant changes status', {timeout:20000},async()=>{
  await withPage({reducedMotion:'reduce',fakeClock:true,date:Date.parse('2027-01-10T23:59:59+05:30')},async(page)=>{
    assert.deepEqual(await countdown(page),{digits:['00','00','00','00'],status:liveText});
    await page.clock.runFor(1000);
    assert.deepEqual(await countdown(page),{digits:['00','00','00','00'],status:endText});
  });
});

test('responsive samples from 320 to 1920 px, no horizontal scroll and desktop link row', {timeout:30000},async()=>{
  await withPage({reducedMotion:'reduce'},async(page)=>{
    const sizes=[[320,667],[375,667],[390,844],[620,800],[768,1024],[860,900],[1024,768],[1366,768],[1920,1080]];
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      // Resize observers and CSS layout can span multiple frames. Wait for
      // the settled geometry rather than sampling a stale previous viewport.
      await wait(page,w=>document.documentElement.clientWidth===w&&
        document.documentElement.scrollWidth<=w+1&&document.body.scrollWidth<=w+1,width);
      const info=await page.evaluate(()=>{
        const width=document.documentElement.clientWidth;
        const elements=[...document.querySelectorAll('.identity,.quick-link,.room-card,.award-group,.price,.big-cta,.faq-list,.contact-links')];
        const out=elements.filter(el=>{
          const r=el.getBoundingClientRect();
          return r.width>0&&(r.left< -1.5||r.right>width+1.5);
        }).map(el=>el.className);
        window.scrollTo({left:999,top:0,behavior:'instant'});
        const shifted=window.scrollX;
        window.scrollTo({left:0,top:0,behavior:'instant'});
        return {width,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth,out,shifted,
          tops:[...document.querySelectorAll('.quick-link')].map(el=>el.getBoundingClientRect().top)};
      });
      assert(info.scroll<=info.width+1&&info.body<=info.width+1,'Document overflows at '+width+': '+JSON.stringify(info));
      assert.deepEqual(info.out,[],'Key content overflows at '+width);
      assert.equal(info.shifted,0,'Page can scroll sideways at '+width);
      if(width>=1366)assert(Math.max(...info.tops)-Math.min(...info.tops)<2,'Four desktop quick links must share one row');
      console.log('  '+width+'×'+height+' scrollWidth='+info.scroll+' body='+info.body+' clientWidth='+info.width);
    }
  });
});
