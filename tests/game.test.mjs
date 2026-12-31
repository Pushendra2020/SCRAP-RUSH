import { patrol } from '../src/encounters.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { District, ground, makeLot, size } from '../src/world.ts'
import { handle, vehicle, speed, advance } from '../src/physics.ts'
import { Run, combat } from '../src/game.ts'
import { Controls, readSettings, saveSettings } from '../src/state.ts'

const idle = { throttle: 0, turn: 0, boost: false, brake: false, fire: false, aim: { x: 3, z: -100 } }
const drive = { ...idle, throttle: 1 }
function ticks(run, n, cmd = idle) {
  for (let i = 0; i < n; i++) run.tick(cmd)
}

test('seeded connected lots, slopes and ramp edges across negative and positive coordinates', () => {
  const map = new District(111)
  assert.deepEqual(makeLot(0, 0, 111), makeLot(0, 0, 111))
  assert.notDeepEqual(makeLot(0, 0, 111), makeLot(0, 0, 431))
  for (let i = -40; i < 40; i++) {
    const z = i * size
    map.stream(0, z)
    assert.equal(map.lots.size, 9)
    assert.ok(map.blocks.length <= 36)
    assert.ok(map.clear({ x: 0, z }, { x: size, z }, 5))
    assert.ok(map.clear({ x: 0, z }, { x: 0, z: z + size }, 5))
    for (let x = -48; x <= 48; x += 3) {
      assert.ok(Math.abs(ground(x, z - 0.0001) - ground(x, z + 0.0001)) < 0.001)
      assert.ok(Math.abs(ground(z - 0.0001, x) - ground(z + 0.0001, x)) < 0.001)
    }
  }
  map.stream(0, 0)
  assert.deepEqual(map.lots.get('0,0'), makeLot(0, 0, 111))
  assert.ok(map.grass({ x: -13, z: -10 }))
  assert.ok(!map.grass({ x: 3, z: -10 }))
})

test('brake into reverse, drift and recover lateral grip', () => {
  const run = new Run(1)
  ticks(run, 55, drive)
  assert.ok(speed(run.player) > 10)
  ticks(run, 22, { ...drive, brake: true, turn: 1 })
  assert.ok(run.player.drifting && run.style > 0)
  ticks(run, 40, idle)
  assert.equal(run.player.drifting, false)
  const other = new Run(2)
  ticks(other, 45, drive)
  ticks(other, 70, { ...idle, throttle: -1 })
  assert.ok(other.player.vz > 0 && other.player.vz <= 9)
})

test('mass and grass slow acceleration, turbo recharges', () => {
  function accelerate(mass, grass) {
    const v = vehicle(0, 0, 100, mass)
    for (let i = 0; i < 40; i++) handle(v, drive, grass, false)
    return speed(v)
  }
  assert.ok(accelerate(100, false) > accelerate(155, false))
  assert.ok(accelerate(100, false) > accelerate(100, true))
  const run = new Run(45)
  ticks(run, 80, { ...drive, boost: true })
  assert.ok(speed(run.player) > 25)
  ticks(run, 540)
  assert.equal(run.recharge, 0)
})

test('first lane launches, lands once and streams without an arena wall', () => {
  const run = new Run(2)
  ticks(run, 120, drive)
  assert.ok(run.player.airborne)
  ticks(run, 55, drive)
  assert.ok(!run.player.airborne)
  assert.equal(run.style, 25)
  ticks(run, 1800, drive)
  assert.ok(run.meters > 550 && run.player.hp < 100)
  assert.equal(run.map.lots.size, 9)
})

test('solid walls rebound with a crash sound and zero HP loss', () => {
  const run = new Run(11)
  run.player = vehicle(15, 0, 100)
  run.player.yaw = Math.PI
  run.player.vz = 22
  ticks(run, 30)
  assert.equal(run.player.hp, 100)
  assert.ok(run.effects.some((f) => f.kind === 'crash'))
  const hp = run.player.hp
  ticks(run, 150, drive)
  assert.equal(run.player.hp, hp)
  const car = vehicle(15, 6.9, 100)
  car.vz = 32
  for (let i = 0; i < 100; i++) advance(car, run.map.blocks)
  assert.ok(car.z < 9)
})

test('buildings block blaster fire, cooldown limits repeated shots', () => {
  const run = new Run(3)
  run.player = vehicle(15, 3, 100)
  run.enemies = [patrol(15, 25, 'scout', run.threat, run.seed)]
  run.aim = Math.PI
  run.shoot()
  assert.equal(run.enemies[0].hp, 36)
  assert.ok(run.trace.end.z <= 10.1)
  const other = new Run(4)
  ticks(other, 10, { ...idle, fire: true })
  assert.ok(other.cooldown > 0.08)
  assert.equal(other.trace, null)
})

test('stationary player eventually wrecks, no free ram kills', () => {
  const run = new Run(5)
  ticks(run, 2800)
  assert.ok(run.over)
  assert.equal(run.scrap, 0)
  assert.equal(run.kills, 0)
})

for (const [seed, cutoff] of [
  [5, 60],
  [42, 300],
]) {
  test('complete simulated run ' + seed + ': drive, fire, collect once, die, reset', () => {
    const run = new Run(seed)
    for (let i = 0; i < 5400 && !run.over; i++) {
      const e = run.enemies[0],
        p = run.player
      const fire = !!e && run.kills === 0 && Math.hypot(p.x - e.x, p.z - e.z) < 9
      run.tick({
        ...idle,
        throttle: +(i < cutoff),
        brake: i >= cutoff && i < cutoff + 120,
        fire,
        aim: e || idle.aim,
      })
      assert.ok(run.effects.length <= 48 && run.loot.length <= combat.lootCap)
    }
    assert.ok(run.over)
    assert.equal(run.kills, 1)
    assert.equal(run.scrap, combat.loot)
    const score = run.score
    ticks(run, 100, drive)
    assert.equal(run.score, score)
    const next = new Run(seed + 1)
    assert.equal(next.player.hp, 100)
    assert.equal(next.score + next.scrap + next.effects.length + next.loot.length, 0)
    assert.equal(next.enemies.length, 0)
    console.log({ seed, seconds: run.elapsed.toFixed(2), score, scrap: run.scrap })
  })
}

test('controls clear, settings tolerate inaccessible or damaged storage', () => {
  const c = new Controls()
  c.firing = true
  c.keys.add('KeyW')
  c.keys.add('Space')
  c.clear()
  assert.deepEqual(c.drive, { throttle: 0, turn: 0, brake: false, boost: false })
  assert.equal(c.firing, false)
  for (const data of ['{', 'null', '{"best":-2}', '{"best":"oops"}']) {
    globalThis.localStorage = { getItem: () => data }
    assert.deepEqual(readSettings(), {
      best: 0,
      reduced: false,
      quality: 'high',
      volume: 45,
      music: 35,
      assist: true,
      muted: false,
    })
  }
  globalThis.localStorage = {
    getItem() {
      throw Error()
    },
    setItem() {
      throw Error()
    },
  }
  assert.doesNotThrow(() => saveSettings(readSettings()))
  delete globalThis.localStorage
})

test('patrol reaches stopped players near facades in 100 seeded routes', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const run = new Run(seed)
    for (let i = 0; i < 7500 && !run.over; i++) {
      run.tick(
        i < seed * 12 ? { ...drive, turn: Math.sign(Math.sin(seed * 13)) * +(i % 155 < 30) } : idle,
      )
      if (run.bayOpen) run.leave() // Resume pursuit if a collision pushes us inside a pad.
      const p = run.player
      assert.ok(
        !run.map.blocks.some((b) => Math.abs(b.x - p.x) < b.w / 2 && Math.abs(b.z - p.z) < b.d / 2),
        'inside wall on ' + seed,
      )
    }
    assert.ok(run.over, 'patrol stuck on ' + seed)
  }
})

test('district layers share all four road seams and service bays are reachable', () => {
  const zones = new Set(),
    layouts = new Set(),
    roads = new Set()
  for (let i = -10; i < 10; i++)
    for (let j = -10; j < 10; j++) {
      const lot = makeLot(i, j, 67)
      const east = makeLot(i + 1, j, 67),
        south = makeLot(i, j + 1, 67)
      assert.equal(east.roads[3], lot.roads[1])
      assert.equal(south.roads[0], lot.roads[2])
      zones.add(lot.zone)
      layouts.add(lot.layout)
      for (const road of lot.roads) roads.add(road)
      if (lot.garage) {
        const p = lot.garage
        for (const b of lot.blocks)
          assert.ok(Math.abs(b.x - p.x) > b.w / 2 + 2 || p.z - b.z > b.d / 2 + 2)
      }
      const map = new District(67)
      map.stream(lot.x, lot.z)
      assert.ok([...map.lots.values()].some((l) => l.garage))
    }
  assert.equal(zones.size, 3)
  assert.equal(roads.size, 3)
  assert.equal(layouts.size, 9)
  assert.notEqual(ground(61, 71, 32), ground(88, 71, 32))
  assert.notEqual(ground(61, 71, 32), ground(61, 71, 34))
})
