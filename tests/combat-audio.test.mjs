import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/game.ts'
import { patrol, stages } from '../src/encounters.ts'
import { weapons } from '../src/equipment.ts'
import { instrument, pattern, score, subdivision } from '../src/score.ts'

const shot = { throttle: 0, turn: 0, brake: false, boost: false, aim: { x: 3, z: -20 }, fire: true }
function encounter(x, z) {
  const r = new Run(31)
  const e = patrol(x, z, 'scout', r.threat, r.seed)
  r.enemies.push(e)
  return { r, e }
}
test('assist corrects small misses, preserves manual aim, and never fires on its own', () => {
  for (const assist of [true, false]) {
    const { r, e } = encounter(0.5, -20)
    r.tick({ ...shot, fire: false, assist })
    assert.equal(r.trace, null)
    assert.equal(r.target, assist ? e : undefined)
    r.tick({ ...shot, assist })
    assert.equal(r.trace.hit, assist)
    assert.equal(e.hp, assist ? 24 : 36)
  }
  const { r, e } = encounter(-3, -20)
  r.tick(shot)
  assert.equal(r.target, undefined)
  assert.equal(e.hp, 36)
})
test('assistance respects cover, deliberate cell shots and direct hits', () => {
  for (const prop of [false, true]) {
    const { r, e } = encounter(0.5, -20)
    const cover = { x: 1.75, z: -10, w: 1.1, d: 1.1, hp: 9, kind: 'crate' }
    if (prop) r.map.props.push(cover)
    else r.map.blocks.push(cover)
    r.tick(shot)
    assert.equal(r.target, undefined)
    assert.equal(e.hp, 36)
  }
  const { r, e } = encounter(0.5, -20)
  const cell = r.map.props.find((p) => p.kind === 'cell' && p.x === 7.55 && p.z === 13)
  Object.assign(cell, { x: 3, z: -9 })
  r.tick({ ...shot, aim: cell })
  assert.equal(cell.hp, 0)
  assert.equal(e.hp, 36)
  const other = encounter(3, -20)
  other.r.enemies.push(patrol(0.5, -16, 'scout', other.r.threat, other.r.seed))
  other.r.tick(shot)
  assert.equal(other.r.target, other.e)
  assert.equal(other.e.hp, 24)
})
test('one three-shot scout kill funds automatic fire, with alternating muzzle positions', () => {
  const { r } = encounter(3, -14)
  for (let i = 0; i < 31; i++) r.tick(shot)
  assert.equal(r.kills, 1)
  assert.equal(r.effects.filter((f) => f.kind === 'destroy').length, 1)
  for (let i = 0; i < 28; i++) r.tick({ ...shot, fire: false })
  assert.equal(r.scrap, 8)
  assert.equal(weapons.rapid.cost, r.scrap)
  Object.assign(r.player, r.garage, { vx: 0, vz: 0 })
  assert.ok(r.enter() && r.buy('rapid'))
  assert.equal(r.scrap, 0)
  Object.assign(r.player, { x: 3, z: 0 })
  assert.ok(r.heat > 0, 'changing weapons retains heat')
  const carry = r.heat - r.equipment.cooling / 60
  let last = null
  const muzzles = []
  for (let i = 0; i < 60; i++) {
    r.tick(shot)
    if (r.trace && r.trace !== last) {
      muzzles.push(Math.sign(r.trace.x - r.player.x))
      last = r.trace
    }
  }
  assert.equal(muzzles.length, 12)
  assert.ok(muzzles.every((s, i) => s !== 0 && (!i || s === -muzzles[i - 1])))
  assert.equal(r.heat, carry + 36)
  assert.deepEqual(
    stages.map((s) => s.cap),
    [1, 2, 2, 3, 3, 4],
  )
})
test('vehicle rams still deal damage and create a distinct impact', () => {
  const { r, e } = encounter(3, -3.6)
  e.vz = 18
  r.tick({ ...shot, fire: false })
  assert.ok(r.player.hp < 100)
  assert.ok(r.effects.some((f) => f.kind === 'crash'))
})
test('score instruments are finite and decay, every tier introduces a new rhythm', () => {
  const voices = new Set()
  let count = 0
  for (let level = 1; level <= 6; level++) {
    let notes = 0
    for (let i = 0; i < 256; i++)
      pattern(i, level, (voice) => {
        voices.add(voice)
        notes++
      })
    assert.ok(notes > count)
    count = notes
  }
  assert.equal(voices.size, 6)
  for (const voice of voices) {
    const data = instrument(voice, 44100)
    assert.ok(data.every(Number.isFinite))
    assert.ok(data.some((v) => Math.abs(v) > 0.3))
    assert.equal(Math.abs(data[0]), 0)
    assert.ok(Math.abs(data.at(-1)) < 0.001)
  }
})
test('audio scheduler caches buffers, ducks, pauses, mutes and skips stale beats', () => {
  let buffers = 0,
    started = 0,
    stopped = 0
  const gains = []
  const node = () => ({
    connect(to) {
      return to
    },
    disconnect() {},
  })
  const ctx = {
    sampleRate: 24000,
    currentTime: 0,
    createGain() {
      const gain = {
        setTargetAtTime(v) {
          this.value = v
        },
      }
      gains.push(gain)
      return { ...node(), gain }
    },
    createBuffer(ch, n) {
      buffers++
      return { getChannelData: () => new Float32Array(n) }
    },
    createBufferSource() {
      return {
        ...node(),
        playbackRate: {},
        start(t) {
          assert.ok(t >= ctx.currentTime)
          started++
        },
        stop() {
          stopped++
        },
      }
    },
  }
  const music = score(ctx, node())
  music.volume(35)
  music.update(1, false)
  const level = gains[0].value,
    first = started
  assert.ok(first > 0)
  music.update(1, true)
  assert.ok(gains[0].value < level)
  assert.equal(started, first)
  for (let i = 1; i < 64; i++) {
    ctx.currentTime = i * subdivision
    music.update(6, false)
  }
  assert.equal(buffers, 6)
  music.stop()
  assert.equal(stopped, started)
  const before = started
  ctx.currentTime += 90
  music.update(6, false)
  assert.ok(started > before && started - before < 12)
  music.volume(0)
  ctx.currentTime += 2
  music.update(6, false)
  assert.equal(started, stopped)
  assert.equal(gains[0].value, 0)
})
