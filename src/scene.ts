import * as T from 'three'
import { block, grain, paint, radial } from './materials'
import { ribbon } from './ribbon'
import { interior } from './interior'
import { experienceConfig as config } from './config'
import { ease } from './clock'

function gift(scene: T.Scene) {
  const box = new T.Group()
  box.rotation.y = -0.42
  scene.add(box)
  const paper = grain()
  const ivory = new T.MeshStandardMaterial({
    color: 0xfff1d7,
    map: paper,
    bumpMap: paper,
    bumpScale: 0.004,
    roughness: 0.85,
  })
  block(box, ivory, 2.4, 0.04, 2.4, 0, 0.02, 0)
  for (const s of [-1, 1]) {
    block(box, ivory, 2.4, 1.4, 0.075, 0, 0.7, s * 1.1625, 0.012)
    block(box, ivory, 0.075, 1.4, 2.26, s * 1.1625, 0.7, 0, 0.012)
  }
  const lid = new T.Group()
  box.add(lid)
  block(lid, ivory, 2.5, 0.315, 2.5, 0, 0, 0, 0.024)
  const trim = new T.MeshStandardMaterial({ color: 0xbf9456, roughness: 0.42, metalness: 0.25 })
  block(lid, trim, 2.502, 0.012, 2.502, 0, -0.106, 0, 0.005)
  const unwrap = ribbon(box, lid)
  const shade = paint(512, (c) => {
    c.fillStyle = '#160800'
    for (const blur of [35, 10, 3]) {
      c.filter = 'blur(' + blur + 'px)'
      c.fillRect(100, 100, 312, 312)
    }
  })
  const contact = new T.Mesh(
    new T.PlaneGeometry(3.96, 3.96),
    new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.8, depthWrite: false }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.position.y = 0.003
  box.add(contact)
  return {
    box,
    update(t: number) {
      const { lidOpenStart, lidOpenDuration } = config.animation
      const p = (t - lidOpenStart) / lidOpenDuration
      const lift = ease(p, 0, 0.56)
      const slide = ease(p, 0.12, 1)
      lid.position.set(-2.2 * slide, 1.43 + 0.75 * lift - 0.58 * slide, -3.35 * slide)
      lid.rotation.set(-0.31 * slide, -0.42 * slide, 0.23 * slide)
      unwrap(t)
    },
  }
}

export async function createScene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return null
  const loader = new T.TextureLoader()
  const [room, portrait, wood, sky] = await Promise.all(
    ['room', 'portrait', 'walnut', 'sky'].map((name) =>
      loader.loadAsync(import.meta.env.BASE_URL + name + '.webp'),
    ),
  )
  for (const texture of [room, portrait, wood, sky]) texture.colorSpace = T.SRGBColorSpace
  wood.anisotropy = 8
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  scene.background = room
  const camera = new T.PerspectiveCamera(34, 1, 0.025, 60)
  const sun = new T.DirectionalLight(0xffebc8, 3.05)
  sun.position.set(-4.6, 6, 1.8)
  sun.castShadow = true
  const small = innerWidth < 700
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 })
  sun.shadow.normalBias = 0.006
  sun.shadow.bias = -0.00015
  sun.shadow.radius = 5
  const rim = new T.DirectionalLight(0xffdfa1, 1.55)
  rim.position.set(-1, 2, -4)
  scene.add(sun, rim, new T.HemisphereLight(0xfff9ef, 0xe9ae86, 1.51))
  const table = new T.Mesh(
    new T.BoxGeometry(21, 0.35, 13),
    new T.MeshStandardMaterial({
      map: wood,
      roughness: 0.71,
      color: 0xdfcec3,
      bumpMap: wood,
      bumpScale: 0.003,
    }),
  )
  table.position.set(0, -0.175, 2.22)
  table.receiveShadow = true
  scene.add(table)
  const { box, update } = gift(scene)
  const inside = interior(scene, sky)
  const moteMap = radial('255,228,163')
  const dust = Array.from({ length: small ? 48 : 95 }, (_, i) => {
    const mote = new T.Sprite(
      new T.SpriteMaterial({
        map: moteMap,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    mote.position.set((Math.random() - 0.5) * 12, Math.random() * 5, Math.random() * 6 - 3)
    mote.scale.setScalar(i % 7 === 0 ? 0.12 : 0.044)
    scene.add(mote)
    return mote
  })
  const ray = new T.Raycaster()
  let width = 0,
    height = 0,
    previousTime = -1
  function render(t: number, seconds: number) {
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
      width = canvas.clientWidth
      height = canvas.clientHeight
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, 2, Math.max(1, Math.sqrt(2350000 / (height * width)))),
      )
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      table.position.z = camera.aspect < 0.84 ? 1.65 : 3.32
    }
    const a = config.animation
    const tilt = ease(t, 0, a.cameraApproachDuration)
    const approach = ease(t, 0, a.portalEntryStart)
    const descend = ease(t, a.cameraApproachDuration, a.portalEntryEnd + 0.27)
    const settle = ease(t, a.portalEntryStart, a.letterRevealEnd)
    const aspect = camera.aspect
    const initial = Math.max(10.03, 6.8 / aspect)
    const high = Math.max(5.9, 5.66 / aspect)
    const distance =
      initial +
      (high - initial) * (0.18 * Math.min(1, t / a.portalEntryStart) + 0.82 * approach) -
      (high - 1.42) * descend -
      0.34 * settle
    const angle = T.MathUtils.lerp(0.545, Math.PI / 2, tilt)
    const aim = (1.06 + 0.35 * tilt) * (1 - descend)
    camera.position.set(0, aim + Math.sin(angle) * distance, Math.cos(angle) * distance)
    camera.rotation.x = -angle
    scene.background = aspect < 0.84 ? portrait : room
    const crop = aspect < 0.84 ? 1.96 : 1.72
    scene.background.repeat.set(1, crop)
    scene.background.offset.set(0, 1 - crop - 0.025 + tilt * 0.02)
    renderer.shadowMap.needsUpdate = t <= a.portalEntryEnd && previousTime !== t
    previousTime = t
    box.visible = table.visible = t < a.portalEntryEnd
    sun.intensity = 2.92 + 0.08 * Math.sin(seconds * 0.54)
    dust.forEach((m, i) => {
      m.visible = t < a.lidOpenStart
      m.position.y = 0.3 + ((i * 0.519 + seconds * 0.043) % 4.4)
      m.material.opacity = (0.54 + 0.34 * Math.cos(i + seconds)) * (1 - tilt)
    })
    update(t)
    inside(t, seconds, camera)
    renderer.render(scene, camera)
  }
  return {
    render,
    hit(x: number, y: number) {
      ray.setFromCamera(new T.Vector2((2 * x) / width - 1, 1 - (2 * y) / height), camera)
      return (
        ray.intersectObjects(
          box.children.filter(
            (child) => !(child instanceof T.Mesh && child.geometry.type === 'PlaneGeometry'),
          ),
          true,
        ).length > 0
      )
    },
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
          obj.geometry.dispose()
          obj.material.dispose()
          obj.material.map?.dispose()
        }
      })
      sun.shadow.dispose()
      portrait.dispose()
      room.dispose()
      renderer.dispose()
    },
  }
}
