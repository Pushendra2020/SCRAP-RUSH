import type { Vehicle } from './physics.ts'
import type { Point } from './world.ts'

export const bayRules = { width: 10, depth: 5.2, coverage: 0.33, grace: 1.1 }
export const kitRules = { heal: 25, reach: 2.4 }
const body = { width: 2.2, length: 4.4 }

// Clip the rotated chassis against the four pad edges, then measure the polygon.
// Work in pad-local metres to keep the area stable far from the origin.
export function coverage(car: Pick<Vehicle, 'x' | 'z' | 'yaw'>, pad: Point) {
  const x = car.x - pad.x,
    z = car.z - pad.z
  const w = bayRules.width / 2,
    d = bayRules.depth / 2
  if (Math.abs(x) > w + 2.5 || Math.abs(z) > d + 2.5) return 0
  const c = Math.cos(car.yaw),
    s = Math.sin(car.yaw)
  const corner = (a: number, b: number) => ({
    x: x + (a * c * body.width - b * s * body.length) / 2,
    z: z + (a * s * body.width + b * c * body.length) / 2,
  })
  let poly = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
  for (const axis of ['x', 'z'] as const)
    for (const sign of [-1, 1]) {
      const limit = axis === 'x' ? w : d
      let prev = poly[poly.length - 1]
      const clipped: Point[] = []
      for (const cur of poly) {
        const a = sign * prev[axis] - limit,
          b = sign * cur[axis] - limit
        if (a > 0 !== b > 0) {
          const f = a / (a - b)
          clipped.push({ x: prev.x + (cur.x - prev.x) * f, z: prev.z + (cur.z - prev.z) * f })
        }
        if (b <= 0) clipped.push(cur)
        prev = cur
      }
      if (clipped.length < 3) return 0
      poly = clipped
    }
  let area = 0,
    prev = poly[poly.length - 1]
  for (const p of poly) {
    area += prev.x * p.z - p.x * prev.z
    prev = p
  }
  return Math.abs(area) / (2 * body.width * body.length)
}

// A sparse 32-bit mask per region with consumed services. No visited-lot log.
export class SpentSites {
  private masks = new Map<string, number>()
  private key(i: number, j: number) {
    return Math.floor(i / 4) + ',' + Math.floor(j / 4)
  }
  private bit(i: number, j: number, kit: boolean) {
    return 1 << ((i & 3) + 4 * (j & 3) + (kit ? 16 : 0))
  }
  used(i: number, j: number, kit = false) {
    return !!((this.masks.get(this.key(i, j)) ?? 0) & this.bit(i, j, kit))
  }
  mark(i: number, j: number, kit = false) {
    const key = this.key(i, j)
    this.masks.set(key, (this.masks.get(key) ?? 0) | this.bit(i, j, kit))
  }
}
