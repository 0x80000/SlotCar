// All four cars advance along the same centre line. The extra distance of an
// outside lane affects only rendering, never lap time or cornering limits.
const STEP = 1 / 120
const GRAVITY = 8.5
const GRACE_PERIOD = 20
const TURBO_SECONDS = 1.2
const RECHARGE_SECONDS = 4
const settings = [
  { top: 15, loop: 3.8, drive: 32, brake: 38, grip: 40, pace: [.933,.76,.82] },
  { top: 17.5, loop: 4.9, drive: 36, brake: 44, grip: 43, pace: [.95,.79,.86] },
  { top: 20, loop: 5.8, drive: 42, brake: 52, grip: 46, pace: [.96,.85,.90] },
]

function limitAt(section, cfg) {
  // The reinforced guide rails on loop ramps hold even at maximum speed.
  if (section.loop >= 0 || section.ramp || !section.curvature) return Infinity
  return Math.sqrt(cfg.grip / Math.abs(section.curvature))
}

// Work backwards from each corner using v² = v0² + 2as. The second pass
// propagates braking points across the finish line. Gravity lengthens the
// braking distance on the way down from a loop.
function planLine(track, cfg) {
  const count = Math.ceil(track.length / .08)
  const dx = track.length / count
  const line = Array.from({ length: count }, (_, i) => {
    const section = track.sample(i * dx)
    return {
      target: limitAt(section, cfg),
      brake: .82 * cfg.brake + GRAVITY * section.slope,
      loop: section.loop,
    }
  })
  for (let i = 2 * count - 1; i >= 0; --i) {
    const here = line[i % count]
    const next = line[(i + 1) % count]
    here.target = Math.min(here.target, Math.sqrt(next.target ** 2 + 2 * here.brake * dx))
  }
  return distance => line[Math.floor(distance / dx) % count]
}

function computerInput(car, race, section) {
  const ahead = race.line(car.dist + .12 + car.speed * .025)
  const pace = race.cfg.pace[car.index - 1]
  const target = Math.min(race.maxSpeed, ahead.target) * pace
  const entering = section.loop < 0 && race.line(car.dist + 1.6).loop >= 0
  const climbing = section.loop >= 0 && section.loop < .53
  const push = climbing || (entering && car.speed < race.loopSpeed + .7)
  return {
    gas: push || car.speed < target - .05,
    brake: !push && car.speed > target + (car.braking ? 0 : .16),
  }
}

function drive(car, race, input) {
  if (car.finished) return
  const { cfg, track, difficulty } = race
  const section=track.sample(car.dist)
  const onLoop=section.loop>=0
  if(onLoop&&!car.inLoop)car.stalled=car.speed<cfg.loop
  car.inLoop=onLoop
  if(!onLoop)car.stalled=false
  if(car.ai)input=computerInput(car,race,section)
  const analog=input?.trigger!=null
  const power=input?.brake?0:analog?Math.max(0,Math.min(1,input.trigger)):Number(!!input?.gas)
  const before=car.speed
  const corner=limitAt(section,cfg)
  const curve=corner<Infinity
  const near=race.line(car.dist+.32*before)
  const plan=race.line(car.dist+.045*before)
  car.limit=Math.min(cfg.top,corner)
  car.impact=Math.max(0,car.impact-STEP)
  car.slide=Math.max(0,car.slide-STEP)
  car.boost=Math.max(0,car.boost-STEP)
  car.prepared=Math.max(0,car.prepared-STEP)
  // Releasing briefly or squeezing only partway preserves traction.
  if(!car.ai && car.warning>=.87 && power<.8 && !onLoop && !car.slide)
    car.prepared=.75
  if(curve && !car.turning)car.scrubbed=false
  if(curve && car.prepared && !car.scrubbed){
    car.clean=true
    car.prepared=0
  }
  if(!curve && car.turning && car.clean)car.boost=.57
  if(!curve)car.clean=false
  car.turning=curve
  car.power=power
  const boost=car.boost && !curve && !onLoop && !car.ai
  // Only release replenishes the tank. Curves and jumps suspend consumption.
  const held=!!input?.turbo
  car.turbo=held && power>=.8 && car.charge>0 && !car.impact && !car.slide &&
    !curve && !(section.jump>=2 && section.jump<=5.2)
  if(car.turbo){
    car.charge-=STEP/TURBO_SECONDS
    if(car.charge<1e-9)car.charge=0
  }
  else if(!held)car.charge=Math.min(1,car.charge+STEP/RECHARGE_SECONDS)
  const top=cfg.top*(car.turbo?1.4:boost?1.19:1)
  const thrust=car.turbo?2.1:boost?(analog?1.55:1.6):1
  const desired=top*power
  car.braking=!!input?.brake || (analog && before>desired+.18)
  let force
  if(analog && power===0)force=-cfg.brake
  else if(analog)force=Math.max(-cfg.brake,Math.min(cfg.drive*thrust, (desired-before)*9))
  else if(car.braking)force=-cfg.brake
  else if(power)force=cfg.drive*thrust*(1-.79*(before/top)**2)
  else if(!car.ai && !onLoop && before>Math.min(near.target,cfg.top*.7))force=-cfg.brake*.83
  else force=-1.8-.22*before
  if(!car.ai && !curve && car.slide>.08 && power>.8)force=Math.min(force,cfg.drive*.20)
  if(!car.ai && (car.prepared||car.clean) && before>plan.target)force=-cfg.brake
  let speed=Math.max(0,Math.min(Math.max(top,before-STEP*17),before+STEP*(force-GRAVITY*section.slope)))
  if(onLoop){
    // Magnetic guide keeps the car attached even if the driver brakes.
    if(speed<cfg.loop*.78)car.stalled=true
    if(car.stalled && section.loop<.52)speed=Math.min(speed,cfg.loop)
    speed=Math.max(speed,cfg.loop*.73)
  }
  if(curve&&!car.ai){
    // Too much motor torque in a corner causes sustained wheel slip.
    // Once the driver eases off, grip recovers without a restart.
    const over=Math.max(0,(power-.80)*5)
    if(!car.clean && over>0)car.slip+=STEP*over
    else car.slip=Math.max(0,car.slip-STEP*3)
    if(car.slip>[.11,.085,.065][difficulty]&&!car.scrubbed){
      car.scrubbed=true
      car.slide=.43
      car.boost=0
    }
    const tight=Math.max(0,section.curvature-.4)
    const factor=car.scrubbed?1-over*([.33,.41,.49][difficulty]+tight*.26):1
    const loss=car.scrubbed?3.5:1.6
    speed=Math.min(speed,Math.max(0,before-STEP*cfg.brake*loss,car.limit*factor))
  }else car.slip=0
  car.speed=speed
  car.risk=speed/corner
  car.warning=onLoop||car.prepared||car.clean||car.slide||(curve&&car.scrubbed)?0:
    Math.max(car.risk,Math.min(1.2,speed/near.target),curve&&power>.8?1:0)
  if(section.jump==null)car.launch=0
  else if(section.jump>=2&&section.jump<=5.2){
    if(!car.launch)car.launch=Math.max(1,car.speed)
    car.speed=Math.max(car.launch,4.2)
  }
  race.contact?.(car,section)

  const step = STEP * (before + car.speed) * .5
  car.dist += step
  const line = (car.lapTimes.length + 1) * track.length
  if (car.dist >= line) {
    const at = race.time - STEP * (car.dist - line) / step
    const lap = at - car.lastCrossing
    car.lapTimes.push(lap)
    car.lastCrossing = at
    car.bestLap = Math.min(car.bestLap ?? Infinity, lap)
    if (car.lapTimes.length === race.laps) {
      car.dist = line
      car.finished = true
      car.finishTime = at
      car.speed = 0
      car.turbo = false
      car.braking = false
      car.risk = car.warning = 0
      race.deadline = Math.min(race.deadline, at + GRACE_PERIOD)
    }
  }
}

export class Race {
  constructor(track, { players = 1, laps = 3, difficulty = 1 } = {}) {
    this.track = track
    this.players = players
    this.laps = laps
    this.difficulty = difficulty
    this.cfg = settings[difficulty]
    this.maxSpeed = this.cfg.top
    this.loopSpeed = this.cfg.loop
    this.line = planLine(track, this.cfg)
    this.state = 'countdown'
    this.countdown = 3
    this.time = 0
    this.deadline = Infinity
    this.remaining = null
    this.accumulator = 0
    this.cars = Array.from({ length: 4 }, (_, index) => ({
      index, ai: index >= players, dist: 0, speed: 0, braking: false,
      crash: 0, crashes: 0, impact:0, slip: 0, risk: 0,launch:0,
      slide:0,power:0,prepared:0,clean:false,turning:false,boost:0,
      turbo:false,charge:1,
      limit: this.maxSpeed, warning: 0, inLoop: false, loopEntry: 0, stalled: false,
      finished: false, finishTime: null, lapTimes: [], lastCrossing: 0,
      bestLap: null, rank: index + 1,
    }))
  }

  update(dt, inputs = []) {
    if (this.state === 'finished' || !Number.isFinite(dt) || dt <= 0) return
    this.accumulator += dt
    while (this.accumulator >= STEP - 1e-10) {
      this.accumulator -= STEP
      if (this.state === 'countdown') {
        this.countdown -= STEP
        if (this.countdown < 1e-9) {
          this.countdown = 0
          this.state = 'running'
        }
        continue
      }

      this.time += STEP
      for (const car of this.cars) drive(car, this, inputs[car.index])
      if (Number.isFinite(this.deadline)) {
        this.remaining = Math.max(0, this.deadline - this.time)
        if (!this.remaining || this.cars.every(car => car.ai || car.finished)) {
          this.state = 'finished'
          break
        }
      }
    }

    const standings = this.cars.slice().sort((a, b) =>
      b.dist - a.dist || (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity) || a.index - b.index)
    // At the finish use the same precision as the timing board. No lane
    // gets a win just because it happened to be first in the array.
    standings.forEach((car, i) => {
      const prev=standings[i-1]
      const tied=car.finished && prev?.finished &&
        Math.floor(car.finishTime*100)===Math.floor(prev.finishTime*100)
      car.rank=tied?prev.rank:i+1
    })
  }
}
