import {test} from 'node:test'
import assert from 'node:assert/strict'
import {kit,snap} from '../src/parts.js'
import {buildTrack,sectionNodes,shape,types,presets,CELL} from '../src/track.js'
import {Race} from '../src/race.js'

test('all standard pieces have exact endpoints at each orientation',()=>{
  for(const kind of types)for(let r=0;r<4;r++)for(const reverse of [false,true]){
    const piece={kind,r,x:1,z:0}
    const points=sectionNodes(piece,reverse)
    const ports=shape(piece).ports
    if(reverse)ports.reverse()
    for(const [i,p] of [points[0],points.at(-1)].entries()){
      const [x,z]=ports[i]
      assert.ok(Math.hypot((x-3)*CELL-p.x,(z-1.5)*CELL-p.z)<1e-8)
    }
  }
})

test('the template snaps together, rejects duplicates, and works in either direction',()=>{
  const parts=kit().slice(1)
  assert.throws(()=>buildTrack({parts}),/offene/)
  const s=snap(parts,'straight',3,3,1)
  assert.equal(s.r%2,0)
  parts.unshift(s)
  assert.throws(()=>buildTrack({parts:[...parts,s]}),/schon/)
  for(const orientation of [0,2]){
    s.r=orientation
    const t=buildTrack({parts})
    assert.ok(t.length>76&&t.length<77)
    assert.equal(t.nodes.filter(p=>p.loop===0).length,1)
    for(const p of t.nodes){
      const n=t.nodes[(p.index+1)%t.nodes.length]
      assert.ok(Math.hypot(n.x-p.x,n.y-p.y,n.z-p.z)<.1)
      assert.ok(n.fx*p.fx+n.fz*p.fz+n.fy*p.fy>.99)
    }
  }
})

test('four wide corners join at tangent points',()=>{
  const parts=[[0,0,2],[5,0,3],[5,2,0],[0,2,1]]
    .map(([x,z,r])=>({x,z,r,kind:'wide'}))
  for(const z of [0,3])for(const x of [2,3,4])parts.push({kind:'straight',x,z,r:0})
  const track=buildTrack({parts})
  assert.ok(Math.abs(track.length-2*Math.PI*5.4-6*CELL)<.01)
})

test('two separate closed rings cannot be saved together',()=>{
  const ring=x=>[[x,0,2],[x+2,0,3],[x+2,1,0],[x,1,1],[x+1,0,0],[x+1,1,0]]
    .map(([x,z,r],i)=>({x,z,r,kind:i<4?'curve':'straight'}))
  assert.throws(()=>buildTrack({parts:[...ring(0),...ring(4)]}),/einzigen Runde/)
})

test('one key suffices, easy keeps the guide engaged and medium rewards timely lifts',()=>{
  const track=buildTrack(presets[0])
  function run(difficulty,lift){
    const r=new Race(track,{difficulty})
    const c=r.cars[0]
    let slides=false,boosts=false
    for(let i=0;i<350&&!c.finished;i++){
      r.update(.15,[{gas:!lift||c.warning<.87}])
      slides||=c.slide>0
      boosts||=c.boost>0
    }
    assert.equal(c.crashes,0)
    assert.ok(c.finished)
    return {time:c.finishTime,slides,boosts}
  }
  assert.ok(run(0,false).time<20)
  const held=run(1,false),timed=run(1,true)
  assert.ok(held.slides&&timed.boosts&&timed.time<held.time)
})
