import { score } from './score.ts'
import { speed } from './physics.ts'
import type { Run } from './game.ts'
import type { readSettings } from './state.ts'

type Preferences = ReturnType<typeof readSettings>

// Compress transients together while keeping effects and music levels independent.
function mixer(ctx: AudioContext) {
  const main = ctx.createGain()
  main.gain.value = 0
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.knee.value = 8
  limiter.ratio.value = 6
  limiter.attack.value = 0.003
  limiter.release.value = 0.12
  limiter.connect(ctx.destination)
  main.connect(limiter)
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const motor = ctx.createOscillator(),
    filter = ctx.createBiquadFilter(),
    drive = ctx.createGain()
  motor.type = 'sawtooth'
  filter.type = 'lowpass'
  filter.frequency.value = 180
  drive.gain.value = 0
  motor.connect(filter).connect(drive).connect(main)
  motor.start()
  const tire = ctx.createBufferSource(),
    band = ctx.createBiquadFilter(),
    skid = ctx.createGain()
  tire.buffer = noise
  tire.loop = true
  band.type = 'bandpass'
  band.frequency.value = 1490
  skid.gain.value = 0
  tire.connect(band).connect(skid).connect(main)
  tire.start()
  const music = score(ctx, limiter)
  let voices = 0
  function burst(from: number, to: number, seconds: number, level: number, rough = false, delay = 0) {
    if (voices >= 18) return
    const t = ctx.currentTime + delay
    const gain = ctx.createGain()
    gain.connect(main)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(level, t + 0.0025)
    // Keep the body of longer impacts audible after the initial transient.
    if (seconds >= 0.24) gain.gain.exponentialRampToValueAtTime(level * 0.12, t + seconds * 0.48)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    const src = rough ? ctx.createBufferSource() : ctx.createOscillator()
    let hz: AudioParam
    if ('buffer' in src) {
      const f = ctx.createBiquadFilter()
      src.buffer = noise
      f.type = 'lowpass'
      hz = f.frequency
      src.connect(f).connect(gain)
    } else {
      src.type = 'triangle'
      hz = src.frequency
      src.connect(gain)
    }
    hz.setValueAtTime(from, t)
    hz.exponentialRampToValueAtTime(to, t + seconds * (seconds >= 0.24 ? 0.58 : 1))
    voices++
    src.onended = () => {
      voices--
      src.disconnect()
      gain.disconnect()
    }
    if ('buffer' in src) src.start(t, Math.random() * 0.15)
    else src.start(t)
    src.stop(t + seconds)
  }
  const heard = new WeakSet<object>()
  function fresh(obj: object | null) {
    if (!obj || heard.has(obj)) return false
    heard.add(obj)
    return true
  }
  const target = (param: AudioParam, value: number) =>
    param.setTargetAtTime(value, ctx.currentTime, 0.045)
  return {
    volume(settings: Preferences) {
      music.volume(settings.muted ? 0 : settings.music)
      target(main.gain, settings.muted ? 0 : settings.volume / 100)
    },
    quiet() {
      music.stop()
      target(drive.gain, 0)
      target(skid.gain, 0)
    },
    garage() {
      burst(1900, 240, 0.16, 0.26, true)
      burst(173, 53, 0.18, 0.2)
    },
    update(r: Run) {
      music.update(
        r.threat.level,
        r.effects.some((f) => f.kind === 'destroy' || f.kind === 'crash'),
      )
      const v = speed(r.player)
      target(motor.frequency, 39 + v * 2.55 + (r.turbo > 0 ? 24 : 0))
      target(filter.frequency, 132 + v * 11)
      target(drive.gain, 0.055 + v * 0.002)
      target(skid.gain, r.player.drifting && !r.player.airborne ? 0.28 : r.grass && v > 5 ? 0.06 : 0)
      if (r.trace && fresh(r.trace)) {
        const gun = r.trace.weapon
        const pitch = 0.92 + Math.random() * 0.16
        if (gun === 'rapid') {
          burst(220 * pitch, 68, 0.095, 0.48)
          burst(8200 * pitch, 1150, 0.084, 0.61, true)
          burst(1200, 400, 0.045, 0.13, false, 0.029)
        } else if (gun === 'heavy') {
          burst(168, 33, 0.46, 0.84)
          burst(5200, 130, 0.42, 0.86, true)
        } else {
          burst(gun === 'pulse' ? 930 : 560, gun === 'pulse' ? 111 : 74, 0.19, 0.38)
          burst(4800, 310, 0.13, 0.45, true)
        }
      }
      for (const e of r.enemies) if (e.shot > 0 && fresh(e.lock)) burst(265, 58, 0.19, 0.2)
      for (const f of r.effects) {
        if (!fresh(f) || Math.hypot(r.player.x - f.x, r.player.z - f.z) > 32) continue
        if (f.kind === 'destroy') {
          burst(155, 32, 0.7, 0.95)
          burst(6100, 76, 0.78, 0.97, true)
          burst(210, 48, 0.33, 0.57, false, 0.085)
          burst(8300, 950, 0.29, 0.39, true, 0.18)
          burst(590, 1490, 0.19, 0.17, false, 0.14)
        }
        if (f.kind === 'crash') {
          burst(245, 51, 0.24, 0.82)
          burst(7100, 320, 0.34, 0.81, true)
          burst(970, 225, 0.18, 0.26, false, 0.029)
          burst(3800, 630, 0.21, 0.4, true, 0.083)
        }
        if (f.kind === 'wreck') {
          burst(2700, 68, 0.5, 0.63, true)
          burst(106, 29, 0.38, 0.32)
        }
        if (f.kind === 'hit') {
          burst(3800, 230, 0.15, 0.5, true)
          burst(370, 112, 0.11, 0.31)
        }
        if (f.kind === 'scrap') {
          burst(740, 980, 0.105, 0.21)
          burst(1100, 1480, 0.16, 0.18, false, 0.063)
        }
        if (f.kind === 'repair') burst(280, 1040, 0.31, 0.21)
      }
    },
  }
}

export class GameAudio {
  private ctx?: AudioContext
  private mix?: ReturnType<typeof mixer>
  // Called only from a start/restart/resume input. Silent fallback on unsupported devices.
  unlock(settings: Preferences) {
    try {
      if (!this.ctx) {
        if (typeof AudioContext === 'undefined') return
        this.ctx = new AudioContext()
        this.mix = mixer(this.ctx)
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
      this.volume(settings)
    } catch {
      this.dispose()
    }
  }
  volume(settings: Preferences) {
    this.mix?.volume(settings)
  }
  update(run: Run) {
    this.mix?.update(run)
  }
  quiet(garage = false) {
    this.mix?.quiet()
    if (garage) this.mix?.garage()
  }
  dispose() {
    if (this.ctx) void this.ctx.close().catch(() => {})
    this.mix = undefined
    this.ctx = undefined
  }
}
