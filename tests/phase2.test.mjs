import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/game.ts'
import { threat, patrol, maxPatrols, stages, types } from '../src/encounters.ts'
import { catalog } from '../src/equipment.ts'
import { vehicle, speed } from '../src/physics.ts'
import { shop } from '../src/hud.ts'

const idle = { throttle: 0, turn: 0, boost: false, brake: false, fire: false, aim: { x: 3, z: -99 } }
function ticks(run, count, cmd = idle) {
  for (let i = 0; i < count; i++) run.tick(cmd)
}
function park(run) {
  const bay = run.garage
  run.player = vehicle(bay.x, bay.z, run.player.hp, run.equipment.spec.mass, run.seed)
  run.player.spec = run.equipment.spec
  run.map.stream(bay.x, bay.z)
  assert.ok(run.inBay)
}
function earnedBuild(id) {
  const run = new Run(16)
  // Four controlled encounters. All damage, loot, scoring and purchases run through gameplay.
  for (let n = 0; n < 4; n++) {
    const p = run.player
    const e = patrol(p.x, p.z - 4.4, 'scout', run.threat, run.seed)
    e.retreat = 2
    run.enemies.push(e)
    ticks(run, 49, { ...idle, fire: true, aim: e })
    ticks(run, 18)
    assert.equal(run.kills, n + 1)
    assert.equal(run.scrap, (n + 1) * 8)
  }
  park(run)
  assert.equal(run.enter(), true)
  const score = run.score
  assert.ok(run.buy(id))
  assert.equal(run.score, score)
  assert.equal(run.scrap, 32 - catalog[id].cost)
  assert.equal(run.earned, 32)
  return run
}
test('four eliminations pay for rapid or heavy gear with different acceleration and impact', () => {
  const light = earnedBuild('rapid'),
    heavy = earnedBuild('heavy')
  assert.ok(light.player.spec.mass < heavy.player.spec.mass)
  assert.ok(light.player.spec.steering > heavy.player.spec.steering)
  for (const run of [light, heavy]) {
    const p = run.player
    const e = patrol(p.x + 7, p.z, 'scout', run.threat, run.seed)
    run.enemies.push(e)
    run.aim = Math.PI / 2
    run.shoot()
    assert.equal(e.hp, Math.max(0, 36 - run.equipment.weapon.damage))
    run.enemies = []
    p.vx = 0
    ticks(run, 30, { ...idle, throttle: 1 })
  }
  assert.ok(speed(light.player) > speed(heavy.player))
})
test('bay allows a moving approach, freezes simulation, rejects insufficient scrap and duplicate clicks', () => {
  const r = new Run(11)
  assert.equal(r.enter(), false)
  park(r)
  r.player.vz = 22
  r.elapsed = 24.99
  r.heat = 61
  r.cooldown = 0.3
  assert.ok(r.enter())
  ticks(r, 600, { ...idle, fire: true })
  assert.equal(r.elapsed, 24.99)
  assert.equal(r.heat, 61)
  assert.equal(r.cooldown, 0.3)
  assert.equal(r.threat.level, 1)
  assert.match(shop(r), /Heavy Cannon/)
  assert.equal(r.buy('rapid'), false)
  assert.equal(r.buy('unknown'), false)
  assert.equal(r.scrap, 0)
  r.scrap = 100
  assert.ok(r.buy('pulse'))
  assert.equal(r.buy('pulse'), false)
  assert.equal(r.scrap, 100 - catalog.pulse.cost)
  assert.equal(r.enter(), false)
  ticks(r, 1)
  assert.equal(r.threat.level, 2)
})
test('workshop retains health percentage, repairs are capped and venting does not heal', () => {
  for (const id of ['engine', 'armor', 'tires', 'radiator', 'repair', 'vent']) {
    const r = new Run(11)
    park(r)
    const prev = r.equipment
    r.scrap = 80
    r.player.hp = 80
    r.heat = 100
    r.locked = true
    assert.ok(r.enter())
    assert.ok(r.buy(id))
    assert.equal(r.scrap, 80 - catalog[id].cost)
    if (id === 'armor') assert.equal(r.player.hp, 100)
    else if (id === 'repair') assert.equal(r.player.hp, 100)
    else assert.equal(r.player.hp, 80)
    if (id === 'vent') {
      assert.equal(r.heat, 0)
      assert.ok(!r.locked)
    } else assert.equal(r.heat, 100)
    if (id === 'engine') assert.ok(r.player.spec.speed > prev.spec.speed)
    if (id === 'tires') assert.ok(r.player.spec.offroad > prev.spec.offroad)
    if (id === 'radiator') assert.ok(r.equipment.cooling > prev.cooling)
    assert.equal(r.available(id), false)
  }
})
test('blaster locks at 100 and refuses fire until 45 or below', () => {
  const r = new Run(3)
  ticks(r, 286, { ...idle, fire: true })
  assert.ok(r.locked)
  assert.equal(r.heat, 100)
  ticks(r, 70, { ...idle, fire: true })
  assert.ok(r.locked && r.heat > 45 && !r.trace)
  ticks(r, 60)
  assert.ok(!r.locked && r.heat <= 45)
  r.shoot()
  assert.ok(r.trace)
})
test('a pulse shot slows only the nearest target on the firing line', () => {
  const r = new Run(1)
  park(r)
  r.scrap = 32
  r.enter()
  r.buy('pulse')
  const p = r.player
  const targets = [9, 6].map((d) => patrol(p.x + d, p.z, 'scout', r.threat, r.seed))
  r.enemies = targets
  r.aim = Math.PI / 2
  r.shoot()
  assert.equal(targets[0].hp, 36)
  assert.ok(targets[1].slow > 0)
  assert.equal(targets[1].hp, 16)
})
test('gunner locks and misses a dodge, rammer commits then recovers', () => {
  for (const kind of ['rammer', 'gunner']) {
    const r = new Run(11)
    const e = patrol(3, -12, kind, r.threat, r.seed)
    e.reload = 0
    r.enemies = [e]
    r.tick(idle)
    assert.ok(e.windup > 0.5)
    r.player.x = -3
    ticks(r, 51)
    assert.equal(r.player.hp, 100)
    if (kind === 'gunner') assert.ok(e.shot > 0 && e.reload > 0)
    else {
      assert.ok(e.charge > 0)
      ticks(r, 30)
      assert.ok(e.retreat > 0)
    }
  }
  const r = new Run(11),
    e = patrol(3, -12, 'gunner', r.threat, 11)
  e.reload = 0
  r.enemies = [e]
  ticks(r, 52)
  assert.ok(r.player.hp < 100)
})
test('threat thresholds scale spawn rate, roster, health and damage, then stop at four', () => {
  for (const [i, stage] of stages.entries()) {
    const r = new Run(3)
    r.elapsed = stage.at
    for (let k = 0; k < 12; k++) r.spawn()
    assert.equal(r.threat.level, i + 1)
    assert.equal(r.enemies.length, stage.cap)
    if (i >= 1) assert.ok(r.enemies.some((e) => e.kind === 'gunner'))
    if (stage.cap >= 3) assert.ok(r.enemies.some((e) => e.kind === 'rammer'))
    if (i > 0) {
      assert.ok(stage.interval < stages[i - 1].interval)
      assert.ok(r.enemies[0].hp > types.scout.hp)
      assert.ok(r.threat.force > 1)
    }
    for (const e of r.enemies) {
      assert.ok(r.map.clear(e, e, 2))
      assert.ok(Math.hypot(e.x - r.player.x, e.z - r.player.z) > 40)
    }
  }
  assert.deepEqual(threat(1800), threat(220))
  const r = new Run(5)
  r.player.hp = 100000
  let peak = 0
  for (let i = 0; i < 36000; i++) {
    // Pursuers can push an idle vehicle into an automatic garage.
    if (r.bayOpen) r.leave()
    r.tick(idle)
    peak = Math.max(peak, r.enemies.length)
    assert.ok(r.enemies.length <= r.threat.cap && r.effects.length <= 48 && r.map.lots.size === 9)
  }
  assert.equal(peak, maxPatrols)
})
