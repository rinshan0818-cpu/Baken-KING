'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync('win5-purchase.js','utf8');
test('WIN5 result status is independent of settlement action',()=>{
 assert.match(src,/const ticketStateLabel=t=>/);
 assert.match(src,/不的中・精算待ち/);
 assert.match(src,/的中・公式払戻待ち/);
 assert.match(src,/const settle=node\('button','WIN5の結果を判定する'\)/);
 assert.match(src,/settle\.onclick=\(\)=>showStepSettlement\(t\)/);
 assert.doesNotMatch(src,/不的中を精算する/);
 assert.match(src,/outcome\.results\.forEach/);
 assert.match(src,/winners\.some\(n=>selections\.includes\(n\)\)/);
});
test('internal test and reset controls stay out of the public UI and wallet summary remains visible',()=>{
 assert.match(src,/const management=node\('details'\)/);
 assert.match(src,/management\.append\(node\('summary','テスト・管理'\)\)/);
 assert.match(src,/managementBody\.append\(trial,resetWallet\)/);
 assert.match(src,/votingSection\.append\(head,walletPanel,note,sourceLink,races,bar\)/);
 assert.match(src,/body\.append\(ticketHome,votingSection,history\)/);
 assert.doesNotMatch(src,/(?:body|votingSection|host)\.(?:append|appendChild|replaceChildren)\([^)]*\b(?:management|managementBody|trial|resetWallet|demoSwitch)\b/);
});
test('reset remains guarded, never automatically runs',()=>{
 assert.match(src,/resetWallet\.onclick=\(\)=>\{/);
 assert.match(src,/const result=wallet\(\)\?\.reset\?\.\(\)/);
 assert.match(src,/if\(!window\.confirm\(/);
});
