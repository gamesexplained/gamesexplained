'use strict';
// node games/spectrum/atic-atac/atic-browser.js _site [--chromium /usr/bin/chromium]
const {start,watchErrors}=require('../../../kit/scripts/play_browser');
const assert=require('node:assert/strict');
async function check(server,touch){
  const page=await server.browser.newPage({viewport:touch?{width:390,height:844}:{width:1320,height:940},hasTouch:touch});
  const errors=watchErrors(page,server.base);
  await page.route('https://**/*',route=>route.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('gamesexplained.crt','0');
    const play=AudioBufferSourceNode.prototype.start;
    window.peaks=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      const data=this.buffer.getChannelData(0);
      window.peaks.push(data.reduce((m,x)=>Math.max(m,Math.abs(x)),0));
      return play.apply(this,args);
    };
  });
  async function open(file){
    console.log(touch?'phone':'desktop',file);
    await page.goto(server.base+'/spectrum/atic-atac/'+file+'.html');
    if(file!=='index')await page.waitForSelector('#aa-error[data-loaded]',{state:'attached'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' overflows');
  }
  const text=id=>page.locator('#'+id).innerText();
  const click=s=>touch?page.tap(s):page.click(s);
  const range=(id,n)=>page.locator('#'+id).evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'));},n);
  const pic=id=>page.locator('#'+id).evaluate(el=>el.toDataURL());
  const compare=id=>page.locator('#'+id).evaluate(async el=>{
    const img=el.closest('section').querySelector('img');await img.decode();
    const other=document.createElement('canvas');other.width=256;other.height=192;
    const ctx=other.getContext('2d');ctx.drawImage(img,0,0,256,192);
    const sample=cv=>cv.getContext('2d').getImageData(0,0,256,192).data;
    const a=sample(el),b=sample(other);return a.reduce((n,v,i)=>n+Number(!!v!==!!b[i]),0);
  });
  await open('index');
  await open('how-it-works');
  assert.equal(await compare('rebuild-cv'),0,'menu ink and paper');
  const packButtons=()=>page.locator('#empty,#again').evaluateAll(xs=>xs.map(x=>x.disabled));
  assert.deepEqual(await packButtons(),[true,true],'nothing to drop yet');
  const before=await pic('slots');
  for(const i of [1,2,3])await click('#pieces button:nth-child('+i+')');
  assert.match(await text('lock'),/another order/);assert.deepEqual(await packButtons(),[false,false]);
  await click('#again');assert.deepEqual(await packButtons(),[true,true],'pack cleared');
  for(const i of [3,2,1])await click('#pieces button:nth-child('+i+')');
  assert.match(await text('lock'),/escape/);assert.notEqual(await pic('slots'),before);
  await click('#empty');assert.match(await text('lock'),/2 of 3/);
  await range('energy',240);const full=await pic('chicken');
  await click('#tick');assert.match(await text('remaining'),/29 rows/);assert.notEqual(await pic('chicken'),full);
  await click('#ouch');assert.match(await text('remaining'),/207/);
  await click('#eat');assert.equal(await pic('chicken'),full);
  await range('chase',0);assert.equal(await pic('pursuit'),await pic('retreat'));
  await range('chase',28);const right=await pic('pursuit');
  assert.notEqual(right,await pic('retreat'));
  await click('#swap');assert.notEqual(right,await pic('pursuit'));
  assert.notEqual(await pic('pursuit'),await pic('retreat'));
  await range('coast',0);const atRest=await pic('race');
  await range('coast',32);assert.match(await text('distances'),/Knight 5 px · Wizard 0 px · Serf 16 px/);assert.notEqual(await pic('race'),atRest);
  for(let i=1;i<=6;i++){
    await click('#sounds button:nth-child('+i+')');
    if(i===1)assert.match(await text('tone'),/64 waves · 2006 Hz/);
    if(i===2)assert.match(await text('tone'),/128 waves · 3834 Hz/);
  }
  assert(await page.evaluate(()=>peaks.length===18&&peaks.every(x=>x>0.1)));
  await open('discoveries');assert.notEqual(await pic('normal'),await pic('minus'));
  assert.match(await text('homes'),/43.*16.*23/s);
  for(const [index,rooms,count] of [[0,8,1],[1,8,1],[2,2,4]]){
    await page.selectOption('#found',{index});
    assert.equal(await page.locator('#where option').count(),rooms);
    for(let j=0;j<rooms;j++){
      await page.selectOption('#where',{index:j});
      assert.equal(await page.locator('#matches button').count(),count);
    }
  }
  await click('#matches button:last-child');assert.match(await text('homes'),/124.*115.*77/s);
  const originalText=await pic('ending-cv');
  await click('#correct');assert.notEqual(await pic('ending-cv'),originalText);
  await click('#correct');assert.equal(await pic('ending-cv'),originalText);
  await click('#first');assert.match(await text('score'),/= 1%/);
  await range('seen',146);assert.match(await text('score'),/= 97%/);
  await click('#all');assert.match(await text('score'),/= 99%/);
  await open('levels');const first=await pic('scene');
  const routeLengths=()=>page.locator('#paths span').evaluateAll(xs=>xs.map(x=>parseInt(x.textContent)));
  await range('leg',1);assert.deepEqual(await routeLengths(),[3,1,10]);
  assert.deepEqual(await page.locator('#paths strong').allTextContents(),['Room 9','Room 22','Room 9']);
  await click('#knights');assert.deepEqual(await routeLengths(),[1,6,6]);
  await click('#serfs');assert.deepEqual(await routeLengths(),[7,7,1]);
  await click('#falls');assert.deepEqual(await routeLengths(),[2,2,2]);
  await click('#return-trip');assert.deepEqual(await routeLengths(),[12,12,8]);
  await page.selectOption('#to','101');assert.deepEqual(await routeLengths(),[0,0,0]);
  assert.equal(await page.locator('#routes button').count(),4);
  await click('#routes button:last-child');assert.match(await text('features'),/escaped/);assert.notEqual(await pic('scene'),first);
  await click('#home');assert.equal(await pic('scene'),first);
  for(const [n,room] of [[2,19],[1,23]]){
    const old=await pic('guard-pic');await click('#guards button:nth-child('+n+')');
    assert.equal(await text('guard-room'),'Room '+room);assert.notEqual(await pic('guard-pic'),old);
  }
  for(const [i,near,dest,pairs] of [[1,13,19,6],[2,10,22,5],[3,69,83,5]]){
    await click('#secrets button:nth-child('+i+')');
    assert.equal(await page.locator('#shortcuts button').count(),pairs);
    assert.deepEqual([await text('near-room'),await text('far-room')],['Room '+near,'Room '+dest]);
  }
  await click('#shortcuts button:last-child');assert.equal(await text('near-room'),'Room 107');
  assert.equal(await page.inputValue('#room'),'0','the separate pictures leave the viewer alone');
  // The entrance is the seventh room across and fourth down on its floor.
  const floor=page.locator('.aa-floor canvas').nth(2);
  const tap=async(x,y)=>{
    const {width}=await floor.boundingBox(),cell=width/8,position={x:(x+.5)*cell,y:(y+.5)*cell};
    await (touch?floor.tap({position}):floor.click({position}));
  };
  await tap(6,3);assert.equal(await text('card-name'),'Room 0');
  assert.equal(await page.locator('.aa-floor').count(),6);
  await page.keyboard.press('Escape');assert.equal(await page.isVisible('#card'),false);
  await tap(5,3);assert.equal(await text('card-name'),'Room 38');
  await click('#card-open');assert.equal(await page.inputValue('#room'),'38');
  await page.selectOption('#layout',{index:1});
  await click('#fragments button:last-child');
  assert.equal(await page.inputValue('#room'),'43');assert.match(await text('inside'),/Bow/);
  await page.selectOption('#room','149');assert.equal(await page.locator('#routes button').count(),0);
  await range('step',34);const shaft=await pic('drop');await range('step',8);assert.notEqual(await pic('drop'),shaft);
  await open('graphics');assert.equal(await compare('title-cv'),0,'title ink and paper');
  const fullTitle=await pic('title-cv');
  await page.selectOption('#layers',{index:1});const mono=await pic('title-cv');
  await page.selectOption('#layers',{index:2});
  assert.equal(new Set([mono,fullTitle,await pic('title-cv')]).size,3);
  await page.selectOption('#layers',{index:0});assert.equal(await pic('title-cv'),fullTitle);
  await range('pace',0);assert.equal(await pic('clean'),await pic('trail'));
  await range('pace',24);assert.notEqual(await pic('clean'),await pic('trail'));
  const knight=await pic('clean');
  await click('#cells');assert.notEqual(knight,await pic('clean'));await click('#cells');
  await page.selectOption('#walker',{index:3});assert.notEqual(knight,await pic('clean'));
  const phases=new Set();
  for(let i=0;i<8;i++){phases.add(await pic('large'));await page.waitForTimeout(104);}
  assert(phases.size>1);
  const held=await page.evaluate(()=>{
    const label=document.getElementById('frame').textContent;
    document.getElementById('animate').click();return label;
  });
  assert.equal(await text('frame'),held);
  assert.equal(+(await page.inputValue('#shape'))+1,Number(held.split(' ')[1]));
  await page.selectOption('#shape','56');assert.match(await text('details'),/16 × 12 pixels at .B9FB/);
  await page.selectOption('#shape','0');assert.match(await text('details'),/16 × 18 pixels at .AE0C/);
  await page.selectOption('#shape','160');assert.match(await text('description'),/Mushroom/);
  await page.selectOption('#group','1');assert.equal(await page.locator('#board button').count(),16);
  await page.locator('#fixture').scrollIntoViewIfNeeded();
  const original=await pic('door');await page.selectOption('#orientation','2');assert.notEqual(await pic('door'),original);
  await page.selectOption('#fixture','18');assert.match(await page.locator('#measure').textContent(),/30 × 48/);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.getElementById('march').textContent==='Play');
  assert.equal(await page.isChecked('#animate'),false);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await open('play');
  if(await page.isVisible('[data-crt]')){
    await click('[data-crt]');await click('[data-crt]');
  }
  await click('[data-sound]');
  const menu=await pic('game-canvas');
  await click('[data-key="5"]');await page.waitForTimeout(200);
  await click('[data-key="0"]');
  await page.waitForFunction(()=>document.getElementById('state').textContent.includes('appearing'));
  await page.waitForFunction(()=>document.getElementById('state').textContent==='');
  assert.notEqual(await pic('game-canvas'),menu);
  await click('#screen');await page.keyboard.down('ArrowLeft');await page.waitForTimeout(275);await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('t');await page.keyboard.press('Space');
  await page.waitForFunction(()=>document.getElementById('state').textContent.includes('Paused'));
  await page.waitForTimeout(200);await click('[data-key="SPACE"]');
  await page.waitForFunction(()=>document.getElementById('state').textContent==='');
  assert.deepEqual(errors,[]);
  await page.close();console.log(touch?'phone passed':'desktop passed');
}
(async()=>{
  const server=await start(process.argv.slice(2));
  try{for(const mode of [false,true])await check(server,mode);}
  finally{await server.stop();}
})().catch(e=>{console.error(e);process.exitCode=1;});
