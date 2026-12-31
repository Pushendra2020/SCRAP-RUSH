import { chassis, stats } from './physics.ts'

export const weapons = {
  starter: { name: 'Arc Laser', cost: 0, mass: 10, damage: 12, rate: 4, heat: 5, recoil: 0.42 },
  rapid: { name: 'Twin Repeater', cost: 8, mass: 20, damage: 6, rate: 12, heat: 3, recoil: 0.28 },
  heavy: { name: 'Heavy Cannon', cost: 20, mass: 45, damage: 48, rate: 1.5, heat: 21, recoil: 2.9 },
  pulse: { name: 'Pulse Gun', cost: 16, mass: 25, damage: 20, rate: 3, heat: 10, recoil: 0.6 },
}
export const parts = {
  engine: {
    name: 'Drive motor',
    cost: 20,
    mass: 5,
    detail: '+15% motor output and +8% top speed before weight',
  },
  armor: { name: 'Side armor', cost: 22, mass: 18, detail: '+25 max HP and 15% less damage' },
  tires: { name: 'Trail tires', cost: 16, mass: 3, detail: 'Higher grip on dirt and grass' },
  radiator: { name: 'Cooling fins', cost: 18, mass: 4, detail: 'Heat dissipates 50% faster' },
}
export const service = {
  repair: { name: 'Repair chassis', cost: 10, detail: 'Restore up to 35% of maximum HP' },
  vent: { name: 'Flush coolant', cost: 4, detail: 'Clear all heat and restore firing' },
}
export type Weapon = keyof typeof weapons
export type Offer = Exclude<Weapon, 'starter'> | keyof typeof parts | keyof typeof service
export const catalog = { ...weapons, ...parts, ...service }
export const stock: Offer[] = [
  'rapid',
  'heavy',
  'pulse',
  'engine',
  'armor',
  'tires',
  'radiator',
  'repair',
  'vent',
]
export type Build = {
  weapon: Weapon
  engine: boolean
  armor: boolean
  tires: boolean
  radiator: boolean
}
export const starter: Build = {
  weapon: 'starter',
  engine: false,
  armor: false,
  tires: false,
  radiator: false,
}
export function derive(build: Build) {
  let mass = chassis.mass - weapons.starter.mass + weapons[build.weapon].mass
  for (const id of Object.keys(parts) as (keyof typeof parts)[]) if (build[id]) mass += parts[id].mass
  const spec = stats(mass)
  if (build.engine) {
    spec.speed *= 1.08
    spec.acceleration *= 1.15
  }
  if (build.tires) {
    spec.offroad = 0.88
    spec.grip *= 1.08
  }
  return {
    spec,
    maxHP: chassis.hp + (build.armor ? 25 : 0),
    cooling: build.radiator ? 39 : 26,
    weapon: weapons[build.weapon],
  }
}
export function equipped(build: Build, id: Offer): Build {
  if (id in weapons) return { ...build, weapon: id as Weapon }
  if (id in parts) return { ...build, [id]: true }
  return build
}
export const heatRules = { limit: 100, unlock: 45, delay: 0.38 }
