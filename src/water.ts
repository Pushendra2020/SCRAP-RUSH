import type { BufferGeometry } from 'three'
import type { Batch } from './art.ts'
import { hash, streetHeight, type Lot } from './world.ts'

// Garden paths stay at grade. A stone coping marks the exact collision edge.
export function paintGarden(lot: Lot, ctx: CanvasRenderingContext2D) {
  const path = (x: number, z: number, w: number, d: number) => {
    ctx.fillStyle = '#676e48'
    ctx.fillRect(x - 0.25, z - 0.25, w + 0.5, d + 0.5)
    ctx.fillStyle = '#cbb287'
    ctx.fillRect(x, z, w, d)
  }
  for (const z of [10, 34]) {
    if (z === 10 && lot.water === 'pond') path(22, z, 18, 4)
    else path(8, z, 32, 4)
  }
  if (lot.water === 'river') return
  for (const x of lot.water === 'lake' ? [8, 36] : [22, 36]) path(x, 8, 4, 32)
  if (lot.water === 'pond') path(8, 22, 32, 4)
}

export function waterfront(lot: Lot, batch: Batch, crown: BufferGeometry) {
  const river = lot.water === 'river'
  const b = lot.blocks.find((block) => block.water)!
  const left = b.x - b.w / 2,
    right = b.x + b.w / 2
  const near = b.z - b.d / 2,
    far = b.z + b.d / 2
  const at = (x: number, z: number) => streetHeight(x, z, lot.seed)
  const add = batch.add.bind(batch)
  // Water runs underneath each 12 m deck and joins the adjacent channel.
  let level = -0.85
  if (!river) {
    level = Infinity
    for (let x = left; x <= right; x += 2) level = Math.min(level, at(x, near), at(x, far))
    for (let z = near; z <= far; z += 2) level = Math.min(level, at(left, z), at(right, z))
    level -= 0.35
  }
  add(0x24788a, b.x, level - 0.1, b.z, river ? 48 : b.w, 0.2, b.d)
  for (let i = 0; i < b.w * 1.8; i++) {
    const h = hash(i, lot.variant, lot.seed)
    const x = left + 1.5 + ((h % 1000) / 1000) * (b.w - 3)
    const z = near + 0.4 + (((h >>> 10) % 1000) / 1000) * (b.d - 0.8)
    add(
      [0x3896a3, 0x75b5b2, 0x1d677d][i % 3],
      x,
      level + 0.015,
      z,
      0.46 + (h >>> 24) / 120,
      0.024,
      0.06 + (i % 4) * 0.046,
      0,
      0.08,
    )
  }
  if (!river) {
    // Round off the urban basins with planted stone shelves at water level.
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = b.x + sx * (b.w / 2 - 0.9)
        const z = b.z + sz * (b.d / 2 - 0.8)
        add(0x66847a, x, level, z, 1.16, 0.43, 0.85, 0, sx * sz * 0.5, 0, crown)
        add(0x9c987e, x - sx, level, z, 0.53, 0.28, 0.51, 0, 0.4, 0, crown)
        for (let k = 0; k < 6; k++) {
          const h = 0.45 + 0.24 * Math.cos(k * 5)
          add(
            k % 2 ? 0x8b9b41 : 0x587335,
            x + k * 0.1,
            level + h,
            z - 0.28,
            0.07,
            h * 1.8,
            0.11,
            (k - 3) * 0.12,
          )
          const px = x - sx * (1.5 + Math.sin(k * 2) * 0.73)
          const pz = z - sz * (1.1 + Math.cos(k * 2) * 0.68)
          add(0x65a14e, px, level + 0.055, pz, 0.28, 0.04, 0.23, 0, k, 0, crown)
          if (!k) add(0xf1a798, px, level + 0.15, pz, 0.13, 0.09, 0.13, 0, 0.3, 0, crown)
        }
      }
  } else {
    // Darker water under the span and a foam line around the piers.
    for (const side of [-1, 1]) {
      add(0x19566b, b.x + side * 20, level + 0.005, b.z, 8, 0.013, b.d)
      for (const end of [-1, 1])
        add(0x8dbab2, b.x + side * 17.67, level + 0.043, b.z + end * 5, 0.55, 0.045, 1.3)
    }
  }
  // Segment retaining walls so the coping follows the banks on sloping lots.
  for (const z of [near, far]) {
    for (let x = left + 0.5; x < right; x++) {
      const top = at(x, z) + 0.17
      add(0x585f5c, x, (top + level) / 2, z, 1.02, top - level + 0.1, 0.45)
      add(0xb5ad92, x, top, z, 1.02, 0.21, 0.6)
    }
  }
  for (const x of [left, right]) {
    const side = x === left ? -1 : 1
    for (let z = near + 0.5; z < far; z++) {
      const y = at(x, z)
      if (river) {
        add(0x354953, x, y - 0.39, z, 0.45, 0.85, 1.04)
        add(0xb2afa4, x, y + 0.12, z, 0.44, 0.32, 1.04)
        add(0x295760, x, y + 0.81, z, 0.16, 0.17, 1.04)
        if ((z - near) % 2 === 0.5) {
          add(0x293940, x, y + 0.48, z, 0.23, 1, 0.23)
          add(0xffc453, x, y + 0.95, z, 0.26, 0.15, 0.26)
        }
      } else {
        add(0x59665e, x, (y + level) / 2, z, 0.43, y - level + 0.4, 1.04)
        add(0xbab598, x, y + 0.17, z, 0.6, 0.23, 1.04)
      }
    }
    if (river) {
      for (const z of [near + 2, far - 2]) {
        const y = at(x, z)
        add(0x59646b, x + side * 1.3, (y + level) / 2 - 0.2, z, 2.8, y - level, 1.1)
        add(0x88938e, x, y + 1.18, z, 0.52, 2.38, 0.53)
        add(0xffdc8c, x, y + 2.38, z, 0.54, 0.42, 0.55)
      }
    }
  }
  // Flower beds, shade trees and slatted benches leave the paths and bays clear.
  for (const [u, v] of lot.water === 'pond'
    ? [
        [11, 30],
        [17, 32],
        [30, 15],
        [34, 29],
        [29, 38],
      ]
    : [
        [10, 9],
        [20, 9],
        [30, 9],
        [38, 15],
        [10, 32],
        [37, 33],
      ]) {
    const x = lot.x + u,
      z = lot.z + v,
      y = at(x, z)
    const hue = hash(u, v, lot.variant) % 3
    add(0x634d37, x, y + 1.3, z, 0.3, 2.7, 0.32)
    add([0x477647, 0x537047, 0x71833d][hue], x, y + 2.9, z, 1.6, 1.73, 1.55, 0, 0.35, 0.2, crown)
    add(0x849d51, x + 0.3, y + 3.92, z - 0.4, 1.05, 1.1, 1, 0, 0.38, 0, crown)
    for (let k = -2; k <= 2; k++) {
      const xx = x + k * 0.52,
        yy = at(xx, z + 0.7)
      add(0x3d6839, xx, yy + 0.23, z + 0.7, 0.51, 0.4, 0.46, 0, 0.3, 0, crown)
      add(hue ? 0xf4bc51 : 0xe78171, xx, yy + 0.57, z + 0.7, 0.31, 0.12, 0.28, 0, 0.6, 0, crown)
    }
  }
  for (const u of [17, 31]) {
    if (lot.water === 'lake' || (lot.variant & 2 && u === 17)) continue
    const x = lot.x + u,
      z = lot.z + 33.1,
      y = at(x, z)
    for (const s of [-1, 1]) add(0x38483d, x + s * 0.83, y + 0.4, z, 0.13, 1.05, 0.42)
    for (let k = 0; k < 3; k++)
      add(0x975631, x, y + (k === 2 ? 0.83 : 0.53), z + k * 0.22, 2.32, 0.12, 0.2)
  }
}
