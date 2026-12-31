import { cellCue } from './environment.ts'
import type { View } from './scene.ts'
import type { Run } from './game.ts'
import { chassis, speed } from './physics.ts'
import { ground, distance, size, type Point } from './world.ts'
import { catalog, derive, equipped, stock, type Offer } from './equipment.ts'

const el = (id: string) => document.getElementById(id)!
export const time = (n: number) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
function text(id: string, value: string) {
  const node = el(id)
  if (node.textContent !== value) node.textContent = value
}
function position(view: View, q: Point, height: number, service = false) {
  const point = view.screen(q, height)
  const dx = point.x - innerWidth / 2,
    dy = point.y - innerHeight / 2
  const ratio = Math.max(
    1,
    Math.abs(dx) / Math.max(1, innerWidth / 2 - (service ? 80 : 32)),
    Math.abs(dy) / Math.max(1, innerHeight / 2 - (service ? Math.min(innerHeight * 0.26, 142) : 50)),
  )
  const style =
    'left:' +
    Math.round(innerWidth / 2 + dx / ratio) +
    'px;top:' +
    Math.round(innerHeight / 2 + dy / ratio) +
    'px'
  return { style, outside: ratio > 1, angle: Math.atan2(dy, dx) }
}
export function hud(run: Run, view: View) {
  const p = run.player,
    gear = run.equipment
  text('hp', p.hp + ' HP')
  el('health').style.width = (100 * p.hp) / gear.maxHP + '%'
  el('health').style.background = p.hp > 30 ? 'var(--gold)' : '#ff5941'
  el('hud').classList.toggle(
    'repaired',
    run.effects.some((f) => f.kind === 'repair'),
  )
  el('hud').classList.toggle('hit', p.flash > 0.06)
  text('score', String(run.score).padStart(6, '0'))
  text('scrap', run.scrap + ' SCRAP')
  text('clock', time(run.elapsed))
  text(
    'threat',
    'THREAT ' +
      run.threat.level +
      '   /   ' +
      run.enemies.length +
      ' HOSTILE' +
      (run.enemies.length === 1 ? '' : 'S'),
  )
  text('weapon', gear.weapon.name)
  text('temp', run.locked ? 'LOCKED' : Math.ceil(run.heat) + '% HEAT')
  el('heat').style.width = run.heat + '%'
  el('heat').style.background = run.locked ? '#ff4431' : '#ff8544'
  text('speed', String(Math.round(speed(p) * 3.6)))
  el('boost').style.width =
    100 * (run.turbo > 0 ? run.turbo / chassis.turboTime : 1 - run.recharge / chassis.recharge) + '%'
  text('boostLabel', run.turbo > 0 ? 'BOOSTING' : run.recharge > 0 ? 'RECHARGING' : 'SHIFT / TURBO')
  const cue = cellCue(run)
  const lift = p.y - ground(p.x, p.z, run.seed)
  text(
    'notice',
    cue ||
      (p.airborne
        ? 'Airborne  +' + Math.max(0, lift).toFixed(1) + ' m'
        : run.noticeTime > 0
          ? run.notice
          : run.locked
            ? 'Cooling'
            : p.drifting
              ? 'Drift +'
              : run.grass
                ? 'Low grip'
                : ''),
  )
  el('tip').hidden = run.elapsed > 5 || run.inBay
  const lot = run.map.lots.get(Math.floor(p.x / size) + ',' + Math.floor(p.z / size))
  const place =
    lot?.water === 'river'
      ? 'Riverfront'
      : lot?.water === 'lake'
        ? 'Lakeside'
        : lot?.water === 'pond'
          ? 'Water Gardens'
          : (lot?.zone ?? 'Foundry')
  text('location', place + '  /  Elev. ' + Math.round(p.y) + ' m')
  const g = run.garage
  if (g) {
    const turn = run.serviceTurn(g)
    const at = position(view, turn, ground(turn.x, turn.z, run.seed) + 1.45, true)
    const arrow = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][
      (Math.round((at.angle * 4) / Math.PI) + 8) % 8
    ]
    el('service').style.cssText = at.outside
      ? at.style.replace(
          /^left:(\d+)px/,
          (_, x) => 'left:' + Math.max(77, Math.min(innerWidth - 77, Number(x))) + 'px',
        )
      : at.style
    text(
      'service',
      (at.outside || turn !== g ? arrow + ' ' : '') + 'Garage ' + Math.round(distance(p, g)) + ' m',
    )
  }
  el('service').hidden = !g || run.inBay
  const kitLabel = el('repairTag')
  kitLabel.hidden = true
  if (p.hp < gear.maxHP) {
    let nearest = 35
    for (const l of run.map.lots.values()) {
      if (!l.kit) continue
      const d = distance(p, l.kit)
      if (d > nearest) continue
      const at = position(view, l.kit, ground(l.kit.x, l.kit.z, run.seed) + 1.8)
      if (at.outside) continue
      nearest = d
      kitLabel.hidden = false
      kitLabel.style.cssText = at.style
      text('repairTag', '+ REPAIR  ' + Math.round(d) + ' m')
    }
  }
  const indicators = el('indicators')
  while (indicators.childElementCount < run.enemies.length)
    indicators.appendChild(document.createElement('div'))
  for (let i = 0; i < indicators.childElementCount; i++) {
    const node = indicators.children[i] as HTMLElement,
      e = run.enemies[i]
    node.hidden = !e
    if (!e) continue
    const pos = position(view, e, e.y + 3.25)
    const warning = e.windup > 0 ? (e.kind === 'gunner' ? 'Dodge!' : 'Charge!') : e.kind
    node.className = pos.outside ? 'arrow' : run.target === e ? 'marker targeted' : 'marker'
    node.style.cssText =
      pos.style + (pos.outside ? ';transform:translate(-50%,-50%) rotate(' + pos.angle + 'rad)' : '')
    if (pos.outside) {
      node.textContent = ''
      continue
    }
    if (!node.firstElementChild) node.innerHTML = '<span></span><div></div>'
    if (node.firstElementChild!.textContent !== warning) node.firstElementChild!.textContent = warning
    const bar = node.lastElementChild as HTMLElement
    bar.style.width = (100 * e.hp) / e.maxHP + '%'
    bar.style.background = e.flash ? 'white' : e.windup > 0 ? '#ffcb39' : '#ff4936'
  }
}

function offer(run: Run, id: Offer) {
  const item = catalog[id],
    current = run.equipment,
    next = derive(equipped(run.build, id))
  const enabled = run.available(id)
  const label = !enabled
    ? id === 'repair'
      ? 'Full HP'
      : id === 'vent'
        ? 'Cold'
        : 'Fitted'
    : item.cost + ' scrap'
  const details =
    'damage' in item
      ? item.damage +
        ' damage × ' +
        item.rate +
        '/s · ' +
        item.heat +
        ' heat' +
        (id === 'pulse' ? ' · slows targets' : '')
      : item.detail
  const delta =
    'mass' in item
      ? '<small>Mass ' +
        current.spec.mass +
        ' → ' +
        next.spec.mass +
        ' · Speed ' +
        Math.round(current.spec.speed * 3.6) +
        ' → ' +
        Math.round(next.spec.speed * 3.6) +
        ' km/h</small>'
      : ''
  return (
    '<button data-offer="' +
    id +
    '" ' +
    (!enabled || run.scrap < item.cost ? 'disabled' : '') +
    '><b>' +
    item.name +
    '</b><span>' +
    label +
    '</span><div>' +
    details +
    '</div>' +
    delta +
    '</button>'
  )
}

export function shop(run: Run) {
  const cards = (ids: Offer[]) => ids.map((id) => offer(run, id)).join('')
  return (
    '<div class="balance"><b>' +
    run.scrap +
    ' SCRAP</b> · ' +
    run.player.hp +
    '/' +
    run.equipment.maxHP +
    ' HP · ' +
    Math.ceil(run.heat) +
    '% heat</div>' +
    '<h3>Replace ' +
    run.equipment.weapon.name +
    '</h3><div class="offers">' +
    cards(stock.slice(0, 3)) +
    '</div>' +
    '<h3>Workshop &amp; service</h3><div class="offers">' +
    cards(stock.slice(3)) +
    '</div>' +
    '<div class="hint">One visit only. Buying or leaving closes this garage for the run.</div>'
  )
}

export function results(run: Run, best: number) {
  const lines = [
    ['Time survived', time(run.elapsed)],
    ['Threat reached', run.threat.level],
    ['Score', run.score],
    ['Personal best', best],
    ['Patrols destroyed', run.kills],
    ['Scrap collected', run.earned],
    ['Distance', Math.floor(run.meters) + ' m'],
    ['Loadout', run.equipment.weapon.name],
  ]
  return lines.map(([name, value]) => '<p>' + name + '<b>' + value + '</b></p>').join('')
}
