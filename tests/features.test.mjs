import {test} from 'node:test'
import assert from 'node:assert/strict'
import {values,trigger,bumper,learn} from '../src/pads.js'
import {grid,buildTrack,presets,flight,sectionNodes} from '../src/track.js'
import {kit} from '../src/parts.js'
import {Race} from '../src/race.js'

test('bumpers are independent, remappable and separate from the analog triggers',()=>{
  const pad={id:'shared',buttons:Array.from({length:8},()=>({value:0})),axes:[]}
  const read=()=>[0,1].map(s=>bumper(pad,s))
  const rest=values(pad)
  pad.buttons[4].pressed=true
  assert.deepEqual(read(),[true,false])
  pad.buttons[5].value=1
  assert.deepEqual(read(),[true,true])
  assert.equal(trigger(pad,1),0)
  pad.buttons[4].pressed=false
  assert.deepEqual(read(),[false,true])
  const bindings={shared:{2:learn(rest,values(pad))}}
  assert.equal(bumper(pad,0,bindings),true)
  assert.equal(bumper(null,0),false)
})

test('turbo needs throttle, never overrides braking and only charges on release',()=>{
  const track=buildTrack(presets[3])
  const race=new Race(track,{players:4})
  const [a,b,c,d]=race.cars
  const turbo={trigger:1,turbo:true}
  const controls=[turbo,{trigger:1},{...turbo,brake:true},{turbo:true}]
  race.update(3,controls)
  assert.equal(a.charge,1)
  race.update(.25,controls)
  assert.ok(a.turbo && a.speed>b.speed && a.charge<1)
  assert.ok(c.speed===0&&d.speed===0&&c.charge===1&&d.charge===1)
  assert.equal(b.charge,1)
  // The turbo automatically pauses on the oval's long bends.
  race.update(5,controls)
  assert.ok(!a.turbo && a.charge===0)
  race.update(2,[{trigger:0}])
  assert.ok(Math.abs(a.charge-.5)<1e-8)
  race.update(2.1,[{trigger:0}])
  assert.equal(a.charge,1)
})

test('one controller supplies two independent analog throttles and brakes',()=>{
  const pad={id:'shared',buttons:Array.from({length:8},()=>({value:0})),axes:[]}
  const race=new Race(buildTrack(presets[3]),{players:2})
  const read=()=>[0,1].map(side=>({trigger:trigger(pad,side)}))
  const [left,right]=race.cars
  pad.buttons[6].value=.52
  pad.buttons[7].value=1
  race.update(3.5,read())
  assert.ok(right.speed>left.speed&&left.speed>6)
  pad.buttons[6].value=.015
  race.update(.05,read())
  assert.ok(left.braking&&!right.braking)
  race.update(.4,read())
  assert.equal(left.speed,0)
  assert.ok(right.speed>0)
  assert.equal(trigger(null,0),null)
})

test('trigger learning handles reversed axes, noise and nonstandard buttons',()=>{
  const pad={id:'custom',buttons:[{value:0}],axes:[1,-1]}
  const rest=values(pad)
  pad.axes[0]=.97
  assert.equal(learn(rest,values(pad)),null)
  pad.axes[1]=.9
  const left=learn(rest,values(pad))
  pad.axes=[-1,-1]
  const right=learn(rest,values(pad))
  const config={custom:[left,right]}
  pad.axes=[0,1]
  assert.equal(trigger(pad,0,config),1)
  assert.ok(Math.abs(trigger(pad,1,config)-.5)<.02)
  pad.axes=[1,-1]
  pad.buttons[0].value=.95
  assert.equal(learn(rest,values(pad)).key,'b0')
})

test('all three room sizes preserve the centre and allow tracks at their boundaries',()=>{
  const start=buildTrack({parts:kit()}).pose(0)
  for(const size of [0,1,2]){
    const shifted=kit().map(p=>({...p,x:p.x+size,z:p.z+size}))
    const p=buildTrack({parts:shifted,size}).pose(0)
    assert.deepEqual([p.x,p.z],[start.x,start.z])
    const {cols,rows}=grid(size)
    const parts=[[0,0,2],[cols-1,0,3],[cols-1,rows-1,0],[0,rows-1,1]]
      .map(([x,z,r])=>({kind:'curve',x,z,r}))
    for(let x=1;x<cols-1;x++)for(const z of [0,rows-1])parts.push({kind:'straight',x,z,r:0})
    for(let z=1;z<rows-1;z++)for(const x of [0,cols-1])parts.push({kind:'straight',x,z,r:1})
    assert.equal(buildTrack({parts,size}).size,size)
    if(size)assert.throws(()=>buildTrack({parts,size:size-1}),/außerhalb|Bauplan/)
  }
  assert.throws(()=>grid(3))
})

test('jumps follow the direction of travel, gain height with speed and land on the rail',()=>{
  for(const r of [0,1,2,3])for(const reverse of [true,false]){
    const n=sectionNodes({kind:'jump',r,x:1,z:1},reverse)
    const apex=flight(n[72],16)
    assert.ok(apex.airborne&&apex.y>flight(n[72],6).y)
    assert.ok(Math.abs(apex.fy)<1e-8)
    assert.ok(apex.fx*n[0].fx+apex.fz*n[0].fz>.99)
    assert.ok(flight(n[52],16).fy>0&&flight(n[92],16).fy<0)
    for(const i of [40,104])assert.equal(flight(n[i],16),n[i])
  }
})

test('timed trigger reductions beat constant full throttle across courses and difficulties',()=>{
  const parts=kit()
  parts[2].kind='jump'
  for(const design of [...presets,{parts:kit()},{parts}]){
    const track=buildTrack(design)
    for(const difficulty of [0,1,2]){
      const run=modulate=>{
        const race=new Race(track,{difficulty})
        const c=race.cars[0]
        for(let i=0;i<300&&!c.finished;i++){
          race.update(.15,[{trigger:modulate&&c.warning>=.87 ? .65 : 1}])
        }
        assert.ok(c.finished)
        assert.equal(c.crashes,0)
        return c
      }
      const full=run(false),timed=run(true)
      assert.ok(full.rank>1)
      assert.ok(timed.finishTime<full.finishTime)
    }
  }
})
