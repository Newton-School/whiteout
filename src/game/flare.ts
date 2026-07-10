import * as THREE from 'three'
import { height, grad } from '../engine/heightfield'

interface Flare {
  mesh: THREE.Mesh
  light: THREE.PointLight
  x: number
  z: number
  vx: number
  vz: number
  settled: boolean
  age: number
}

/**
 * Flares are gradient descent you can throw: they accelerate along -∇f,
 * leave a glowing trail (the descent path), and settle in local minima.
 */
export class FlareSystem {
  group = new THREE.Group()
  flares: Flare[] = []
  private trailPositions: number[] = []
  private trailPoints: THREE.Points
  private trailGeo = new THREE.BufferGeometry()
  private trailTimer = 0
  private static MAX_TRAIL = 900
  private static MAX_FLARES = 3

  constructor() {
    this.trailGeo.setAttribute('position', new THREE.Float32BufferAttribute([], 3))
    this.trailPoints = new THREE.Points(
      this.trailGeo,
      new THREE.PointsMaterial({
        color: 0xff6a3d,
        size: 0.34,
        transparent: true,
        opacity: 0.85,
        sizeAttenuation: true,
        depthWrite: false,
      }),
    )
    this.group.add(this.trailPoints)
  }

  throw(x: number, z: number, dirX: number, dirZ: number) {
    if (this.flares.length >= FlareSystem.MAX_FLARES) {
      const old = this.flares.shift()!
      this.group.remove(old.mesh, old.light)
    }
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff7744 }),
    )
    const light = new THREE.PointLight(0xff5522, 26, 26, 1.7)
    const f: Flare = {
      mesh,
      light,
      x: x + dirX * 1.4,
      z: z + dirZ * 1.4,
      vx: dirX * 9,
      vz: dirZ * 9,
      settled: false,
      age: 0,
    }
    this.group.add(mesh, light)
    this.flares.push(f)
  }

  update(dt: number, time: number) {
    for (const f of this.flares) {
      f.age += dt
      if (!f.settled) {
        const g = grad(f.x, f.z)
        f.vx += -g.x * 24 * dt
        f.vz += -g.z * 24 * dt
        const damp = Math.max(0, 1 - 1.05 * dt)
        f.vx *= damp
        f.vz *= damp
        let v = Math.hypot(f.vx, f.vz)
        if (v > 9) {
          f.vx *= 9 / v
          f.vz *= 9 / v
          v = 9
        }
        f.x += f.vx * dt
        f.z += f.vz * dt
        const m = Math.hypot(g.x, g.z)
        if (v < 0.4 && m < 0.1 && f.age > 1) f.settled = true

        // breadcrumb the descent path
        this.trailTimer += dt
        if (this.trailTimer > 0.12) {
          this.trailTimer = 0
          this.trailPositions.push(f.x, height(f.x, f.z) + 0.25, f.z)
          if (this.trailPositions.length > FlareSystem.MAX_TRAIL * 3) {
            this.trailPositions.splice(0, 3)
          }
          this.trailGeo.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(this.trailPositions, 3),
          )
        }
      }
      const y = height(f.x, f.z)
      f.mesh.position.set(f.x, y + 0.18, f.z)
      f.light.position.set(f.x, y + 0.6, f.z)
      const flicker = 0.85 + 0.15 * Math.sin(time * 31 + f.x)
      f.light.intensity = (f.settled ? 16 : 26) * flicker
    }
  }

  /** Has any flare settled within r of (x, z)? (mission conditions) */
  settledNear(x: number, z: number, r: number): boolean {
    return this.flares.some(
      (f) => f.settled && Math.hypot(f.x - x, f.z - z) <= r,
    )
  }

  /** For the survey map. */
  positions(): { x: number; z: number; settled: boolean }[] {
    return this.flares.map((f) => ({ x: f.x, z: f.z, settled: f.settled }))
  }

  /** Terrain shader picks up the two nearest flare glows. */
  lightUniforms(): THREE.Vector3[] {
    const out = [new THREE.Vector3(0, -999, 0), new THREE.Vector3(0, -999, 0)]
    this.flares.slice(-2).forEach((f, i) => {
      out[i].set(f.x, height(f.x, f.z) + 0.6, f.z)
    })
    return out
  }
}
