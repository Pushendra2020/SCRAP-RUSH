import { GameAudio } from './audio.ts'
import { catalog, type Offer } from './equipment.ts'
import { type View } from './scene.ts'
import { Controls, readSettings, saveSettings, step, type Mode } from './state.ts'
import { Run } from './game.ts'
import { hud, results, shop } from './hud.ts'

export function init(
  view: View,
  nextSeed = () => Math.floor(Math.random() * 4294967296),
  createRun = (seed: number) => new Run(seed),
) {
  const el = (id: string) => document.getElementById(id)!
  const canvas = document.querySelector('canvas')!
  const dialog = document.querySelector('dialog')!
  const settings = readSettings()
  const audio = new GameAudio()
  view.quality = settings.quality
  const input = new Controls()
  const controller = new AbortController()
  const { signal } = controller
  let mode: Mode = 'menu'

  const showroom = new Run(335)
  let run = showroom,
    last = 0,
    lag = 0,
    frame = 0,
    tap = false
  function draw(t = 1, delta = 0) {
    if (mode === 'garage')
      el('previewName').textContent = view.offer ? catalog[view.offer].name : run.equipment.weapon.name
    view.draw(run, mode === 'menu', settings.reduced, t, delta)
    if (mode === 'playing') hud(run, view)
  }
  function animate(now: number) {
    if (mode !== 'playing') return
    const delta = Math.max(0, Math.min(0.1, (now - last) / 1000))
    last = now
    lag += delta
    const aim = view.aim(input.mouseX, input.mouseY)
    while (lag >= step && !run.over && !run.bayOpen) {
      run.tick({ ...input.drive, aim, assist: settings.assist, fire: input.firing || tap })
      tap = false
      lag -= step
    }
    audio.update(run)
    if (run.over) {
      settings.best = Math.max(settings.best, run.score)
      saveSettings(settings)
      screen('results')
      panel('Wrecked', results(run, settings.best), 'Restart   [ R ]', start)
      return
    }
    if (run.bayOpen) {
      garage()
      return
    }
    draw(lag / step, delta)
    frame = requestAnimationFrame(animate)
  }
  function screen(next: Mode) {
    cancelAnimationFrame(frame)
    tap = false
    input.clear()
    dialog.close()
    el('content').onclick = null
    view.offer = undefined
    if (mode === 'garage') run.leave()
    if (next === 'playing') audio.unlock(settings)
    else audio.quiet(next === 'garage')
    mode = next
    if (mode === 'menu') run = showroom
    document.body.dataset.mode = mode
    document.querySelector('strong')!.textContent = settings.best.toLocaleString()
    draw()
    if (mode === 'playing') {
      last = performance.now()
      lag = 0
      frame = requestAnimationFrame(animate)
    }
  }
  function panel(title: string, html: string, action = 'Back', done = () => dialog.close()) {
    document.querySelector('h2')!.textContent = title
    el('preferences').hidden = mode !== 'paused' && title !== 'Settings'
    el('content').innerHTML = html
    el('confirm').textContent = action
    el('confirm').onclick = done
    el('home').hidden = mode === 'menu' || mode === 'garage'
    dialog.showModal()
  }
  function preview(e: Event) {
    if (mode !== 'garage') return
    const card = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-offer]')
    const offer = card?.dataset.offer as Offer | undefined
    if (view.offer !== offer) {
      view.offer = offer
      draw()
    }
  }
  document.addEventListener('pointerover', preview, { signal })
  document.addEventListener('focusin', preview, { signal })
  function garage() {
    screen('garage')
    panel('Garage', shop(run), 'Leave garage   [ Esc ]', () => screen('playing'))
    el('content').onclick = (e) => {
      const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-offer]')
      if (mode === 'garage' && button && !button.disabled && run.buy(button.dataset.offer as Offer))
        screen('playing')
    }
  }
  function pause() {
    if (mode !== 'playing') return
    screen('paused')
    panel('Paused', 'Your run is on hold.', 'Resume', () => screen('playing'))
  }
  function start() {
    run = createRun(nextSeed())
    view.reset()
    input.mouseX = innerWidth / 2
    input.mouseY = innerHeight * 0.27
    screen('playing')
  }
  el('play').onclick = start
  el('home').onclick = () => screen('menu')
  el('guide').onclick = () =>
    panel(
      'How to play',
      `Outrun the patrol. Hold fire and aim near a patrol to assist your shot. One scout pays for the Twin Repeater. Walls slow you down without damaging your car. Cross rivers on raised roads. Scrap flies to you within 22 m. Break gold crates for more and spend it at teal garages. Ram striped gates or shoot through them. Shoot red cells near patrols from over 7 m away. Dodge red attack lines and let your weapon cool between bursts.
    <p>Drive &amp; steer <b>WASD / arrows</b></p><p>Drift <b>Space + steer</b></p>
    <p>Turbo <b>Shift</b></p><p>Aim &amp; fire <b>Mouse + left click</b></p>
    <p>Teal garage <b>Drive in once</b></p><p>Green repair kit <b>+25 HP</b></p><p>Pause <b>Esc</b></p><p>Restart after wreck <b>R</b></p>`,
    )
  el('credits').onclick = () =>
    panel(
      'Credits',
      'SCRAP RUSH by Pushendra Vedak.<br>Original models, city, adaptive score and effects.<br>Rendering by Three.js authors · <a href="./licenses/three.txt" target="_blank" rel="noopener">MIT license</a>',
    )
  const quality = el('quality') as HTMLSelectElement
  const volume = el('volume') as HTMLInputElement
  const assist = el('assist') as HTMLInputElement
  const music = el('music') as HTMLInputElement
  music.value = String(settings.music)
  assist.checked = settings.assist
  const muted = el('mute') as HTMLInputElement
  const reduced = el('reduced') as HTMLInputElement
  quality.value = settings.quality
  volume.value = String(settings.volume)
  muted.checked = settings.muted
  reduced.checked = settings.reduced
  function preferences() {
    settings.reduced = reduced.checked
    settings.music = Number(music.value)
    settings.assist = assist.checked
    settings.muted = muted.checked
    settings.volume = Number(volume.value)
    settings.quality = quality.value as typeof settings.quality
    audio.volume(settings)
    saveSettings(settings)
    if (view.quality !== settings.quality) {
      view.quality = settings.quality
      view.resize()
    }
    draw()
  }
  quality.onchange =
    muted.onchange =
    reduced.onchange =
    music.oninput =
    assist.onchange =
    volume.oninput =
      preferences
  el('options').onclick = () => panel('Settings', '')
  el('pause').onclick = pause
  dialog.oncancel = (e) => {
    e.preventDefault()
    if (mode === 'paused' || mode === 'garage') screen('playing')
    else if (mode === 'menu') dialog.close()
  }
  window.addEventListener(
    'blur',
    () => {
      input.clear()
      pause()
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) pause()
    },
    { signal },
  )
  window.addEventListener(
    'resize',
    () => {
      view.resize()
      draw()
    },
    { signal },
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (mode === 'results' && e.code === 'KeyR' && !e.repeat) {
        start()
        return
      }
      if (dialog.open || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
      if (e.code === 'Escape' && mode === 'playing') {
        e.preventDefault()
        pause()
        return
      }
      if (
        mode === 'playing' &&
        /^(Key[WASD]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(e.code)
      ) {
        e.preventDefault()
        input.keys.add(e.code)
      }
    },
    { signal },
  )
  window.addEventListener('keyup', (e) => input.keys.delete(e.code), { signal })
  canvas.onpointermove = (e) => {
    input.mouseX = e.clientX
    input.mouseY = e.clientY
  }
  canvas.onpointerdown = (e) => {
    if (mode === 'playing' && e.button === 0) {
      tap = input.firing = true
      input.mouseX = e.clientX
      input.mouseY = e.clientY
    }
  }
  window.addEventListener('pointerup', () => (input.firing = false), { signal })
  window.addEventListener('pointercancel', () => (input.firing = false), { signal })
  view.resize()
  screen('menu')
  el('loading').hidden = true
  const dispose = () => {
    cancelAnimationFrame(frame)
    controller.abort()
    audio.dispose()
    view.dispose()
  }
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) dispose()
    },
    { signal },
  )
  return dispose
}
