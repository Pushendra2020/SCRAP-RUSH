import type { Run } from './game.ts'
import type { Enemy } from './encounters.ts'
import { resolveWalls, type Vehicle } from './physics.ts'
import { durability, type Prop } from './props.ts'
import { distance, ground, intersection, type District, type Point } from './world.ts'
import { step } from './state.ts'

export const hazards = {
  radius: 10,
  selfRadius: 7,
  selfDamage: 12,
  damage: 42,
  slow: 1.6,
  crate: 3,
  debris: 40,
  rings: 6,
  lifetime: 0.44,
}
type Burst = Point & { age: number; y: number; angle: number }

export function firstProp(map: District, a: Point, b: Point) {
  let t = 1,
    prop: Prop | undefined
  for (const item of map.props) {
    if (item.hp <= 0) continue
    const f = intersection(a, b, item)
    if (f < t) {
      prop = item
      t = f
    }
  }
  if (prop) return { prop, t, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
}

function exposed(map: District, origin: Point, p: Point, r: number) {
  return distance(p, origin) <= r && map.visible(origin, p)
}

export function cellCue(run: Run) {
  const { prop } = run.lineOfFire()
  if (prop?.kind !== 'cell') return ''
  const chain = new Set([prop])
  for (const cell of chain) {
    if (exposed(run.map, cell, run.player, hazards.selfRadius)) return 'Blast risk · Back up'
    for (const q of run.map.props)
      if (q.kind === 'cell' && q.hp && exposed(run.map, cell, q, hazards.radius)) chain.add(q)
  }
  return chain.size > 1 ? 'Shock chain ×' + chain.size : 'Shock cell'
}

export class Environment {
  debris: Burst[] = []
  rings: Burst[] = []
  tick() {
    this.debris = this.debris.filter((b) => (b.age += step) < 0.72)
    this.rings = this.rings.filter((b) => (b.age += step) < hazards.lifetime)
  }
  collide(run: Run, v: Vehicle) {
    resolveWalls(v, run.map.props, (prop, approach) => {
      if (!prop.hp || v.y - ground(v.x, v.z, v.seed) > prop.height) return true
      const threshold = durability[prop.kind].momentum
      if (approach * v.spec.mass < threshold) {
        // A patrol boxed in against a gate can eventually push through.
        if (v === run.player || approach < 0.04) return false
        this.strike(run, prop, 1, false)
        return !prop.hp
      }
      this.strike(run, prop, prop.hp, v === run.player)
      v.vx *= 0.89
      v.vz *= 0.89
      return true
    })
  }
  intercept(run: Run, e: Enemy) {
    const hit = firstProp(run.map, e, e.lock)
    if (!hit || !run.map.visible(e, hit)) return false
    e.lock = { x: hit.x, z: hit.z }
    this.strike(run, hit.prop, 9, false)
    return true
  }
  scatter({ x, z }: Point, seed: number, count: number) {
    const origin = { x, z, y: ground(x, z, seed), age: 0, angle: 0 }
    for (let i = 0; i < count; i++) {
      if (this.debris.length >= hazards.debris) this.debris.shift()
      this.debris.push({ ...origin, angle: i * 2.4 + x })
    }
    return origin
  }
  strike(run: Run, prop: Prop, amount: number, byPlayer: boolean) {
    if (!prop.hp) return
    prop.hp = Math.max(0, prop.hp - amount)
    run.map.history.record(prop)
    if (prop.hp) {
      if (amount > 1) run.effect('hit', prop)
      return
    }
    const { kind } = prop
    const origin = this.scatter(prop, run.seed, 7)
    run.effect('wreck', prop)
    if (kind === 'crate') {
      if (byPlayer) run.drop(prop, hazards.crate)
      return
    }
    if (kind !== 'cell') {
      if (byPlayer && kind !== 'hoop') run.say('Shortcut open')
      return
    }
    if (this.rings.length >= hazards.rings) this.rings.shift()
    this.rings.push(origin)
    if (exposed(run.map, prop, run.player, hazards.selfRadius)) run.hurt(run.player, hazards.selfDamage)
    for (const e of run.enemies)
      if (e.hp > 0 && exposed(run.map, prop, e, hazards.radius)) {
        run.hurt(e, hazards.damage)
        e.slow = hazards.slow
        e.windup = e.charge = 0
        e.reload = Math.max(e.reload, 1)
      }
    // Marked broken before propagation, so a loop of cells only pulses once each.
    for (const other of run.map.props)
      if (other.hp && exposed(run.map, prop, other, hazards.radius))
        this.strike(run, other, other.hp, byPlayer)
  }
}
