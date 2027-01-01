import assert from 'node:assert/strict'
import {qualityHint} from '../src/quality-hint.mjs'
let count=0,t=0
const hint=qualityHint(()=>count++)
function run(interval,frames){
 for(let i=0;i<frames;i++)hint.sample(t+=interval)
}
run(16,400)
run(100,21) // one brief slow period
run(16,260)
assert.equal(count,0)
hint.reset()
run(100,21)
t+=3000 // an idle gap starts a fresh sample
run(100,21)
assert.equal(count,0)
hint.reset()
run(50,120) // 20 FPS
assert.equal(count,0)
hint.reset()
run(100,40)
assert.equal(count,0)
run(100,1)
assert.equal(count,1)
hint.reset()
run(150,60)
assert.equal(count,1)
console.log('Fine quality hint: sustained low FPS only, once per visit')
