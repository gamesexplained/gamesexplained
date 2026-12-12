'use strict';
// node games/c16/varmit/varmit-browser.js [path to built site] [--chromium executable]
const {start,watchErrors} = require('../../../kit/scripts/play_browser');
const assert = require('node:assert/strict');

async function visit(browser,base,width) {
  const page = await browser.newPage({viewport:{width,height:860}});
  const errors = watchErrors(page,base);
  const open = async tab=>{
    await page.goto(base+'/c16/varmit/'+tab+'.html',{waitUntil:'domcontentloaded'});
    if (tab!=='index') await page.waitForSelector('#offline',{state:'hidden'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab);
  };
  const canvas = selector=>page.locator(selector).evaluate(c=>c.toDataURL());
  const shows = async (selector,re)=>assert.match(await page.locator(selector).textContent(),re);
  const adjust = (selector,value)=>page.locator(selector).fill(String(value));
  const click = selector=>page.locator(selector).click();
  await open('index');
  await page.waitForFunction(()=>[...document.querySelectorAll('figure img')].every(i=>i.naturalWidth>0));
  await open('how-it-works');
  const original = await canvas('#choice');
  await click('[data-slot="1"]');
  await shows('#result',/100 points · 10 nuggets.*\$06/);
  assert.notEqual(original,await canvas('#choice'));
  await click('[data-slot="6"]');
  await shows('#result',/250 points · 9 nuggets/);
  await click('#reset');
  assert.equal(original,await canvas('#choice'));
  for (const id of ['tunes','effects','trial']) {
    const buttons = page.locator('#'+id+' .tedsnd-bar button');
    const count = id==='trial' ? 1 : 2;
    for (let i=0;i<count;i++) {
      await buttons.nth(i).click();
      await page.waitForFunction(id=>document.querySelector('#'+id+' button.on'),id);
      await buttons.nth(count).click();
    }
  }
  await shows('#contact-result',/Contact/);
  const hit = await canvas('#contact');
  await click('#duck');
  await shows('#contact-result',/survives/);
  assert.notEqual(hit,await canvas('#contact'));
  await click('#duck');
  await adjust('#bat',18);
  await shows('#contact-result',/18 · Clear/);
  await adjust('#time',6);
  await shows('#award',/512/);
  const dry = await canvas('#view');
  await adjust('#time',8);
  await shows('#award',/floods/);
  assert.notEqual(dry,await canvas('#view'));

  await open('discoveries');
  await shows('#verdict',/stays at 1,050/);
  await click('[data-scores="1350,1050"]');
  await shows('#verdict',/changes to 1,350/);
  await click('[data-scores="10000,9999"]');
  await shows('#verdict',/stays at 9,999/);
  await adjust('#top',0);
  await shows('#verdict',/10,000/);
  await adjust('#points',42);
  await shows('#verdict',/changes to 42/);
  assert.notEqual(await canvas('#night'),await canvas('#day'));

  await open('levels');
  await shows('#where',/Bat at 1,/);
  const before = await canvas('#scene');
  await click('#next');
  await shows('#where',/Bat at 2,/);
  assert.notEqual(before,await canvas('#scene'));
  await page.selectOption('#direction','right');
  await shows('#where',/Bat at 37,/);
  await click('#motion');
  await page.waitForFunction(()=>parseInt(document.querySelector('#tick').textContent.slice(5))>=4);
  await click('#motion');
  await page.selectOption('#mine','15');
  await click('[aria-label="Next mine"]');
  await shows('#info',/Mine 1 · Room 7/);
  await click('[aria-label="Previous room"]');
  await shows('#info',/Room 6/);
  await page.selectOption('#room','0');
  await shows('#finds',/bottom left/);
  await click('#atlas button:nth-child(12)');
  await shows('#info',/Room 12/);
  assert.equal(await page.locator('#atlas button').count(),16);

  await page.goto(base+'/c16/varmit/levels.html?mine=3&room=1#rooms');
  await page.waitForSelector('#offline',{state:'hidden'});
  await shows('#info',/Mine 3 · Room 1/);
  await shows('#where',/Loaded tub at 4, 16/);
  await page.goto(base+'/c16/varmit/levels.html?mine=1&room=10#rooms');
  await page.waitForSelector('#offline',{state:'hidden'});
  await shows('#where',/Bat at 14,/);
  await click('#next');
  await shows('#where',/Bat at 14,/);
  await open('graphics');
  const walk = '#cast figure:first-child canvas';
  await page.locator(walk).scrollIntoViewIfNeeded();
  const first = await canvas(walk);
  await page.waitForFunction(([sel,was])=>document.querySelector(sel).toDataURL()!==was,[walk,first]);
  await click('#freeze');
  const climb = '#cast figure:nth-child(3) canvas';
  const old = await canvas(climb);
  await click('#step');
  assert.notEqual(old,await canvas(climb));
  assert.equal(await page.locator('#prizes figure').count(),16);
  assert.equal(await page.locator('#prizes figure').filter({hasText:'Match'}).count(),5);
  assert.equal(await page.locator('#clocks figure').count(),9);
  await page.locator('#font').scrollIntoViewIfNeeded();
  assert(await page.locator('#signature').evaluate(c=>c.width===64 && c.height===8));
  assert(await page.locator('#panel').evaluate(c=>c.width===320 && c.height===24));
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const {browser,base,stop} = await start(process.argv.slice(2));
  try {
    for (const width of [1280,390]) await visit(browser,base,width);
    console.log('OK - Varmit pages at desktop and phone widths');
  } finally { await stop(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
