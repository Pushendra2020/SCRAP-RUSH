export type Mode = 'menu' | 'playing' | 'paused' | 'garage' | 'results'
export const step = 1 / 60

export class Controls {
  keys = new Set<string>()
  mouseX = 0
  mouseY = 0
  firing = false
  clear() {
    this.keys.clear()
    this.firing = false
  }
  get drive() {
    const held = (...codes: string[]) => +codes.some((k) => this.keys.has(k))
    return {
      throttle: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
      turn: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
      brake: !!held('Space'),
      boost: !!held('ShiftLeft', 'ShiftRight'),
    }
  }
}

export function readSettings() {
  const defaults = {
    best: 0,
    reduced: false,
    quality: 'high' as 'high' | 'medium' | 'low',
    volume: 45,
    music: 35,
    assist: true,
    muted: false,
  }
  try {
    const data = JSON.parse(localStorage.getItem('scrap-rush.v1') ?? '{}')
    if (Number.isSafeInteger(data.best) && data.best >= 0) defaults.best = data.best
    defaults.reduced = data.reduced === true
    defaults.assist = data.assist !== false
    if (Number.isFinite(data.music)) defaults.music = Math.min(100, Math.max(0, data.music))
    defaults.muted = data.muted === true
    if (Number.isFinite(data.volume)) defaults.volume = Math.min(100, Math.max(0, data.volume))
    if (['high', 'medium', 'low'].includes(data.quality)) defaults.quality = data.quality
  } catch {
    /* Storage can be blocked or malformed. */
  }
  return defaults
}
export function saveSettings(data: ReturnType<typeof readSettings>) {
  try {
    localStorage.setItem('scrap-rush.v1', JSON.stringify(data))
  } catch {
    /* session only */
  }
}
