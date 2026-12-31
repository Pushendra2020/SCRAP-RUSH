import { clamp, ground, type Block, type Point } from './world.ts'
import { step as dt } from './state.ts'

export const chassis = {
  mass: 100,
  hp: 100,
  acceleration: 13,
  brakes: 24,
  speed: 22,
  reverse: 9,
  steering: 2.65,
  grip: 8,
  gravity: 22,
  turboTime: 1.85,
  recharge: 8,
  impactThreshold: 8,
  impactCooldown: 0.7,
}
export type Drive = { throttle: number; turn: number; brake: boolean; boost: boolean }
export function stats(mass: number) {
  const response = clamp(chassis.mass / mass, 0.5, 1.2)
  return {
    mass,
    offroad: 0.62,
    grip: chassis.grip,
    acceleration: chassis.acceleration * response,
    brakes: chassis.brakes * response,
    steering: chassis.steering * response,
    speed: chassis.speed * Math.sqrt(response),
  }
}
export function vehicle(x: number, z: number, hp: number, mass = chassis.mass, seed = 0) {
  const y = ground(x, z, seed)
  return {
    x,
    z,
    y,
    hp,
    seed,
    spec: stats(mass),
    vx: 0,
    vz: 0,
    vy: 0,
    yaw: 0,
    rate: 0,
    drifting: false,
    airborne: false,
    impact: 0,
    flash: 0,
    roll: 0,
    previous: { x, y, z, yaw: 0 },
  }
}
export type Vehicle = ReturnType<typeof vehicle>
export const speed = (v: Vehicle) => Math.hypot(v.vx, v.vz)
export function snapshot(v: Vehicle) {
  const { x, y, z, yaw } = v
  v.previous = { x, y, z, yaw }
  v.impact = Math.max(0, v.impact - dt)
  v.flash = Math.max(0, v.flash - dt)
}

export function handle(v: Vehicle, input: Drive, grass: boolean, turbo: boolean) {
  const { spec } = v
  const sx = Math.sin(v.yaw),
    cz = Math.cos(v.yaw)
  let forward = v.vx * sx - v.vz * cz,
    side = v.vx * cz + v.vz * sx
  const traction = grass ? spec.offroad : 1
  const steering =
    input.turn *
    Math.sign(forward) *
    Math.min(1, Math.abs(forward) / 3) *
    spec.steering *
    (1 - 0.38 * Math.min(1, Math.abs(forward) / 22)) *
    (input.brake ? 1.48 : 1)
  v.rate += (steering - v.rate) * dt * (v.airborne ? 1 : 11)
  v.yaw += v.rate * dt
  if (v.airborne) {
    v.drifting = false
    return
  }
  const sliding = input.brake && Math.abs(forward) > 4
  const braking = input.throttle * forward < 0
  const accel = braking ? spec.brakes : spec.acceleration * (turbo ? 1.95 : 1)
  const grade =
    ground(v.x + sx * 0.5, v.z - cz * 0.5, v.seed) - ground(v.x - sx * 0.5, v.z + cz * 0.5, v.seed)
  forward += dt * (input.throttle * accel * traction - (Math.abs(forward) > 0.1 ? grade * 8 : 0))
  const limit = spec.speed * (turbo ? 1.48 : 1) * (grass ? 0.75 + (spec.offroad - 0.62) * 0.6 : 1)
  const drag = (input.throttle ? 0 : 3.8) + (input.brake ? 9 : 0) + (Math.abs(forward) > limit ? 13 : 0)
  forward = Math.sign(forward) * Math.max(0, Math.abs(forward) - drag * dt)
  forward = clamp(forward, -chassis.reverse, Math.max(limit, speed(v)))
  side *= Math.exp(-(sliding ? 1.45 : spec.grip) * traction * dt)
  v.drifting = sliding && Math.abs(side) > 2.2
  v.vx = forward * sx + side * cz
  v.vz = -forward * cz + side * sx
}

// Two discs approximate the nose and tail, leaving room to slide around corners.
export function advance(v: Vehicle, blocks: Block[]) {
  v.roll = (v.roll + ((v.vz * Math.cos(v.yaw) - v.vx * Math.sin(v.yaw)) * dt) / 0.47) % (Math.PI * 2)
  v.x += v.vx * dt
  v.z += v.vz * dt
  const impact = resolveWalls(v, blocks)
  const floor = ground(v.x, v.z, v.seed)
  v.vy -= chassis.gravity * dt
  const y = v.y + dt * v.vy
  if (y <= floor || (!v.airborne && y - floor < 0.025)) {
    v.vy = clamp((floor - v.y) / dt, -9, 10)
    v.y = floor
    v.airborne = false
  } else {
    v.y = y
    v.airborne = true
  }
  return impact
}

export function resolveWalls<B extends Block>(
  v: Vehicle,
  blocks: B[],
  breakOnHit?: (block: B, approach: number) => boolean,
) {
  let impact = 0
  for (const block of blocks) {
    if (Math.abs(v.x - block.x) > block.w / 2 + 2.5 || Math.abs(v.z - block.z) > block.d / 2 + 2.5)
      continue
    for (const direction of [1, -1]) {
      const x = v.x + direction * Math.sin(v.yaw),
        z = v.z - direction * Math.cos(v.yaw)
      const dx = x - clamp(x, block.x - block.w / 2, block.x + block.w / 2)
      const dz = z - clamp(z, block.z - block.d / 2, block.z + block.d / 2)
      const d = Math.hypot(dx, dz)
      if (d >= 1.09 || d === 0) continue
      const nx = dx / d,
        nz = dz / d
      const towards = Math.max(0, -(v.vx * nx + v.vz * nz))
      if (breakOnHit?.(block, towards)) break
      v.x += nx * (1.09 - d)
      v.z += nz * (1.09 - d)
      v.vx += nx * towards * 1.29
      v.vz += nz * towards * 1.29
      impact = Math.max(impact, towards)
    }
  }
  return impact
}

export function contact(a: Vehicle, b: Vehicle) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz)
  if (d >= 3.55 || Math.abs(a.y - b.y) > 1.9) return 0
  const nx = d ? dx / d : 1,
    nz = d ? dz / d : 0
  const ratio = b.spec.mass / (a.spec.mass + b.spec.mass)
  const closing = Math.max(0, (a.vx - b.vx) * nx + (a.vz - b.vz) * nz)
  const impulse = 1.32 * closing
  for (const [car, fraction] of [
    [a, -ratio],
    [b, 1 - ratio],
  ] as const) {
    car.x += fraction * nx * (3.55 - d)
    car.z += fraction * nz * (3.55 - d)
    car.vx += fraction * nx * impulse
    car.vz += fraction * nz * impulse
  }
  return closing
}
export function velocityTo(v: Vehicle, target: Point, max: number) {
  const dx = target.x - v.x,
    dz = target.z - v.z,
    d = Math.hypot(dx, dz) || 1
  const ax = (dx / d) * max - v.vx,
    az = (dz / d) * max - v.vz
  const f = Math.min(1, (dt * 27) / (Math.hypot(ax, az) || 1))
  v.vx += ax * f
  v.vz += az * f
  if (speed(v) > 1) {
    const delta = Math.atan2(v.vx, -v.vz) - v.yaw
    v.yaw += clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -dt * 5, dt * 5)
  }
}
