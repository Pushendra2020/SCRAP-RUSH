import { Run } from '../src/game.ts'
import { ground } from '../src/world.ts'
// Integration test for the real app and Three.js scene with fake display, DOM and frame clock.
// No browser, pixels or WebGL driver are involved.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { init } from '../src/app.ts'
import { View } from '../src/scene.ts'

class Element {
  style = {}
  classList = { toggle() {} }
  dataset = {}
  children = []
  get childElementCount() {
    return this.children.length
  }
  appendChild(child) {
    this.children.push(child)
  }
  set innerHTML(value) {
    this.html = value
    if (value.includes('<span>')) {
      this.firstElementChild = new Element()
      this.lastElementChild = new Element()
    }
  }
  get innerHTML() {
    return this.html
  }
  open = false
  showModal() {
    this.open = true
  }
  close() {
    this.open = false
  }
  getContext() {
    return {
      scale() {},
      fillRect() {},
      save() {},
      translate() {},
      rotate() {},
      restore() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      getImageData() {
        return { data: [] }
      },
      putImageData() {},
    }
  }
}

test('app start, Three.js transforms, held inputs, pause, resize, results and both restart controls', () => {
  const html = readFileSync('index.html', 'utf8')
  const nodes = Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map((m) => [m[1], new Element()]))
  const byTag = { canvas: nodes.city, dialog: new Element(), strong: new Element(), h2: new Element() }
  let callback,
    id = 0,
    stored = null,
    draws = 0
  const doc = Object.assign(new EventTarget(), {
    body: new Element(),
    getElementById: (id) => nodes[id],
    querySelector: (k) => byTag[k],
    createElement: () => new Element(),
  })
  Object.assign(globalThis, {
    window: new EventTarget(),
    document: doc,
    innerWidth: 1366,
    innerHeight: 768,
    devicePixelRatio: 1,
    localStorage: {
      getItem: () => stored,
      setItem: (_, v) => {
        stored = v
      },
    },
    requestAnimationFrame: (fn) => {
      callback = fn
      return ++id
    },
    cancelAnimationFrame: (n) => {
      if (id === n) callback = null
    },
  })
  let now
  const key = (code) =>
    window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code }))
  const frames = (n) => {
    for (let i = 0; i < n; i++) {
      now += 1000 / 30
      callback(now)
    }
  }
  let pixelRatio
  const view = new View({
    shadowMap: { enabled: false },
    setSize() {},
    setPixelRatio(value) {
      pixelRatio = value
    },
    dispose() {},
    render(scene, camera) {
      camera.updateMatrixWorld()
      if (draws++ % 120 === 0) scene.updateMatrixWorld()
    },
  })
  let current
  const draw = view.draw.bind(view)
  view.draw = (r, ...args) => {
    current = r
    draw(r, ...args)
  }
  const dispose = init(view, () => 5)
  const mode = () => doc.body.dataset.mode
  assert.equal(mode(), 'menu')
  assert.equal(view.tiles.size, 9)
  const hero = view.screen(view.player.root.position, 1)
  assert.ok(hero.x > innerWidth * 0.6 && hero.x < innerWidth * 0.8)
  // The camera follows the grade, not the airborne chassis. Measure projected separation.
  const jump = new Run(2)
  let peak = 0
  for (let i = 0; i < 175; i++) {
    jump.tick({ throttle: 1, turn: 0, boost: false, brake: false, fire: false, aim: { x: 3, z: -60 } })
    if (!jump.player.airborne) continue
    view.draw(jump, false, false, 1, 1 / 60)
    const root = view.player.root.position,
      shadow = view.player.shadow.position
    peak = Math.max(peak, view.screen(shadow, shadow.y).y - view.screen(root, root.y).y)
  }
  console.log('Peak projected chassis-to-road gap at 1366x768:', Math.round(peak), 'px')
  assert.ok(peak > 50)
  const blast = new Run(7)
  const cell = blast.map.lots.get('0,0').props.find((p) => p.kind === 'cell')
  view.draw(blast, false, false)
  const tile = view.tiles.get(blast.map.lots.get('0,0'))
  const model = tile.models.find((m) => m.prop === cell)
  assert.ok(model.base.visible)
  blast.tick({ throttle: 0, turn: 0, boost: false, brake: false, fire: true, aim: cell })
  blast.drop({ x: 3, z: 14 }, 3)
  blast.tick({ throttle: 0, turn: 0, boost: false, brake: false, fire: false, aim: cell })
  view.draw(blast, false, false)
  assert.ok(!model.base.visible)
  assert.equal(view.rings.filter((m) => m.visible).length, 2)
  assert.ok(view.chunks.some((m) => m.visible))
  assert.ok(view.pickups.some((m) => m.trail.visible))
  view.draw(blast, false, true)
  assert.ok(!view.chunks.some((m) => m.visible))
  assert.ok(!view.pickups.some((m) => m.trail.visible))
  blast.player.hp = 21
  blast.spawn()
  blast.enemies[0].hp = 7
  view.draw(blast, false, false)
  assert.ok(view.player.burn.visible && view.player.cracks.visible)
  assert.ok(view.player.bonnet.rotation.x > 0 && !view.player.leftLamp.visible)
  assert.ok(view.player.smoke.every((p) => p.visible))
  assert.ok(view.patrols[0].model.burn.visible)
  view.draw(blast, false, true)
  assert.ok(view.player.smoke.every((p) => !p.visible))
  blast.effect('destroy', blast.enemies[0])
  view.draw(blast, false, false)
  assert.ok(view.explosions[0].flame.visible && view.explosions[0].smoke.visible)
  view.draw(blast, false, true)
  assert.ok(view.explosions[0].flame.visible && !view.explosions[0].smoke.visible)
  blast.enemies = []
  blast.map.stream(3, -60)
  Object.assign(blast.player, { x: 3, z: -60, y: ground(3, -60, blast.seed), hp: 55 })
  const kitTile = blast.map.lots.get('0,-2')
  view.draw(blast, false, false)
  assert.ok(view.tiles.get(kitTile).kit.visible && view.player.scrapes.visible)
  blast.tick({ throttle: 0, turn: 0, brake: false, boost: false, fire: false, aim: cell })
  view.draw(blast, false, false)
  assert.equal(blast.player.hp, 80)
  assert.ok(!view.tiles.get(kitTile).kit.visible)
  assert.ok(
    !view.player.scrapes.visible && view.player.leftLamp.visible && !view.player.bumper.rotation.z,
  )
  for (let i = 0; i < 14; i++) view.draw(blast, false, false, 1, 0.095)
  assert.ok(pixelRatio < 1)
  nodes.options.onclick()
  assert.ok(!nodes.preferences.hidden)
  nodes.quality.value = 'low'
  nodes.mute.checked = true
  nodes.volume.value = '27'
  nodes.assist.checked = false
  nodes.music.value = '53'
  nodes.quality.onchange()
  assert.equal(view.sun.castShadow, false)
  assert.equal(view.renderer.shadowMap.enabled, false)
  assert.equal(pixelRatio, 0.88)
  assert.equal(JSON.parse(stored).volume, 27)
  assert.equal(JSON.parse(stored).music, 53)
  assert.equal(JSON.parse(stored).assist, false)
  assert.equal(JSON.parse(stored).muted, true)
  nodes.quality.value = 'medium'
  nodes.quality.onchange()
  assert.equal(view.sun.castShadow, true)
  assert.equal(pixelRatio, 1)
  assert.equal(view.renderer.shadowMap.enabled, true)
  nodes.confirm.onclick()
  nodes.play.onclick()
  now = performance.now()
  assert.equal(mode(), 'playing')
  assert.equal(nodes.hp.textContent, '100 HP')
  for (const point of [
    { x: 3, z: 0 },
    { x: 6, z: -9 },
    { x: -3, z: 8 },
    { x: 3, z: -19 },
  ]) {
    const screen = view.screen(point, ground(point.x, point.z, view.seed) + 1)
    const aim = view.aim(screen.x, screen.y)
    assert.ok(Math.hypot(aim.x - point.x, aim.z - point.z) < 0.01)
  }
  key('KeyW')
  frames(30)
  assert.ok(+nodes.speed.textContent > 30)
  nodes.city.onpointerdown({ button: 0, clientX: 683, clientY: 185 })
  frames(1)
  assert.ok(view.beam.visible && view.muzzle.visible && view.halo.visible)
  window.dispatchEvent(new Event('blur'))
  assert.equal(mode(), 'paused')
  assert.equal(callback, null)
  nodes.confirm.onclick()
  now = performance.now()
  frames(110)
  assert.ok(+nodes.speed.textContent < 12, 'coasting after blur, no throttle')
  assert.ok(!view.beam.visible)
  key('Escape')
  assert.equal(mode(), 'paused')
  byTag.dialog.oncancel({ preventDefault() {} })
  assert.equal(mode(), 'playing')
  innerWidth = 1024
  window.dispatchEvent(new Event('resize'))
  assert.equal(view.camera.right / view.camera.top, 1024 / 768)
  for (let round = 0; round < 2; round++) {
    now = performance.now()
    for (let i = 0; i < 2400 && mode() === 'playing'; i++) frames(1)
    assert.equal(mode(), 'results')
    assert.equal(callback, null)
    assert.equal(byTag.h2.textContent, 'Wrecked')
    assert.ok(JSON.parse(stored).best > 0)
    if (round === 0) key('KeyR')
    else nodes.confirm.onclick()
    assert.equal(mode(), 'playing')
    assert.equal(nodes.hp.textContent, '100 HP')
    assert.equal(nodes.score.textContent, '000000')
    assert.equal(nodes.scrap.textContent, '0 SCRAP')
    assert.equal(view.tiles.size, 9)
  }
  // Exercise the same automatic garage and purchase handlers as a real run.
  innerWidth = 1366
  const pad = current.garage
  current.scrap = 32
  Object.assign(current.player, pad, { y: ground(pad.x, pad.z, current.seed) })
  now = performance.now()
  frames(1)
  assert.equal(mode(), 'garage')
  assert.equal(callback, null)
  assert.match(nodes.content.innerHTML, /Heavy Cannon/)
  const event = { target: { closest: () => ({ disabled: false, dataset: { offer: 'heavy' } }) } }
  const hover = new Event('pointerover')
  Object.defineProperty(hover, 'target', { value: event.target })
  document.dispatchEvent(hover)
  assert.ok(view.preview.attachments.heavy.visible && !view.preview.emitter.visible)
  assert.equal(nodes.previewName.textContent, 'Heavy Cannon')
  assert.equal(current.build.weapon, 'starter')
  assert.equal(current.scrap, 32)
  nodes.content.onclick(event)
  assert.equal(mode(), 'playing')
  assert.equal(nodes.weapon.textContent, 'Heavy Cannon')
  assert.equal(nodes.scrap.textContent, '12 SCRAP')
  assert.ok(view.player.attachments.heavy.visible)
  assert.notEqual(current.garage, pad)
  assert.ok(![...view.tiles.values()].some((t) => t.garage === pad))
  now = performance.now()
  frames(2)
  assert.equal(mode(), 'playing')
  const second = current.garage
  current.map.stream(second.x, second.z)
  Object.assign(current.player, second, { y: ground(second.x, second.z, current.seed) })
  frames(1)
  assert.equal(mode(), 'garage')
  byTag.dialog.oncancel({ preventDefault() {} })
  assert.equal(mode(), 'playing')
  assert.notDeepEqual(current.garage, second)
  document.hidden = true
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(mode(), 'paused')
  nodes.home.onclick()
  assert.equal(mode(), 'menu')
  dispose()
  assert.equal(view.tiles.size, 0)
  assert.ok(draws > 1000)
})
