import type { Block, Lot } from './world.ts'

export const durability = {
  hoop: { hp: 9, momentum: 350, height: 3.75 },
  gate: { hp: 27, momentum: 1000, height: 1.65 },
  fence: { hp: 9, momentum: 410, height: 1.25 },
  crate: { hp: 9, momentum: 260, height: 1.4 },
  cell: { hp: 9, momentum: 520, height: 1.75 },
}
export type Prop = Block & { kind: keyof typeof durability; lot: string; slot: number; hp: number }

// Reserve six metres on every frontage and a full approach lane at each service bay.
export function populate(l: Lot) {
  const { variant: n, layout, zone } = l
  const add = (kind: Prop['kind'], u: number, v: number, w = 1.45, d = w) => {
    const x = l.x + u,
      z = l.z + v
    if (l.ramp && u < 10 && v >= 14 && v <= 36) return
    if (l.garage && Math.hypot(u - 24, v - 42) < 8) return
    if (
      [...l.blocks, ...l.props].some(
        (b) => Math.abs(b.x - x) < (w + b.w) / 2 + 0.1 && Math.abs(b.z - z) < (d + b.d) / 2 + 0.1,
      )
    )
      return
    const { hp, height } = durability[kind]
    l.props.push({ x, z, w, d, hp, height, style: n % 3, kind, lot: l.key, slot: l.props.length })
  }
  if (l.water) {
    add('crate', n & 1 ? 13 : 35, 8)
    add('fence', n & 2 ? 14 : 34, 37, 6, 0.4)
    return
  }
  const start = l.key === '0,0'
  if (layout !== 'depot' && layout !== 'tower' && (start || l.park || (n >>> 12) % 4 !== 0)) {
    const kind = zone === 'Greenbelt' || l.park ? 'fence' : 'gate'
    if (layout === 'works' || (!start && n & 16)) add(kind, n & 64 ? 15 : 33, 24, 0.56, l.park ? 9 : 5.7)
    else add(kind, 24, start || n & 32 ? 14 : 32, l.park ? 9 : 5.7, 0.56)
  }
  // Paired capacitor banks along industrial curbs enable deliberate chain shots.
  const west = start || !!(n & 128)
  const side = west ? 7.55 : 40.45
  const v = west ? 13 : 35
  if (start || (zone === 'Foundry' && !l.park)) {
    add('cell', side, v)
    if (start || n & 256) add('cell', side, west ? 21 : 27)
  } else if (!l.park && n & 512) add('cell', side, west ? 27 : 15)
  if (start || (n >>> 15) % 3 !== 0) add('crate', west ? 40.45 : 7.55, n & 1024 ? 14 : 26)
  if (l.park || start || n & 2048) add('crate', start ? 14 : n & 4096 ? 33 : 15, 7.65)
  if (l.park) {
    add('fence', 32, 32, 7, 0.45)
    add('hoop', 33, 11, 0.42, 0.42)
  } else if (layout === 'tower' || layout === 'depot') add('crate', 25, 8)
  if (!l.props.length) add('crate', 15, 7.65)
}
export const historyLimit = 64
export class DamageHistory {
  private changes = new Map<string, Map<number, number>>()
  get size() {
    return this.changes.size
  }
  record(p: Prop) {
    const row = this.changes.get(p.lot) ?? new Map<number, number>()
    row.set(p.slot, p.hp)
    this.changes.delete(p.lot)
    this.changes.set(p.lot, row)
    if (this.changes.size > historyLimit) this.changes.delete(this.changes.keys().next().value!)
  }
  restore(l: Lot) {
    const row = this.changes.get(l.key)
    if (row) for (const p of l.props) p.hp = row.get(p.slot) ?? p.hp
  }
}
