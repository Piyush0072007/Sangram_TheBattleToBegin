// Execute the original, unmodified browser script with a deterministic DOM/time
// fixture. Its updateCountdown function and date parsing run as-is.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname,'..','script.js'),'utf8');
const START = Date.UTC(2027,0,8,18,30);
const END = Date.UTC(2027,0,10,18,30);
const DAY = 86400000;
const BEFORE = 'UNTIL THE BATTLE BEGINS · 09 JANUARY 2027';
const LIVE = 'THE BATTLE IS LIVE · SANGRAM 2027';
const ENDED = 'THE BATTLE HAS ENDED · THANK YOU FOR BEING PART OF SANGRAM';
const ids = ['days','hours','minutes','seconds','countdown-status','countdown'];

function boot(at,absent=[]) {
  let current=at;
  const elements=new Map(ids.filter(id=>!absent.includes(id)).map(id=>[id,{textContent:''}]));
  const ready=[], intervals=[];
  const document={
    documentElement:{classList:{add(){}}},
    getElementById:id=>elements.get(id)||null,
    querySelector:()=>null,
    querySelectorAll:()=>[],
    addEventListener:(name,callback)=>{if(name==='DOMContentLoaded') ready.push(callback);}
  };
  class ControlledDate extends Date { static now(){return current;} }
  const context=vm.createContext({
    document,window:{matchMedia:()=>({matches:false})},Date:ControlledDate,console,
    setInterval(callback,delay){intervals.push({callback,delay});return intervals.length;}
  });
  vm.runInContext(source,context,{filename:'script.js',timeout:1000});
  for(const callback of ready) callback();
  return {intervals,
    at(ms){current=ms;for(const {callback} of intervals) callback();return this.read();},
    read(){return {digits:ids.slice(0,4).map(id=>elements.get(id)?.textContent),status:elements.get('countdown-status')?.textContent};}
  };
}
const result=(digits,status)=>({digits,status});
const zero=status=>result(['00','00','00','00'],status);
const cases=[
  ['14 days from fixed reference',Date.parse('2026-12-26T00:00:00+05:30'),result(['14','00','00','00'],BEFORE)],
  ['multi-unit decomposition and zero padding',START-2*DAY-3*3600000-4*60000-5000,result(['02','03','04','05'],BEFORE)],
  ['one day exactly',START-DAY,result(['01','00','00','00'],BEFORE)],
  ['one day minus one second',START-DAY+1000,result(['00','23','59','59'],BEFORE)],
  ['one hour exactly',START-3600000,result(['00','01','00','00'],BEFORE)],
  ['one minute exactly',START-60000,result(['00','00','01','00'],BEFORE)],
  ['one second before IST midnight',START-1000,result(['00','00','00','01'],BEFORE)],
  ['fractional final second floors to zero but stays pre-event',START-1,zero(BEFORE)],
  ['exact start instant (9 Jan 00:00 IST)',START,zero(LIVE)],
  ['one millisecond after start',START+1,zero(LIVE)],
  ['10 Jan 00:00 IST still live',START+DAY,zero(LIVE)],
  ['one millisecond before exclusive end',END-1,zero(LIVE)],
  ['exact end instant (11 Jan 00:00 IST)',END,zero(ENDED)],
  ['after event stays ended',END+DAY,zero(ENDED)],
  ['long countdown has untruncated three-digit days',START-365*DAY,result(['365','00','00','00'],BEFORE)]
];
for(const [name,time,expected] of cases) test(name,()=>assert.deepEqual(boot(time).read(),expected));
test('equivalent UTC and IST instants',()=>{
  assert.equal(Date.parse('2027-01-09T00:00:00+05:30'),START);
  assert.equal(Date.parse('2027-01-11T00:00:00+05:30'),END);
  assert.deepEqual(boot(Date.parse('2027-01-08T18:29:59Z')).read(),boot(Date.parse('2027-01-08T23:59:59+05:30')).read());
});
test('host timezone does not shift IST event boundaries',()=>{
  const prior=process.env.TZ;
  try{
    for(const tz of ['UTC','Asia/Kolkata','America/Los_Angeles']){
      process.env.TZ=tz;
      assert.deepEqual(boot(START-1000).read(),result(['00','00','00','01'],BEFORE),tz);
      assert.deepEqual(boot(START).read(),zero(LIVE),tz);
      assert.deepEqual(boot(END).read(),zero(ENDED),tz);
    }
  }finally{if(prior===undefined)delete process.env.TZ;else process.env.TZ=prior;}
});
test('one 1000ms interval; immediate render, tick and transitions',()=>{
  const timer=boot(START-2000);
  assert.equal(timer.intervals.length,1);
  assert.equal(timer.intervals[0].delay,1000);
  assert.deepEqual(timer.read(),result(['00','00','00','02'],BEFORE));
  assert.deepEqual(timer.at(START-1000),result(['00','00','00','01'],BEFORE));
  assert.deepEqual(timer.at(START),zero(LIVE));
  assert.deepEqual(timer.at(END),zero(ENDED));
});
test('late interval recalculates from Date.now, not accumulated ticks',()=>{
  const timer=boot(START-120000);
  assert.deepEqual(timer.at(START-17345),result(['00','00','00','17'],BEFORE));
  assert.deepEqual(timer.at(END+5000),zero(ENDED));
});
for(const id of ids) test('missing '+id+' safely skips countdown',()=>assert.equal(boot(START-1000,[id]).intervals.length,0));
