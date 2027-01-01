import assert from 'node:assert/strict'
import {sample,pressure} from './shelter.mjs'
const wall=(x,z)=>z<80 ? 35 : 0
const tree=[100,100,10,20]
assert.equal(sample(tree,0,wall).open,0)
assert.equal(sample(tree,180,wall).open,1)
assert.equal(sample(tree,0,()=>24).open,.6)
assert.equal(sample(tree,0,()=>0).open,1)
assert.equal(pressure(36,0,.5),pressure(36,1,1)/4)
assert.equal(pressure(36,.5,1),pressure(36,1,1))
