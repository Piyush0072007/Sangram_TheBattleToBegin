// Protect original assets (including legacy assets) and the custom domain.
// Byte hashes are deliberately limited to artwork so motion upgrades remain
// possible without rebaselining unrelated scripts and styles.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const contract=require('./site-contract.json');
const root=path.resolve(__dirname,'..');

test('custom domain remains unchanged',()=>{
  assert.equal(fs.readFileSync(path.join(root,'CNAME'),'utf8').trim(),contract.domain);
});
for(const [file,expected] of Object.entries(contract.assets)){
  test('protected original artwork: '+file,()=>{
    const actual=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
    assert.equal(actual,expected,'Original artwork missing or changed');
  });
}
test('original runtime files and Upgrade 01 test are present',()=>{
  for(const file of ['index.html','style.css','script.js','motion.css','motion.js','qa/intro-browser.cjs']){
    assert(fs.statSync(path.join(root,file)).size>0,file);
  }
});
