import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run } from '../src/game.ts'
import { vehicle } from '../src/physics.ts'
import { coverage, bayRules, SpentSites } from '../src/services.ts'
import { makeLot } from '../src/world.ts'

const idle = { throttle: 0, turn: 0, brake: false, boost: false, fire: false, aim: { x: 3, z: -40 } }
function move(r, point, hp = 100) {
  r.map.stream(point.x, point.z)
  r.player = vehicle(point.x, point.z, hp, r.equipment.spec.mass, r.seed)
  r.player.spec = r.equipment.spec
}
test('33% footprint threshold and diagonal corners use true clipped area', () => {
  const pad = { x: 24, z: 42 }
  const car = { ...pad, yaw: 0 }
  const edge = pad.z + bayRules.depth / 2
  for (const f of [0.32, 0.33, 0.34]) {
    car.z = edge + 4.4 * (0.5 - f)
    assert.ok(Math.abs(coverage(car, pad) - f) < 1e-8)
  }
  car.yaw = Math.PI / 2
  car.z = edge + 2.2 * 0.17
  assert.ok(Math.abs(coverage(car, pad) - 0.33) < 1e-8)
  car.yaw = Math.PI / 4
  car.z = edge
  assert.ok(Math.abs(coverage(car, pad) - 0.5) < 1e-8)
  car.x = pad.x + 5
  assert.ok(coverage(car, pad) < 0.33)
})
test('turbo drive-through pauses at first qualifying step, skip consumes pad across streaming', () => {
  const r = new Run(56),
    pad = r.map.lots.get('0,0').garage
  move(r, { x: pad.x, z: pad.z + 7 })
  r.player.vz = -22
  for (let i = 0; i < 30 && !r.bayOpen; i++) {
    assert.ok(coverage(r.player, pad) < 0.33)
    r.tick({ ...idle, throttle: 1, boost: true })
  }
  assert.ok(r.bayOpen && r.turbo > 0)
  assert.ok(coverage(r.player, pad) >= 0.33)
  const time = r.elapsed
  for (let i = 0; i < 120; i++) r.tick(idle)
  assert.equal(r.elapsed, time)
  r.leave()
  assert.equal(r.scrap, 0)
  assert.ok(r.shield > 0)
  assert.equal(r.map.lots.get('0,0').garage, null)
  move(r, { x: -980, z: 1200 })
  move(r, pad)
  r.tick(idle)
  assert.ok(!r.bayOpen)
  assert.notDeepEqual(r.garage, pad)
  assert.deepEqual(new Run(56).map.lots.get('0,0').garage, pad)
})
test('no airborne trigger, failed purchase stays open, a different site works immediately', () => {
  const r = new Run(87)
  move(r, r.garage)
  r.player.airborne = true
  r.player.y += 4
  r.tick(idle)
  assert.ok(!r.bayOpen)
  move(r, r.garage)
  r.tick(idle)
  assert.ok(r.bayOpen)
  assert.equal(r.buy('rapid'), false)
  assert.ok(r.bayOpen)
  r.scrap = 100
  const first = r.garage
  assert.ok(r.buy('rapid'))
  assert.notDeepEqual(r.garage, first)
  move(r, r.garage)
  r.tick(idle)
  assert.ok(r.bayOpen && r.buy('engine'))
  assert.equal(r.scrap, 72)
})
test('using every local garage points outside loaded tiles without generating extra lots', () => {
  const r = new Run(36)
  for (const l of r.map.lots.values()) if (l.garage) r.map.consume(l.garage, 'garage')
  const next = r.garage
  assert.ok(next)
  assert.equal(r.map.lots.size, 9)
  move(r, next)
  r.tick(idle)
  assert.ok(r.bayOpen)
})
test('road repair uses no scrap, waits at full HP and respects maximum and one use per run', () => {
  for (const hp of [45, 95, 122]) {
    const r = new Run(11)
    if (hp > 100) {
      move(r, r.garage)
      r.scrap = 22
      r.tick(idle)
      assert.ok(r.buy('armor'))
    }
    const point = { x: 3, z: -60 }
    move(r, point, r.equipment.maxHP)
    r.tick(idle)
    assert.deepEqual(r.map.lots.get('0,-2').kit, point)
    r.player.hp = hp
    r.tick(idle)
    assert.equal(r.player.hp, Math.min(hp + 25, r.equipment.maxHP))
    assert.equal(r.scrap, 0)
    assert.ok(!r.bayOpen)
    move(r, { x: 500, z: 300 })
    move(r, point, 10)
    r.tick(idle)
    assert.equal(r.player.hp, 10)
    assert.equal(r.map.lots.get('0,-2').kit, null)
  }
})
test('service masks distinguish negative coordinates and site types, kits stay off jump crests', () => {
  const sites = new SpentSites()
  for (let i = -5; i <= 5; i++)
    for (let j = -5; j <= 5; j++) {
      const l = makeLot(i, j, 69)
      assert.equal(sites.used(i, j), false)
      assert.equal(sites.used(i, j, true), false)
      sites.mark(i, j)
      assert.equal(sites.used(i, j), true)
      assert.equal(sites.used(i, j, true), false)
      sites.mark(i, j, true)
      assert.equal(sites.used(i, j, true), true)
      if (l.kit) {
        const z = l.kit.z - l.z
        assert.ok(z === 3 || z <= 12 || z >= 36)
      }
    }
})

import { GameAudio } from '../src/audio.ts'

test('sound starts on request, reuses engine, caps bursts and respects mute, pause and disposal', () => {
  const calls = [],
    started = []
  const param = () => ({
    setTargetAtTime(v) {
      this.value = v
    },
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
  })
  const node = () => ({
    connect(n) {
      return n
    },
    disconnect() {},
    start() {
      started.push(this)
    },
    stop() {},
    frequency: param(),
  })
  class Context {
    currentTime = 0
    sampleRate = 44100
    state = 'running'
    createDynamicsCompressor() {
      return {
        ...node(),
        threshold: param(),
        knee: param(),
        ratio: param(),
        attack: param(),
        release: param(),
      }
    }
    createGain() {
      const n = { ...node(), gain: param() }
      calls.push(n.gain)
      return n
    }
    createOscillator() {
      return node()
    }
    createBufferSource() {
      return { ...node(), buffer: null, playbackRate: param() }
    }
    createBuffer(_, length) {
      return { getChannelData: () => new Float32Array(length) }
    }
    createBiquadFilter() {
      return node()
    }
    async close() {
      this.state = 'closed'
    }
  }
  const original = globalThis.AudioContext
  try {
    globalThis.AudioContext = Context
    const audio = new GameAudio()
    assert.equal(started.length, 0)
    const settings = { volume: 45, music: 0, reduced: false, muted: false, quality: 'high', best: 0 }
    audio.unlock(settings)
    audio.unlock(settings)
    assert.equal(started.length, 2)
    const r = new Run(8)
    r.player.vz = -18
    r.player.drifting = true
    r.shoot()
    audio.update(r)
    assert.ok(calls[1].value > 0 && calls[2].value > 0)
    assert.equal(started.length, 4)
    audio.update(r)
    assert.equal(started.length, 4)
    for (let i = 0; i < 30; i++) r.effect('wreck', r.player)
    audio.update(r)
    assert.equal(started.length, 20)
    audio.volume({ ...settings, muted: true })
    assert.equal(calls[0].value, 0)
    audio.quiet()
    assert.equal(calls[1].value + calls[2].value, 0)
    for (const src of started) src.onended?.()
    audio.quiet(true)
    assert.equal(started.length, 22)
    audio.volume({ ...settings, music: 35 })
    const next = new Run(82)
    audio.update(next)
    assert.ok(started.length > 22 && calls[3].value > 0)
    const beforeCrash = started.length
    const normal = calls[3].value
    next.effect('crash', next.player)
    audio.update(next)
    assert.ok(calls[3].value < normal)
    assert.equal(started.length, beforeCrash + 4)
    next.effect('destroy', next.player)
    audio.update(next)
    assert.equal(started.length, beforeCrash + 9)
    audio.update(next)
    assert.equal(started.length, beforeCrash + 9)
    audio.volume({ ...settings, music: 35, muted: true })
    assert.equal(calls[3].value, 0)
    audio.dispose()
    globalThis.AudioContext = undefined
    audio.unlock(settings)
    audio.update(r)
    assert.equal(started.length, beforeCrash + 9)
  } finally {
    globalThis.AudioContext = original
  }
})
