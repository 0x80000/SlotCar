import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildTrack, presets,withLoop} from '../src/track.js'

test('all lanes follow a closed road with continuous orthogonal frames even upside down',()=>{
  for(const d of presets){
    const track=buildTrack(d)
    const poses=track.nodes
    assert.equal(track.sample(-.0001),poses.at(-1))
    assert.equal(track.sample(track.length),poses[0])
    assert.equal(poses.filter(p=>p.loop===0).length,d.loops.length)
    assert.equal(poses.filter(p=>p.uy<-.99999).length,d.loops.length)
    for(let i=0;i<poses.length;i++){
      const p=poses[i],n=poses[(i+1)%poses.length]
      assert.ok(Math.hypot(n.x-p.x,n.y-p.y,n.z-p.z)<.1)
      assert.ok(Math.abs(p.ux*p.rx+p.uy*p.ry+p.uz*p.rz)<1e-8)
      assert.ok(Math.abs(p.fx*p.rx+p.fy*p.ry+p.fz*p.rz)<1e-8)
      assert.ok(Math.abs(p.fx*p.ux+p.fy*p.uy+p.fz*p.uz)<1e-8)
      assert.ok(Math.abs(Math.hypot(p.fx,p.fy,p.fz)-1)<1e-8)
      assert.ok(Math.abs(Math.hypot(p.ux,p.uy,p.uz)-1)<1e-8)
      assert.ok(Math.abs(Math.hypot(p.rx,p.ry,p.rz)-1)<1e-8)
    }
  }
})

test('the editor can make room for a loop near the wall without changing the source',()=>{
  const design={points:[[-10,5],[10,5],[10,-5],[-10,-5]],loops:[]}
  assert.throws(()=>buildTrack({...design,loops:[0]}),/Mitte/)
  const edited=withLoop(design,0)
  assert.deepEqual(design.loops,[])
  assert.equal(design.points[0][1],5)
  assert.deepEqual(edited.loops,[0])
  assert.ok(buildTrack(edited).length>buildTrack(design).length+10)
})

test('builder rejects sharp turns, crossings, insufficient run-up and open routes',()=>{
  assert.throws(()=>buildTrack({points:[[0,0],[2,1],[1,1]],loops:[]}),/eng/)
  assert.throws(()=>buildTrack({points:[[-10,5],[10,-5],[10,5],[-10,-5]],loops:[]}),/überlappen/)
  assert.throws(()=>buildTrack({...presets[0],loops:[0]}),/kurz/)
  assert.throws(()=>buildTrack({points:[],loops:[]}),/drei/)
})
