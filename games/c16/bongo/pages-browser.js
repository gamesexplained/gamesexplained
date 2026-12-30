'use strict';
// Run after kit/scripts/build.py with node games/c16/bongo/pages-browser.js.
const assert = require('node:assert/strict');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

async function check(browser,base,width) {
  const p=await browser.newPage({viewport:{width,height:900}});
  p.setDefaultTimeout(180000);
  const errors=watchErrors(p,base);
  const at=s=>p.locator(s);
  const value=s=>at(s).textContent();
  const picture=s=>at(s).evaluate(el=>el.toDataURL());
  async function open(page,ready,hash='') {
    await p.goto(base+'/c16/bongo/'+page+'.html'+hash,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(selector=>document.querySelector(selector),ready);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page+' overflows');
  }
  async function range(s,v) {
    await at(s).evaluate((el,x)=>{
      el.value=x;
      el.dispatchEvent(new Event('input',{bubbles:true}));
    },String(v));
  }
  // Observe the actual buffer passed to the Web Audio device by each button.
  await p.addInitScript(()=>{
    window.peaks=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args) {
      const a=this.buffer.getChannelData(0);
      window.peaks.push(a.some(x=>x>0.03) && a.some(x=>x< -0.03));
      return start.apply(this,args);
    };
  });
  await open('index','#reviews');
  await open('discoveries','#files');
  await open('levels','#level option','#designer');
  assert.equal(new URL(p.url()).hash,'#designer');
  const layouts=new Set();
  for(let i=0;i<6;i++) {
    assert.match(await value('#pair'),new RegExp((0x1d31+50*i).toString(16).toUpperCase()));
    layouts.add(await picture('#picture'));
    await at('#level + button').click();
    assert.equal(new URL(p.url()).hash,'#screen-'+(i+1)%6);
  }
  assert.equal(layouts.size,6);
  await at('#rest').uncheck();
  assert.ok(!layouts.has(await picture('#picture')));
  assert.match(await value('#object'),/Ladder · 18 cells/);
  await range('#record',22);
  assert.match(await value('#object'),/^B · 4 cells/);
  await range('#record',25);
  assert.match(await value('#pair'),/1D61/);
  await at('.pick button').first().click();
  assert.match(await value('#pair'),/1E5B/);
  await open('how-it-works','#gemButtons button');
  const sites=new Set();
  for(let i=0;i<5;i++) {
    await at('#gemButtons button').nth(i).click();
    assert.match(await value('#reward'),new RegExp('Column '+[20,6,31,17,3][i]+', row '+[5,10,15,20,5][i]));
    sites.add(await picture('#targets'));
  }
  assert.equal(sites.size,5);
  assert.match(await value('#reward'),/1,500/);
  await range('#time',120);
  assert.match(await value('#paid'),/136 steps of 50 give 6,800/);
  const overlay=await picture('#frame');
  // Even the row that retains all four floor characters is in the grid.
  const coverage=await at('#frame').evaluate(el=>{
    const ctx=el.getContext('2d');
    const pixels=()=>ctx.getImageData(128,32,32,40).data;
    const grid=pixels();
    const check=document.getElementById('hit');
    check.click();
    const bare=pixels();
    check.click();
    let cells=0, inside=0;
    for (let y=0;y<5;y++) for(let x=0;x<4;x++) {
      const edge=4*(32*8*y+8*x);
      const mid=edge+4*(32*4+4);
      if(grid[edge]===110 && grid[edge+1]===255 && grid[edge+2]===255) cells++;
      if(grid[mid]!==bare[mid] || grid[mid+1]!==bare[mid+1]) inside++;
    }
    return [cells,inside];
  });
  assert.deepEqual(coverage,[20,6]);
  await at('#hit').uncheck();
  assert.notEqual(await picture('#frame'),overlay);
  await at('#chase').scrollIntoViewIfNeeded();
  const left=await picture('#chase');
  assert.match(await value('#order'),/^Left/);
  await at('#bias').selectOption('8');
  assert.match(await value('#order'),/^Right/);
  assert.notEqual(await picture('#chase'),left);
  await range('#hunter',30);
  assert.match(await value('#order'),/^Climb/);
  await open('sound','#song button');
  console.log('Testing playback at '+width+'px');
  for (const box of ['song','cues']) {
    const buttons=at('#'+box+' .tedsnd-bar > button');
    for(let i=0;i<(await buttons.count())-1;i++) {
      await buttons.nth(i).click();
      await buttons.last().click();
    }
  }
  assert.deepEqual(await p.evaluate(()=>window.peaks),Array(11).fill(true));
  await at('#song [data-view=roll]').click();
  await at('#song .tedsnd-roll').waitFor({state:'visible'});
  await at('#song [data-view=ball]').click();

  await open('graphics','#cast canvas');
  const walker=await picture('#cast figure:first-child canvas');
  await p.waitForFunction(old=>document.querySelector('#cast canvas').toDataURL()!==old,walker);
  await at('#toggle').click();
  const before=await picture('#tiles');
  await at('#advance').click();
  assert.notEqual(await picture('#tiles'),before);
  const moved=await value('#pool');
  await at('#nextTile').click();
  assert.notEqual(await value('#pool'),moved);
  const normal=await picture('#special');
  await at('#flip').check();
  assert.notEqual(await picture('#special'),normal);
  const masks=new Set();
  for(let i=0;i<4;i++) {
    masks.add(await picture('#mask'));
    await at('#banner + button').click();
  }
  assert.equal(masks.size,4);
  await p.close();
  assert.deepEqual(errors,[]);
  console.log('Bongo pages passed at '+width+'px');
}

(async()=>{
  const {browser,base,stop}=await start(process.argv.slice(2));
  try { for(const width of [1280,390]) await check(browser,base,width); }
  finally { await stop(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
