'use strict';
// node games/c16/auto-zone/zone-browser.js [site] [--chromium path]
const assert=require('node:assert/strict');
const {start,watchErrors}=require('../../../kit/scripts/play_browser');
async function main(){
  const {browser,base,stop}=await start(process.argv.slice(2));
  try{
    for(const width of [1340,390]){
      const p=await browser.newPage({viewport:{width,height:900}});
      const errors=watchErrors(p,base);
      p.setDefaultTimeout(90000);
      await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      const text=id=>p.locator('#'+id).textContent();
      const picture=id=>p.locator('#'+id).evaluate(c=>{
        let h=1;
        for(const x of c.getContext('2d').getImageData(0,0,c.width,c.height).data)h=Math.imul(h^x,16777619);
        return h;
      });
      async function open(file){
        console.log(width,file);
        await p.goto(base+'/c16/auto-zone/'+file+'.html');
        if(file!=='index')await p.waitForFunction(()=>document.getElementById('loading').hidden);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),file+' fits '+width);
        assert.ok(await p.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth>0)));
      }
      const pick=(id,index)=>p.selectOption('#'+id,{index});
      await open('index');
      await open('how-it-works');
      await p.locator('#gap').scrollIntoViewIfNeeded();
      const startPic=await picture('gap');
      const position=async (id,n)=>p.locator('#'+id).evaluate((el,value)=>{
        el.value=value;
        el.dispatchEvent(new Event('input'));
      },n);
      for(const [n,label] of [[168,/Waiting to turn/],[224,/Waiting for the first drop/],[280,/Descending/]]){
        await position('moment',n);
        assert.match(await text('outcome'),label);
      }
      await position('moment',0);
      assert.match(await text('readout'),/\$20 \$20 \$20 \$F6/);
      await p.click('#go');
      await p.waitForFunction(()=>document.getElementById('outcome').textContent.startsWith('Landed'));
      assert.notEqual(startPic,await picture('gap'));
      await p.uncheck('#faster');await p.click('#result');
      assert.match(await text('outcome'),/wall/);
      await p.check('#faster');await pick('start',3);await p.click('#result');
      assert.match(await text('outcome'),/Landed/);
      await pick('start',4);assert.match(await text('outcome'),/falling/);
      await p.click('#result');assert.match(await text('outcome'),/wall/);
      await p.focus('#moment');await p.keyboard.press('Home');assert.equal(await picture('gap')===startPic,false);
      await p.locator('#lights').scrollIntoViewIfNeeded();
      assert.match(await text('take'),/= 10 points$/);
      const prizes=new Set();
      for(let i=0;i<4;i++){
        await pick('amount',i);
        assert.ok((await text('take')).includes('= '+['10','250','500','1,000'][i]+' points'));
        prizes.add(await picture('lights'));
      }
      assert.equal(prizes.size,4);
      await open('sound');
      await p.locator('#tune').scrollIntoViewIfNeeded();
      await p.click('#tune button:first-child');
      await p.waitForFunction(()=>/Note [2-9]/.test(document.getElementById('note').textContent));
      await p.locator('#tune button').filter({hasText:'Stop'}).first().click();
      const fx=p.locator('#effects .tedsnd-bar > button');
      assert.equal(await fx.count(),12);
      for(let i=0;i<11;i++)await fx.nth(i).click();
      await fx.last().click();
      await open('discoveries');
      assert.equal(await text('value2'),'25 points');
      await p.focus('#length');await p.keyboard.press('ArrowRight');
      assert.equal(await text('value2'),'55 points');
      await open('levels');
      await p.click('#triple');
      assert.match(await text('current'),/62 of 132 · Design 8/);
      const triple=await picture('road');
      await p.click('#single');
      assert.match(await text('current'),/8 of 132 · Design 8/);
      assert.notEqual(await picture('road'),triple);
      const zones=new Set();
      for(let i=0;i<16;i++){await pick('zone',i);zones.add(await picture('atlas'));}
      assert.equal(zones.size,16);assert.match(await text('unique'),/^14 designs/);
      await p.focus('#slot');await p.keyboard.press('End');
      assert.match(await text('current'),/132 of 132 · Design 8 · Blank tail/);
      await p.click('#back');assert.match(await text('current'),/131 of 132/);
      await p.click('#ahead');assert.match(await text('current'),/132 of 132/);
      await p.locator('#atlas').click({position:{x:3,y:3}});
      assert.match(await text('current'),/33 of 132/);
      await p.locator('#block').scrollIntoViewIfNeeded();
      const designs=new Set();
      for(let i=0;i<29;i++){await pick('design',i);designs.add(await picture('block'));}
      assert.equal(designs.size,29);
      await p.locator('#appearances button').first().click();
      assert.match(await text('current'),/Design 28/);
      await open('graphics');
      await p.locator('#motion').scrollIntoViewIfNeeded();
      const images=[new Set(),new Set(),new Set(),new Set()];
      for(let t=0;t<10;t++){
        for(const [k,id] of ['buggy','puff','motion','sky'].entries())images[k].add(await picture(id));
        if(images.every(s=>s.size>=2))break;
        await p.waitForTimeout(100);
      }
      for(const s of images)assert.ok(s.size>=2,'animation changes');
      await p.click('#toggle');const box=await picture('buggy');
      await p.uncheck('#grid');assert.notEqual(box,await picture('buggy'));
      const initial=await text('pose');await p.click('#advance');assert.notEqual(initial,await text('pose'));
      const original=await picture('parts');
      await p.locator('#parts').click({position:{x:2,y:2}});
      assert.match(await text('celllink'),/\$1000/);
      await p.focus('#code');await p.keyboard.press('End');
      assert.match(await text('celllink'),/\$17F8/);
      await position('code',59);
      assert.equal(await picture('parts'),original,'moving the outline leaves every other cell clean');
      for(const id of ['spare','word'])assert.ok(await p.locator('#'+id).evaluate(c=>{
        const r=c.getContext('2d').getImageData(0,0,c.width,c.height);
        return new Set(new Uint32Array(r.data.buffer)).size===2;
      }),id+' uses both ink and background');
      assert.deepEqual(errors,[]);
      await p.close();
      console.log('ok - Auto Zone at '+width+' pixels');
    }
  }finally{await stop();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
