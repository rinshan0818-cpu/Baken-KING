'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const first=html.indexOf(' const bkVerifiedFixtureDetails=');
const last=html.indexOf(" window.addEventListener('baken:race-selected'",first);
assert(first>0&&last>first,'Display-only metadata supplement must exist');
const gradeFirst=html.indexOf('function bkNormalizeGrade(value){');
const gradeLast=html.indexOf('function bkKnownRaceGrade(b){',gradeFirst);
assert(gradeFirst>0&&gradeLast>gradeFirst,'The app grade normalizer must exist');
const code=html.slice(gradeFirst,gradeLast)+html.slice(first,last);
function render(venue,raceNumber,overrides={},date='2026-11-07',raceName='公式のレース名',cardHorses=null){
 const all=[],title={textContent:''},meta={textContent:''},eyebrow={textContent:'',hidden:false};
 const elem=tag=>({tag,className:'',textContent:'',hidden:false,children:[],
  replaceChildren(...x){this.children=x},prepend(...x){this.children.unshift(...x)},
  append(...x){this.children.push(...x)}});
 const hero={
  querySelector(selector){
   if(selector==='h2')return title;
   if(selector==='.bk-race-meta')return meta;
   if(selector==='.bk-race-eyebrow')return eyebrow;
   return all.find(x=>x.className.split(' ').includes(selector.slice(1)))||null;
  },
  insertBefore(node){all.push(node)}
 };
 const sandbox={
  document:{querySelector:q=>q==='#autumnFixtureCard .bk-race-hero'?hero:null,
   createElement:elem,addEventListener(){} },
  individualStakes:{clear(){}},individualToggle:{checked:false},bkDraftRestore(){},draw(){},bkDraftStore(){},window:{addEventListener(){}},
  input:{date,venue,raceNumber,numbersConfirmed:true,
   title:raceName,startTime:'14:00',
   horses:cardHorses||[{number:1,name:'架空馬A'},{number:2,name:'架空馬B'}],
   raceConditions:{classCondition:'オープン',restrictions:[],...overrides}}
 };
 vm.runInNewContext('var currentRace,raceId,horses,pick=[],legs=[],active=0;\n'+code+'\nsetRace(input)',sandbox);
 return {title:title.textContent,meta:meta.textContent,
  badge:all.find(x=>x.className.includes('bk-race-class-tag'))?.textContent,
  badgeClass:all.find(x=>x.className.includes('bk-race-class-tag'))?.className,
  obstacle:all.find(x=>x.className.includes('bk-obstacle-tag'))?.hidden===false,
  obstacleText:all.find(x=>x.className.includes('bk-obstacle-tag'))?.textContent,
  labels:all.find(x=>x.className.includes('bk-race-condition-labels'))?.children.map(x=>x.textContent)};
}
test('Tokyo 11R officially confirmed GII survives cards lacking image grade',()=>{
 const item=render('東京',11,{surface:'芝',distanceMeters:1400});
 assert.equal(item.badge,'G2');
 assert.match(item.meta,/芝 1400m/);
});
test('Kyoto 8R officially confirmed J-GIII and jump turf 3170m display',()=>{
 const item=render('京都',8);
 assert.equal(item.badge,'J・G3');
 assert.equal(item.obstacle,true);
 assert.equal(item.obstacleText,'障害');
 assert.deepEqual(Array.from(item.labels),['障害','J・G3']);
 assert.match(item.meta,/障害 3170m（芝）/);
});
test('obstacle, grade, displayed restrictions and weight rule share one label row',()=>{
 const item=render('京都',8,{restrictions:['混合','若手騎手'],weightRule:'別定'});
 assert.deepEqual(Array.from(item.labels),['障害','J・G3','若手騎手','別定']);
 assert.match(html, /\.bk-race-hero \.bk-race-condition-labels\{display:flex!important;flex-wrap:nowrap!important/);
});
test('Kyoto 11R ordinary open is not silently promoted to Listed',()=>{
 const item=render('京都',11,{surface:'ダート',distanceMeters:1200});
 assert.equal(item.badge,'オープン');
 assert.equal(item.obstacle,false);
});
test('identity-scoped fix never changes horse records or purchase data',()=>{
 assert.match(code,/bkVerifiedFixtureDetails\[fixtureKey\]/);
 assert.doesNotMatch(code,/localStorage\.(setItem|removeItem)|fetch\(/);
});


test('J-GI and J-GII explicit grades never fall back to open class',()=>{
 for(const [g,display,canonical,css] of [['J・GⅠ','J・G1','J・GⅠ','jg1'],['J･GII','J・G2','J・GⅡ','jg2'],['J-G1','J・G1','J・GⅠ','jg1'],['JG2','J・G2','J・GⅡ','jg2']]){
  const item=render('中山',10,{grade:g,surface:'障害',obstacleCourse:'芝',distanceMeters:4100,weightRule:'定量'},'2026-12-26','中山大障害');
  assert.equal(item.badge,display);assert.ok(item.badgeClass.includes('bk-grade-'+css));
  assert.equal(item.title,'中山大障害（'+canonical+'）');
  assert.deepEqual(Array.from(item.labels),['障害',display,'定量']);
 }
 assert.equal(render('中山',10,{surface:'障害'},'2026-12-26').badge,'オープン');
 assert.equal(render('中山',10,{grade:'J・GⅠ',classCondition:'未勝利'},'2026-12-26').badge,'未勝利');
});
test('J-GI and J-GII ticket headings and analysis preserve official grade, not open class',()=>{
 const ticketSrc=html.slice(html.indexOf('function bkTicketTabRaceName(b){'),html.indexOf('function bkTicketTabHeading(b){'));
 const analysisSrc=html.slice(gradeFirst,html.indexOf('function bkDistanceBand(n)',gradeFirst));
 for(const [literal,display,canonical] of [['J・GⅠ','J・G1','J・GⅠ'],['J・GⅡ','J・G2','J・GⅡ']]){
  const bet={raceDate:'2026-12-26',raceVenue:'中山',raceNumber:10,raceName:'中山大障害',raceMeta:{class:'オープン',grade:literal}};
  const card={raceName:bet.raceName,raceConditions:{classCondition:'オープン',grade:literal}};
  const original=JSON.stringify(bet);
  assert.equal(vm.runInNewContext(ticketSrc+'\nbkTicketTabRaceName(bet)',{bet,bkRaceCardForBet:()=>card,bkResolvedRaceName:b=>b.raceName}),bet.raceName+'（'+display+'）');
  for(const currentCard of [card,null])assert.equal(vm.runInNewContext(analysisSrc+'\nbkMeta(bet,"class")',{bet,bkRaceCardForBet:()=>currentCard}),canonical);
  assert.equal(JSON.stringify(bet),original);
 }
 assert.match(html,/J・GⅢ','J・GⅡ','J・GⅠ','GⅢ','GⅡ','GⅠ'/);
});
