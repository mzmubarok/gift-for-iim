import * as T from 'three'
import { block, paint, radial } from './materials'
import { experienceConfig as config } from './config'
import { ease } from './clock'

export function interior(scene: T.Scene, sky: T.Texture) {
  const world = new T.Group()
  scene.add(world)
  const clouds = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ map: sky }))
  clouds.rotation.x = -Math.PI / 2
  clouds.position.y = 0.045
  clouds.rotateZ(-0.42)
  clouds.scale.setScalar(2.31)
  sky.center.set(0.5, 0.5)
  sky.wrapS = sky.wrapT = T.MirroredRepeatWrapping
  world.add(clouds)
  const glow = new T.Mesh(
    new T.PlaneGeometry(4.5, 4.5),
    new T.MeshBasicMaterial({
      map: radial('255,182,51'),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  glow.rotation.x = -Math.PI / 2
  glow.position.y = 1.49
  world.add(glow)
  const light = new T.PointLight(0xffb43d, 0, 3.8, 1.7)
  light.position.y = 1.47
  world.add(light)

  const foil = paint(512, (c) => {
    c.font = '500 412px "Cormorant Garamond"'
    c.textAlign = 'center'
    const gold = c.createLinearGradient(0, 115, 40, 405)
    for (const [i, color] of ['#ad6329', '#fff7cc', '#cc8730', '#a5571c', '#ffdf91'].entries())
      gold.addColorStop(i / 4, color)
    c.shadowColor = '#99461973'
    c.shadowBlur = 20
    c.shadowOffsetY = 15
    c.fillStyle = '#945925'
    c.fillText(String(config.age), 256, 363)
    c.shadowBlur = c.shadowOffsetY = 0
    c.fillStyle = gold
    c.strokeStyle = '#fff6db'
    c.lineWidth = 2
    c.fillText(String(config.age), 254, 357)
    c.strokeText(String(config.age), 254, 357)
  })
  const number = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: foil, transparent: true, depthWrite: false }),
  )
  number.rotation.x = -Math.PI / 2
  world.add(number)

  const mail = new T.Group()
  world.add(mail)
  const envelope = paint(768, (c) => {
    c.fillStyle = '#ffefd2'
    c.fillRect(0, 0, 768, 768)
    c.shadowBlur = 24
    c.shadowOffsetY = 8
    c.shadowColor = '#80420e88'
    for (const side of [1, -1]) {
      c.fillStyle = side === 1 ? '#fff5db' : '#fffbee'
      c.beginPath()
      c.moveTo(0, 384 + side * 384)
      c.lineTo(384, 384 + side * -70)
      c.lineTo(768, 384 + side * 384)
      c.fill()
    }
  })
  block(mail, new T.MeshStandardMaterial({ map: envelope }), 1, 0.024, 0.61, 0, 0, 0, 0.011)
  const wax = new T.MeshStandardMaterial({ color: 0x758464, roughness: 0.45 })
  mail.add(new T.Mesh(new T.CylinderGeometry(0.094, 0.098, 0.065, 32), wax))
  const seal = new T.Mesh(new T.TorusGeometry(0.076, 0.006, 6, 36), wax)
  seal.rotation.x = -Math.PI / 2
  seal.position.y = 0.034
  mail.add(seal)

  const spark = paint(128, (c) => {
    c.fillStyle = '#fffef4'
    c.beginPath()
    c.moveTo(64, 0)
    for (const [x, y] of [
      [100, 64],
      [64, 128],
      [28, 64],
      [64, 0],
    ])
      c.quadraticCurveTo(64, 64, x, y)
    c.fill()
  })
  const stars = Array.from({ length: 42 }, (_, i) => {
    const star = new T.Sprite(new T.SpriteMaterial({ map: spark, depthWrite: false }))
    world.add(star)
    const r = 0.23 + ((i * 37) % 41) / 49
    star.position.set(Math.sin(2.4 * i) * r, 0, Math.cos(2.4 * i) * r)
    return star
  })
  return (time: number, seconds: number, camera: T.PerspectiveCamera) => {
    const { lidOpenStart, portalEntryStart, portalEntryEnd, letterRevealEnd } = config.animation
    world.visible = time >= lidOpenStart
    if (!world.visible) return
    const reveal = ease(time, portalEntryEnd, letterRevealEnd)
    const intensity =
      ease(time, lidOpenStart, portalEntryStart) * (1 - ease(time, portalEntryStart, portalEntryEnd))
    glow.material.opacity = intensity * 0.35
    light.intensity = intensity * 3.1
    const aspect = camera.aspect
    const view = (camera.position.y - clouds.position.y) * 2 * Math.tan((camera.fov * Math.PI) / 360)
    // The portal is the box floor. Keep the sky framed as its edges leave the shot.
    const span = Math.min(2.31, view * Math.max(1, aspect))
    const zoom = 2.31 / span
    const adjust = ease(zoom, 1, 2.4)
    sky.rotation = 0.42 * adjust
    sky.repeat.set(
      zoom * (1 + adjust * (Math.max(1, 1 / aspect) - 1)),
      zoom * (1 + adjust * (Math.max(1, aspect) - 1)),
    )
    // Once fully inside, extend the floor for very wide screens.
    clouds.scale.setScalar(
      Math.max(2.31, view * aspect * ease(time, portalEntryEnd - 0.12, portalEntryEnd) * 1.5),
    )
    const size = Math.min(1, aspect * 1.24)
    const enter = ease(time, portalEntryStart, portalEntryEnd)
    number.scale.setScalar(0.52 * size)
    number.position.set(0, 0.27, -0.19 + 0.025 * enter)
    number.material.opacity =
      ease(time, lidOpenStart + 0.4, portalEntryStart + 0.54) * (1 - ease(reveal, 0, 0.5))
    mail.position.set(0, 0.32 + 0.1 * enter - 0.14 * reveal, 0.115 + 0.48 * reveal)
    mail.rotation.y = -0.14 * (1 - reveal)
    mail.scale.setScalar(size * 0.29 * (1 - reveal * 0.42))
    mail.visible = reveal < 0.83
    stars.forEach((star, i) => {
      const phase = (seconds * 0.13 + i * 0.618) % 1
      star.position.y = 0.13 + phase * (0.59 + intensity * 2.35)
      star.material.opacity = Math.sin(phase * Math.PI)
      star.scale.setScalar((0.024 + 0.012 * Math.sin(3 * seconds + i)) * (1 + intensity * 2))
    })
  }
}
