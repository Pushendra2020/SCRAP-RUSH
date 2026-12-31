// Small subset of the r179 interfaces used here. The offline package has no TS declarations.
declare module 'three' {
  export class Vector3 {
    constructor(x?: number, y?: number, z?: number)
    x: number
    y: number
    z: number
    set(x: number, y: number, z: number): this
    project(c: OrthographicCamera): this
    unproject(c: OrthographicCamera): this
    normalize(): this
  }
  export class Object3D {
    position: Vector3
    rotation: { x: number; y: number; z: number; order: string }
    scale: Vector3
    castShadow: boolean
    receiveShadow: boolean
    visible: boolean
    matrix: Matrix4
    add(...o: Object3D[]): this
    remove(...o: Object3D[]): this
    updateMatrix(): void
    lookAt(x: number, y: number, z: number): void
    updateMatrixWorld(): void
    traverse(f: (o: Object3D) => void): void
  }
  export class Group extends Object3D {}
  export class Scene extends Group {
    background: Color
  }
  export class Color {
    set(value: number): this
    constructor(value: number | string)
  }
  export class OrthographicCamera extends Object3D {
    left: number
    right: number
    top: number
    bottom: number
    near: number
    far: number
    updateProjectionMatrix(): void
  }
  export class WebGLRenderer {
    constructor(options: { canvas: HTMLCanvasElement; antialias: boolean })
    shadowMap: { enabled: boolean; type: number }
    setSize(w: number, h: number, style?: boolean): void
    setPixelRatio(r: number): void
    render(s: Scene, c: OrthographicCamera): void
    dispose(): void
  }
  export class HemisphereLight extends Object3D {
    constructor(s: number, g: number, i: number)
  }
  export const PCFShadowMap: number, BasicShadowMap: number
  export class DirectionalLight extends Object3D {
    shadow: {
      camera: OrthographicCamera
      mapSize: { set: (x: number, y: number) => void }
      bias: number
      normalBias: number
      dispose(): void
    }
    target: Object3D
    constructor(color: number, i: number)
  }
  export class Matrix4 {}
  export class BufferGeometry {
    setAttribute(key: string, a: Float32BufferAttribute): this
    setIndex(i: number[]): this
    computeVertexNormals(): void
    dispose(): void
  }
  export class Float32BufferAttribute {
    constructor(a: number[], n: number)
  }
  export class BoxGeometry extends BufferGeometry {
    constructor(w?: number, h?: number, d?: number)
  }
  export class RingGeometry extends BufferGeometry {
    constructor(inner: number, outer: number, segments: number)
  }
  export class CylinderGeometry extends BufferGeometry {
    constructor(a: number, b: number, h: number, n: number)
  }
  export class IcosahedronGeometry extends BufferGeometry {
    constructor(r: number, detail: number)
  }
  export const RepeatWrapping: number, SRGBColorSpace: string
  export class CanvasTexture {
    constructor(c: HTMLCanvasElement)
    wrapS: number
    wrapT: number
    colorSpace: string
    repeat: { set(x: number, y: number): void }
    dispose(): void
  }
  type Options = {
    color?: number
    map?: CanvasTexture
    transparent?: boolean
    opacity?: number
    depthWrite?: boolean
    roughness?: number
    metalness?: number
  }
  export class Material {
    needsUpdate: boolean
    opacity: number
    transparent: boolean
    depthWrite: boolean
    dispose(): void
  }
  export class MeshStandardMaterial extends Material {
    constructor(o: Options)
  }
  export class MeshLambertMaterial extends Material {
    constructor(o: Options)
  }
  export class MeshBasicMaterial extends Material {
    color: Color
    constructor(o: Options)
  }
  export class Mesh extends Object3D {
    constructor(g: BufferGeometry, m: Material)
    material: Material
    geometry: BufferGeometry
  }
  export class InstancedMesh extends Mesh {
    constructor(g: BufferGeometry, m: Material, n: number)
    setMatrixAt(i: number, m: Matrix4): void
    setColorAt(i: number, c: Color): void
    dispose(): void
  }
}
