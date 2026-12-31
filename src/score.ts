// Original 128 BPM chase music. Cache short instruments once per context and
// schedule on the audio clock, independently of simulation and display timing.
export const subdivision = 60 / 128 / 4
type Voice = 'kick' | 'snare' | 'hat' | 'bass' | 'lead' | 'chord'
type Play = (voice: Voice, semitones: number, level: number, delay?: number) => void
const tau = Math.PI * 2
const roots = [0, 0, 3, -2, 0, 5, 3, -2]
const riff = [12, 19, 15, 14, 12, 10, 7, 10, 12, 19, 22, 19, 15, 14, 10, 7]

export function pattern(step: number, threat: number, play: Play) {
  const beat = step % 16,
    bar = Math.floor(step / 16) % 16,
    root = roots[bar % 8]
  const fill = bar % 4 === 3
  if (
    beat === 0 ||
    beat === 6 ||
    beat === 10 ||
    (beat === 8 && bar % 2 === 0) ||
    (threat >= 4 && beat === 13)
  )
    play('kick', 0, 0.8)
  if (beat === 4 || beat === 12) play('snare', 0, 0.55)
  if (beat % 4 === 2 || (threat >= 2 && beat % 2 === 0))
    play('hat', beat % 4 === 2 ? 0 : 4, beat % 4 === 2 ? 0.24 : 0.11)
  if ([0, 3, 6, 8, 10, 14].includes(beat))
    play('bass', root + (beat === 14 ? 7 : beat === 3 ? 12 : 0), beat % 4 === 0 ? 0.62 : 0.48)
  if (threat >= 2 && (beat === 7 || beat === 15)) play('bass', root + 12, 0.33, 0.009)
  if (threat >= 3 && (beat === 2 || beat === 11)) play('chord', root, 0.3)
  if (threat >= 4 && beat % 4 === 3) play('hat', 7, 0.15, 0.009)
  if ((bar % 4 === 1 || threat >= 3) && [1, 5, 7, 10, 14].includes(beat)) {
    const note = riff[(beat + bar * 3) % 16] + (bar >= 8 ? 12 : 0)
    play('lead', note, 0.32)
    play('lead', note, 0.1, subdivision * 3)
  }
  if (threat >= 5 && (beat === 3 || beat === 9)) play('chord', root + 7, 0.21)
  if ((fill && beat >= 13) || (threat >= 6 && beat === 15)) play('snare', beat - 12, 0.22)
}

export function instrument(voice: Voice, rate: number) {
  const length = { kick: 0.32, snare: 0.21, hat: 0.082, bass: 0.23, chord: 0.31, lead: 0.33 }[voice]
  const data = new Float32Array(Math.ceil(rate * length))
  let state = 93,
    last = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate,
      phase = tau * t * 55
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const noise = state / 2147483648 - 1
    let v = 0
    switch (voice) {
      case 'kick':
        v =
          Math.sin(phase + 14 * (1 - Math.exp(-48 * t))) * Math.exp(-13 * t) +
          noise * 0.25 * Math.exp(-350 * t)
        break
      case 'snare':
        v = (noise * 0.76 + Math.sin(phase * 3.5) * 0.52 * Math.exp(-24 * t)) * Math.exp(-19 * t)
        break
      case 'hat':
        v = (noise - last) * 0.63 * Math.exp(-48 * t)
        break
      case 'bass':
        v =
          Math.tanh(
            1.55 * Math.sin(phase) +
              0.75 * Math.sin(phase * 2) +
              0.45 * Math.sin(phase * 3 + Math.sin(phase) * 2),
          ) * Math.exp(-8 * t)
        break
      case 'lead': {
        const tone = Math.sin(phase * 4 + 1.2 * Math.sin(phase * 8) * Math.exp(-20 * t))
        v =
          Math.tanh(tone + 0.32 * Math.sin(phase * 4.025) + 0.51 * Math.sin(phase * 2)) *
          Math.exp(-9 * t)
        break
      }
      case 'chord':
        v =
          (Math.sin(phase * 4) + Math.sin(phase * 6) + Math.sin(phase * 8.02)) * 0.38 * Math.exp(-12 * t)
        break
    }
    last = noise
    data[i] = v * Math.min(1, t * 1000, (length - t) * 160)
  }
  return data
}

export function score(ctx: AudioContext, destination: AudioNode) {
  const bus = ctx.createGain()
  bus.gain.value = 0
  bus.connect(destination)
  const samples = new Map<Voice, AudioBuffer>()
  const active = new Set<AudioBufferSourceNode>()
  let next = 0,
    step = 0,
    level = 0
  function stop() {
    for (const source of active) source.stop()
    active.clear()
    next = 0
  }
  function play(voice: Voice, note: number, level: number, delay = 0) {
    let sample = samples.get(voice)
    if (!sample) {
      const data = instrument(voice, ctx.sampleRate)
      sample = ctx.createBuffer(1, data.length, ctx.sampleRate)
      sample.getChannelData(0).set(data)
      samples.set(voice, sample)
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = sample
    source.playbackRate.value = 2 ** (note / 12)
    gain.gain.value = level
    source.connect(gain).connect(bus)
    active.add(source)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      active.delete(source)
    }
    source.start(next + delay)
  }
  return {
    volume(value: number) {
      level = (value / 100) * 0.58
      bus.gain.setTargetAtTime(level, ctx.currentTime, 0.035)
      if (!level) stop()
    },
    update(threat: number, duck: boolean) {
      if (!level) return
      const now = ctx.currentTime
      bus.gain.setTargetAtTime(level * (duck ? 0.44 : 1), now, duck ? 0.014 : 0.18)
      if (next < now) next = now + 0.015
      while (next < now + 0.15) {
        pattern(step, threat, play)
        step = (step + 1) % 256
        next += subdivision
      }
    },
    stop,
  }
}
