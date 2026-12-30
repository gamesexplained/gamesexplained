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
  const drawn={'how-it-works':['w-rot'],discoveries:['d-sh6','d-room10b','d-pct-cv'],levels:['rm-cv'],graphics:['g-large','g-font']};
  async function open(file){
    console.log(touch?'phone':'desktop',file);
    await page.goto(server.base+'/spectrum/atic-atac/'+file+'.html');
    if(file==='levels'||file==='play')await page.waitForSelector('#aa-error[data-loaded]',{state:'attached'});
    else await page.waitForLoadState('load');
    // One canvas from each script that loads the listing.
    for(const id of drawn[file]||[])await page.waitForFunction(id=>{
      const cv=document.getElementById(id);
      return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.some((v,i)=>i%4!==3&&v);
    },id);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' overflows');
  }
  // textContent: innerText is empty while the browser skips drawing a section off the screen.
  const text=async id=>(await page.locator('#'+id).textContent()).trim();
  const click=s=>touch?page.tap(s):page.click(s);
  const range=(id,n)=>page.locator('#'+id).evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'));},n);
  const pic=id=>page.locator('#'+id).evaluate(el=>el.toDataURL());
  await open('index');
  assert.equal(await page.locator('main img').evaluateAll(xs=>xs.filter(x=>x.complete&&!x.naturalWidth).length),0);
  await open('how-it-works');
  // Tap away from rest: the serf is still sliding after the wizard has stopped.
  const still=await pic('w-phys');await click('#w-phys-go');
  await page.waitForFunction(old=>document.getElementById('w-phys').toDataURL()!==old,still);
  await click('#w-phys-rst');
  await range('w-chk-rng',240);const full=await pic('w-chk');assert.match(await text('w-chk-out'),/30 of 30/);
  await range('w-chk-rng',0);assert.match(await text('w-chk-out'),/bare skeleton/);assert.notEqual(await pic('w-chk'),full);
  const shape=await pic('w-shape');await click('#w-sh-next');assert.notEqual(await pic('w-shape'),shape);
  const turn=await pic('w-rot');await click('#w-rot-next');assert.notEqual(await pic('w-rot'),turn);
  await open('sound');
  const effects=page.locator('#w-sfx button'),effectCount=await effects.count();
  assert(effectCount>=10);
  for(let i=0;i<effectCount;i++){
    const heard=await page.evaluate(()=>peaks.length);
    await (touch?effects.nth(i).tap():effects.nth(i).click());
    await page.waitForFunction(n=>peaks.length>n,heard);
  }
  assert(await page.evaluate(()=>peaks.every(x=>x>0.1)));
  await open('discoveries');
  for(const id of ['top','mid','bot'])await click('#d-pick-'+id);
  assert.match(await text('d-key-out'),/Doors LOCKED/);
  await click('#d-pick-clr');
  for(const id of ['bot','mid','top'])await click('#d-pick-'+id);
  assert.match(await text('d-key-out'),/Doors UNLOCKED/);
  const options=await page.locator('#d-found option').allTextContents();
  assert.equal(options.length,5);
  for(let i=0;i<5;i++){
    await page.selectOption('#d-found',{index:i});
    const bottom=/bottom/i.test(options[i]),rooms=await page.locator('#d-where option').count();
    assert.equal(rooms,bottom?2:8);
    for(let j=0;j<rooms;j++){
      await page.selectOption('#d-where',{index:j});
      assert.equal(await page.locator('#d-matches button').count(),bottom?4:1);
      assert.equal(await page.locator('#d-homes canvas').count(),5);
    }
  }
  for(const [n,out] of [[1,/= 1%/],[146,/= 97%/],[147,/= 99%/],[149,/= 99%/]]){
    await range('d-pct-rng',n);assert.match(await text('d-pct-out'),out);
  }
  assert.notEqual(await pic('d-sword'),await pic('d-sword2'));
  assert.notEqual(await pic('d-room10'),await pic('d-room10b'));
  await open('levels');
  const routeLengths=()=>page.locator('#paths span').evaluateAll(xs=>xs.map(x=>parseInt(x.textContent)));
  await range('leg',1);assert.deepEqual(await routeLengths(),[3,1,10]);
  assert.deepEqual(await page.locator('#paths strong').allTextContents(),['Room 9','Room 22','Room 9']);
  await click('#knights');assert.deepEqual(await routeLengths(),[1,6,6]);
  await click('#serfs');assert.deepEqual(await routeLengths(),[7,7,1]);
  await click('#falls');assert.deepEqual(await routeLengths(),[2,2,2]);
  await click('#return-trip');assert.deepEqual(await routeLengths(),[12,12,8]);
  await page.selectOption('#to','101');assert.deepEqual(await routeLengths(),[0,0,0]);
  const entrance=await pic('rm-cv');
  assert.equal(await page.locator('#rm-exits button').count(),4);
  await click('#rm-next');assert.equal(await page.inputValue('#rm-sel'),'1');assert.notEqual(await pic('rm-cv'),entrance);
  await click('#rm-prev');assert.equal(await pic('rm-cv'),entrance);
  await page.selectOption('#rm-sel','149');assert.equal(await page.locator('#rm-exits button').count(),0);
  for(const [i,near,dest,pairs] of [[1,13,19,6],[2,10,22,5],[3,69,83,5]]){
    await click('#secrets button:nth-child('+i+')');
    assert.equal(await page.locator('#shortcuts button').count(),pairs);
    assert.deepEqual([await text('near-room'),await text('far-room')],['Room '+near,'Room '+dest]);
  }
  await click('#shortcuts button:last-child');assert.equal(await text('near-room'),'Room 107');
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
  await click('#card-open');assert.equal(await page.inputValue('#rm-sel'),'38');
  await range('step',34);const shaft=await pic('drop');await range('step',8);assert.notEqual(await pic('drop'),shaft);
  await open('graphics');
  const phases=new Set();
  for(let i=0;i<12;i++){phases.add(await pic('g-large'));await page.waitForTimeout(104);}
  assert(phases.size>1);
  await page.uncheck('#g-cycle');
  await page.selectOption('#g-frame',{index:56});assert.match(await text('g-detail'),/16 × 12 pixels/);
  await page.selectOption('#g-frame',{index:0});assert.match(await text('g-detail'),/16 × 18 pixels/);
  await page.selectOption('#g-group',{index:1});assert.equal(await page.locator('#g-board button').count(),16);
  const wall=await pic('g-scroll');await click('#g-wall-btns button:nth-child(5)');assert.notEqual(await pic('g-scroll'),wall);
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
