'use strict';
// The Graphics tab's recorded figures (reference/lab-figures.js): every crop decodes to whole rows
// of VIC colours, every frame was shown at least one 50 Hz frame, and each scene's background exists.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window={};require('./reference/lab-figures.js');
const unrle=s=>s.replace(/~(.)(\d+);/g,(m,c,n)=>c.repeat(+n));
let crops=0;
for(const fig of window.LAB_FIGURES){
 assert.ok(fs.existsSync(path.join(__dirname,'reference/figures',fig.scene+'.png')),fig.scene+' background');
 assert.ok(fig.frames.length>0,fig.id);
 for(const fr of fig.frames){
  assert.ok(Number.isInteger(fr.n)&&fr.n>0,fig.id+' duration');
  for(const [x,y,w,p] of fr.f){const px=unrle(p);
   assert.match(px,/^[0-9a-f.]+$/,fig.id+' pixels');assert.equal(px.length%w,0,fig.id+' rows');
   assert.ok(x>=-32&&x+w<=352&&y>=-35&&y+px.length/w<=237,fig.id+' inside the frame');crops++;}
 }
}
const page=fs.readFileSync(path.join(__dirname,'graphics.html'),'utf8');
for(const fig of window.LAB_FIGURES)if(fig.id!=='walk')assert.ok(page.includes(fig.id+': ['),fig.id+' named on the page');
console.log('PASS: Labyrinth figures',window.LAB_FIGURES.length,'animations,',crops,'crops');
