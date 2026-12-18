import * as T from 'three'
import { block, grain, paint } from './materials'
import { experienceConfig as config } from './config'
import { ease } from './clock'

const V = T.Vector3
type Path = number[][]
const top = 1.59

// A curved fabric strip. Rotate the cross section around the tangent to fold satin.
function strip(
  parent: T.Object3D,
  material: T.Material,
  path: Path,
  width: number,
  roll: (t: number) => number,
  pinch = false,
  notch = false,
) {
  const rows = 58,
    cols = 16
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1, cols, rows), material)
  const geometry = mesh.geometry
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  parent.add(mesh)
  const curve = new T.CatmullRomCurve3(path.map((p) => new V(...p)))
  const tangent = new V(),
    across = new V(),
    normal = new V(),
    point = new V()
  const position = geometry.getAttribute('position')
  function reshape(points: Path) {
    points.forEach(([x, y, z], i) => curve.points[i].set(x, y, z))
    for (let i = 0; i <= rows; i++) {
      const t = i / rows
      curve.getPoint(t, point)
      curve.getTangent(t, tangent)
      across.set(0, 0, 1).addScaledVector(tangent, -tangent.z).normalize()
      across.applyAxisAngle(tangent, roll(t))
      normal.crossVectors(across, tangent)
      const fold = pinch ? Math.pow(Math.abs(2 * t - 1), 4) : 0
      for (let j = 0; j <= cols; j++) {
        const u = (j * 2) / cols - 1
        const w = u * width * 0.5 * (1 - 0.5 * fold)
        const h = width * (0.057 * (1 - u * u) + 0.045 * fold * Math.sin(u * 6))
        const cut = notch ? 0.13 * (1 - Math.abs(u)) * Math.pow(t, 6) : 0
        position.setXYZ(
          i * (cols + 1) + j,
          point.x + across.x * w + normal.x * h - tangent.x * cut,
          point.y + across.y * w + normal.y * h - tangent.y * cut,
          point.z + across.z * w + normal.z * h - tangent.z * cut,
        )
      }
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
  }
  reshape(path)
  return reshape
}

function tag(parent: T.Group) {
  const card = new T.Group()
  parent.add(card)
  card.position.set(0.56, 1.56, 1.295)
  card.rotation.set(-0.15, 0, -0.32)
  const print = paint(512, (c) => {
    c.fillStyle = '#fff3d4'
    c.fillRect(0, 0, 512, 512)
    c.strokeStyle = '#b58d50'
    c.lineWidth = 4
    c.strokeRect(17, 12, 478, 488)
    c.fillStyle = '#4d371f'
    c.textAlign = 'center'
    c.font = '248px Allura'
    c.fillText(config.recipient, 256, 300, 420)
    c.font = '500 123px "Cormorant Garamond"'
    c.fillText(String(config.age), 256, 433)
  })
  block(card, new T.MeshStandardMaterial({ map: print }), 0.5, 0.665, 0.022, 0, -0.3, 0, 0.01)
  const ring = new T.Mesh(
    new T.TorusGeometry(0.026, 0.008, 8, 24),
    new T.MeshStandardMaterial({ color: 0xb5853c }),
  )
  ring.position.set(0, -0.055, 0.019)
  card.add(ring)
  const pin = new T.Mesh(
    new T.CylinderGeometry(0.062, 0.065, 0.016, 24),
    new T.MeshStandardMaterial({ color: 0xc8994c, metalness: 0.27 }),
  )
  pin.position.y = top + 0.008
  parent.add(pin)
  const string = new T.CatmullRomCurve3(
    [
      [0, 1.6, 0],
      [0.26, 1.624, 0.37],
      [0.49, 1.609, 0.95],
      [0.56, 1.604, 1.245],
      [0.54, 1.52, 1.325],
    ].map((p) => new V(...p)),
  )
  const cord = new T.Mesh(
    new T.TubeGeometry(string, 40, 0.009, 6),
    new T.MeshStandardMaterial({ color: 0xd9b366 }),
  )
  cord.castShadow = true
  parent.add(cord)
}

export function ribbon(parent: T.Group, lid: T.Group) {
  const fabric = grain(true)
  const satin = new T.MeshPhysicalMaterial({
    color: 0x899f7c,
    map: fabric,
    bumpMap: fabric,
    bumpScale: 0.001,
    side: T.DoubleSide,
    roughness: 0.34,
    sheen: 0.65,
    sheenColor: 0xe4efca,
    sheenRoughness: 0.44,
    specularIntensity: 1.6,
  })
  const knot = new T.Group()
  knot.position.y = top
  parent.add(knot)
  const center = block(knot, satin, 0.32, 0.282, 0.37, 0, 0.16, 0, 0.102)
  center.rotation.z = -0.12
  const loops: T.Group[] = []
  for (const sign of [-1, 1]) {
    const loop = new T.Group()
    loop.scale.x = sign
    loop.rotation.y = -0.28
    loops.push(loop)
    knot.add(loop)
    const lift = sign === 1 ? 0.06 : 0
    strip(
      loop,
      satin,
      [
        [0.04, 0.16, 0],
        [0.4, 0.39, -0.07],
        [0.81, 0.49 + lift, -0.09],
        [1, 0.34, -0.03],
        [0.94, 0.15, 0.025],
        [0.59, 0.065, 0.09],
        [0.28, 0.071, 0.07],
        [0.056, 0.135, 0.015],
      ],
      0.39,
      (t) => sign * (0.39 * Math.cos(Math.PI * t * 2) - 0.25) + 0.21 * Math.sin(t * 5),
      true,
    )
    const tail = new T.Group()
    loop.add(tail)
    tail.rotation.y = sign === -1 ? -1.02 : -0.54
    strip(
      tail,
      satin,
      [
        [0.09, 0.115, 0],
        [0.39, 0.17, 0.025],
        [0.78, 0.07, 0.08],
        [1.14, 0.095, 0.03],
        [1.38, 0.05, -0.055],
      ],
      0.32,
      (t) => 0.25 * Math.sin(t * 6),
      false,
      true,
    )
  }
  const arms = Array.from({ length: 4 }, (_, i) => {
    const arm = new T.Group()
    arm.rotation.y = (i * Math.PI) / 2
    parent.add(arm)
    const y = top + (i % 2 ? 0.026 : 0.008)
    const closed = [
      [0, y, 0],
      [0.59, y, 0],
      [1.15, y, 0],
      [1.243, y - 0.009, 0],
      [1.27, 1.535, 0],
      [1.27, 1.32, 0],
      [1.223, 1.21, 0],
      [1.214, 0.68, 0],
      [1.214, 0.03, 0],
    ]
    const open = [
      [3.93, 0.043, 0.15],
      [3.56, 0.16, 0.29],
      [3.24, 0.058, 0.22],
      [2.98, 0.058, 0.12],
      [2.75, 0.22, 0.07],
      [2.4, 0.06, 0.02],
      [2.08, 0.044, 0],
      [1.66, 0.08, 0],
      [1.214, 0.03, 0],
    ]
    const shape = strip(arm, satin, closed, 0.34, () => 0)
    return (p: number) => {
      const lift = Math.sin(Math.PI * p)
      shape(
        closed.map((a, j) =>
          a.map(
            (v, k) => T.MathUtils.lerp(v, open[j][k], p) + lift * (1 - j / 8) * [0.54, 1.26, 0.15][k],
          ),
        ),
      )
    }
  })
  const label = new T.Group()
  lid.add(label)
  label.position.y = -1.43
  tag(label)
  let last = 0
  return (time: number) => {
    const { ribbonStart, ribbonEnd } = config.animation
    const t = Math.min(1, Math.max(0, (time - ribbonStart) / (ribbonEnd - ribbonStart)))
    if (t === last) return
    last = t
    const p = ease(t, 0, 0.42)
    knot.position.y = top + Math.sin(p * Math.PI) * 0.24
    center.scale.setScalar(1 - p)
    loops.forEach((loop) => {
      const side = Math.sign(loop.scale.x)
      loop.position.x = side * p * 1.13
      loop.scale.set(side * (1 - 0.82 * p), 1 - p, 1 - p * 0.97)
    })
    knot.visible = p < 1
    arms.forEach((move, i) => move(ease(t, 0.14 + 0.045 * i, 0.86 + 0.045 * i)))
    label.rotation.y = Math.sin(t * Math.PI) * 0.035
  }
}
