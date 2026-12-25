'use strict'
// Test the page's worklet in isolation against the original SID entry points.
const assert=require('node:assert/strict'), vm=require('node:vm')
const {game}=require('../../../kit/scripts/port_check.js')
const mod=require('../../../kit/cpu/cpu6502.js')
const g=game(__dirname), {ram}=g.listing()
const {createDriver}=g.run('how-it-works.html','createDriver')
const make=vm.runInNewContext('('+createDriver+')',{})
const commands=Array.from({length:20},(_,i)=>10+i*2)
const driver=make({music:ram.slice(0x8000,0x9e00),commands},mod)
let total=0
for(const [i,y] of commands.entries()){
  const writes=[], times=[]
  let start=0
  const c=new mod.CPU(ram.slice(),{port:0x35,io:{write(a,v){writes.push(a-0xd400,v);times.push(c.cycles-start)}}})
  const call=(y,x=0)=>c.call(0x8000,{y,x})
  call(2);call(8,7);call(6,15);call(y)
  driver.init(i)
  assert.deepEqual(Array.from(driver.writes),writes)
  let heard=false
  for(let n=0;n<5500;n++){
    writes.length=times.length=0;start=c.cycles
    call(0);driver.play()
    assert.deepEqual(Array.from(driver.writes),writes)
    assert.deepEqual(Array.from(driver.times),times)
    total+=writes.length/2
    heard ||= !!(driver.sid[24]&15 && ((driver.sid[4]|driver.sid[11]|driver.sid[18])&1))
    call(4)
    assert.equal(driver.playing(),!!c.a)
    if(!c.a)break
  }
  assert.ok(heard,'Silent command '+y)
  driver.stop();assert.equal(driver.playing(),false)
}
console.log(commands.length+' sound commands, '+total+' timed SID writes checked')
