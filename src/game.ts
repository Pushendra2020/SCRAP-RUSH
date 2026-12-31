import { coverage, bayRules, kitRules } from './services.ts'
import { route, waypoint } from './navigation.ts'
import { Environment, firstProp } from './environment.ts'
import {
  catalog,
  derive,
  equipped,
  starter,
  stock,
  heatRules,
  type Offer,
  type Weapon,
} from './equipment.ts'
import { anchor, patrol, nextKind, steer, threat, type Enemy } from './encounters.ts'
import { step as dt } from './state.ts'
import {
  advance,
  chassis,
  contact,
  handle,
  resolveWalls,
  snapshot,
  speed,
  vehicle,
  type Drive,
  type Vehicle,
} from './physics.ts'
import { District, distance, ground, intersection, type Point } from './world.ts'

export const combat = {
  range: 39,
  assistAngle: Math.PI / 18,
  assistWidth: 5,
  grace: 5,

  loot: 8,
  pickup: 22,
  lifetime: 24,

  lootCap: 16,
}
type Salvage = Point & { life: number; value: number; start: Point; progress: number; duration: number }
type Flash = {
  kind: 'crash' | 'destroy' | 'hit' | 'wreck' | 'scrap' | 'skid' | 'repair'
  x: number
  y: number
  z: number
  life: number
  yaw: number
}
export type Command = Drive & { aim: Point; fire: boolean; assist?: boolean }

export class Run {
  environment = new Environment()
  map: District
  player: Vehicle
  enemies: Enemy[] = []
  spawned = 0
  earned = 0
  build = { ...starter }
  equipment = derive(this.build)
  heat = 0
  heatDelay = 0
  locked = false
  bayOpen = false
  shield = 0
  get threat() {
    return threat(this.elapsed)
  }
  get garage() {
    return this.map.nextBay(this.player)
  }
  private guidance?: { goal: Point; next: Point; refresh: number }
  serviceTurn(goal: Point) {
    const old = this.guidance
    if (old && old.goal === goal && this.elapsed < old.refresh && distance(this.player, old.next) > 2)
      return old.next
    const next = route(this.map, this.player, goal)[0] ?? waypoint(this.map, this.player, goal)
    this.guidance = { goal, next, refresh: this.elapsed + 0.25 }
    return next
  }
  get inBay() {
    return !this.player.airborne && coverage(this.player, this.garage) + 1e-9 >= bayRules.coverage
  }
  enter() {
    if (this.over || this.bayOpen || !this.inBay) return false
    this.bayOpen = true
    return true
  }
  leave() {
    if (!this.bayOpen) return
    this.map.consume(this.garage, 'garage')
    this.bayOpen = false
    this.shield = bayRules.grace
    this.guidance = undefined
  }
  private services() {
    const p = this.player
    if (this.over || p.airborne) return
    if (p.hp < this.equipment.maxHP)
      for (const lot of this.map.lots.values()) {
        const kit = lot.kit
        if (!kit || distance(p, kit) > kitRules.reach) continue
        this.map.consume(kit, 'kit')
        const heal = Math.min(kitRules.heal, this.equipment.maxHP - p.hp)
        p.hp += heal
        this.say('+' + heal + ' HP')
        this.effect('repair', p)
        break
      }
    this.enter()
  }
  available(id: Offer) {
    if (!stock.includes(id)) return false
    if (id === 'repair') return this.player.hp < this.equipment.maxHP
    if (id === 'vent') return this.heat > 0
    if (id in this.build) return !this.build[id as keyof typeof starter]
    return id !== this.build.weapon
  }
  buy(id: Offer) {
    if (!this.bayOpen || this.over || !this.available(id) || !this.inBay) return false
    const item = catalog[id]
    if (this.scrap < item.cost) return false
    const before = this.equipment.maxHP
    this.build = equipped(this.build, id)
    this.equipment = derive(this.build)
    const { spec, maxHP } = this.equipment
    this.player.spec = spec
    if (id === 'armor') this.player.hp = Math.round((this.player.hp * maxHP) / before)
    if (id === 'repair') this.player.hp = Math.min(maxHP, this.player.hp + Math.round(maxHP * 0.35))
    if (id === 'vent') {
      this.heat = 0
      this.heatDelay = 0
      this.locked = false
    }
    this.scrap -= item.cost
    this.leave()
    this.say(item.name + (id === 'repair' || id === 'vent' ? ' complete' : ' fitted'))
    return true
  }
  elapsed = 0
  meters = 0
  kills = 0
  scrap = 0
  style = 0
  turbo = 0
  recharge = 0
  cooldown = 0
  nextEnemy = combat.grace
  aim = 0
  target?: Enemy
  private barrel = 1
  grass = false
  loot: Salvage[] = []
  effects: Flash[] = []
  trace: {
    x: number
    z: number
    y: number
    end: Point
    life: number
    hit: boolean
    duration: number
    weapon: Weapon
  } | null = null
  notice = ''
  noticeTime = 0
  seed: number
  constructor(seed: number) {
    this.seed = seed
    this.player = vehicle(3, 0, chassis.hp, chassis.mass, seed)
    this.map = new District(seed)
  }
  get over() {
    return this.player.hp <= 0
  }
  get score() {
    return Math.floor(this.elapsed * 3 + this.kills * 150 + this.earned * 5 + this.style)
  }
  say(text: string) {
    this.notice = text
    this.noticeTime = 1.1
  }
  effect(kind: Flash['kind'], p: Point, yaw = 0) {
    if (this.effects.length === 48) this.effects.shift()
    this.effects.push({
      kind,
      x: p.x,
      z: p.z,
      y: ground(p.x, p.z, this.seed),
      life: kind === 'skid' ? 1.3 : 0.4,
      yaw,
    })
  }
  hurt(v: Vehicle, amount: number) {
    if (v === this.player && this.shield > 0) return
    if (v === this.player && this.build.armor) amount = Math.round(amount * 0.85)
    v.hp = Math.max(0, v.hp - amount)
    v.flash = 0.18
    this.effect('hit', v)
    if (v === this.player) this.say('-' + amount + ' HP')
  }
  private collect(value: number) {
    this.earned += value
    this.scrap += value
    this.say('+' + value + ' scrap')
    if (
      this.build.weapon === 'starter' &&
      this.scrap >= catalog.rapid.cost &&
      this.scrap - value < catalog.rapid.cost
    ) {
      this.say('Twin Repeater ready at garage')
      this.noticeTime = 2
    }
    this.effect('scrap', this.player)
  }
  drop({ x, z }: Point, value: number) {
    if (this.loot.length >= combat.lootCap) {
      const spare = this.loot.findIndex((l) => !l.duration && distance(l, this.player) > combat.pickup)
      if (spare >= 0) this.loot.splice(spare, 1)
      else this.collect(this.loot.shift()!.value)
    }
    this.loot.push({ x, z, start: { x, z }, life: combat.lifetime, value, progress: 0, duration: 0 })
  }
  private attract() {
    const p = this.player
    this.loot = this.loot.filter((l) => {
      const d = distance(p, l)
      if (!l.duration) {
        if (d > combat.pickup) return (l.life -= dt) > 0 && d < 65
        l.duration = Math.min(0.44, 0.12 + d * 0.015)
      }
      // Once acquired, home to the live target even through cover or turbo.
      l.progress = Math.min(1, l.progress + dt / l.duration)
      if (d < 1.8 || l.progress === 1) {
        this.collect(l.value)
        return false
      }
      const t = l.progress * l.progress
      l.x = l.start.x + (p.x - l.start.x) * t
      l.z = l.start.z + (p.z - l.start.z) * t
      return true
    })
  }
  spawn() {
    const p = this.player,
      stage = this.threat
    if (this.enemies.length >= stage.cap) return
    const q = anchor(p, this.enemies, this.spawned, this.map)
    if (!q) return
    const e = patrol(q.x, q.z, nextKind(stage.level, this.spawned), stage, this.seed)
    e.yaw = e.previous.yaw = Math.atan2(p.x - e.x, e.z - p.z)
    this.enemies.push(e)
    this.spawned++
    this.nextEnemy = stage.interval
    this.say(e.kind + ' inbound')
  }
  // Preserve direct hits. Only correct near misses if the new ray actually reaches the candidate.
  private track(cursor: Point, assist: boolean) {
    const p = this.player
    this.aim = Math.atan2(cursor.x - p.x, p.z - cursor.z)
    this.target = undefined
    if (!this.enemies.length) return
    const direct = this.lineOfFire()
    this.target = direct.hit
    if (!assist || direct.hit || (direct.prop && distance(cursor, direct.prop) < 4)) return
    let best = combat.assistAngle
    for (const e of this.enemies) {
      const dx = e.x - p.x,
        dz = e.z - p.z
      const side = Math.abs(dx * direct.dz - dz * direct.dx)
      const angle = Math.atan2(side, dx * direct.dx + dz * direct.dz)
      if (e.hp <= 0 || side > combat.assistWidth || angle >= best) continue
      const bearing = Math.atan2(dx, -dz)
      if (this.lineOfFire(bearing).hit !== e) continue
      best = angle
      this.target = e
      this.aim = bearing
    }
  }
  lineOfFire(aim = this.aim) {
    const p = this.player
    const dx = Math.sin(aim),
      dz = -Math.cos(aim)
    const end = { x: p.x + dx * combat.range, z: p.z + dz * combat.range }
    let length = combat.range
    for (const b of this.map.blocks)
      if (!b.water) length = Math.min(length, intersection(p, end, b) * combat.range)
    const cover = firstProp(this.map, p, end)
    const blocked = cover && cover.t * combat.range < length
    if (blocked) length = cover.t * combat.range
    let hit: Enemy | undefined
    for (const e of this.enemies) {
      const ahead = (e.x - p.x) * dx + (e.z - p.z) * dz
      const side = Math.abs((e.x - p.x) * dz - (e.z - p.z) * dx)
      if (
        e.hp > 0 &&
        ahead > 0 &&
        ahead < length &&
        side < 1.85 &&
        this.map.visible(p, e) &&
        !firstProp(this.map, p, e)
      ) {
        length = ahead
        hit = e
      }
    }

    end.x = p.x + length * dx
    end.z = p.z + length * dz
    return { dx, dz, hit, prop: blocked && !hit ? cover.prop : undefined, end }
  }
  shoot() {
    if (this.cooldown > 1e-6 || this.locked || this.bayOpen || this.over) return
    const p = this.player,
      gun = this.equipment.weapon
    this.cooldown = 1 / gun.rate
    this.heatDelay = heatRules.delay
    this.heat = Math.min(heatRules.limit, this.heat + gun.heat)
    if (this.heat >= heatRules.limit) {
      this.locked = true
      this.say('Overheated')
    }
    const { dx, dz, hit, prop, end } = this.lineOfFire()
    if (hit) {
      this.hurt(hit, gun.damage)
      if (this.build.weapon === 'pulse') hit.slow = 0.85
    } else if (prop) this.environment.strike(this, prop, gun.damage, true)
    const twin = this.build.weapon === 'rapid'
    const muzzle = Math.min(
      twin ? 2.03 : this.build.weapon === 'heavy' ? 2.3 : 1.48,
      distance(p, end) * 0.7,
    )
    const offset = twin ? 0.46 * (this.barrel *= -1) : 0
    const duration = twin ? 0.072 : 0.1
    this.trace = {
      weapon: this.build.weapon,
      duration,
      x: p.x + dx * muzzle - dz * offset,
      z: p.z + dz * muzzle + dx * offset,
      y: p.y + 2,
      end,
      life: duration,
      hit: !!hit || !!prop,
    }
    p.vx -= dx * gun.recoil
    p.vz -= dz * gun.recoil
  }
  tick(cmd: Command) {
    if (this.over || this.bayOpen) return
    const p = this.player
    snapshot(p)
    this.environment.tick()
    const previous = this.threat.level
    this.elapsed += dt
    this.shield = Math.max(0, this.shield - dt)
    this.heatDelay = Math.max(0, this.heatDelay - dt)
    if (this.locked || this.heatDelay === 0) {
      this.heat = Math.max(0, this.heat - this.equipment.cooling * dt)
      if (this.heat <= heatRules.unlock) this.locked = false
    }
    this.noticeTime -= dt
    this.recharge = Math.max(0, this.recharge - dt)
    this.turbo = Math.max(0, this.turbo - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (this.trace && (this.trace.life -= dt) <= 0) this.trace = null
    this.effects = this.effects.filter((f) => (f.life -= dt) > 0)
    if (cmd.boost && cmd.throttle > 0 && !this.recharge) {
      this.turbo = chassis.turboTime
      this.recharge = chassis.recharge + chassis.turboTime
    }
    this.map.stream(p.x, p.z)
    this.grass = this.map.grass(p)
    handle(p, cmd, this.grass, this.turbo > 0)
    const air = p.airborne
    const hit = advance(p, this.map.blocks)
    this.environment.collide(this, p)
    if (hit > chassis.impactThreshold && !p.impact) {
      this.effect('crash', p)
      p.impact = chassis.impactCooldown
    }
    if (air && !p.airborne) {
      this.say('Landing +25')
      this.style += 25
    }
    if (p.drifting && !p.airborne) {
      this.style += dt * 24
      if (this.effects.at(-1)?.kind !== 'skid' || this.effects.at(-1)!.life < 1.24)
        this.effect('skid', p, p.yaw)
    }
    this.meters += speed(p) * dt
    const stage = this.threat
    this.nextEnemy -= dt
    if (this.enemies.length < stage.cap && this.nextEnemy <= 0) this.spawn()
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]
      if (e.hp <= 0) continue
      steer(
        e,
        p,
        this.map,
        stage,
        waypoint,
        (v, amount) => this.hurt(v, amount),
        (gunner) => this.environment.intercept(this, gunner),
        () => this.effect('crash', p),
      )
      if (e.hp <= 0) continue
      this.environment.collide(this, e)
      for (let j = 0; j < i; j++) if (e.hp > 0 && this.enemies[j].hp > 0) contact(e, this.enemies[j])
    }
    for (const e of this.enemies) resolveWalls(e, this.map.blocks)
    resolveWalls(p, this.map.blocks)
    this.track(cmd.aim, cmd.assist !== false)
    if (cmd.fire) this.shoot()
    this.enemies = this.enemies.filter((e) => {
      if (e.hp > 0) return distance(e, p) <= 66
      this.kills++
      this.say(e.kind + ' down +150')
      this.effect('destroy', e)
      this.environment.scatter(e, this.seed, 13)
      this.drop(e, e.reward)
      this.nextEnemy = stage.interval
      return false
    })
    if (previous < stage.level) this.say('Threat ' + stage.level + ' / ' + stage.cap + ' hostiles')
    if (this.over) this.effect('wreck', p)
    this.attract()
    this.services()
  }
}
