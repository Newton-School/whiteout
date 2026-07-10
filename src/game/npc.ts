import * as THREE from 'three'
import { height } from '../engine/heightfield'

/** A person on the mountain: hunched figure, safety strip, distress strobe. */
export class NPC {
  group = new THREE.Group()
  rescued = false
  x: number
  z: number
  private strobe: THREE.PointLight
  private vest: THREE.Mesh

  constructor(
    public id: string,
    x: number,
    z: number,
  ) {
    this.x = x
    this.z = z
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.5, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x3d4450, roughness: 0.9 }),
    )
    body.position.y = 0.62
    body.rotation.x = 0.5 // hunched against the wind
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x46505e, roughness: 0.85 }),
    )
    head.position.set(0, 1.1, 0.25)
    this.vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.12, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xff9a3d }),
    )
    this.vest.position.set(0, 0.85, 0.1)
    this.strobe = new THREE.PointLight(0xff8833, 0, 18, 1.8)
    this.strobe.position.set(0, 1.6, 0)
    this.group.add(body, head, this.vest, this.strobe)
    this.group.position.set(x, height(x, z), z)
  }

  update(time: number) {
    if (this.rescued) {
      this.strobe.intensity = 4
      this.strobe.color.setHex(0x55dd77)
      ;(this.vest.material as THREE.MeshBasicMaterial).color.setHex(0x55dd77)
    } else {
      // distress strobe: short double-flash
      const t = time % 2.2
      this.strobe.intensity = t < 0.12 || (t > 0.3 && t < 0.42) ? 14 : 0.6
    }
  }

  distTo(x: number, z: number): number {
    return Math.hypot(this.x - x, this.z - z)
  }
}
