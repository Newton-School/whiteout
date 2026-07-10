import * as THREE from 'three'

const COUNT = 2600
const BOX = 46 // half-extent of the snow volume around the camera

/** Storm-driven snowfall that lives in a box around the camera. */
export class Snow {
  points: THREE.Points
  private velY: Float32Array
  private phase: Float32Array
  private material: THREE.PointsMaterial

  constructor() {
    const positions = new Float32Array(COUNT * 3)
    this.velY = new Float32Array(COUNT)
    this.phase = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = (Math.random() * 2 - 1) * BOX
      positions[i * 3 + 1] = (Math.random() * 2 - 1) * BOX
      positions[i * 3 + 2] = (Math.random() * 2 - 1) * BOX
      this.velY[i] = 5 + Math.random() * 4
      this.phase[i] = Math.random() * Math.PI * 2
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.material = new THREE.PointsMaterial({
      color: 0xd9e6f5,
      size: 0.24,
      transparent: true,
      opacity: 0.65,
      sizeAttenuation: true,
      depthWrite: false,
      fog: false,
    })
    this.points = new THREE.Points(geo, this.material)
    this.points.frustumCulled = false
  }

  update(dt: number, camPos: THREE.Vector3, storm: number, time: number) {
    this.points.position.copy(camPos)
    this.material.opacity = 0.25 + storm * 0.55
    const pos = this.points.geometry.attributes.position as THREE.BufferAttribute
    const windX = Math.sin(time * 0.23) * (2 + storm * 9)
    const windZ = Math.cos(time * 0.31) * (1.5 + storm * 7)
    for (let i = 0; i < COUNT; i++) {
      let x = pos.getX(i) + (windX + Math.sin(time * 2 + this.phase[i]) * 1.4) * dt
      let y = pos.getY(i) - this.velY[i] * (0.6 + storm * 0.9) * dt
      let z = pos.getZ(i) + windZ * dt
      if (y < -BOX) y += BOX * 2
      if (x < -BOX) x += BOX * 2
      if (x > BOX) x -= BOX * 2
      if (z < -BOX) z += BOX * 2
      if (z > BOX) z -= BOX * 2
      pos.setXYZ(i, x, y, z)
    }
    pos.needsUpdate = true
  }
}
