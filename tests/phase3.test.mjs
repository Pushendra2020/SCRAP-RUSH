import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run, combat } from '../src/game.ts'
import { patrol } from '../src/encounters.ts'
import { vehicle } from '../src/physics.ts'
const idle = { throttle: 0, turn: 0, brake: false, boost: false, fire: false, aim: { x: 3, z: -100 } }
function ticks(r, n, cmd = idle) {
  for (let i = 0; i < n; i++) r.tick(cmd)
}
test('wreck at the magnet boundary follows a boosting car and pays exactly once', () => {
  const r = new Run(51)
  const e = patrol(3, 22, 'scout', r.threat, r.seed)
  e.hp = 0
  r.enemies.push(e)
  r.tick(idle)
  assert.ok(r.loot[0].duration)
  r.player.vz = -22
  ticks(r, 32, { ...idle, throttle: 1, boost: true })
  assert.ok(r.player.z < -9)
  assert.equal(r.scrap, e.reward)
  ticks(r, 70)
  assert.equal(r.earned, e.reward)
  assert.equal(r.loot.length, 0)
})
test('outside drops wait, latch across cover, freeze in bay and expire if abandoned', () => {
  const r = new Run(16)
  r.drop({ x: 24, z: 15 }, 8)
  ticks(r, 10)
  assert.equal(r.loot[0].duration, 0)
  r.player = vehicle(3, 15, 100, 100, r.seed)
  assert.equal(r.map.clear(r.player, r.loot[0]), false)
  r.tick(idle)
  const progress = r.loot[0].progress
  assert.ok(progress > 0)
  r.bayOpen = true
  ticks(r, 120)
  assert.equal(progress, r.loot[0].progress)
  r.bayOpen = false
  ticks(r, 30)
  assert.equal(r.scrap, 8)
  r.nextEnemy = Infinity
  r.drop({ x: 3, z: 45 }, 4)
  ticks(r, 1500)
  assert.equal(r.loot.length, 0)
  assert.equal(r.scrap, 8)
})
test('pickup cap never loses locked scrap', () => {
  const r = new Run(9)
  for (let i = 0; i < combat.lootCap + 3; i++) r.drop({ x: 3, z: 15 }, 2)
  assert.equal(r.loot.length, combat.lootCap)
  ticks(r, 40)
  assert.equal(r.scrap, (combat.lootCap + 3) * 2)
})

import { makeLot, District, distance, intersection } from '../src/world.ts'
import { route } from '../src/navigation.ts'
import { hazards, cellCue } from '../src/environment.ts'
import { historyLimit } from '../src/props.ts'

function starterProp(r, kind) {
  return r.map.lots.get('0,0').props.find((p) => p.kind === kind)
}

test('slow approach stops at cover, momentum from heavier gear breaks the same gate', () => {
  for (const mass of [100, 135]) {
    const r = new Run(19)
    const g = starterProp(r, 'gate')
    r.player = vehicle(g.x, g.z - 2.46, 100, mass, 19)
    r.player.yaw = Math.PI
    r.player.vz = 8.5
    ticks(r, 12)
    if (mass === 100) {
      assert.equal(g.hp, 27)
      assert.ok(r.player.z <= g.z - 2.35)
    } else {
      assert.equal(g.hp, 0)
      assert.ok(r.player.z > g.z - 1.5)
      assert.ok(r.environment.debris.length)
    }
  }
})
test('gate stops gunner fire and player fire until breached, then allows a shot', () => {
  const r = new Run(31),
    g = starterProp(r, 'gate')
  r.player = vehicle(24, 7, 100, 100, r.seed)
  const e = patrol(24, 21, 'gunner', r.threat, r.seed)
  r.enemies.push(e)
  e.windup = 0.01
  e.lock = { x: 24, z: 7 }
  r.tick(idle)
  assert.equal(r.player.hp, 100)
  assert.equal(g.hp, 18)
  assert.ok(e.lock.z > 14)
  r.aim = Math.PI
  for (let i = 0; i < 2; i++) {
    r.cooldown = 0
    r.shoot()
    assert.equal(e.hp, e.maxHP)
  }
  assert.equal(g.hp, 0)
  r.cooldown = 0
  r.shoot()
  assert.equal(e.hp, e.maxHP - r.equipment.weapon.damage)
})
test('one shot chains both curb cells, shocks a rammer and drops a single scout reward', () => {
  const r = new Run(6),
    cell = starterProp(r, 'cell')
  const scout = patrol(3, 25, 'scout', r.threat, r.seed)
  const rammer = patrol(2, 11, 'rammer', r.threat, r.seed)
  r.enemies.push(scout, rammer)
  r.tick({ ...idle, fire: true, aim: cell })
  assert.equal(r.environment.rings.length, 2)
  assert.equal(r.kills, 1)
  assert.equal(rammer.hp, rammer.maxHP - hazards.damage)
  assert.ok(rammer.slow > 1)
  assert.equal(r.player.hp, 100)
  assert.equal(r.loot.filter((l) => l.value === 8).length, 1)
  r.environment.strike(r, cell, 99, true)
  assert.equal(r.environment.rings.length, 2)
  ticks(r, 55)
  assert.equal(r.environment.debris.length + r.environment.rings.length, 0)
})
test('overlapping shock radii destroy a rammer once with a single reward', () => {
  const r = new Run(6)
  r.enemies.push(patrol(2, 13, 'rammer', r.threat, r.seed))
  r.tick({ ...idle, fire: true, aim: starterProp(r, 'cell') })
  assert.equal(r.kills, 1)
  assert.equal(r.loot.filter((l) => l.value === 14).length, 1)
  ticks(r, 40)
  assert.equal(r.kills, 1)
})
test('aim cue warns when the second cell reaches the car and clears after detonation', () => {
  const r = new Run(6)
  const cell = starterProp(r, 'cell')
  r.aim = Math.atan2(cell.x - 3, -cell.z)
  assert.match(cellCue(r), /chain/)
  // Look past the nearer cell at an angle. Only the chained blast is close enough.
  r.player = vehicle(2, 21, 100, 100, r.seed)
  r.aim = Math.atan2(cell.x - 2, 21 - cell.z)
  assert.equal(r.lineOfFire().prop, cell)
  assert.match(cellCue(r), /risk/)
  r.shoot()
  assert.equal(r.player.hp, 88)
  assert.equal(cellCue(r), '')
})
test('shock respects walls, close danger, armor and bay shield', () => {
  for (const state of ['bare', 'armor', 'shield', 'wall']) {
    const r = new Run(17),
      cell = starterProp(r, 'cell')
    r.player = vehicle(3, 13, 100, 100, r.seed)
    if (state === 'shield') r.shield = 2
    if (state === 'armor') r.build.armor = true
    if (state === 'wall') r.map.blocks.push({ x: 5, z: 13, w: 1, d: 8, height: 5, style: 0 })
    r.environment.strike(r, cell, 9, true)
    assert.equal(r.player.hp, state === 'bare' ? 88 : state === 'armor' ? 90 : 100)
  }
})
test('supply crate awards once, streamed lots retain partial and full damage, restart restores', () => {
  const r = new Run(51),
    g = starterProp(r, 'gate')
  const crate = r.map.lots.get('0,0').props.find((p) => p.kind === 'crate' && p.z < 9)
  r.environment.strike(r, g, 9, true)
  r.tick({ ...idle, aim: crate, fire: true })
  ticks(r, 30)
  assert.equal(crate.hp, 0)
  assert.equal(r.earned, 3)
  r.map.stream(-160, 400)
  r.map.stream(0, 0)
  assert.equal(starterProp(r, 'gate').hp, 18)
  assert.equal(r.map.lots.get('0,0').props[crate.slot].hp, 0)
  assert.equal(new Run(51).map.lots.get('0,0').props[crate.slot].hp, 9)
})
test('deterministic scenery stays out of buildings, jump paths and service lanes', () => {
  const kinds = new Set()
  for (let i = -18; i < 18; i++)
    for (let j = -18; j < 18; j++) {
      const l = makeLot(i, j, 543)
      assert.deepEqual(l.props, makeLot(i, j, 543).props)
      assert.ok(l.props.length && l.props.length <= 6)
      for (const p of l.props) {
        const x = p.x - l.x,
          z = p.z - l.z
        kinds.add(p.kind)
        assert.ok(Math.min(x, 48 - x) - p.w / 2 >= 6 && Math.min(z, 48 - z) - p.d / 2 >= 6)
        if (l.ramp) assert.ok(x >= 10 || z < 14 || z > 36)
        if (l.garage) assert.ok(distance(p, l.garage) >= 8)
        assert.ok(
          ![...l.blocks, ...l.props].some(
            (b) =>
              b !== p && Math.abs(b.x - p.x) < (b.w + p.w) / 2 && Math.abs(b.z - p.z) < (b.d + p.d) / 2,
          ),
        )
      }
    }
  assert.equal(kinds.size, 5)
})
test('every service bay connects to the street graph without requiring destruction', () => {
  const map = new District(165)
  let checked = 0
  for (let i = -6; i <= 6; i++)
    for (let j = -6; j <= 6; j++) {
      const from = { x: i * 48, z: j * 48 }
      map.stream(from.x, from.z)
      for (const { garage } of map.lots.values())
        if (garage) {
          const turns = route(map, from, garage)
          assert.equal(turns.at(-1), garage)
          let last = from
          for (const q of turns) {
            assert.ok(map.clear(last, q, 0.95))
            assert.ok(!map.props.some((p) => intersection(last, q, p, 0.95) < 1))
            last = q
          }
          checked++
        }
    }
  assert.ok(checked >= 300)
})
test('10 minute continuous drive streams through all zones with bounded history, debris and drops', () => {
  const r = new Run(135),
    zones = new Set(),
    seen = new Set()
  r.nextEnemy = Infinity
  for (let i = 0; i < 36000; i++) {
    r.tick({ ...idle, throttle: 1, boost: true })
    const { map } = r
    if (!seen.has(map.center)) {
      seen.add(map.center)
      const here = map.lots.get(map.center)
      zones.add(here.zone)
      for (const p of here.props) r.environment.strike(r, p, 100, false)
      assert.ok(r.garage)
      assert.ok(map.lots.size === 9 && map.blocks.length <= 36 && map.props.length <= 54)
      assert.ok(map.history.size <= historyLimit)
      assert.ok(
        r.environment.debris.length <= hazards.debris && r.environment.rings.length <= hazards.rings,
      )
      assert.ok(r.loot.length <= combat.lootCap && r.effects.length <= 48)
    }
  }
  console.log({ chunks: seen.size, metres: Math.round(r.meters), zones: [...zones] })
  assert.ok(seen.size > 200)
  assert.equal(zones.size, 3)
  assert.equal(r.map.history.size, historyLimit)
  assert.ok(!r.over)
})
