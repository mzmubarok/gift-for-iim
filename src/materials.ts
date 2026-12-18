import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function paint(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function grain(satin = false) {
  return paint(512, (ctx) => {
    const data = ctx.createImageData(512, 512)
    for (let i = 0; i < data.data.length; i += 4) {
      const u = (i / 4) % 512
      const edge = Math.min(u, 511 - u)
      let value = 250 - Math.random() * 27
      if (satin) {
        value += 9 * Math.sin(u * 1.8) - 16 * Math.cos(u * 0.024)
        if (edge < 13) value = edge < 8 ? 255 : 164
      }
      data.data.set([value, value, value, 255], i)
    }
    ctx.putImageData(data, 0, 0)
  })
}

export function block(
  parent: T.Object3D,
  material: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  radius = 0.018,
) {
  const piece = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material)
  piece.castShadow = piece.receiveShadow = true
  piece.position.set(x, y, z)
  parent.add(piece)
  return piece
}

export function radial(color: string) {
  return paint(128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [r, a] of [
      [0, 1],
      [0.18, 0.75],
      [0.5, 0.23],
      [1, 0],
    ]) {
      gradient.addColorStop(r, 'rgba(' + color + ',' + a + ')')
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
}
