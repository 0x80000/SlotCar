// Short, locally synthesised samples. No network, audio worklet or per-frame DSP.
const RATE = 22050
const TAU = Math.PI * 2
const noise = () => Math.random() * 2 - 1
const lengths = { motor: 2, click: .08, count: .18, go: .34, lap: .28, save: .32, turbo: .32, crash: .49, finish: 2.3 }

function bandpass(hz, q) {
  const w = TAU * hz / RATE
  const alpha = Math.sin(w) / (2 * q)
  const a = 2 * Math.cos(w) / (1 + alpha), b = (1 - alpha) / (1 + alpha)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return x => {
    const y = alpha / (1 + alpha) * (x - x2) + a * y1 - b * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}

function motor(data) {
  const roll = bandpass(460, .75), brush = bandpass(1420, 1.2)
  for (let i = 0; i < data.length; i++) {
    const t = i / RATE
    // The rotor and the two gear harmonics share a small speed variation.
    const rotor = TAU * 132 * t + .7 * Math.sin(TAU * 4 * t) + .13 * Math.sin(TAU * 17 * t)
    const whirr = .065 * Math.sin(rotor) + .043 * Math.sin(2 * rotor) + .023 * Math.sin(5 * rotor)
    // Pairs of soft clicks as the two axles cross joints in the plastic track.
    const joint = (t * 6) % 1
    const tick = Math.exp(-joint * 50) + Math.exp(-Math.abs(joint - .26) * 55)
    data[i] = whirr + roll(noise()) * (.58 + .35 * tick)
      + brush(noise()) * (.23 + .035 * Math.sin(rotor) + .32 * tick)
  }
}

function crowd(data) {
  const low = bandpass(520, 3), high = bandpass(920, 4), hands = bandpass(1860, 1)
  let clap = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / RATE, p = i / data.length
    const swell = Math.min(1, t * 9) * (1 - p ** 1.5) ** 2
    clap = Math.random() < 45 / RATE ? .3 + Math.random() * .7 : clap * .996
    const cheers = low(noise()) * (.84 + .12 * Math.sin(14 * t)) + high(noise()) * .56
    data[i] = swell * (cheers + hands(noise()) * (.13 + .43 * clap))
  }
}

function cue(name, t) {
  const tone = (hz, duration, offset = 0) => {
    const s = t - offset
    if (s < 0 || s >= duration) return 0
    const phase = TAU * hz * s
    const envelope = Math.min(1, s * 250) * (1 - s / duration) ** 2
    return envelope * (Math.sin(phase) + .14 * Math.sin(phase * 2))
  }
  switch (name) {
    case 'click': return .13 * tone(490, .055) + .06 * tone(910, .03) + .05 * noise() * Math.exp(-140 * t)
    case 'count': return .22 * tone(485, .18)
    case 'go': return .26 * tone(760, .34)
    case 'turbo': return .14 * tone(320 + 1650*t, .32) + .09 * noise() * Math.sin(Math.PI*t/.32)
    case 'lap': return .13 * tone(670, .16) + .12 * tone(890, .2, .08)
    case 'save': return .15 * tone(455, .19) + .14 * tone(680, .24, .08)
    case 'crash': {
      const impact = Math.exp(-24 * t) + .56 * Math.exp(-51 * Math.abs(t - .105))
        + .3 * Math.exp(-67 * Math.abs(t - .226))
      return impact * (.26 * noise() + .2 * Math.sin(TAU * (285 - 290 * t) * t))
        + .19 * tone(121, .28) + .09 * tone(620, .13, .22)
    }
    default: return 0
  }
}

function soundBuffer(context, name) {
  const channels = name === 'finish' ? 2 : 1
  const buffer = context.createBuffer(channels, Math.ceil(RATE * lengths[name]), RATE)
  for (let i = 0; i < channels; i++) {
    const data = buffer.getChannelData(i)
    if (name === 'motor') motor(data)
    else if (name === 'finish') crowd(data)
    else for (let j = 0; j < data.length; j++) data[j] = cue(name, j / RATE)
  }
  return buffer
}

export class AudioEngine {
  constructor() {
    this.enabled = false
    this.buffers = new Map()
    this.effects = new Map()
    this.motors = []
  }

  enable(enabled) {
    this.enabled = false
    if (!enabled) {
      this.update(null)
      for (const source of this.effects.values()) source.stop()
      this.effects.clear()
      this.context?.suspend?.().catch(() => {})
      return
    }
    try {
      if (!this.context) {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Context) return
        const context = new Context()
        this.output = context.createGain()
        this.output.gain.value = .56
        this.output.connect(context.destination)
        this.context = context
      }
      this.context.resume().catch(() => {})
      this.enabled = true
    } catch {
      // Some browsers disallow audio even during an input event.
    }
  }

  source(name) {
    if (!this.buffers.has(name)) this.buffers.set(name, soundBuffer(this.context, name))
    const source = this.context.createBufferSource()
    source.buffer = this.buffers.get(name)
    return source
  }

  play(name) {
    if (!this.enabled || !Object.hasOwn(lengths, name) || name === 'motor') return
    // Simultaneous lap crossings should not multiply the cue volume.
    if (this.effects.has(name)) return
    const source = this.source(name)
    source.connect(this.output)
    this.effects.set(name, source)
    source.onended = () => {
      if (this.effects.get(name) === source) this.effects.delete(name)
    }
    source.start()
  }

  createMotor(index) {
    const source = this.source('motor')
    const volume = this.context.createGain()
    const pan = this.context.createStereoPanner?.()
    volume.gain.value = 0
    source.loop = true
    source.connect(volume)
    volume.connect(pan || this.output)
    pan?.connect(this.output)
    source.start(0, index * .417)
    return { source, volume, pan }
  }

  update(race) {
    if (!this.enabled || race?.state !== 'running') {
      for (const { source } of this.motors) source.stop()
      this.motors.length = 0
      if (!race) {
        // Menu clicks, saved-track confirmation and podium applause are independent.
        for (const name of ['count', 'go', 'lap', 'crash', 'turbo']) {
          this.effects.get(name)?.stop()
          this.effects.delete(name)
        }
      }
      return
    }
    const now = this.context.currentTime
    for (const car of race.cars) {
      const { source, volume, pan } = this.motors[car.index] ??= this.createMotor(car.index)
      const point = race.track.sample(car.dist)
      const speed = car.crash || car.finished ? 0 : car.speed
      const drive = car.braking ? .76 : 1
      const gain = Math.sqrt(speed / race.maxSpeed) * (car.ai ? .08 : .15) * drive
      volume.gain.setTargetAtTime(gain * (1 + point.z * .036), now, .025)
      source.playbackRate.setTargetAtTime((.36 + speed / 14) * (.98 + car.index * .014), now, .033)
      pan?.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, point.x / 16)), now, .04)
    }
  }
}
