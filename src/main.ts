import './style.css'
import { WebGLRenderer } from 'three'
import { View } from './scene.ts'
import { init } from './app.ts'

try {
  const renderer = new WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true })
  const dispose = init(new View(renderer))
  import.meta.hot?.dispose(dispose)
} catch (error) {
  document.getElementById('loading')!.textContent =
    'Could not start 3D rendering. Enable WebGL 2 and reload.'
  console.error(error)
}
