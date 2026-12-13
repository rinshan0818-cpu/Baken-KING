const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');

test('mobile gacha keeps 10 sequential opens tappable and spends only once per draw',async()=>{
 const source=fs.readFileSync(process.env.BAKEN_GACHA_HTML||'pin-collection.html','utf8');
 const anchor='render();\n})();';
 assert.ok(source.includes(anchor));
 const html=source.replace(anchor, `render();
 window.__gachaFixture=()=>{
   stepEntries=Array.from({length:50},(_,i)=>({number:i+1,id:'step-'+String(i+1).padStart(2,'0'),race:'試験 '+(i+1),grade:'G3',filename:String(i+1).padStart(2,'0')+'_test.png'}));
   g1Items=Array.from({length:48},()=>({key:'derby_normal',name:'試験GⅠ',v:'normal',filename:'derby-normal.webp',r:{id:'derby',name:'試験GⅠ'}}));
   g1AssetsReady=true;
   const synthetic={...empty(),gachaTickets:22,wallet:543210,points:75,win5Tickets:[{id:'test-win5',status:'pending',stake:100}]};
   persist(synthetic);render();
   let index=0;pickBadge=()=>{
    const r=stepEntries[index++%10];
    return index%10===1?{r:g1Items[0].r,key:'derby_normal',v:'normal'}:{r,key:r.id,v:'step'};
   };
   const preload=preloadBadge;
   preloadBadge=(d)=>d.key==='step-03'?new Promise(()=>{}):preload(d);
 };
 })();`);
 const browser=await chromium.launch(process.env.BAKEN_CHROMIUM_PATH?{executablePath:process.env.BAKEN_CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu','--single-process']}:{});
 try{
  const page=await browser.newPage({viewport:{width:375,height:360},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('baken-king-mode-v1','test'));
  await page.route('**/*',route=>{
   const u=route.request().url();
   if(route.request().resourceType()==='document')return route.fulfill({contentType:'text/html',body:html});
   if(route.request().resourceType()==='image'&&!u.includes('02_test.png'))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="348"><rect width="300" height="348" fill="red"/></svg>'});
   return route.fulfill({status:404});
  });
  await page.goto('http://baken-isolated.test/pin-collection.html?embed=1');
  await page.evaluate(()=>window.__gachaFixture());
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('baken-king-g1-pins-mvp-v1-test')));
  const tap=async(id)=>{
   const selector='#'+id;
   await page.waitForFunction(s=>{const b=document.querySelector(s);return b&&!b.disabled&&!b.hidden},selector,{timeout:3500});
   const [x,y,hit,inside]=await page.locator(selector).evaluate(b=>{const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return [x,y,document.elementFromPoint(x,y)?.id,r.top>=0&&r.bottom<=innerHeight]});
   assert.ok(inside&&hit===id,`${id} must stay inside the mobile viewport and receive a tap`);
   await page.touchscreen.tap(x,y);
  };
  await page.locator('#drawTen').tap();
  const once=await saved();
  assert.equal(once.gachaTickets,12);
  assert.equal(once.history.length,10);
  assert.equal(once.wallet,543210);
  assert.equal(once.win5Tickets[0].id,'test-win5');
  for(let i=1;i<=10;i++){
   await tap('revealNext');
   await page.waitForFunction(n=>document.querySelector('#revealCount').textContent===n+' / 10枚',i,{timeout:3500});
   if(i===2||i===3)assert.equal(await page.locator('.reveal-art-fallback').count(),1);
  }
  await tap('revealNext');
  assert.equal(await page.locator('.bk-reveal-item').count(),10);
  assert.deepEqual(await saved(),once,'opening and viewing the summary must not save again or consume another ticket');
  await tap('revealClose');
  await page.locator('#drawOne').tap();
  await tap('revealNext');
  await page.waitForFunction(()=>document.querySelector('#revealCount').textContent==='1 / 1枚');
  await tap('revealNext');
  assert.equal(await page.locator('#revealOverlay').isVisible(),false);
  assert.equal((await saved()).gachaTickets,11);
  await page.locator('#drawTen').tap();
  await tap('revealSkip');
  assert.equal(await page.locator('.bk-reveal-item').count(),10);
  await tap('revealClose');
  const final=await saved();
  assert.equal(final.gachaTickets,1);
  assert.equal(final.history.length,21);
  assert.equal(final.wallet,once.wallet);
  assert.deepEqual(final.win5Tickets,once.win5Tickets);
 }finally{await browser.close();}
});
