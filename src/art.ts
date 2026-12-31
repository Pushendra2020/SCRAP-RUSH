import * as T from 'three'

export const cube = new T.BoxGeometry()
const tire = new T.CylinderGeometry(1, 1, 1, 24)
const materials = new Map<number, T.Material>()
export function box(
  parent: T.Object3D,
  color: number | T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  geo: T.BufferGeometry = cube,
) {
  if (typeof color === 'number') {
    if (!materials.has(color))
      materials.set(color, new T.MeshStandardMaterial({ color, metalness: 0.22, roughness: 0.6 }))
    color = materials.get(color)!
  }
  const mesh = new T.Mesh(geo, color)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  parent.add(mesh)
  return mesh
}
export function flat(color: number, opacity = 1) {
  return new T.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1 })
}

// Batch repeated parts (trim, wheels, architecture) into a draw per primitive.
export class Batch {
  parts = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: T.Color }[]>()
  add(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
    rx = 0,
    geo: T.BufferGeometry = cube,
  ) {
    const a = new T.Object3D()
    a.position.set(x, y, z)
    a.scale.set(w, h, d)
    a.rotation.order = 'YXZ'
    a.rotation.z = rz
    a.rotation.y = ry
    a.rotation.x = rx
    a.updateMatrix()
    if (!this.parts.has(geo)) this.parts.set(geo, [])
    this.parts.get(geo)!.push({ matrix: a.matrix, color: new T.Color(color) })
  }
  finish(parent: T.Group, material: T.Material) {
    for (const [geo, arr] of this.parts) {
      const mesh = new T.InstancedMesh(geo, material, arr.length)
      arr.forEach((a, i) => {
        mesh.setMatrixAt(i, a.matrix)
        mesh.setColorAt(i, a.color)
      })
      parent.add(mesh)
    }
  }
}

// Each section describes the height, half-width, front and rear of a bevelled panel.
// Duplicate edges per quad so the chamfers catch light independently.
function coachwork(sections: number[][]) {
  const points: number[] = []
  const rings = sections.map(([y, w, a, b, r]) => [
    [-w + r, y, a],
    [w - r, y, a],
    [w, y, a + r],
    [w, y, b - r],
    [w - r, y, b],
    [-w + r, y, b],
    [-w, y, b - r],
    [-w, y, a + r],
  ])
  for (let k = 1; k < rings.length; k++) {
    const lo = rings[k - 1],
      hi = rings[k]
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      points.push(...lo[i], ...hi[i], ...hi[j], ...lo[i], ...hi[j], ...lo[j])
    }
  }
  const top = rings.at(-1)!
  for (let i = 1; i < 7; i++) points.push(...top[0], ...top[i + 1], ...top[i])
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  mesh.computeVertexNormals()
  return mesh
}
const shell = coachwork([
  [0.53, 0.94, -2.06, 2.04, 0.18],
  [0.72, 1.05, -2.14, 2.15, 0.11],
  [0.995, 1.055, -2.14, 2.15, 0.12],
  [1.1, 0.985, -2.06, 2.09, 0.17],
])
const windows = coachwork([
  [1.115, 0.935, -1.12, 1.42, 0.1],
  [1.62, 0.825, -0.65, 0.98, 0.1],
])
const roof = coachwork([
  [1.6, 0.895, -0.745, 1.065, 0.12],
  [1.68, 0.87, -0.71, 1.035, 0.15],
  [1.72, 0.74, -0.62, 0.97, 0.15],
])
const vapor = new T.IcosahedronGeometry(1, 1)
export function car(paint: number, patrol = false) {
  const root = new T.Group(),
    body = new Batch()
  const add = body.add.bind(body)
  const dark = 0x171d23,
    steel = 0x536370,
    edge = 0xa7aba5,
    glass = 0x244355,
    trim = patrol ? 0xdc2435 : 0xffcd56
  const lights = flat(patrol ? 0xff3146 : 0xfff2bb),
    tail = flat(0xff3827)
  add(dark, 0, 0.46, 0, 2, 0.48, 4.38)
  box(
    root,
    new T.MeshStandardMaterial({ color: paint, roughness: 0.32, metalness: 0.28 }),
    0,
    0,
    0,
    1,
    1,
    1,
    shell,
  )
  const bonnet = new T.Group(),
    bumper = new T.Group(),
    axle = [new T.Group(), new T.Group()]
  root.add(bonnet, bumper, ...axle)
  const bonnetParts = new Batch(),
    hood = bonnetParts.add.bind(bonnetParts)
  bonnet.position.set(0, 1.1, -1.11)
  hood(paint, 0, 0.018, -0.47, 1.43, 0.05, 0.93)
  const wheels = [new Batch(), new Batch()]
  axle.forEach((group, i) => group.position.set(0, 0.47, i === 0 ? -1.38 : 1.38))
  const leftLamp = box(root, lights, -0.79, 0.88, -2.26, 0.41, 0.14, 0.04)
  add(dark, 0, 1.09, 0.21, 1.92, 0.14, 2.55)
  box(
    root,
    new T.MeshStandardMaterial({ color: glass, roughness: 0.15, metalness: 0.32 }),
    0,
    0,
    0,
    1,
    1,
    1,
    windows,
  )
  add(paint, 0, 0, 0, 1, 1, 1, 0, 0, 0, roof)
  add(dark, 0, 0.72, -2.16, 1.98, 0.39, 0.09)
  bumper.position.set(0, 0.44, -2.23)
  const bars = new Batch()
  bars.add(steel, 0, 0, 0, 2.26, 0.22, 0.23)
  bars.add(dark, 0, -0.13, -0.02, 2.11, 0.08, 0.25)
  bars.add(dark, 0, 0.23, -0.11, 1.16, 0.22, 0.16)
  bars.add(edge, 0, 0.13, -0.18, 0.62, 0.08, 0.06)
  for (const side of [-1, 1]) bars.add(edge, 0.94 * side, 0.045, -0.12, 0.21, 0.04, 0.02)
  if (!patrol) {
    // Wrap the leading corners in angled steel. Keep the lamps and orange center stripe exposed.
    for (const s of [-1, 1]) {
      bars.add(steel, s * 0.65, 0.23, -0.19, 0.16, 0.66, 0.17, 0, 0, -0.15)
      bars.add(edge, s * 0.65, 0.44, -0.285, 0.11, 0.075, 0.035)
      bars.add(dark, s * 0.91, -0.04, -0.18, 0.54, 0.34, 0.13, 0, -s * 0.27)
      hood(steel, s * 0.73, 0.065, -0.48, 0.33, 0.13, 0.95, 0, s * 0.06)
      for (const z of [-1.39, 1.39]) {
        add(dark, s * 1.05, 1.125, z, 0.45, 0.17, 1.34)
        add(steel, s * 1.06, 1.226, z, 0.38, 0.065, 1.19)
        for (const end of [-1, 1]) add(edge, s * 1.155, 1.27, z + end * 0.46, 0.075, 0.04, 0.075)
      }
      add(steel, s * 1.075, 0.86, 0, 0.145, 0.54, 1.35, s * 0.12)
      add(paint, s * 1.156, 0.92, 0, 0.045, 0.25, 1.18)
      add(dark, s * 0.8, 1.685, 0.16, 0.11, 0.18, 1.72)
      add(steel, s * 0.74, 1.44, -0.86, 0.16, 0.085, 0.7, 0, 0, -0.82)
      add(dark, s * 0.91, 1.37, 0.24, 0.11, 0.56, 0.14)
    }
    bars.add(steel, 0, 0.54, -0.23, 1.46, 0.105, 0.15)
    for (let i = 0; i < 4; i++) add(steel, 0, 1.24 + i * 0.095, 1.39 - i * 0.084, 1.67, 0.065, 0.14)
  }
  bars.finish(bumper, new T.MeshStandardMaterial({ metalness: 0.48, roughness: 0.48 }))
  for (let i = 0; i < 4; i++) add(steel, 0, 0.69 + 0.075 * i, -2.222, 1.04, 0.03, 0.03)
  for (const s of [-1, 1]) {
    hood(trim, s * 0.23, 0.05, -0.47, 0.32, 0.014, 0.93)
    hood(dark, s * 0.48, 0.05, -0.47, 0.04, 0.016, 0.93)
    add(trim, s * 0.23, 1.107, 1.76, 0.32, 0.016, 0.74)
    // Window seals, wipers, sills and shut lines.
    add(0x809ba0, s * 0.36, 1.295, -0.982, 0.59, 0.022, 0.027, 0, -0.08, 0.75)
    add(dark, s * 0.37, 1.18, -1.083, 0.57, 0.024, 0.035, 0, -0.08, 0.75)
    add(steel, s * 0.92, 1.15, 0.15, 0.066, 0.058, 2.36)
    for (const z of [-0.74, 0.61]) add(dark, s * 1.059, 0.85, z, 0.014, 0.42, 0.022)
    add(0x9dacaf, s * 1.065, 0.925, 0.41, 0.022, 0.05, 0.206)
    add(0x29353c, s * 0.35, 1.14, 1.62, 0.59, 0.035, 0.085)
    for (let i = 0; i < 3; i++)
      add(0x43565d, s * 0.31, 1.19 + i * 0.12, 1.374 - i * 0.105, 0.57, 0.019, 0.02, 0, 0, -0.72)
    add(paint, s * 0.905, 1.375, -0.86, 0.108, 0.72, 0.1, 0, 0, 0.55)
    add(paint, s * 0.905, 1.375, 1.17, 0.108, 0.71, 0.1, 0, 0, -0.49)
    add(dark, s * 0.91, 1.36, 0.36, 0.08, 0.6, 0.12)
    add(dark, s * 1.09, 1.24, -0.73, 0.29, 0.125, 0.16)
    add(dark, s * 1.07, 0.55, 0, 0.2, 0.17, 1.63)
    add(steel, s * 1.16, 0.6, 0, 0.06, 0.04, 1.57)
    add(dark, s * 1.045, 0.95, 0.43, 0.04, 0.045, 0.22)
    add(dark, s * 0.52, 0.67, -2.35, 0.13, 0.59, 0.14)
    add(dark, s * 0.79, 0.86, -2.18, 0.53, 0.32, 0.135)
    if (s === 1) box(root, lights, s * 0.79, 0.88, -2.26, 0.41, 0.14, 0.04)
    box(root, tail, s * 0.78, 0.91, 2.15, 0.46, 0.13, 0.06)
    add(steel, s * 0.8, 0.41, 2.24, 0.3, 0.19, 0.36)
    for (let i = 0; i < 4; i++) add(dark, s * 0.79, 1.113, -1.29 - i * 0.117, 0.33, 0.04, 0.056)
    for (const z of [-1.38, 1.38]) {
      const rim = wheels[z < 0 ? 0 : 1]
      const spin = rim.add.bind(rim)
      spin(dark, s * 1.07, 0, 0, 0.473, 0.47, 0.473, Math.PI / 2, 0, 0, tire)
      spin(steel, s * 1.31, 0, 0, 0.317, 0.055, 0.317, Math.PI / 2, 0, 0, tire)
      spin(dark, s * 1.345, 0, 0, 0.26, 0.05, 0.26, Math.PI / 2, 0, 0, tire)
      spin(edge, s * 1.38, 0, 0, 0.11, 0.053, 0.11, Math.PI / 2, 0, 0, tire)
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10
        spin(0x25292c, s * 1.08, 0.461 * Math.cos(a), 0.461 * Math.sin(a), 0.473, 0.048, 0.078, 0, 0, a)
        if (i % 2 === 0)
          spin(steel, s * 1.37, 0.188 * Math.cos(a), 0.188 * Math.sin(a), 0.033, 0.18, 0.062, 0, 0, a)
      }
      add(dark, s * 1.095, 1.021, z, 0.49, 0.16, 1.17)
      add(paint, s * 1.095, 1.096, z, 0.48, 0.08, 1.13)
      for (const q of [-1, 1])
        add(steel, s * 1.09, 0.934, z + q * 0.57, 0.49, 0.14, 0.31, 0, 0, q * 0.65)
    }
  }
  add(dark, 0, 1.28, 1.92, 2.16, 0.1, 0.32)
  for (const s of [-1, 1]) add(steel, s * 0.74, 1.2, 1.92, 0.09, 0.24, 0.13)
  const finish = new T.MeshStandardMaterial({ metalness: 0.21, roughness: 0.48 })
  body.finish(root, finish)
  bonnetParts.finish(bonnet, finish)
  wheels.forEach((w, i) => w.finish(axle[i], finish))
  const scrapes = new T.Group(),
    cracks = new T.Group(),
    burn = new T.Group()
  root.add(scrapes, cracks, burn)
  const scoring = new Batch(),
    glassMarks = new Batch(),
    soot = new Batch()
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      scoring.add(
        i % 2 ? 0x3d4244 : 0xded9be,
        side * (patrol ? 1.065 : 1.19),
        0.74 + i * 0.052,
        -0.34 + 0.1 * i,
        0.022,
        0.026,
        0.7 + i * 0.17,
        0,
        0,
        0.08,
      )
      scoring.add(
        0x3d3b38,
        side * (0.92 + i * 0.07),
        1.145,
        -1.59 + 0.11 * i,
        0.31,
        0.018,
        0.05,
        0,
        0.36,
      )
    }
    soot.add(0x40362e, side * 1.09, 1.15, 1.35, 0.41, 0.024, 0.78, 0, 0.1)
  }
  // Radiating fractures follow the inclined front glass.
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7
    glassMarks.add(0xb9ced1, 0.28 + 0.12 * Math.cos(a), 0.12 * Math.sin(a), 0, 0.245, 0.018, 0.012, a)
  }
  cracks.rotation.x = 0.75
  cracks.position.set(0, 1.389, -0.887)
  for (let i = 0; i < 6; i++)
    soot.add(
      i % 2 ? 0x392f28 : 0x51443a,
      -0.67 + 0.155 * i,
      1.737,
      0.76 + 0.08 * Math.cos(i),
      0.32,
      0.021,
      0.25,
      0,
      0.6 * i,
    )
  scoring.finish(scrapes, finish)
  glassMarks.finish(cracks, finish)
  soot.finish(burn, finish)
  const smoke = Array.from({ length: 5 }, () => box(root, flat(0x343938, 0.5), 0, 0, 0, 1, 1, 1, vapor))
  for (const puff of smoke) puff.visible = false
  function condition(ratio: number, time: number, reduced: boolean, velocity: number) {
    const damage = ratio <= 0.25 ? 3 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 1 : 0
    scrapes.visible = damage >= 1
    cracks.visible = damage >= 2
    burn.visible = damage === 3
    leftLamp.visible = damage < 2
    bumper.rotation.z = 0.045 * damage
    bumper.position.y = 0.44 - damage * 0.055
    bonnet.rotation.x = damage < 2 ? 0 : damage === 2 ? 0.17 : 0.35
    bonnet.rotation.z = damage < 2 ? 0 : -0.065
    for (let i = 0; i < smoke.length; i++) {
      const puff = smoke[i]
      puff.visible = !reduced && damage >= 2 && (damage === 3 || i < 2)
      if (!puff.visible) continue
      const age = (time * 1.22 + i * 0.4) % 1
      const radius = 0.14 + age * 0.38
      puff.position.set(
        -0.4 + 0.23 * Math.cos(i + age * 5),
        1.42 + age * 2.3,
        -1.67 + age * (0.6 + velocity * 0.18),
      )
      puff.scale.set(radius, radius * 1.15, radius)
      puff.material.opacity = (damage === 3 ? 0.68 : 0.4) * (1 - age)
    }
  }
  condition(1, 0, true, 0)
  const turret = new T.Group()
  turret.position.y = 1.74
  root.add(turret)
  box(turret, dark, 0, 0.04, 0, 0.51, 0.16, 0.51, tire)
  box(turret, steel, 0, 0.19, 0, 0.74, 0.32, 0.78)
  const emitter = new T.Group()
  turret.add(emitter)
  box(emitter, dark, 0, 0.22, -0.79, 0.29, 0.25, 1.18)
  box(emitter, steel, 0, 0.22, -1.29, 0.38, 0.34, 0.36)
  box(emitter, patrol ? lights : flat(0x64f5ff), 0, 0.22, -1.48, 0.24, 0.16, 0.025)
  for (const s of [-1, 1]) {
    box(turret, paint, s * 0.37, 0.23, 0.015, 0.13, 0.29, 0.72)
    box(turret, trim, s * 0.31, 0.392, 0, 0.11, 0.04, 0.63)
  }
  if (patrol) box(root, tail, 0, 1.79, 0.82, 1.55, 0.13, 0.15)
  // Pooled hardpoints. Swapping equipment never allocates new GPU resources in a run.
  const rapid = new T.Group(),
    heavy = new T.Group(),
    pulse = new T.Group(),
    engine = new T.Group(),
    armor = new T.Group(),
    radiator = new T.Group(),
    tires = new T.Group()
  turret.add(rapid, heavy, pulse)
  root.add(engine, armor, radiator, tires)
  const teal = flat(0x4bfde7)
  for (const s of [-1, 1]) {
    box(rapid, steel, 0.46 * s, 0.23, -0.38, 0.43, 0.43, 1.22)
    box(rapid, dark, 0.46 * s, 0.24, -1.41, 0.235, 0.235, 1.17)
    box(rapid, steel, 0.46 * s, 0.24, -1.87, 0.32, 0.32, 0.31)
    box(rapid, lights, 0.46 * s, 0.24, -2.04, 0.18, 0.18, 0.04)
    box(rapid, trim, 0.46 * s, 0.46, -0.73, 0.33, 0.05, 0.12)
    box(rapid, dark, 0.68 * s, 0.19, 0.18, 0.31, 0.39, 0.72)
    box(pulse, teal, s * 0.58, 0.19, -0.76, 0.19, 0.21, 1.56)
    box(pulse, dark, s * 0.54, 0.24, -0.1, 0.4, 0.47, 0.7)
    box(armor, steel, s * 1.21, 0.86, 0, 0.32, 0.65, 3.98)
    box(armor, edge, s * 1.35, 1.19, 0, 0.11, 0.09, 3.96)
    for (const z of [-1.38, 1.38])
      box(tires, dark, 1.31 * s, 0.47, z, 0.51, 0.14, 0.51, tire).rotation.z = Math.PI / 2
    box(engine, dark, s * 0.57, 1.22, -1.58, 0.5, 0.25, 0.7)
    box(engine, trim, s * 0.57, 1.24, -1.94, 0.4, 0.13, 0.04)
  }
  for (let i = -3; i <= 3; i++) box(radiator, teal, i * 0.18, 1.21, 1.66, 0.08, 0.19, 0.54)
  box(heavy, dark, 0, 0.28, -0.73, 0.76, 0.53, 2.49)
  box(heavy, steel, 0, 0.28, -1.99, 0.96, 0.64, 0.53)
  box(heavy, trim, 0, 0.28, -2.27, 0.56, 0.27, 0.03)
  for (const z of [-0.54, -0.93, -1.33]) box(pulse, teal, 0, 0.23, z, 0.91, 0.42, 0.09)
  const attachments = { rapid, heavy, pulse, engine, armor, radiator, tires }
  for (const group of Object.values(attachments)) group.visible = false
  const shadow = new T.Group()
  box(shadow, flat(0x060b11, 0.47), 0, 0, 0, 2.51, 0.012, 4.52)
  box(shadow, flat(0x060b11, 0.2), 0.16, -0.007, 0.14, 2.83, 0.009, 4.83)
  root.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = true
  })
  for (const puff of smoke) puff.castShadow = false
  return {
    root,
    turret,
    emitter,
    shadow,
    attachments,
    condition,
    axle,
    smoke,
    bonnet,
    bumper,
    scrapes,
    cracks,
    burn,
    leftLamp,
  }
}
