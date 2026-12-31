import { test } from 'node:test'
import assert from 'node:assert/strict'
import { District, makeLot, ground, size } from '../src/world.ts'
import { route } from '../src/navigation.ts'
import { Run } from '../src/game.ts'
import { vehicle } from '../src/physics.ts'
import { patrol } from '../src/encounters.ts'
import { waterfront } from '../src/water.ts'

const drive = { throttle: 1, turn: 0, brake: false, boost: false, aim: { x: 3, z: -100 }, fire: false }

test('waterfront is repeatable, bridges align across lots and grades stay gentle', () => {
  for (let seed = 1; seed <= 50; seed++) {
    assert.equal(makeLot(-1, -1, seed).water, 'pond')
    assert.equal(makeLot(1, -1, seed).water, 'lake')
    for (const j of [-8, -2, 4]) {
      const i = seed - 25
      const a = makeLot(i, j, seed),
        b = makeLot(i + 1, j, seed)
      assert.equal(a.water, 'river')
      assert.equal(b.water, 'river')
      assert.equal(a.roads[1], 'avenue')
      assert.equal(a.roads[1], b.roads[3])
      assert.equal(a.ramp, false)
      assert.equal(ground(b.x, b.z + 24, seed), 2.6)
      for (let z = b.z; z < b.z + size; z++) {
        const h = ground(b.x + 3, z, seed)
        assert.ok(Math.abs(h - ground(b.x - 3, z, seed)) < 0.2)
        assert.ok(Math.abs(h - ground(b.x + 3, z + 1, seed)) < 0.25)
      }
    }
  }
})

test('player can drive across the first bridge in either direction without HP loss', () => {
  for (const dir of [1, -1]) {
    const r = new Run(13)
    r.nextEnemy = Infinity
    r.player = vehicle(3, -72 - dir * 21, 100, 100, r.seed)
    r.player.yaw = dir > 0 ? Math.PI : 0
    let peak = -Infinity
    for (let i = 0; i < 260 && dir * (r.player.z + 72) < 22; i++) {
      r.tick(drive)
      peak = Math.max(peak, r.player.y)
      assert.equal(r.player.hp, 100)
      assert.equal(r.bayOpen, false)
    }
    assert.ok(peak >= 2.6 && dir * (r.player.z + 72) >= 22)
  }
})

test('river banks stop cars without damage, permit fire and route vehicles over a bridge', () => {
  const r = new Run(15)
  const a = { x: 24, z: -84 },
    b = { x: 24, z: -60 }
  r.map.stream(a.x, a.z)
  assert.equal(r.map.clear(a, b), false)
  assert.equal(r.map.visible(a, b), true)
  const turns = route(r.map, a, b)
  assert.equal(turns.at(-1), b)
  let here = a
  for (const next of turns) {
    assert.ok(r.map.clear(here, next, 0.95))
    here = next
  }
  r.player = vehicle(a.x, a.z, 100, 100, r.seed)
  const e = patrol(b.x, b.z, 'scout', r.threat, r.seed)
  r.enemies.push(e)
  r.aim = Math.PI
  r.shoot()
  assert.equal(e.hp, e.maxHP - r.equipment.weapon.damage)
  r.enemies.length = 0
  r.nextEnemy = Infinity
  r.player.yaw = Math.PI
  r.player.vz = 28
  for (let i = 0; i < 120; i++) {
    r.tick(drive)
    assert.ok(r.player.z < -79)
    assert.equal(r.player.hp, 100)
  }
})

test('garden paths, grass and planted water features use the same lots as collision', () => {
  const map = new District(88)
  assert.equal(map.grass({ x: -24, z: -24 }), false)
  assert.equal(map.grass({ x: -17, z: -19 }), true)
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [0, -2],
  ]) {
    const lot = makeLot(i, j, 88)
    const basin = lot.blocks.find((b) => b.water)
    assert.ok(basin && lot.park)
    const parts = []
    waterfront(
      lot,
      {
        add(...args) {
          parts.push(args)
        },
      },
      {},
    )
    const [color, x, , z, width, , depth] = parts[0]
    assert.equal(color, 0x24788a)
    assert.equal(x, basin.x)
    assert.equal(z, basin.z)
    assert.equal(width, lot.water === 'river' ? size : basin.w)
    assert.equal(depth, basin.d)
    for (const part of parts) assert.ok(part.slice(0, 7).every(Number.isFinite))
  }
})
