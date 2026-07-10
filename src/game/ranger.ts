import * as THREE from 'three'

/**
 * Procedural articulated humanoid — the ranger and everyone she rescues.
 * Jointed hips/knees/shoulders/elbows with a proper walk cycle; a face
 * (eyes + mouth) under the hood; hi-viz strips for night readability.
 * Facing +z; feet on y=0; ~1.8 units tall.
 */

export interface RangerRig {
  group: THREE.Group
  head: THREE.Group
  /** hi-viz strip materials (NPC strobe/rescue tinting) */
  accents: THREE.MeshBasicMaterial[]
  pose(walkPhase: number, speedNorm: number, carrying: boolean, dt: number): void
  poseSeated(): void
}

export interface RangerLook {
  jacket?: number
  pants?: number
  skin?: number
  accent?: number
  /** show the forehead lamp block (player only) */
  headlamp?: boolean
}

const lerpTo = (o: THREE.Object3D, axis: 'x' | 'y' | 'z', target: number, k: number) => {
  o.rotation[axis] += (target - o.rotation[axis]) * k
}

export function buildRanger(look: RangerLook = {}): RangerRig {
  const jacketC = look.jacket ?? 0xc2452e
  const pantsC = look.pants ?? 0x2b3440
  const skinC = look.skin ?? 0xd9a988
  const accentC = look.accent ?? 0x9adfff

  const jacket = new THREE.MeshStandardMaterial({ color: jacketC, roughness: 0.85 })
  const pants = new THREE.MeshStandardMaterial({ color: pantsC, roughness: 0.9 })
  const boots = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.95 })
  const gloves = new THREE.MeshStandardMaterial({ color: 0x232a34, roughness: 0.9 })
  const skin = new THREE.MeshStandardMaterial({ color: skinC, roughness: 0.75 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.8 })
  const accents: THREE.MeshBasicMaterial[] = []
  const accent = () => {
    const m = new THREE.MeshBasicMaterial({ color: accentC })
    accents.push(m)
    return m
  }

  const group = new THREE.Group()

  // ---------------------------------------------------------- torso -------
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.26), jacket)
  torso.position.y = 1.2
  const hipsBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.24), pants)
  hipsBlock.position.y = 0.9
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), new THREE.MeshStandardMaterial({ color: 0x3a3f36, roughness: 0.95 }))
  pack.position.set(0, 1.24, -0.22)
  const packStrip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 0.17), accent())
  packStrip.position.set(0, 1.36, -0.22)
  const chestStrip = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.05, 0.27), accent())
  chestStrip.position.y = 1.36
  group.add(torso, hipsBlock, pack, packStrip, chestStrip)

  // ---------------------------------------------------------- head --------
  const head = new THREE.Group()
  head.position.y = 1.58
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), jacket)
  hood.position.set(0, 0.05, -0.03)
  hood.scale.set(1, 1.08, 1.05)
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skin)
  face.position.set(0, 0.03, 0.05)
  const eyeGeo = new THREE.SphereGeometry(0.03, 8, 8)
  const eyeL = new THREE.Mesh(eyeGeo, dark)
  eyeL.position.set(-0.055, 0.05, 0.16)
  const eyeR = new THREE.Mesh(eyeGeo, dark)
  eyeR.position.set(0.055, 0.05, 0.16)
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.012), dark)
  mouth.position.set(0, -0.035, 0.172)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.03), skin)
  nose.position.set(0, 0.005, 0.175)
  head.add(hood, face, eyeL, eyeR, mouth, nose)
  if (look.headlamp !== false) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.04), dark)
    band.position.set(0, 0.12, 0.14)
    const lampCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.055, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xffe6b3 }),
    )
    lampCube.position.set(0, 0.12, 0.17)
    head.add(band, lampCube)
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), skin)
  neck.position.y = 1.49
  group.add(head, neck)

  // ---------------------------------------------------------- arms --------
  function arm(side: 1 | -1) {
    const shoulder = new THREE.Group()
    shoulder.position.set(0.27 * side, 1.4, 0)
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.14), jacket)
    upper.position.y = -0.16
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.15), accent())
    strip.position.y = -0.24
    const elbow = new THREE.Group()
    elbow.position.y = -0.33
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.12), jacket)
    fore.position.y = -0.13
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.11), gloves)
    hand.position.y = -0.31
    elbow.add(fore, hand)
    shoulder.add(upper, strip, elbow)
    return { shoulder, elbow }
  }
  const armL = arm(-1)
  const armR = arm(1)
  group.add(armL.shoulder, armR.shoulder)

  // ---------------------------------------------------------- legs --------
  function leg(side: 1 | -1) {
    const hip = new THREE.Group()
    hip.position.set(0.12 * side, 0.92, 0)
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.17), pants)
    thigh.position.y = -0.19
    const knee = new THREE.Group()
    knee.position.y = -0.4
    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.15), pants)
    calf.position.y = -0.16
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.28), boots)
    boot.position.set(0, -0.4, 0.05)
    knee.add(calf, boot)
    hip.add(thigh, knee)
    return { hip, knee }
  }
  const legL = leg(-1)
  const legR = leg(1)
  group.add(legL.hip, legR.hip)

  // ---------------------------------------------------------- posing ------
  function pose(walkPhase: number, speedNorm: number, carrying: boolean, dt: number) {
    const k = Math.min(1, dt * 12)
    const s = Math.min(1, speedNorm) * (carrying ? 0.65 : 1)
    const swing = Math.sin(walkPhase)
    const swingOpp = Math.sin(walkPhase + Math.PI)

    lerpTo(legL.hip, 'x', swing * 0.55 * s, k)
    lerpTo(legR.hip, 'x', swingOpp * 0.55 * s, k)
    lerpTo(legL.knee, 'x', Math.max(0, Math.sin(walkPhase + 0.7)) * 0.85 * s, k)
    lerpTo(legR.knee, 'x', Math.max(0, Math.sin(walkPhase + Math.PI + 0.7)) * 0.85 * s, k)

    if (carrying) {
      // both hands back on the sled rope
      lerpTo(armL.shoulder, 'x', 0.55, k)
      lerpTo(armR.shoulder, 'x', 0.55, k)
      lerpTo(armL.elbow, 'x', 0.25, k)
      lerpTo(armR.elbow, 'x', 0.25, k)
      lerpTo(group, 'x', 0.1, k) // lean into the haul
    } else {
      lerpTo(armL.shoulder, 'x', swingOpp * 0.45 * s, k)
      lerpTo(armR.shoulder, 'x', swing * 0.45 * s, k)
      lerpTo(armL.elbow, 'x', -0.3 - Math.max(0, swingOpp) * 0.25 * s, k)
      lerpTo(armR.elbow, 'x', -0.3 - Math.max(0, swing) * 0.25 * s, k)
      lerpTo(group, 'x', 0.05 * s, k)
    }
    // head steadies against the walk
    lerpTo(head, 'x', -0.04 * s + (carrying ? 0.08 : 0), k)
  }

  /** Sitting on the ground, knees up, arms wrapped — the waiting rescued. */
  function poseSeated() {
    group.position.y = -0.42
    legL.hip.rotation.x = -1.65
    legR.hip.rotation.x = -1.55
    legL.knee.rotation.x = 1.85
    legR.knee.rotation.x = 1.75
    armL.shoulder.rotation.x = -0.9
    armR.shoulder.rotation.x = -0.85
    armL.elbow.rotation.x = -1.2
    armR.elbow.rotation.x = -1.25
    head.rotation.x = 0.18
    group.rotation.x = 0.12
  }

  return { group, head, accents, pose, poseSeated }
}
