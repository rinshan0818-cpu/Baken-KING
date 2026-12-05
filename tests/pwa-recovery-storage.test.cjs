'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const origin = 'http://127.0.0.1:8765/';
(async () => {
 const browser = await chromium.launch();
 try {
  const context = await browser.newContext();
  const page = await context.newPage();
  // Normal navigation: keep the real service worker on. These values live only in
  // this disposable profile and represent the existing user's stored app data.
  await page.addInitScript(() => {
   if (!location.href.startsWith('http://127.0.0.1:8765/') || sessionStorage.getItem('recovery-seeded')) return;
   sessionStorage.setItem('recovery-seeded', 'yes');
   localStorage.setItem('keiba-demo-v1', JSON.stringify({balance: 43000, totalStake: 100, bets: [{id:'test-previous-wager',status:'settled',stake:100}], season:1, seasons:[]}));
   localStorage.setItem('baken-king-g1-pins-mvp-v1-production', JSON.stringify({version:1,wallet:81000,points:30,owned:{},history:[],gachaTickets:0,lastMonthlyTopUpMonth:'2026-12'}));
   localStorage.setItem('baken-king-friend-score-v1', JSON.stringify({version:1,metrics:{},nickname:'テストフレンド'}));
   localStorage.setItem('baken-king-friend-score-friend-id-v1','test-friend-id');
  });
  await page.clock.setFixedTime(new Date('2026-12-05T09:00:00+09:00'));
  const recovered = page.waitForURL(url=>url.searchParams.has('bk-recovered-v175b'),{timeout:12000,waitUntil:'domcontentloaded'});
  await page.goto(origin,{waitUntil:'commit'});
  await recovered;
  await page.waitForFunction(()=>navigator.serviceWorker.controller && window.BakenWin5Wallet);
  const actual = await page.evaluate(() => {
   const state=JSON.parse(localStorage.getItem('keiba-demo-v1'));
   return {balance:state.balance, bets:state.bets.map(b=>b.id),
    win5Balance:window.BakenWin5Wallet.snapshot().balance,
    friendId:localStorage.getItem('baken-king-friend-score-friend-id-v1'),
    friendName:JSON.parse(localStorage.getItem('baken-king-friend-score-v1'))?.nickname};
  });
  assert.deepEqual(actual,{balance:43000,bets:['test-previous-wager'],win5Balance:81000,friendId:'test-friend-id',friendName:'テストフレンド'});
  console.log('PASS: real PWA recovery navigation preserves existing bet, both wallets and cached friend data');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1;});
