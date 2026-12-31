import { distance, intersection, size, type District, type Point } from './world.ts'

type Junction = Point & { links: Junction[] }
const graphs = new WeakMap<District, { center: string; nodes: Junction[] }>()
// Every public road is a protected corridor. Half-block nodes also connect
// clear cross-lot passages. Temporary obstacles are checked when routing.
function graph(map: District) {
  const old = graphs.get(map)
  if (old?.center === map.center) return old.nodes
  const nodes: Junction[] = []
  const [cx, cz] = map.center.split(',').map(Number)
  for (let i = -2; i <= 4; i++)
    for (let j = -2; j <= 4; j++) {
      const n: Junction = { x: (cx + i / 2) * size, z: (cz + j / 2) * size, links: [] }
      if (!map.clear(n, n, 1.3)) continue
      for (const b of nodes) {
        if (distance(n, b) !== size / 2 || !map.clear(n, b, 1.3)) continue
        b.links.push(n)
        n.links.push(b)
      }
      nodes.push(n)
    }
  graphs.set(map, { center: map.center, nodes })
  return nodes
}
export function route(map: District, from: Point, to: Point, avoidProps = true) {
  const open = (a: Point, b: Point, pad: number) =>
    map.clear(a, b, pad) &&
    (!avoidProps || !map.props.some((p) => p.hp > 0 && intersection(a, b, p, pad) < 1))
  if (open(from, to, 1.05)) return [to]
  const cost = new Map<Junction, number>()
  const parent = new Map<Junction, Junction>()
  const queue: Junction[] = []
  for (const n of graph(map)) {
    const d = distance(n, from)
    if (d > size || !open(from, n, 0.95)) continue
    cost.set(n, d)
    queue.push(n)
  }
  const estimate = (n: Junction) => cost.get(n)! + distance(n, to)
  while (queue.length) {
    queue.sort((a, b) => estimate(b) - estimate(a))
    const n = queue.pop()!
    if (open(n, to, 0.95)) {
      const path = [to]
      let prev: Junction | undefined = n
      while (prev) {
        if (distance(from, prev) > 1.5) path.unshift(prev)
        prev = parent.get(prev)
      }
      return path
    }
    for (const next of n.links) {
      const score = cost.get(n)! + size / 2
      if (score >= (cost.get(next) ?? Infinity) || !open(n, next, 1.05)) continue
      cost.set(next, score)
      parent.set(next, n)
      if (!queue.includes(next)) queue.push(next)
    }
  }
  return []
}
export function waypoint(map: District, from: Point, to: Point): Point {
  if (map.clear(from, to, distance(from, to) < 13 ? 0.55 : 1.05)) return to
  return route(map, from, to, false)[0] ?? to
}
