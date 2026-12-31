import { SpentSites } from './services.ts'
import { DamageHistory, populate, type Prop } from './props.ts'
export type Point = { x: number; z: number }
export type Block = Point & { w: number; d: number; height: number; style: number; water?: boolean }
export type Road = 'avenue' | 'street' | 'trail'
export type Zone = 'Foundry' | 'Heights' | 'Greenbelt'
export type Lot = Point & {
  blocks: Block[]
  props: Prop[]
  water?: 'river' | 'pond' | 'lake'
  park: boolean
  ramp: boolean
  key: string
  seed: number
  zone: Zone
  layout: string
  roads: Road[]
  garage: Point | null
  kit: Point | null
  variant: number
}
export const size = 48
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const offset = (v: number) => v - size * Math.round(v / size)
export function hash(i: number, j: number, seed: number) {
  let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ seed
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return (n ^ (n >>> 16)) >>> 0
}

const smooth = (u: number) => u * u * (3 - 2 * u)
function field(x: number, z: number, period: number, seed: number) {
  const i = Math.floor(x / period),
    j = Math.floor(z / period)
  const u = smooth(x / period - i),
    v = smooth(z / period - j)
  const row = (b: number) => ((1 - u) * hash(i, b, seed) + u * hash(i + 1, b, seed)) / 4294967296
  return (1 - v) * row(j) + v * row(j + 1)
}
// Long ridges and shorter rolling grades. One shared surface across all district boundaries.
function terrain(x: number, z: number, seed: number) {
  return (
    14 * (field(x + 52, z - 41, 112, seed ^ 531) - 0.5) +
    5 * (field(x - 17, z + 13, 54, seed ^ 951) - 0.5)
  )
}
const riverSpacing = 6,
  firstRiver = -2
export const riverRow = (j: number) => (j - firstRiver) % riverSpacing === 0
export function streetHeight(x: number, z: number, seed = 0) {
  const base = terrain(x, z, seed)
  // Ease the entire neighborhood into the floodplain. Even the tallest ridge
  // has a full block to descend before the raised deck starts.
  const period = riverSpacing * size
  const relative = z - (firstRiver + 0.5) * size
  const d = Math.abs(relative - period * Math.round(relative / period))
  if (d >= 72) return base
  const level = base * smooth(clamp((d - 20) / 52, 0, 1))
  if (d >= 21) return level
  const crown = smooth(clamp((21 - d) / 17, 0, 1))
  return level + 2.6 * crown * smooth(clamp((12 - Math.abs(offset(x))) / 6, 0, 1))
}
export function hasRamp(i: number, j: number, seed: number) {
  if (riverRow(j)) return false
  if (i === 0 && j === -1) return true
  if (Math.abs(i) + Math.abs(j) <= 1) return false
  return hash(i, j, seed ^ 7229) % 7 === 0
}
export function rampHeight(x: number, z: number, seed = 0) {
  const i = Math.floor(x / size),
    j = Math.floor(z / size)
  const u = x - i * size,
    v = z - j * size
  if (u > 6 || v < 20 || v > 32 || !hasRamp(i, j, seed)) return 0
  return 3.05 * clamp(Math.min((32 - v) / 9, (v - 20) / 3), 0, 1) * clamp(Math.min(u, 6 - u) / 1.5, 0, 1)
}
export const ground = (x: number, z: number, seed = 0) =>
  streetHeight(x, z, seed) + rampHeight(x, z, seed)

// Shared edge keys preserve connected arterial roads. Side streets occasionally give way to dirt.
function road(i: number, j: number, vertical: boolean, seed: number): Road {
  if (vertical && riverRow(j)) return 'avenue'
  if ((vertical ? i : j) % 3 === 0 || (vertical && hasRamp(i, j, seed))) return 'avenue'
  return hash(i, j, seed ^ (vertical ? 991 : 771)) % 4 === 0 ? 'trail' : 'street'
}
export function zoneAt(x: number, z: number, seed: number): Zone {
  const density = field(x + 85, z + 31, 126, seed ^ 81425)
  return density < 0.36 ? 'Greenbelt' : density > 0.63 ? 'Heights' : 'Foundry'
}
function bayAt(i: number, j: number, seed: number) {
  const cell = hash(Math.floor(i / 2), Math.floor(j / 2), seed ^ 14587)
  if ((i === 0 && j === 0) || ((i & 1) === (cell & 1) && (j & 1) === ((cell >>> 1) & 1)))
    return { x: i * size + 24, z: j * size + 42 }
  return null
}
function roadKit(i: number, j: number, seed: number) {
  // One kit per 2x2 region, on a clear road away from jump crests.
  if (Math.floor(i / 2) === 0 && Math.floor(j / 2) === -1)
    return i === 0 && j === -2 ? { x: 3, z: -60 } : null
  const n = hash(Math.floor(i / 2), Math.floor(j / 2), seed ^ 62679)
  if ((i & 1) !== (n & 1) || (j & 1) !== ((n >>> 1) & 1)) return null
  const u = n & 4 ? 12 : 36
  return n & 8 ? { x: i * size + 3, z: j * size + u } : { x: i * size + u, z: j * size + 3 }
}
export function makeLot(i: number, j: number, seed: number): Lot {
  const x = i * size,
    z = j * size,
    n = hash(i, j, seed ^ 22023)
  const start = i === 0 && j === 0
  const zone = start ? 'Foundry' : zoneAt(x + 24, z + 24, seed)
  const river = riverRow(j)
  const garden = (i === -1 && j === -1) || (i === 1 && j === -1)
  const park = river || garden || (!start && n % (zone === 'Greenbelt' ? 3 : 11) === 0)
  const roads = [
    road(i, j, false, seed),
    road(i + 1, j, true, seed),
    road(i, j + 1, false, seed),
    road(i, j, true, seed),
  ]
  const blocks: Block[] = []
  function add(u: number, v: number, w: number, d: number) {
    const r = hash(x + u, z + v, seed ^ 15231)
    blocks.push({
      x: x + u,
      z: z + v,
      w,
      d,
      height: zone === 'Heights' ? 10 + (r % 10) : zone === 'Foundry' ? 5 + (r % 5) : 4 + (r % 3),
      style: (r >>> 8) % 4,
    })
  }
  const layout = start
    ? 'square'
    : park
      ? 'grove'
      : (zone === 'Foundry'
          ? ['depot', 'yards', 'cut', 'works', 'square', 'bend']
          : zone === 'Heights'
            ? ['tower', 'court', 'square', 'cut', 'court', 'bend']
            : ['court', 'cut', 'grove', 'yards', 'square', 'bend'])[(n >>> 5) % 6]
  const water = river
    ? 'river'
    : park && (garden || n & 4)
      ? i === -1 && j === -1
        ? 'pond'
        : garden || n & 2
          ? 'lake'
          : 'pond'
      : undefined
  if (water) {
    const [u, v, w, d] =
      water === 'river' ? [24, 24, 36, 14] : water === 'lake' ? [24, 24, 24, 18] : [16, 16, 12, 8]
    blocks.push({ x: x + u, z: z + v, w, d, height: 0, style: 0, water: true })
  }
  const flipped = (n & 8) !== 0
  switch (layout) {
    case 'grove':
      if (!park) add(15, 34, 11, 10)
      break
    case 'bend':
      add(flipped ? 33 : 15, 15, 11, 11)
      add(15, 34, 11, 10)
      add(33, 34, 11, 10)
      break
    case 'tower':
      add(24, 24, 18, 19)
      break
    case 'cut':
      add(flipped ? 15 : 33, 15, 11, 11)
      add(flipped ? 33 : 15, 33, 11, 11)
      break
    case 'depot':
      add(flipped ? 16 : 32, 24, 13, 28)
      add(flipped ? 34 : 14, flipped ? 16 : 32, 10, 12)
      break
    case 'works':
      add(24, 15, 29, 11)
      add(24, 34, 23, 10)
      break
    case 'yards':
      add(15, flipped ? 33 : 15, 11, 12)
      add(33, flipped ? 33 : 15, 11, 12)
      break
    case 'court':
      add(15, 15, 10, 11)
      add(33, 33, 11, 10)
      add(flipped ? 15 : 33, flipped ? 33 : 15, 10, 10)
      break
    default:
      for (const u of [15, 33])
        for (const v of [15, 33]) {
          const r = hash(x + u, z + v, seed)
          add(u, v, 10 + (r % 3), 10 + ((r >>> 4) & 1) * 2)
        }
  }
  // One service bay per two-by-two cell, on the clear south frontage, plus the starting block.
  const garage = bayAt(i, j, seed)
  const lot: Lot = {
    x,
    z,
    props: [],
    key: i + ',' + j,
    seed,
    blocks,
    zone,
    layout,
    roads,
    garage,
    kit: roadKit(i, j, seed),
    variant: n,
    water,
    park: layout === 'grove',
    ramp: hasRamp(i, j, seed),
  }
  populate(lot)
  return lot
}

export class District {
  props: Prop[] = []
  history = new DamageHistory()
  private spent = new SpentSites()
  private distant?: Point
  consume(site: Point, kind: 'garage' | 'kit') {
    const i = Math.floor(site.x / size),
      j = Math.floor(site.z / size)
    const l = this.lots.get(i + ',' + j)
    if (!l || l[kind] !== site) return false
    l[kind] = null
    this.spent.mark(i, j, kind === 'kit')
    this.distant = undefined
    return true
  }
  nextBay(p: Point) {
    let best: Point | undefined
    for (const l of this.lots.values())
      if (l.garage && (!best || distance(p, l.garage) < distance(p, best))) best = l.garage
    if (best) return best
    if (this.distant) return this.distant
    // Query only the seed beyond the loaded window. Never construct extra tiles.
    const [cx, cz] = this.center.split(',').map(Number)
    for (let ring = 2; !best; ring++) {
      for (let i = cx - ring; i <= cx + ring; i++)
        for (let j = cz - ring; j <= cz + ring; j++) {
          if (Math.max(Math.abs(cx - i), Math.abs(cz - j)) !== ring || this.spent.used(i, j)) continue
          const b = bayAt(i, j, this.seed)
          if (b && (!best || distance(b, p) < distance(best, p))) best = b
        }
    }
    this.distant = best
    return best
  }
  lots = new Map<string, Lot>()
  blocks: Block[] = []
  center = ''
  seed: number
  constructor(seed: number) {
    this.seed = seed
    this.stream(0, 0)
  }
  stream(x: number, z: number) {
    const cx = Math.floor(x / size),
      cz = Math.floor(z / size)
    const k = cx + ',' + cz
    if (k === this.center) return
    this.center = k
    this.distant = undefined
    const next = new Map<string, Lot>()
    for (let i = cx - 1; i <= cx + 1; i++)
      for (let j = cz - 1; j <= cz + 1; j++) {
        const key = i + ',' + j
        let lot = this.lots.get(key)
        if (!lot) {
          lot = makeLot(i, j, this.seed)
          this.history.restore(lot)
          if (this.spent.used(i, j)) lot.garage = null
          if (this.spent.used(i, j, true)) lot.kit = null
        }
        next.set(key, lot)
      }
    this.lots = next
    this.props = [...next.values()].flatMap((l) => l.props)
    this.blocks = [...next.values()].flatMap((l) => l.blocks)
  }
  grass(p: Point) {
    const i = Math.floor(p.x / size),
      j = Math.floor(p.z / size)
    const lot = this.lots.get(i + ',' + j)
    if (!lot) return false
    const u = p.x - i * size,
      v = p.z - j * size
    if (Math.min(u, v, 48 - u, 48 - v) > 8) {
      if (lot.water) {
        const path =
          (v >= 10 && v < 14 && (lot.water !== 'pond' || u >= 22)) ||
          (v >= 34 && v < 38) ||
          (lot.water === 'lake' && (u < 12 || u >= 36)) ||
          (lot.water === 'pond' && ((v >= 22 && v < 26) || (u >= 22 && u < 26) || u >= 36))
        return !path
      }
      return lot.park && Math.min(Math.abs(u - 24), Math.abs(v - 24)) > 2
    }
    const side = v < 8 ? 0 : u > 40 ? 1 : v > 40 ? 2 : 3
    const along = side % 2 ? v : u
    return lot.roads[side] === 'trail' && along > 8 && along < 40
  }
  visible(a: Point, b: Point, pad = 0) {
    return !this.blocks.some((block) => !block.water && intersection(a, b, block, pad) < 1)
  }
  // Slab intervals along a finite segment. Also used to test the pursuer's clearance.
  clear(a: Point, b: Point, pad = 0) {
    return !this.blocks.some((block) => intersection(a, b, block, pad) < 1)
  }
}

export function intersection(a: Point, b: Point, block: Block, pad = 0) {
  let lo = 0,
    hi = 1
  for (const axis of ['x', 'z'] as const) {
    const extent = (axis === 'x' ? block.w : block.d) / 2 + pad
    const v = b[axis] - a[axis],
      delta = block[axis] - a[axis]
    if (Math.abs(v) < 1e-8) {
      if (Math.abs(delta) > extent) return 1
      continue
    }
    const t1 = (delta - extent) / v,
      t2 = (delta + extent) / v
    lo = Math.max(lo, Math.min(t1, t2))
    hi = Math.min(hi, Math.max(t1, t2))
    if (lo > hi) return 1
  }
  return lo
}
