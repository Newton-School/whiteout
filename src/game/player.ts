import * as THREE from 'three'
import { height, grad, slopeInDirection, WORLD_HALF } from '../engine/heightfield'

export interface MoveInput {
  fwd: number // -1..1
  strafe: number // -1..1
}

/**
 * The ranger. Movement speed is a function of the directional derivative in
 * the direction of travel — the player FEELS ∇f long before anyone names it.
 */
export class Player {
  group = new THREE.Group()
  lamp: THREE.SpotLight
  lampTarget = new THREE.Object3D()
  sled: THREE.Group
  x: number
  z: number
  heading = { x: 0, z: -1 }
  speed = 0
  carrying = false
  /** true this frame if the carry slope-cap blocked movement */
  strained = false
  private walkPhase = 0
  private body: THREE.Group

  constructor(x: number, z: number) {
    this.x = x
    this.z = z

    this.body = new THREE.Group()
    const suit = new THREE.MeshStandardMaterial({ color: 0x2e3742, roughness: 0.85 })
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.62, 4, 10), suit)
    torso.position.y = 1.0
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x39434f, roughness: 0.8 }),
    )
    head.position.y = 1.68
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.3, 10),
      new THREE.MeshStandardMaterial({ color: 0xc2452e, roughness: 0.9 }),
    )
    hood.position.y = 1.86
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.56, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xc2452e, roughness: 0.9 }),
    )
    pack.position.set(0, 1.1, -0.33)
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.08, 0.28),
      new THREE.MeshBasicMaterial({ color: 0x9adfff }),
    )
    stripe.position.set(0, 1.28, -0.33)
    const lampBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.1),
      new THREE.MeshBasicMaterial({ color: 0xffe6b3 }),
    )
    lampBox.position.set(0, 1.7, 0.22)
    this.body.add(torso, head, hood, pack, stripe, lampBox)
    this.group.add(this.body)

    this.lamp = new THREE.SpotLight(0xffd9a0, 85, 42, 0.42, 0.55, 1.6)
    this.lamp.position.set(0, 1.75, 0.2)
    this.group.add(this.lamp)
    this.group.add(this.lampTarget)
    this.lampTarget.position.set(0, 0.6, 8)
    this.lamp.target = this.lampTarget
    // soft personal glow so the ranger reads against dark terrain
    const glow = new THREE.PointLight(0xffd9a0, 4.5, 7, 1.8)
    glow.position.set(0, 1.6, 0.3)
    this.group.add(glow)

    // rescue sled (visible only while carrying)
    this.sled = new THREE.Group()
    const shell = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 1.2, 4, 10),
      new THREE.MeshStandardMaterial({ color: 0xb8422c, roughness: 0.7 }),
    )
    shell.rotation.x = Math.PI / 2
    shell.position.y = 0.28
    const blanket = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.9, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x4a5462, roughness: 0.95 }),
    )
    blanket.rotation.x = Math.PI / 2
    blanket.position.y = 0.42
    this.sled.add(shell, blanket)
    this.sled.visible = false
    this.group.add(this.sled) // moved to world coords each frame

    this.syncToGround()
  }

  get pos(): THREE.Vector3 {
    return this.group.position
  }

  /** slope in the facing direction — what the slopemeter shows */
  slopeAhead(): number {
    return slopeInDirection(this.x, this.z, this.heading.x, this.heading.z)
  }

  update(dt: number, input: MoveInput, camYaw: number) {
    this.strained = false
    // Camera sits at offset (sin(camYaw), cos(camYaw)) from the player, looking
    // back at them — so screen-forward is the negation, and screen-right is its
    // perpendicular (cross with world-up). W must always walk away from the camera.
    const fwdX = -Math.sin(camYaw)
    const fwdZ = -Math.cos(camYaw)
    const rightX = Math.cos(camYaw)
    const rightZ = -Math.sin(camYaw)
    let dx = fwdX * input.fwd + rightX * input.strafe
    let dz = fwdZ * input.fwd + rightZ * input.strafe
    const mag = Math.hypot(dx, dz)
    let moving = mag > 0.01

    if (moving) {
      dx /= mag
      dz /= mag
      this.heading.x = dx
      this.heading.z = dz
    }

    const g = grad(this.x, this.z)
    const steep = Math.hypot(g.x, g.z)
    let speed = 0

    if (moving) {
      const dirSlope = g.x * dx + g.z * dz // directional derivative
      const base = this.carrying ? 6.2 : 10
      const uphill = dirSlope > 0 ? 1 / (1 + 5.2 * dirSlope) : 1
      const downhill = dirSlope < 0 ? 1 + Math.min(0.75, -dirSlope * 1.35) : 1
      speed = base * uphill * downhill

      if (this.carrying) {
        // the sled cannot take steep ground in either direction
        const a = Math.abs(dirSlope)
        if (a > 0.3) {
          speed *= Math.max(0, 1 - (a - 0.3) * 7)
          if (a > 0.42) {
            speed = 0
            this.strained = true
          }
        }
      }
      // a wall is a wall: nobody walks up ~45°+
      if (dirSlope > 0.95) {
        speed = 0
        this.strained = true
      }
    }

    // scree slide on very steep ground
    if (steep > 1.25) {
      const inv = 1 / steep
      this.x -= g.x * inv * 4.5 * dt
      this.z -= g.z * inv * 4.5 * dt
    }

    this.x += (moving ? dx : 0) * speed * dt
    this.z += (moving ? dz : 0) * speed * dt
    const M = WORLD_HALF - 6
    this.x = Math.max(-M, Math.min(M, this.x))
    this.z = Math.max(-M, Math.min(M, this.z))
    this.speed = speed

    this.syncToGround()

    // facing + walk bob
    const targetRot = Math.atan2(this.heading.x, this.heading.z)
    let dr = targetRot - this.body.rotation.y
    while (dr > Math.PI) dr -= Math.PI * 2
    while (dr < -Math.PI) dr += Math.PI * 2
    this.body.rotation.y += dr * Math.min(1, dt * 10)
    if (speed > 0.1) this.walkPhase += speed * dt * 1.6
    this.body.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.07 * Math.min(1, speed / 6)

    // headlamp follows facing, tilted slightly down the slope ahead
    this.lampTarget.position.set(this.heading.x * 9, 0.4 - this.slopeAhead() * 2.2, this.heading.z * 9)

    // sled trails behind
    if (this.carrying) {
      this.sled.visible = true
      const bx = -this.heading.x * 1.5
      const bz = -this.heading.z * 1.5
      this.sled.position.set(bx, height(this.x + bx, this.z + bz) - this.group.position.y + 0.05, bz)
    } else {
      this.sled.visible = false
    }
  }

  private syncToGround() {
    this.group.position.set(this.x, height(this.x, this.z), this.z)
  }
}
