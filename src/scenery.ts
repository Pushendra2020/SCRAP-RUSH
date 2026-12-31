import * as T from 'three'
import { Batch } from './art.ts'
import { ground, type Lot } from './world.ts'

const steel = 0x303941,
  zinc = 0x9da6a1,
  amber = 0xffb522,
  red = 0xf4371c

// One instanced draw per breakable. The group shares the tile's lifetime.
export function scenery(lot: Lot, parent: T.Group, material: T.Material) {
  const floor = (x: number, z: number) => ground(x, z, lot.seed)
  return lot.props.map((prop) => {
    const { x, z, w, d, kind } = prop
    const base = new T.Group(),
      model = new T.Group(),
      batch = new Batch()
    const add = batch.add.bind(batch)
    const width = Math.max(w, d)
    if (kind === 'gate' || kind === 'fence') {
      const gate = kind === 'gate'
      for (const side of [-1, 1]) {
        const u = side * (width / 2 - 0.21)
        add(steel, u, 0.68, 0, 0.32, 1.6, 0.39)
        add(amber, u, 1.52, 0, 0.34, 0.23, 0.41)
        add(zinc, u, 0.14, 0, 0.42, 0.28, 0.55)
      }
      if (gate) {
        add(steel, 0, 0.9, 0, width, 0.91, 0.34)
        add(zinc, 0, 0.33, 0, width, 0.13, 0.31)
        for (let i = -3; i <= 3; i++) add(amber, i * 0.71, 0.9, 0, 0.36, 0.86, 0.37, -0.45)
        for (const s of [-1, 1]) add(0xfff3d1, s * 1.84, 1.4, 0, 0.6, 0.11, 0.29)
      } else {
        for (const h of [0.38, 0.97]) add(0x734e36, 0, h, 0, width, 0.17, 0.18)
        for (let u = -width / 2 + 0.6; u < width / 2 - 0.3; u += 0.54)
          add(0xb08154, u, 0.62, 0.11, 0.38, 1.24, 0.15)
      }
    } else if (kind === 'crate') {
      add(0xb76c21, 0, 0.66, 0, 1.36, 1.27, 1.36)
      for (const h of [0.12, 1.23]) add(steel, 0, h, 0, 1.43, 0.18, 1.43)
      for (const s of [-1, 1]) {
        add(amber, s * 0.49, 0.7, 0, 0.18, 1.35, 1.45)
        add(amber, 0, 0.7, s * 0.49, 1.45, 1.34, 0.18)
      }
      for (const a of [-0.46, 0.46]) add(0xffeb9e, 0, 1.38, 0, 0.14, 0.055, 0.84, 0, a)
    } else if (kind === 'hoop') {
      add(steel, 0, 1.57, 0, 0.18, 3.23, 0.18)
      add(amber, 0, 0.51, 0, 0.28, 1.02, 0.28)
      add(0xe5dbbf, 0, 3.18, 0, 1.96, 1.16, 0.11)
      add(0x974130, 0, 3.12, 0.075, 0.76, 0.54, 0.04)
      add(0xe5dbbf, 0, 3.12, 0.11, 0.62, 0.4, 0.04)
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5
        add(red, 0.31 * Math.sin(a), 2.86, 0.44 + 0.31 * Math.cos(a), 0.22, 0.06, 0.06, 0, a)
      }
    } else {
      add(steel, 0, 0.85, 0, 1.42, 1.65, 1.42)
      add(red, 0, 0.92, 0, 1.47, 1.03, 1.47)
      for (const y of [0.3, 1.53]) add(zinc, 0, y, 0, 1.48, 0.12, 1.48)
      for (const s of [-1, 1]) {
        add(steel, s * 0.57, 0.92, 0, 0.15, 1.24, 1.51)
        add(steel, 0, 0.92, s * 0.57, 1.51, 1.24, 0.15)
        add(0xffefbe, s * 0.1, 0.92, 0, 0.13, 0.69, 1.5, -0.39)
        add(0xffefbe, 0, 0.92, s * 0.1, 1.5, 0.69, 0.13, 0, 0, 0.39)
      }
      add(red, 0, 1.68, 0, 1.1, 0.14, 1.1)
      add(0xffedbe, 0, 1.76, 0, 0.24, 0.04, 0.87, 0, 0.53)
    }
    batch.finish(model, material)
    if (d > w) model.rotation.y = Math.PI / 2
    base.position.set(x, floor(x, z) + 0.02, z)
    base.rotation.x = Math.atan((floor(x, z - 1) - floor(x, z + 1)) * 0.5)
    base.rotation.z = Math.atan((floor(x + 1, z) - floor(x - 1, z)) * 0.5)
    base.add(model)
    parent.add(base)
    return { prop, base, model }
  })
}

export function rooftop(batch: Batch, lot: Lot, h: number, w: number, d: number, style: number) {
  const add = batch.add.bind(batch)
  if (lot.zone === 'Foundry' && style % 2) {
    // Suction vents and a raised maintenance catwalk.
    add(steel, 0, h + 1.1, 0, w * 0.8, 0.25, 1.3)
    for (const s of [-1, 1]) {
      add(0x9b6548, s * w * 0.31, h + 0.64, 0, 1.85, 1.32, 2)
      for (let i = -3; i <= 3; i++) add(zinc, s * w * 0.31 + i * 0.22, h + 1.35, 0, 0.11, 0.11, 1.7)
      add(amber, 0, h + 1.86, s * 0.65, w * 0.8, 0.09, 0.09)
      for (let i = -3; i <= 3; i++) add(amber, i * w * 0.13, h + 1.48, s * 0.65, 0.07, 0.8, 0.07)
    }
  }
  if (lot.zone === 'Heights' && style !== 1) {
    // A stepped crown and a lit vertical blade on the street facade.
    add(steel, 0, h + 2.13, 0, w * 0.45, 0.72, d * 0.53)
    const light = [0x8ef2e4, 0xffda95, 0xff8054][lot.variant % 3]
    for (const s of [-1, 1]) {
      add(steel, s * w * 0.31, h * 0.69, -d / 2 - 0.34, 0.73, h * 0.52, 0.6)
      add(light, s * w * 0.31, h * 0.69, -d / 2 - 0.68, 0.27, h * 0.48, 0.08)
    }
  }
  if (lot.zone === 'Greenbelt') {
    for (const s of [-1, 1]) {
      add(0xe2cfaa, s * 2.8, h * 0.55, -d / 2 - 0.33, 2.9, 0.25, 0.78)
      add(0x587348, s * 2.8, h * 0.55 + 0.24, -d / 2 - 0.42, 2.66, 0.36, 0.47)
    }
  }
}
