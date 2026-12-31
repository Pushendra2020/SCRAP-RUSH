import { vehicle, velocityTo, speed, snapshot, advance, contact, type Vehicle } from './physics.ts'
import { distance, clamp, size, type Point, type District } from './world.ts'
import { step as dt } from './state.ts'

export const stages = [
  { at: 0, cap: 1, interval: 3.6 },
  { at: 25, cap: 2, interval: 3.4 },
  { at: 55, cap: 2, interval: 3.15 },
  { at: 95, cap: 3, interval: 2.9 },
  { at: 150, cap: 3, interval: 2.7 },
  { at: 220, cap: 4, interval: 2.5 },
]
export const maxPatrols = stages[stages.length - 1].cap
export function threat(time: number) {
  const tier = stages.findLastIndex((s) => s.at <= time)
  return {
    ...stages[tier],
    level: tier + 1,
    pace: 1 + 0.035 * tier,
    force: 1 + 0.065 * tier,
    health: 1 + 0.09 * tier,
  }
}
export const types = {
  scout: { hp: 36, speed: 26, mass: 85, reward: 8 },
  gunner: { hp: 42, speed: 19, mass: 105, reward: 11 },
  rammer: { hp: 65, speed: 20, mass: 145, reward: 14 },
}
export type Kind = keyof typeof types
type Stage = ReturnType<typeof threat>
export function nextKind(level: number, n: number): Kind {
  if (level >= 3 && n % 3 === 2) return 'rammer'
  if (level >= 2 && n % 3 === 1) return 'gunner'
  return 'scout'
}
export function patrol(x: number, z: number, kind: Kind, stage: Stage, seed: number) {
  const info = types[kind],
    maxHP = Math.round(info.hp * stage.health)
  return {
    ...vehicle(x, z, maxHP, info.mass, seed),
    kind,
    maxHP,
    reward: info.reward + stage.level - 1,
    retreat: 0,
    routeTime: 0,
    target: { x, z },
    reload: 0.5,
    windup: 0,
    charge: 0,
    lock: { x, z },
    shot: 0,
    slow: 0,
  }
}
export type Enemy = ReturnType<typeof patrol>

// Each approach lies on a road. Use a different approach if another car occupies the anchor.
export function anchor(p: Vehicle, others: Enemy[], serial: number, map?: District) {
  const x = Math.round(p.x / size) * size,
    z = Math.round(p.z / size) * size
  const heading = Math.abs(p.vx) > Math.abs(p.vz) ? (p.vx > 0 ? 1 : 3) : p.vz <= 0 ? 0 : 2
  const points = [
    { x, z: p.z - 46 },
    { x: p.x + 46, z },
    { x, z: p.z + 46 },
    { x: p.x - 46, z },
  ]
  for (let i = 0; i < 4; i++) {
    const q = points[(heading + (others.length ? serial : 0) + i) % 4]
    if (map && !map.clear(q, { x: Math.round(q.x / size) * size, z: Math.round(q.z / size) * size }, 2))
      continue
    if (others.every((other) => distance(other, q) > 10)) return q
  }
}

export function steer(
  e: Enemy,
  p: Vehicle,
  map: District,
  stage: Stage,
  route: (m: District, a: Point, b: Point) => Point,
  hurt: (v: Vehicle, amount: number) => void,
  intercept: (e: Enemy) => boolean = () => false,
  crash?: () => void,
) {
  snapshot(e)
  e.shot = Math.max(0, e.shot - dt)
  e.reload = Math.max(0, e.reload - dt)
  e.slow = Math.max(0, e.slow - dt)
  const d = distance(e, p)
  const gun = e.kind === 'gunner',
    ram = e.kind === 'rammer'
  const pace = stage.pace * (e.slow > 0 ? 0.48 : 1)
  const sees = (gun || ram) && d <= (gun ? 19 : 16) && (gun ? map.visible(e, p, 1) : map.clear(e, p, 1))
  if (e.retreat > 0) {
    e.retreat -= dt
    e.vx *= 0.985
    e.vz *= 0.985
  } else if (e.charge > 0) {
    e.charge = Math.max(0, e.charge - dt)
    if (!e.charge) {
      e.retreat = 0.85
      e.vx *= 0.18
      e.vz *= 0.18
    }
  } else if (e.windup > 0) {
    e.vx *= 0.8
    e.vz *= 0.8
    e.windup = Math.max(0, e.windup - dt)
    e.yaw = Math.atan2(e.lock.x - e.x, e.z - e.lock.z)
    if (!e.windup) {
      const dx = Math.sin(e.yaw),
        dz = -Math.cos(e.yaw)
      if (gun) {
        e.shot = 0.14
        e.reload = 2.65
        if (!intercept(e) && distance(p, e.lock) < 2.65 && map.visible(e, p) && !p.airborne)
          hurt(p, Math.round(9 * stage.force))
      } else {
        e.charge = 0.65
        e.reload = 3
        e.vx = dx * 34 * pace
        e.vz = dz * 34 * pace
      }
    }
  } else if (sees && !e.reload && d > 4) {
    e.lock = { x: p.x, z: p.z }
    e.windup = gun ? 0.82 : 0.68
  } else if (gun && sees && d < 16) {
    if (d < 9) velocityTo(e, { x: 2 * e.x - p.x, z: 2 * e.z - p.z }, 8)
    else {
      e.vx *= 0.9
      e.vz *= 0.9
    }
  } else {
    e.routeTime -= dt
    if (e.routeTime <= 0) {
      e.target = route(map, e, p)
      e.routeTime = 0.21
    }
    velocityTo(
      e,
      e.target,
      Math.min(types[e.kind].speed * pace, 10 + distance(e, e.target) * 0.85 + speed(p) * 0.6),
    )
  }
  if (!e.hp) return
  const wall = advance(e, map.blocks)
  if (e.charge > 0 && wall > 3) {
    e.charge = 0
    e.retreat = 1
  }
  const ramming = p.vx * (e.x - p.x) + p.vz * (e.z - p.z) > 15
  const closing = contact(p, e)
  if (closing > 1 && e.retreat <= 0) {
    crash?.()
    const dx = (e.x - p.x) / 3.55,
      dz = (e.z - p.z) / 3.55
    const impact = clamp(Math.round(closing * 0.78), 9, 19)
    hurt(p, Math.round(impact * stage.force * (e.charge > 0 ? 1.32 : 1)))
    if (ramming) hurt(e, Math.round((closing * 0.54 * p.spec.mass) / 100))
    e.vx = dx * 10
    e.vz = dz * 10
    e.retreat = 1.25
    e.routeTime = 0
    e.windup = 0
    e.charge = 0
  }
}
