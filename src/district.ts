import { paintGarden, waterfront } from './water.ts'
import { bayRules } from './services.ts'
import { scenery, rooftop } from './scenery.ts'
import * as T from 'three'
import { Batch, cube } from './art.ts'
import { ground, size, streetHeight, type Block, type Lot } from './world.ts'

const crown = new T.IcosahedronGeometry(1, 1)
const streetFurniture = new T.MeshLambertMaterial({})
// Texture coordinates match world metres, including the shared half-road on each edge.
function pavement(lot: Lot) {
  const canvas = document.createElement('canvas'),
    scale = 14
  canvas.width = canvas.height = size * scale
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  const rect = (c: string, x: number, z: number, w: number, d: number) => {
    ctx.fillStyle = c
    ctx.fillRect(x, z, w, d)
  }
  rect('#484d51', 0, 0, 48, 48)
  rect('#787c7a', 6.35, 6.35, 35.3, 35.3)
  rect('#b8b3a6', 6.53, 6.53, 34.94, 34.94)
  rect(
    lot.park
      ? '#738952'
      : lot.zone === 'Heights'
        ? '#969797'
        : lot.zone === 'Foundry'
          ? '#847869'
          : '#8b9276',
    8,
    8,
    32,
    32,
  )
  for (let i = 7; i < 42; i += 2) {
    rect('#34343444', i, 6.45, 0.048, 1.57)
    rect('#34343444', i, 40, 0.048, 1.57)
    rect('#34343444', 6.45, i, 1.57, 0.048)
    rect('#34343444', 40, i, 1.57, 0.048)
  }
  if (lot.water) paintGarden(lot, ctx)
  else if (lot.park) {
    rect('#486e66', 28.5, 10, 9, 11)
    rect('#b76244', 31.25, 10, 3.5, 5)
    for (const x of [28.5, 31.2, 34.7, 37.4]) rect('#e3d9bc', x, 10, 0.1, x > 30 && x < 36 ? 5 : 11)
    for (const z of [10, 20.9]) rect('#e3d9bc', 28.5, z, 9, 0.1)
    for (let i = 0; i <= 32; i++) {
      const a = (i * Math.PI) / 32
      rect('#e3d9bc', 33 + 1.75 * Math.cos(a), 15 + 1.75 * Math.sin(a), 0.18, 0.13)
    }
    rect('#ac9770', 22, 8, 4, 32)
    rect('#ac9770', 8, 22, 32, 4)
  } else if (lot.layout === 'bend') {
    // Sweeping 90-degree shortcut between two adjacent streets, reversible by parcel.
    const west = !!(lot.variant & 8)
    for (const [radius, width, color] of [
      [24, 10, '#b2ad98'],
      [24, 8, '#454b4e'],
      [20.5, 0.17, '#dbd7bb'],
      [27.5, 0.17, '#dbd7bb'],
    ] as const) {
      ctx.beginPath()
      ctx.lineWidth = width
      ctx.strokeStyle = color
      for (let n = 0; n <= 40; n++) {
        const a = ((n / 40) * Math.PI) / 2,
          x = radius * Math.cos(a),
          z = radius * Math.sin(a)
        if (n === 0) ctx.moveTo(west ? x : 48 - x, z)
        else ctx.lineTo(west ? x : 48 - x, z)
      }
      ctx.stroke()
    }
  } else if (lot.layout === 'cut') {
    ctx.save()
    ctx.translate(24, 24)
    ctx.rotate(((lot.variant & 8 ? -1 : 1) * Math.PI) / 4)
    rect('#484d51', -26, -3.6, 52, 7.2)
    for (let u = -25; u < 24; u += 4) rect('#e7cc8b', u, -0.1, 2, 0.2)
    ctx.restore()
  } else if (lot.layout === 'yards' || lot.layout === 'works') {
    const z = lot.layout === 'works' ? 21 : lot.blocks[0].z - lot.z > 24 ? 10 : 32
    for (let i = 9; i <= 39; i += 3) rect('#dfded2', i, z, 0.1, 5)
    rect('#dfded2', 9, z, 30, 0.1)
  } else if (lot.layout === 'tower') {
    for (const u of [8, 35]) rect('#687e52', u, 9, 5, 30)
  }
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.translate(24, 24)
    ctx.rotate((i * Math.PI) / 2)
    ctx.translate(-24, -24)
    const road = lot.roads[i]
    if (road === 'trail') {
      rect('#778251', 7, 0, 34, 7.95)
      rect('#a68862', 7, 0, 34, 3.8)
      for (const u of [0.9, 2.55]) rect('#78684c', 7, u, 34, 0.42)
      ctx.restore()
      continue
    }
    if (road === 'street') {
      rect('#92938c', 7, 4.35, 34, 2.2)
      rect('#bebaa7', 7, 4.28, 34, 0.2)
      for (let x = 8; x < 41; x += 4) rect('#e0dfd8ba', x, 0, 2, 0.08)
      ctx.restore()
      continue
    }
    rect('#d6a753', 9, 0.1, 30, 0.1)
    rect('#e2dfce', 8, 5.85, 32, 0.11)
    rect('#d6a753', 7, 6.38, 34, 0.14)
    for (let x = 9; x < 40; x += 4) rect('#e0dfd8ba', x, 3.05, 2, 0.11)
    for (let x = 7; x < 42; x += 4) rect('#454744', x, 6.38, 2, 0.14)
    for (let j = 0.45; j < 6; j += 1.02) {
      rect('#d6d4cbb0', 6.95, j, 1.57, 0.52)
      rect('#d6d4cbb0', 39.48, j, 1.57, 0.52)
    }
    rect('#e1e0d5', 8.94, 0.28, 0.18, 5.49)
    rect('#242a30', 12.5, 6.02, 1, 0.35)
    for (let j = 0; j < 7; j++) rect('#757877', 12.52 + j * 0.15, 6.05, 0.055, 0.29)
    ctx.restore()
  }
  if (lot.garage) {
    rect('#184145', 24 - bayRules.width / 2, 42 - bayRules.depth / 2, bayRules.width, bayRules.depth)
    for (const u of [19, 28.7]) rect('#50f2df', u, 39.4, 0.3, 5.2)
    for (let u = 19; u < 29; u += 1) rect('#50f2df', u, 44.35, 0.55, 0.22)
    rect('#50f2df', 23.6, 40.25, 0.8, 3.5)
    rect('#50f2df', 22.25, 41.6, 3.5, 0.8)
  }
  if (lot.ramp) {
    rect('#33393d', 0.05, 20, 5.9, 12)
    for (const x of [0.18, 5.5]) rect('#ffb732', x, 20, 0.32, 12)
    ctx.lineWidth = 0.52
    ctx.strokeStyle = '#ffca44'
    for (let i = 24; i < 32; i += 2.25) {
      ctx.beginPath()
      ctx.moveTo(1.32, i + 1)
      ctx.lineTo(3, i)
      ctx.lineTo(4.68, i + 1)
      ctx.stroke()
    }
  }
  // Only paint new lots. Avoid a full texture pixel readback while driving.
  let state = lot.variant
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  // Worn wheel paths, tar repairs, local surface cracks and drain grates.
  for (let i = 0; i < 4; i++) {
    if (lot.roads[i] === 'trail') continue
    ctx.save()
    ctx.translate(24, 24)
    ctx.rotate((i * Math.PI) / 2)
    ctx.translate(-24, -24)
    for (const v of [0.8, 2.68]) {
      for (let k = 0; k < 4; k++)
        rect('#1a1c2310', 6 + random() * 7, v + random() * 0.27, 19 + random() * 10, 0.32)
    }
    const u = 11 + random() * 25
    rect('#292e32', u, 3.26, 1.09, 0.48)
    for (let k = 0; k < 8; k++) rect('#5c6463', u + 0.11 + k * 0.12, 3.27, 0.048, 0.45)
    for (let n = 0; n < 4; n++) {
      const a = random() * 34 + 6,
        b = random() * 2.3 + 0.64
      rect(n % 2 ? '#2c303344' : '#9a968811', a, b, 1.2 + random() * 3, 0.48 + random() * 0.4)
      ctx.lineWidth = 0.047
      ctx.strokeStyle = '#191d2488'
      ctx.beginPath()
      ctx.moveTo(a, b)
      for (let j = 1; j <= 7; j++) ctx.lineTo(a + 0.32 * j, b + 0.23 * random() + 0.12 * j)
      ctx.stroke()
    }
    ctx.restore()
  }
  // Soft contact shade along the facade base, including on low settings.
  for (const b of lot.blocks.filter((b) => !b.water))
    for (let i = 1; i <= 4; i++) {
      const pad = 0.25 * i
      rect(
        '#10182318',
        b.x - lot.x - b.w / 2 - pad,
        b.z - lot.z - b.d / 2 - pad,
        b.w + 2 * pad,
        b.d + 2 * pad,
      )
    }
  for (let i = 0; i < 1700; i++)
    rect(
      i % 2 ? '#0c122018' : '#eeeeee14',
      random() * 48,
      random() * 48,
      0.09 + random() * 0.32,
      0.075 + random() * 0.11,
    )
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshLambertMaterial({ map })
  return { map, material }
}
function surface(lot: Lot, material: T.Material) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const basin = lot.blocks.find((b) => b.water)
  const xs = [0, 1.5, 3, 4.5, 6]
  for (let u = 8; u <= 48; u += 2) xs.push(u)
  for (let j = 0; j <= size; j++)
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i],
        a = positions.length / 3,
        b = a + xs.length
      positions.push(x, ground(x + lot.x, j + lot.z, lot.seed), j)
      uv.push(x / size, 1 - j / size)
      // All basin edges align with mesh vertices. Keep the bridge strips on both sides.
      if (
        basin &&
        Math.abs(lot.x + x + 0.5 - basin.x) < basin.w / 2 &&
        Math.abs(lot.z + j + 0.5 - basin.z) < basin.d / 2
      )
        continue
      if (i < xs.length - 1 && j < size) indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, material)
  mesh.receiveShadow = true
  mesh.position.set(lot.x, 0, lot.z)
  return mesh
}
const stack = new T.CylinderGeometry(0.74, 1, 1, 14)
function building(b: Block, lot: Lot) {
  const { seed, zone } = lot
  const batch = new Batch(),
    add = batch.add.bind(batch)
  const { w, d, height: h, style } = b
  const wall = (
    zone === 'Heights'
      ? [0x668199, 0xa8b8c2, 0x557485, 0xc6bca3]
      : zone === 'Foundry'
        ? [0xb48169, 0x976851, 0x808e93, 0xb3b1a5]
        : [0xcbb49e, 0xc08c71, 0xb8c3b3, 0xd3cbae]
  )[style]
  const accent = [0xc27338, 0x4a6b70, 0xd0a852, 0x486675][style]
  const metal = 0x4c5659,
    window = 0x293f4b
  add(wall, 0, h / 2 - 2.4, 0, w, h + 4.8, d)
  add(metal, 0, h + 0.06, 0, w + 0.26, 0.18, d + 0.26)
  add(0x898b86, 0, h + 0.18, 0, w - 0.54, 0.15, d - 0.54)
  for (const s of [-1, 1]) {
    add(0xc9c6b9, s * (w / 2 - 0.13), h + 0.34, 0, 0.25, 0.44, d)
    add(0xc9c6b9, 0, h + 0.34, s * (d / 2 - 0.13), w, 0.44, 0.25)
    add(accent, 0, 2.74, s * (d / 2 + 0.1), w, 0.38, 0.31)
    add(accent, s * (w / 2 + 0.1), 2.74, 0, 0.31, 0.38, d)
    for (let y = 3.94; y < h - 0.48; y += 2.28) {
      add(window, 0, y, s * (d / 2 + 0.03), w - 0.9, 1.24, 0.1)
      add(window, s * (w / 2 + 0.03), y, 0, 0.1, 1.24, d - 0.9)
      for (let k = -4; k <= 4; k += 2) {
        add(wall, k, y, s * (d / 2 + 0.1), 0.2, 1.32, 0.11)
        add(wall, s * (w / 2 + 0.1), y, k, 0.11, 1.32, 0.2)
      }
    }
    add(metal, 0, 0.85, s * (d / 2 + 0.04), 5, 3.2, 0.12)
    add(window, s * (w / 2 + 0.05), 1.24, 0, 0.12, 1.8, d - 2)
    for (let k = -4; k <= 4; k += 2) add(wall, s * (w / 2 + 0.16), 1.26, k, 0.25, 2.6, 0.42)
    for (let k = 0; k < 9; k++) add(0x778182, 0, k * 0.26, s * (d / 2 + 0.13), 4.8, 0.14, 0.1)
    add(0xc0baac, 2.6 * s, h + 0.61, 1.64, 2.35, 0.75, 1.86)
    add(metal, 2.6 * s, h + 1, 1.64, 1.65, 0.1, 1.32)
    for (let k = -2; k <= 2; k++) add(0x889292, 2.6 * s + k * 0.29, h + 1.07, 1.64, 0.09, 0.05, 1.3)
  }
  add(metal, 0, h + 0.36, -2, w * 0.72, 0.18, 0.26)
  add(0xb4b9b6, -1, h + 0.42, -0.66, 0.36, 0.32, 3.03)
  const root = new T.Group(),
    material = new T.MeshLambertMaterial({})
  if (zone === 'Foundry' && style % 2 === 0) {
    for (const x of [-2, 2]) {
      add(0x795c51, x, h + 3, -2.6, 1, 5.6, 1, 0, 0, 0, stack)
      add(0xffe8ba, x, h + 5, -2.6, 0.86, 0.57, 0.86, 0, 0, 0, stack)
      add(0x30383b, x, h + 5.86, -2.6, 0.77, 0.23, 0.77, 0, 0, 0, stack)
    }
  } else if (zone === 'Heights') {
    add(0x425563, 0, h + 1, 0, w * 0.67, 1.8, d * 0.69)
    for (const x of [-1, 1]) add(0xb3d2d3, x * w * 0.4, h / 2, d / 2 + 0.17, 0.36, h, 0.18)
    add(metal, 1, h + 3.2, 0, 0.14, 5, 0.14)
  } else if (zone === 'Greenbelt') {
    for (const q of [-1, 1]) add(0x98583d, (q * w) / 4, h + 0.83, 0, w * 0.54, 0.26, d + 0.4, -q * 0.27)
  }
  rooftop(batch, lot, h, w, d, style)
  root.position.set(b.x, streetHeight(b.x, b.z, seed), b.z)
  batch.finish(root, material)
  return { root, material, b }
}

export function districtArt(lot: Lot) {
  const root = new T.Group(),
    buildings = lot.blocks.filter((b) => !b.water).map((b) => building(b, lot))
  const { map, material } = pavement(lot),
    street = surface(lot, material)
  root.add(street, ...buildings.map((b) => b.root))
  const props = new Batch(),
    add = props.add.bind(props)
  for (const [u, v] of [
    [7, 9],
    [41, 39],
    [7, 39],
    [41, 9],
  ]) {
    const x = lot.x + u,
      z = lot.z + v,
      y = streetHeight(x, z, lot.seed)
    if (lot.roads[u === 7 ? 3 : 1] === 'trail') continue
    const s = u === 7 ? -1 : 1
    add(0x465054, x, y + 2.17, z, 0.12, 4.46, 0.12)
    add(0x343e41, x, y + 0.29, z, 0.29, 0.61, 0.29)
    add(0xffc241, x, y + 0.83, z, 0.16, 0.2, 0.16)
    add(0x414c52, x + s * 0.7, y + 4.4, z, 1.5, 0.1, 0.12)
    add(0xe2dec9, x + s * 1.44, y + 4.34, z, 0.73, 0.17, 0.37)
  }
  if (lot.water) waterfront(lot, props, crown)
  else
    for (const [u, v] of lot.park
      ? [
          [12, 11],
          [17, 16],
          [28, 10],
          [38.7, 20],
          [29, 30],
          [36, 37],
          [8, 22],
        ]
      : [
          [7.5, 18],
          [40.5, 31],
        ]) {
      const x = lot.x + u,
        z = lot.z + v,
        y = streetHeight(x, z, lot.seed)
      if (lot.props.some((p) => Math.hypot(x - p.x, z - p.z) < 2.3)) continue
      add(0x534839, x, y + 1.2, z, 0.24, 2.4, 0.24)
      add(0x475e42, x, y + 2.89, z, 1.71, 1.58, 1.7, 0, 0.5, 0.5, crown)
      add(0x71814a, x + 0.25, y + 3.76, z - 0.2, 1.22, 1.39, 1.16, 0, 0.32, 0, crown)
    }
  if (lot.layout === 'bend') {
    for (let n = 2; n < 9; n++) {
      const a = (n * Math.PI) / 20,
        x = lot.x + (lot.variant & 8 ? 1 : -1) * 19 * Math.cos(a) + (lot.variant & 8 ? 0 : 48)
      const z = lot.z + 19 * Math.sin(a)
      add(
        n % 2 ? 0xe19a32 : 0x353b40,
        x,
        streetHeight(x, z, lot.seed) + 0.38,
        z,
        0.36,
        0.76,
        2.89,
        0,
        (lot.variant & 8 ? -1 : 1) * a,
      )
    }
  }
  if (lot.ramp)
    for (const u of [0.65, 5.35]) {
      for (let j = 23; j <= 31; j++) {
        const x = lot.x + u,
          z = lot.z + j
        const h = ground(lot.x + 3, z, lot.seed) - streetHeight(x, z, lot.seed)
        add(
          j % 2 ? 0xf3b52f : 0x30353c,
          x,
          streetHeight(x, z, lot.seed) + h / 2,
          z,
          0.32,
          h + 0.09,
          1.02,
        )
      }
    }
  if (lot.garage)
    for (const s of [-1, 1]) {
      const x = lot.garage.x + s * 4.8,
        z = lot.garage.z - 2
      const y = streetHeight(x, z, lot.seed)
      add(0x29393d, x, y + 1.45, z, 0.42, 3.1, 0.42)
      add(0x47ffe4, x, y + 2.9, z, 0.47, 0.8, 0.47)
    }
  const kit = new T.Group()
  if (lot.kit) {
    const pack = new Batch()
    pack.add(0x153b32, 0, 0.33, 0, 1.64, 0.66, 1.32)
    pack.add(0x20be69, 0, 0.68, 0, 1.68, 0.27, 1.36)
    for (const side of [-1, 1]) {
      pack.add(0x182831, 0.59 * side, 0.43, 0, 0.13, 0.89, 1.42)
      pack.add(0xb8ffb0, 0, 0.41, 0.67 * side, 0.83, 0.12, 0.05)
    }
    pack.add(0xeefff6, 0, 0.84, 0, 0.93, 0.06, 0.28)
    pack.add(0xeefff6, 0, 0.84, 0, 0.28, 0.06, 0.93)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      pack.add(0x52ff9c, 1.15 * Math.sin(a), 0.12, 1.15 * Math.cos(a), 0.34, 0.07, 0.09, 0, a)
    }
    pack.finish(kit, streetFurniture)
    const { x, z } = lot.kit
    kit.position.set(x, ground(x, z, lot.seed) + 0.06, z)
    root.add(kit)
  }
  props.finish(root, streetFurniture)
  const models = scenery(lot, root, streetFurniture)
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.castShadow = true
  })
  return {
    root,
    buildings,
    models,
    garage: lot.garage,
    kit,
    dispose() {
      street.geometry.dispose()
      material.dispose()
      map.dispose()
      root.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose()
      })
      for (const b of buildings) b.material.dispose()
    },
  }
}
export function disposeDistrict() {
  stack.dispose()
  streetFurniture.dispose()
  crown.dispose()
  cube.dispose()
}
