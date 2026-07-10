import * as THREE from 'three'
import { height } from '../engine/heightfield'
import { buildRanger, type RangerRig } from './ranger'

const CIVILIAN_LOOKS = [
  { jacket: 0x3f6d8e, pants: 0x33383f, skin: 0xd9a988 }, // the caller — blue shell
  { jacket: 0x7a6247, pants: 0x2c3036, skin: 0xc98f6f }, // Mara — canvas field coat
  { jacket: 0x4c5c46, pants: 0x2b3440, skin: 0xe0b491 }, // Aldous — old guide green
]
let lookIdx = 0

/** A person on the mountain: seated and waiting, hi-viz strips, distress strobe. */
export class NPC {
  group = new THREE.Group()
  rescued = false
  x: number
  z: number
  private strobe: THREE.PointLight
  private rig: RangerRig

  constructor(
    public id: string,
    x: number,
    z: number,
  ) {
    this.x = x
    this.z = z
    this.rig = buildRanger({ ...CIVILIAN_LOOKS[lookIdx++ % CIVILIAN_LOOKS.length], accent: 0xff9a3d, headlamp: false })
    this.rig.poseSeated()
    this.strobe = new THREE.PointLight(0xff8833, 0, 18, 1.8)
    this.strobe.position.set(0, 1.4, 0)
    this.group.add(this.rig.group, this.strobe)
    this.group.rotation.y = Math.random() * Math.PI * 2
    this.group.position.set(x, height(x, z), z)
  }

  update(time: number) {
    if (this.rescued) {
      this.strobe.intensity = 4
      this.strobe.color.setHex(0x55dd77)
      for (const m of this.rig.accents) m.color.setHex(0x55dd77)
      // sits up a little once help has arrived
      this.rig.head.rotation.x = -0.15
    } else {
      // distress strobe: short double-flash; a faint shiver while waiting
      const t = time % 2.2
      this.strobe.intensity = t < 0.12 || (t > 0.3 && t < 0.42) ? 14 : 0.6
      this.rig.group.rotation.z = Math.sin(time * 9) * 0.012
    }
  }

  distTo(x: number, z: number): number {
    return Math.hypot(this.x - x, this.z - z)
  }
}
