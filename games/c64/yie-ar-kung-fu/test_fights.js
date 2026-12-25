'use strict'
// VICE checkpoints at the 41st completed turn of ten independently started bouts.
const assert = require('node:assert/strict')
const {game} = require('../../../kit/scripts/port_check.js')
const g = game(__dirname), cpu = require('../../../kit/cpu/cpu6502.js')
const {ram} = g.listing(), page = 'how-it-works.html'
assert.equal(g.sameBlock('fight').pages.length,4)
const {readFight, pay, award} = g.run(page,'fight','readFight','pay','award')
const positions = [82,52,112,97,108,54,59,58,52,32]
const actions = [4,4,9,11,4,6,4,6,6,1]
for(let s=0;s<10;s++) {
  const f=readFight(ram,s,()=>0,41,cpu.CPU).states[40]
  assert.equal(f.foe,positions[s], 'Opponent x, stage '+(s+1))
  assert.equal(f.opponent,actions[s], 'Action, stage '+(s+1))
  assert.equal(f.energy[0],s>=4 && s<=8?14:16)
}
const stick = start => readFight(ram,0,i=>!i?24:i>=start&&i<start+5?17:0,30,cpu.CPU).states
const early=stick(8), late=stick(14)
assert.equal(early[0].reads,2)
assert.equal(early[0].move,24)
assert.ok(early.slice(1,14).every(f=>!f.reads))
assert.ok(early.every(f=>f.move!==17))
assert.equal(late[15].move,17)
const star=readFight(ram,1,i=>i>=59?26:0,80,cpu.CPU).states
assert.equal(star[65].score,'000000')
assert.equal(star[66].score,'001500')
assert.equal(star[66].energy[1],16)
assert.equal(award(ram,26),1500)
for(let i=1;i<=50;i++) for(let lives=0;lives<=8;lives++){
  const result=pay(ram,i*20000-500,lives,cpu.CPU)
  assert.equal(+result.score,i*20000%1000000)
  assert.equal(result.lives,Math.min(8,lives+(i%5?1:0)))
}
console.log('10 stage starts, command timing, Star, and 450 life boundaries passed')
// One sequence crosses Buchu without moving either player by hand.
const paired = new Function('readFight',g.block(page,'facingPair').text+';return facingPair')(readFight)
for(let i=0;i<3;i++){
  const [right,left]=paired(ram,i,cpu.CPU)
  assert.equal(right.action,[22,18,26][i])
  assert.equal(left.action,[18,18,26][i])
  assert.equal(left.clip.states[46].x,120)
  assert.equal(left.clip.states[46].foe,97)
}
assert.ok(!ram.slice(0xbbc0,0xbbe0).includes(22))
console.log('Both facings and six attack inputs passed')
// Hold the prose examples to the same calls as the sliders.
const opening=(s, mask, n)=>readFight(ram,s,mask,n,cpu.CPU).states
const pole=opening(3,()=>0,95), chain=opening(4,()=>0,24)
assert.equal(2*pole[91].gap,32)
assert.equal(2*pole[93].gap,30)
assert.equal(pole[94].energy[0],14)
assert.equal(chain[23].energy[0],14)
assert.equal(2*chain[23].gap,154)
assert.equal(opening(1,i=>i>=71?26:0,73)[72].score,'001500')
const lateKick=opening(1,i=>i>=74?26:0,80)[79]
assert.equal(lateKick.energy[0],12)
assert.equal(lateKick.score,'000000')
console.log('Pole, Chain and the two later starts against Star passed')
const {score}=g.run(page,'fight','score')
const perfectBuchu=new Function('readFight','score',g.block('levels.html','perfectBuchu').text+';return perfectBuchu')(readFight,score)
const result=perfectBuchu(ram,cpu.CPU)
assert.equal(result.clip.states[212].energy[1],1)
assert.equal(result.clip.states[213].energy[1],0)
assert.deepEqual([result.before,result.bonus,result.total],['004000','014500','017700'])
console.log('Buchu perfect, repeated final award and energy conversion passed')
