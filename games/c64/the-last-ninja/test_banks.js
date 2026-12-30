'use strict';
// The sprite-bank viewer's marks (graphics.html, "bank-use") must match the listing's own account
// of each chapter slot at $9E00 + 64 x n: selected by no pose, or drawn in multicolour.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const page=fs.readFileSync(path.join(__dirname,'graphics.html'),'utf8');
const marks=JSON.parse(page.match(/<script id="bank-use" type="application\/json">([^<]*)<\/script>/)[1]);
let slots=0;
for(const [bank,use] of Object.entries(marks)){
 const count=+page.match(new RegExp(`value="${bank}" data-count="(\\d+)"`))[1];
 const records=new Map(JSON.parse(fs.readFileSync(path.join(__dirname,'parts',bank,'listing.json'))).records.map(r=>[r.a,r]));
 const unused=[],multicolour=[];
 for(let i=0;i<count;i++){const c=(records.get(0x9e00+64*i)||{}).c||'';assert.ok(c,`${bank} slot ${i} has a comment`);
  if(/No pose descriptor/.test(c))unused.push(i);else if(/multicolou?r/i.test(c))multicolour.push(i);slots++;}
 assert.deepEqual(use,{unused,multicolour},bank);
}
console.log('PASS: sprite bank marks',slots,'slots');
