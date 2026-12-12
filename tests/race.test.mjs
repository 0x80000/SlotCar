import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'
import { buildTrack, presets } from '../src/track.js'

const gas = { gas: true }
const brake = { brake: true }
const loopLength = 2 * Math.PI * 2.3

test('four drivers crossing together share first place', () => {
  const race = new Race(track(), { players: 4, laps: 1 })
  race.update(15, [gas, gas, gas, gas])
  assert.equal(race.state, 'finished')
  assert.deepEqual(race.cars.map(c=>c.rank), [1,1,1,1])
})

function track({ length = 65, loopAt = Infinity, turns = [] } = {}) {
  return {
    length,
    sample(distance) {
      const d = distance % length
      const t = (d - loopAt) / loopLength
      const loop = t >= 0 && t <= 1 ? t : -1
      return {
        curvature: turns.find(([from, to]) => d >= from && d < to)?.[2] ?? 0,
        loop, slope: loop < 0 ? 0 : Math.sin(2 * Math.PI * loop),
      }
    },
  }
}

test('four independent throttles, coasting and brake priority', () => {
  const race = new Race(track(), { players: 4 })
  race.update(3, [gas, gas, gas, gas])
  assert.equal(race.state, 'running')
  assert.equal(race.time, 0)
  assert.ok(race.cars.every(car => !car.ai && car.dist === 0))
  race.update(.5, [gas, gas, gas])
  const [a, b, c, d] = race.cars
  assert.equal(a.speed, b.speed)
  assert.equal(b.speed, c.speed)
  race.update(.2, [gas, {}, { gas: true, brake: true }])
  assert.ok(a.speed > b.speed && b.speed > c.speed && c.speed > d.speed)
  assert.ok(c.braking)
  assert.equal(d.dist, 0)
})

test('same controls produce the same result at 30 and 144 fps', () => {
  function run(fps) {
    const race = new Race(track({ loopAt: 12, turns: [[35, 40, .55]] }), { laps: 2 })
    for (let i = 0; i < fps * 12; i++) race.update(1 / fps, [gas])
    return race.cars
  }
  assert.deepEqual(run(30), run(144))
})

test('overspeed is signalled, a slide costs speed while keeping the car on the rail', () => {
  for(const difficulty of [0,1,2]){
    const race = new Race(track({ turns: [[12, 17, .55]] }), { laps: 1,difficulty })
    const [car] = race.cars
    let warned=false,slid=false
    for(let i=0;i<1200&&!car.finished;i++){
      const before=car.dist
      race.update(1/120,[gas])
      if(car.dist<12&&car.warning>=.87)warned=true
      if(car.slide&&car.speed<car.limit)slid=true
      assert.ok(car.dist>=before)
      if(race.time>.1&&!car.finished)assert.ok(car.speed>0)
    }
    assert.ok(warned&&slid&&car.finished)
    assert.equal(car.crashes,0)
  }
})

test('slow loops and braking uphill lose time but never reset progress', () => {
  for(const difficulty of [0,1,2]){
    const race=new Race(track({loopAt:8}),{difficulty,players:4,laps:1})
    const [slow,quick]=race.cars
    let helped=false
    for(let i=0;i<3000&&!slow.finished;i++){
      const d=slow.dist
      race.update(1/120,[slow.inLoop?brake:gas,gas,gas,gas])
      if(slow.stalled)helped=true
      assert.ok(slow.dist>=d)
    }
    assert.ok(quick.finished&&slow.finished&&helped)
    assert.ok(quick.finishTime<slow.finishTime)
    assert.equal(slow.crashes,0)
  }
})

test('AI plans through sharp corners and a loop on all three difficulties', () => {
  const circuit = track({ loopAt: 14, turns: [[5, 10, .58], [30, 35, .58], [43, 48, .4], [59, 64, .5]] })
  let best = Infinity
  for (const difficulty of [0, 1, 2]) {
    const race = new Race(circuit, { difficulty, players: 1, laps: 3 })
    race.update(90)
    assert.equal(race.state, 'finished')
    assert.equal(race.remaining, 0)
    assert.ok(!race.cars[0].finished)
    assert.equal(race.cars[0].rank, 4)
    for (const car of race.cars.slice(1)) {
      assert.ok(car.ai && car.finished && car.crashes === 0)
      assert.equal(car.lapTimes.length, 3)
      assert.equal(car.bestLap, Math.min(...car.lapTimes))
      assert.ok(Math.abs(car.lapTimes.reduce((a, b) => a + b) - car.finishTime) < 1e-8)
    }
    const first = race.cars.find(car => car.rank === 1)
    assert.ok(first.finishTime < best)
    best = first.finishTime
  }
})

test('the last human finisher ends the race, with exact lap timing and frozen ranks', () => {
  const race = new Race(track(), { players: 2, laps: 2 })
  race.update(3.2, [{}, gas])
  race.update(60, [gas, gas])
  const [second, first] = race.cars
  assert.equal(race.state, 'finished')
  assert.equal(first.rank, 1)
  assert.equal(second.rank, 2)
  assert.ok(Math.abs(second.finishTime - first.finishTime - .2) < 1e-8)
  assert.ok(race.time - second.finishTime < 1 / 120)
  assert.ok(!race.cars[2].finished)
  const snapshot = structuredClone(race.cars)
  race.update(10)
  assert.deepEqual(snapshot, race.cars)
})

test('all presets can be won on easy by simply lifting off on a warning every 200 ms', () => {
  for (const preset of presets) {
    const race = new Race(buildTrack(preset), { difficulty: 0 })
    const [car] = race.cars
    for (let i = 0; i < 300 && race.state !== 'finished'; i++) {
      race.update(.2, [{ gas: car.warning < .94 }])
    }
    assert.ok(car.finished && car.rank === 1 && car.crashes === 0, preset.name)
  }
})

test('preset loop ramps are safe from the required entry speed up to full throttle', () => {
  for (const preset of presets) {
    const circuit = buildTrack(preset)
    for (const entry of circuit.nodes.filter(node => node.loop === 0)) {
      for (const difficulty of [0, 1, 2]) {
        const race = new Race(circuit, { players: 4, difficulty })
        race.update(3)
        const speeds = [race.loopSpeed, (race.loopSpeed + race.maxSpeed) / 2, race.maxSpeed, 0]
        for (const car of race.cars) {
          car.dist = entry.d + .001 - (car.index === 3 ? 2 : 0)
          car.speed = speeds[car.index]
        }
        for (let i = 0; i < 600 && race.cars.some(car => car.dist < entry.d + 15); i++) {
          race.update(1 / 120, race.cars.map(car => car.dist < entry.d + 15 ? gas : brake))
          assert.ok(!race.cars.some(car => car.crashes), preset.name)
        }
        assert.ok(race.cars.every(car => car.dist >= entry.d + 15 && !car.inLoop), preset.name)
      }
    }
  }
})
