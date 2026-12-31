import { equipped, type Build, type Offer } from './equipment.ts'
import { hazards } from './environment.ts'
import { durability } from './props.ts'
import { maxPatrols } from './encounters.ts'
import * as T from 'three'
import { car, box, flat } from './art.ts'
import { districtArt, disposeDistrict } from './district.ts'
import { Run, combat } from './game.ts'
import { speed, type Vehicle } from './physics.ts'
import { clamp, ground, streetHeight, intersection, type Lot, type Point } from './world.ts'

const mix = (a: number, b: number, t: number) => a + (b - a) * t
type Model = ReturnType<typeof car>
// Pitch 39 degrees from horizontal, yaw 24 degrees off the street axis.
const slope = Math.tan((39 * Math.PI) / 180),
  yawOffset = (24 * Math.PI) / 180
const rayX = Math.sin(yawOffset) / slope,
  rayZ = Math.cos(yawOffset) / slope
function fit(model: Model, build: Build) {
  model.emitter.visible = build.weapon === 'starter'
  const mods = model.attachments
  for (const key of ['pulse', 'rapid', 'heavy'] as const) mods[key].visible = build.weapon === key
  for (const key of ['armor', 'engine', 'tires', 'radiator'] as const) mods[key].visible = build[key]
}
function pose(model: Model, v: Vehicle, t: number, aim: number) {
  const floor = (x: number, z: number) => ground(x, z, v.seed)
  const x = mix(v.previous.x, v.x, t),
    z = mix(v.previous.z, v.z, t),
    y = mix(v.previous.y, v.y, t)
  const yaw = mix(v.previous.yaw, v.yaw, t)
  const sx = Math.sin(yaw),
    cz = Math.cos(yaw)
  const { root, shadow, turret } = model
  root.position.set(x, y + 0.045, z)
  root.rotation.order = 'YXZ'
  root.rotation.y = -yaw
  const pitch = Math.atan((floor(x + sx, z - cz) - floor(x - sx, z + cz)) * 0.5)
  const bank = Math.atan((floor(x + cz, z + sx) - floor(x - cz, z - sx)) * 0.5)
  root.rotation.x = v.airborne ? clamp(v.vy * 0.035, -0.32, 0.3) : clamp(pitch, -0.44, 0.44)
  root.rotation.z =
    (v.airborne ? 0 : clamp(bank, -0.29, 0.29)) + clamp(-v.rate * speed(v) * 0.0018, -0.1, 0.1)
  const gap = Math.max(0, y - floor(x, z))
  const scale = 1 - Math.min(0.48, gap * 0.095)
  shadow.scale.set(scale, 1, scale)
  shadow.position.set(x, floor(x, z) + 0.06, z)
  shadow.rotation.order = 'YXZ'
  shadow.rotation.y = -yaw
  shadow.rotation.x = pitch
  shadow.rotation.z = bank
  for (const axle of model.axle) axle.rotation.x = v.roll
  turret.rotation.y = yaw - aim
  turret.position.x = 0
  turret.position.z = v.flash > 0 ? 0.06 : 0
}

export class View {
  renderer: T.WebGLRenderer
  workshop = new T.Scene()
  preview = car(0xff6817)
  offer?: Offer
  quality: 'low' | 'medium' | 'high' = 'high'
  scene = new T.Scene()
  camera = new T.OrthographicCamera()
  player = car(0xff6817)
  patrols = Array.from({ length: maxPatrols }, () => ({
    model: car(0x9b2632, true),
    warning: box(this.scene, flat(0xff623a, 0.74), 0, 0, 0, 0.125, 0.1, 1),
    blast: box(this.scene, flat(0xffd299), 0, 0, 0, 0.34, 0.32, 1),
  }))
  tiles = new Map<Lot, ReturnType<typeof districtArt>>()
  look = { x: 0, z: 0 }
  zoom = 0
  seed = 0
  sun = new T.DirectionalLight(0xffe1b8, 2.62)
  core = flat(0xffffff, 0.96)
  glow = flat(0x54f3ff, 0.4)
  beam = box(this.scene, this.core, 0, 0, 0, 1, 1, 1)
  halo = box(this.scene, this.glow, 0, 0, 0, 1, 1, 1)
  muzzle = box(this.scene, this.core, 0, 0, 0, 1, 1, 1, new T.IcosahedronGeometry(1, 0))
  flare = box(this.scene, this.glow, 0, 0, 0, 1, 1, 1, new T.IcosahedronGeometry(1, 0))
  pickups = Array.from({ length: combat.lootCap }, () => {
    const root = new T.Group()
    const gold = flat(0xffc21b)
    for (const s of [-1, 1]) box(root, gold, s * 0.23, 0, 0, 0.3, 0.87, 0.66).rotation.z = -0.32
    box(root, flat(0xffedac), 0, 0.04, 0, 1.06, 0.19, 0.77)
    const trail = box(this.scene, flat(0xffca39, 0.65), 0, 0, 0, 0.145, 0.145, 1)
    this.scene.add(root)
    return { root, trail }
  })
  chunks = Array.from({ length: hazards.debris }, (_, i) =>
    box(this.scene, [0x454341, 0xd28e35, 0x7c888b][i % 3], 0, 0, 0, 0.16 + 0.09 * (i % 3), 0.14, 0.39),
  )
  rings = Array.from({ length: hazards.rings }, () =>
    box(this.scene, flat(0xff5426, 0.84), 0, 0, 0, 1, 1, 1, new T.RingGeometry(0.96, 1, 48)),
  )
  explosions = Array.from({ length: maxPatrols }, () => {
    const flame = box(
      this.scene,
      flat(0xffb334, 0.88),
      0,
      0,
      0,
      1,
      1,
      1,
      new T.IcosahedronGeometry(1, 1),
    )
    const smoke = box(
      this.scene,
      flat(0x413a35, 0.51),
      0,
      0,
      0,
      1,
      1,
      1,
      new T.IcosahedronGeometry(1, 0),
    )
    return { flame, smoke }
  })
  particles = Array.from({ length: 48 }, () => {
    const group = new T.Group()
    const skid = flat(0x151a1f, 0.53),
      spark = flat(0xffcc4a)
    for (const x of [-1, 1]) box(group, skid, x, 0, 0.64, 0.24, 0.02, 1.52)
    const sparks = new T.Group()
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      box(sparks, spark, Math.sin(a), 0.3 + (i % 3) * 0.42, Math.cos(a), 0.14, 0.15, 0.48).rotation.y = a
    }
    this.scene.add(group, sparks)
    return { group, sparks, spark }
  })
  constructor(renderer: T.WebGLRenderer) {
    this.renderer = renderer
    const keyLight = new T.DirectionalLight(0xffe5c8, 2.35)
    keyLight.position.set(-4, 9, -6)
    const rim = new T.DirectionalLight(0x7bdfff, 1.35)
    rim.position.set(-3, 2, 7)
    this.workshop.background = new T.Color(0x101b23)
    this.workshop.add(
      keyLight,
      rim,
      new T.HemisphereLight(0xf5f9ff, 0x839392, 1.45),
      this.preview.root,
      this.preview.shadow,
    )
    this.preview.shadow.position.y = 0.02
    const base = new T.CylinderGeometry(1, 1, 1, 64)
    box(this.workshop, 0x2b373f, 0, -0.11, 0, 3.13, 0.2, 3.13, base)
    box(this.workshop, flat(0x55d4c9), 0, -0.23, 0, 3.12, 0.06, 3.12, base)
    box(this.workshop, 0x192127, 0, -0.42, 0, 3.08, 0.32, 3.08, base)
    for (const s of [-1, 1])
      for (let i = -3; i <= 3; i++)
        box(this.workshop, 0xb4ae86, 2 * s, 0, i * 0.48, 0.28, 0.01, 0.08).rotation.y = 0.4
    this.scene.background = new T.Color(0x657476)
    const key = this.sun
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
    }
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 0.5, far: 120 })
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.bias = -0.00035
    key.shadow.normalBias = 0.045
    this.scene.add(key.target)
    key.position.set(-7, 12, -4)
    this.scene.add(
      this.player.root,
      this.player.shadow,

      key,
      new T.HemisphereLight(0xe4f3ff, 0xc2b6ac, 1.85),
    )
    for (const { model } of this.patrols) this.scene.add(model.root, model.shadow)
    this.camera.near = 0.1
    this.camera.far = 180
  }
  reset() {
    this.look = { x: 0, z: 0 }
    this.zoom = 0
  }
  // Project through the chassis-height plane, iterating against the actual street slope.
  aim(x: number, y: number) {
    const v = new T.Vector3((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight, 0).unproject(
      this.camera,
    )
    // Find the first crossing on a bounded ray. This also resolves the steep back of a ramp.
    const at = (h: number) => ({ x: v.x + (h - v.y) * rayX, z: v.z + (h - v.y) * rayZ })
    let lo = -12,
      hi = 16
    for (let h = 15.5; h >= -12; h -= 0.5) {
      const p = at(h)
      if (h <= ground(p.x, p.z, this.seed) + 1) {
        lo = h
        hi = h + 0.5
        break
      }
    }
    for (let i = 0; i < 9; i++) {
      const h = (lo + hi) / 2,
        p = at(h)
      if (h < ground(p.x, p.z, this.seed) + 1) lo = h
      else hi = h
    }
    return at((hi + lo) * 0.5)
  }
  screen(p: Point, height: number) {
    const v = new T.Vector3(p.x, height, p.z).project(this.camera)
    return { x: ((v.x + 1) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 }
  }
  draw(run: Run, menu: boolean, reduced: boolean, t = 1, delta = 0) {
    const c = this.camera,
      p = run.player,
      ratio = innerWidth / innerHeight
    this.seed = run.seed
    this.pace(delta)
    if (run.bayOpen && innerWidth >= 1150) {
      const build = this.offer ? equipped(run.build, this.offer) : run.build
      fit(this.preview, build)
      const ratioHP = p.hp / run.equipment.maxHP
      this.preview.condition(this.offer === 'repair' ? Math.min(1, ratioHP + 0.35) : ratioHP, 0, true, 0)
      const width = Math.max(19.4, 5.6 * ratio)
      c.left = -width * 0.18
      c.right = c.left + width
      c.top = width / (2 * ratio)
      c.bottom = -c.top
      c.position.set(-9, 7, -11)
      c.lookAt(0, 1, 0)
      c.updateProjectionMatrix()
      this.renderer.render(this.workshop, c)
      return
    }
    const simple = reduced || this.quality === 'low'
    this.player.condition(p.hp / run.equipment.maxHP, run.elapsed, simple, speed(p))
    const floor = (x: number, z: number) => ground(x, z, this.seed)
    for (const [lot, visual] of this.tiles) {
      if (run.map.lots.get(lot.key) !== lot || visual.garage !== lot.garage) {
        this.scene.remove(visual.root)
        visual.dispose()
        this.tiles.delete(lot)
      }
    }
    for (const lot of run.map.lots.values())
      if (!this.tiles.has(lot)) {
        const art = districtArt(lot)
        this.tiles.set(lot, art)
        this.scene.add(art.root)
      }
    for (const tile of this.tiles.values())
      for (const { b, material } of tile.buildings) {
        const hides = (q: Point) => {
          const rise = b.height + 5 + streetHeight(b.x, b.z, run.seed) - floor(q.x, q.z)
          return rise > 0 && intersection(q, { x: q.x + rayX * rise, z: q.z + rayZ * rise }, b, 1.25) < 1
        }
        const fade = !menu && (hides(p) || run.enemies.some(hides))
        if (material.transparent !== fade) {
          material.transparent = fade
          material.opacity = fade ? 0.12 : 1
          material.depthWrite = !fade
          material.needsUpdate = true
        }
      }
    for (const [lot, tile] of this.tiles) {
      tile.kit.visible = !!lot.kit
      if (lot.kit)
        tile.kit.position.y =
          floor(lot.kit.x, lot.kit.z) + 0.15 + (reduced ? 0 : Math.sin(run.elapsed * 3) * 0.1)
    }
    for (const tile of this.tiles.values())
      for (const { prop, model, base } of tile.models) {
        base.visible = !!prop.hp
        model.rotation.z = prop.hp < durability[prop.kind].hp ? 0.095 : 0
      }
    const smooth = 1 - Math.exp(-delta * 5)
    this.zoom = mix(this.zoom, reduced ? 0 : Math.min(3, speed(p) * 0.11), smooth)
    this.look.x = mix(this.look.x, reduced ? 0 : p.vx * 0.24, smooth)
    this.look.z = mix(this.look.z, reduced ? 0 : p.vz * 0.24, smooth)
    const span = menu
      ? Math.max(3.05, 5.12 / ratio)
      : Math.min(17, Math.max(13.5, 20 / ratio)) + this.zoom
    const halfWidth = Math.min(span * ratio, menu ? 10 : 29)
    c.top = halfWidth / ratio
    c.bottom = -c.top
    c.right = halfWidth
    c.left = -c.right
    if (menu) {
      const offset = c.right * 0.39
      const x = 3 + offset * 0.76,
        z = 14 - offset * 0.65,
        y = floor(3, 14)
      this.player.shadow.scale.set(1, 1, 1)
      this.player.root.position.set(3, y + 0.04, 14)
      this.player.root.rotation.x = Math.atan((floor(3, 13) - floor(3, 15)) * 0.5)
      this.player.root.rotation.y = 0
      this.player.root.rotation.z = 0
      this.player.turret.position.set(0, 1.74, 0)
      this.player.turret.rotation.y = 0.1
      this.player.shadow.position.set(3, y + 0.043, 14)
      this.player.shadow.rotation.x = Math.atan((floor(3, 13) - floor(3, 15)) * 0.5)
      this.player.shadow.rotation.y = 0
      this.player.shadow.rotation.z = 0
      c.position.set(x - 18, y + 10, z - 21)
      c.lookAt(x, y + 1, z)
    } else {
      pose(this.player, p, t, run.aim)
      const x = this.player.root.position.x + this.look.x,
        z = this.player.root.position.z + this.look.z
      const y = streetHeight(p.x, p.z, run.seed) + 0.8
      c.position.set(x + rayX * 45, y + 45, z + rayZ * 45)
      c.lookAt(x, y, z)
    }
    c.updateProjectionMatrix()
    const lx = menu ? 3 : p.x,
      lz = menu ? 14 : p.z,
      ly = streetHeight(lx, lz, run.seed)
    this.sun.position.set(lx - 30, ly + 42, lz - 22)
    this.sun.target.position.set(lx, ly, lz)
    fit(this.player, run.build)
    this.patrols.forEach(({ model, warning, blast }, i) => {
      const e = run.enemies[i]
      model.root.visible = model.shadow.visible = !!e && !menu
      warning.visible = !!e && e.windup > 0 && !menu
      blast.visible = !!e && e.shot > 0 && !menu
      if (!e) return
      model.condition(e.hp / e.maxHP, run.elapsed, simple, speed(e))
      model.attachments.heavy.visible = e.kind === 'gunner'
      model.attachments.armor.visible = e.kind === 'rammer'
      model.attachments.engine.visible = e.kind === 'rammer'
      const aim = e.kind === 'gunner' ? Math.atan2(p.x - e.x, e.z - p.z) : e.yaw
      pose(model, e, t, e.windup > 0 || e.shot > 0 ? Math.atan2(e.lock.x - e.x, e.z - e.lock.z) : aim)
      if (warning.visible || blast.visible) {
        const line = warning.visible ? warning : blast
        const y = floor(e.lock.x, e.lock.z) + 0.85
        line.position.set((e.x + e.lock.x) / 2, (e.y + 1.8 + y) / 2, (e.z + e.lock.z) / 2)
        line.scale.z = Math.hypot(e.x - e.lock.x, e.z - e.lock.z, e.y + 1.8 - y)
        line.lookAt(e.lock.x, y, e.lock.z)
      }
    })
    this.beam.visible = this.halo.visible = this.muzzle.visible = !!run.trace && !menu
    this.flare.visible = this.beam.visible && !!run.trace?.hit
    if (run.trace) {
      const { x, y, z, end, life } = run.trace
      const dx = end.x - x,
        dz = end.z - z,
        dy = floor(end.x, end.z) + 1 - y
      const weapon = run.trace.weapon
      const twin = weapon === 'rapid',
        heavy = weapon === 'heavy'
      const remaining = life / run.trace.duration
      if (!simple) {
        const kick = remaining * remaining * (heavy ? 0.29 : 0.1)
        this.player.turret.position.x = -kick * Math.sin(run.aim - p.yaw)
        this.player.turret.position.z += kick * Math.cos(run.aim - p.yaw)
      }
      const width = heavy ? 0.32 : twin ? 0.11 : weapon === 'pulse' ? 0.2 : 0.12
      this.core.color.set(twin ? 0xffed99 : heavy ? 0xffdbc1 : 0xf0ffff)
      this.glow.color.set(
        { rapid: 0xff940f, heavy: 0xff5317, pulse: 0x26ff93, starter: 0x17dcff }[weapon],
      )
      this.core.opacity = 0.4 + 0.6 * remaining
      this.glow.opacity = 0.17 + 0.33 * remaining
      // Tracers travel with the shot. Energy weapons leave a full-length luminous trail.
      const fraction = twin ? 0.34 : 1
      const center = twin ? 1 - fraction / 2 - remaining * 0.59 : 0.5
      for (const mesh of [this.beam, this.halo]) {
        const w = width * (mesh === this.beam ? 1 : 3.4) * (0.5 + 0.5 * remaining)
        mesh.position.set(x + dx * center, y + dy * center, z + dz * center)
        mesh.scale.set(w, w, Math.hypot(dx, dy, dz) * fraction)
        mesh.lookAt(end.x, y + dy, end.z)
      }
      const flash = (reduced ? 0.5 : 1) * remaining * (heavy ? 0.83 : 0.47)
      this.muzzle.position.set(x, y, z)
      this.muzzle.scale.set(flash, flash, flash)
      this.flare.position.set(end.x, y + dy, end.z)
      const radius = (heavy ? 1.2 : 0.72) * remaining
      this.flare.scale.set(radius, radius, radius)
    }
    this.pickups.forEach(({ root, trail }, i) => {
      const l = run.loot[i]
      root.visible = !!l && !menu
      trail.visible = root.visible && !!l.duration && !reduced
      if (!l) return
      const lift = reduced ? 0 : 1.7 * Math.sin(Math.PI * l.progress) + 0.15 * Math.sin(run.elapsed * 4)
      const y = floor(l.x, l.z) + 0.89 + lift
      root.position.set(l.x, y, l.z)
      root.rotation.y = run.elapsed * 2 + l.progress * 7
      if (trail.visible) {
        const dx = l.start.x - l.x,
          dz = l.start.z - l.z
        const len = Math.hypot(dx, dz)
        const f = Math.min(0.5, 1.3 / Math.max(0.01, len))
        trail.position.set(l.x + dx * f, y, l.z + dz * f)
        trail.rotation.y = Math.atan2(dx, dz)
        trail.scale.z = 2 * len * f
      }
    })
    this.chunks.forEach((m, i) => {
      const b = run.environment.debris[i]
      m.visible = !!b && !menu && !simple
      if (!m.visible) return
      const t = b.age / 0.72,
        r = t * (2.3 + Math.sin(b.angle * 4))
      const x = b.x + r * Math.sin(b.angle),
        z = b.z + r * Math.cos(b.angle)
      m.position.set(x, floor(x, z) + 0.13 + (0.8 + 5 * t) * (1 - t), z)
      m.rotation.x = 8 * t + b.angle
      m.rotation.y = 11 * t
      m.scale.y = 0.18 * (1 - t)
    })
    this.rings.forEach((m, i) => {
      const b = run.environment.rings[i]
      m.visible = !!b && !menu
      if (!m.visible) return
      const t = b.age / hazards.lifetime
      const radius = hazards.radius * (reduced ? 1 : 1 - (1 - t) ** 3)
      m.scale.set(radius, radius, 1)
      m.material.opacity = 0.85 * (1 - t)
      m.position.set(b.x, b.y + 0.35, b.z)
      m.rotation.order = 'ZXY'
      m.rotation.x = -Math.PI / 2 + Math.atan((floor(b.x, b.z - 3) - floor(b.x, b.z + 3)) / 6)
      m.rotation.z = Math.atan((floor(b.x + 3, b.z) - floor(b.x - 3, b.z)) / 6)
    })
    for (const { flame, smoke } of this.explosions) flame.visible = smoke.visible = false
    let wreck = 0
    this.particles.forEach(({ group, sparks, spark }, i) => {
      const f = run.effects[i]
      group.visible = !!f && f.kind === 'skid' && !menu
      sparks.visible = !!f && f.kind !== 'skid' && !menu
      if (!f) return
      if (group.visible) {
        group.position.set(f.x, f.y + 0.054, f.z)
        group.rotation.y = -f.yaw
        group.rotation.x = Math.atan((floor(f.x, f.z - 1) - floor(f.x, f.z + 1)) * 0.5)
      } else {
        if (!menu && f.kind === 'destroy' && wreck < this.explosions.length) {
          const { flame, smoke } = this.explosions[wreck++]
          const age = 1 - f.life / 0.4
          const expansion = Math.sin(Math.PI * age)
          flame.visible = true
          const r = simple ? 0.9 : 1.1 + expansion * 1.1
          flame.scale.set(r, r * 0.8, r)
          flame.material.opacity = 0.92 * (1 - age)
          flame.position.set(f.x, f.y + 0.96 + age, f.z)
          smoke.visible = !simple
          smoke.position.set(f.x + 0.65 * age, f.y + 1 + age * 3.2, f.z)
          smoke.scale.set(1.6 * age, 2 * age, 1.6 * age)
          smoke.material.opacity = 0.58 * expansion
        }
        const radius = (0.47 - f.life) * (f.kind === 'destroy' ? 13 : f.kind === 'wreck' ? 9 : 4)
        spark.color.set(
          f.kind === 'repair'
            ? 0x4bff97
            : f.kind === 'destroy'
              ? 0xff7424
              : f.kind === 'crash'
                ? 0xc6efff
                : 0xffcc4a,
        )
        sparks.position.set(f.x, f.y + 0.65, f.z)
        sparks.scale.set(radius, f.life * 4, radius)
      }
    })
    this.renderer.render(this.scene, c)
  }
  private samples = 0
  private seconds = 0
  private resolution = 1
  private priorQuality = this.quality
  // Use sustained slow frames to reduce only the 3D buffer. HUD and aiming stay in CSS pixels.
  private pace(delta: number) {
    if (delta <= 0) return
    this.seconds += delta
    this.samples++
    if (this.samples < 10 || this.seconds < 1) return
    const average = this.seconds / this.samples
    this.seconds = this.samples = 0
    const next =
      average > 0.037
        ? Math.max(0.65, this.resolution - 0.175)
        : average < 0.019
          ? Math.min(1, this.resolution + 0.05)
          : this.resolution
    if (next !== this.resolution) {
      this.resolution = next
      this.resize()
    }
  }
  resize() {
    if (this.priorQuality !== this.quality) {
      this.resolution = 1
      this.seconds = this.samples = 0
      this.priorQuality = this.quality
    }
    const low = this.quality === 'low'
    const filtered = this.quality === 'high' && this.resolution > 0.8
    this.sun.castShadow = !low
    if (this.renderer.shadowMap) {
      this.renderer.shadowMap.enabled = !low
      this.renderer.shadowMap.type = filtered ? T.PCFShadowMap : T.BasicShadowMap
    }
    const cap = low ? 0.88 : this.quality === 'medium' ? 1.25 : 1.5
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, cap) * this.resolution)
    this.renderer.setSize(innerWidth, innerHeight, false)
  }
  dispose() {
    for (const art of this.tiles.values()) {
      this.scene.remove(art.root)
      art.dispose()
    }
    this.tiles.clear()
    disposeDistrict()
    for (const scene of [this.scene, this.workshop])
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose()
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
    this.sun.shadow.dispose()
    this.renderer.dispose()
  }
}
