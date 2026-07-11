// The mountain. One analytic function f(x, z) generates the terrain mesh, its
// normals (lighting), movement physics, flare gradient-descent, water, the
// survey map, and the audio mix. Everything the player sees or feels is f.
//
// f = base tilt + sum of gaussian landforms + low-frequency rolling detail.
// All terms are smooth with exact analytic derivatives — no noise textures,
// no finite differences.

export interface Vec2 {
  x: number
  z: number
}

interface Gaussian {
  /** peak amplitude (negative = bowl/cirque) */
  a: number
  cx: number
  cz: number
  /** radius */
  s: number
}

// Authored landforms — the level design lives here.
const LANDFORMS: Gaussian[] = [
  { a: 36, cx: -45, cz: -55, s: 45 }, // Kestrel Summit — the mountain
  { a: 24, cx: 48, cz: -42, s: 30 }, // Vane Crag — second peak (saddle between)
  { a: -20, cx: -52, cz: -118, s: 34 }, // north cirque — carves the steep wall
  { a: -10, cx: 60, cz: 80, s: 48 }, // creek basin — where water (and people) end up
  { a: 10, cx: -110, cz: 10, s: 40 }, // west shoulder
  { a: 6, cx: 118, cz: -8, s: 30 }, // east knoll
]

// Gentle rolling detail: amplitude, freq-x, freq-z, phase-x, phase-z
const WAVES: [number, number, number, number, number][] = [
  [1.1, 0.075, 0.06, 0, 0],
  [0.7, 0.14, 0.12, 1.7, 0.6],
  [0.45, 0.21, 0.17, -0.8, 2.1],
]

const BASE_H = 4
const BASE_TILT = -0.035 // north (−z) rises, south (+z) falls toward the basin

export const WORLD_HALF = 140 // world spans [-140, 140]^2

export function height(x: number, z: number): number {
  let h = BASE_H + BASE_TILT * z
  for (const g of LANDFORMS) {
    const dx = x - g.cx
    const dz = z - g.cz
    h += g.a * Math.exp(-(dx * dx + dz * dz) / (g.s * g.s))
  }
  for (const [a, fx, fz, px, pz] of WAVES) {
    h += a * Math.sin(fx * x + px) * Math.cos(fz * z + pz)
  }
  return h
}

/** Exact analytic gradient (∂f/∂x, ∂f/∂z). */
export function grad(x: number, z: number): Vec2 {
  let gx = 0
  let gz = BASE_TILT
  for (const g of LANDFORMS) {
    const dx = x - g.cx
    const dz = z - g.cz
    const e = g.a * Math.exp(-(dx * dx + dz * dz) / (g.s * g.s))
    const k = -2 / (g.s * g.s)
    gx += e * k * dx
    gz += e * k * dz
  }
  for (const [a, fx, fz, px, pz] of WAVES) {
    gx += a * fx * Math.cos(fx * x + px) * Math.cos(fz * z + pz)
    gz += -a * fz * Math.sin(fx * x + px) * Math.sin(fz * z + pz)
  }
  return { x: gx, z: gz }
}

/** |∇f| — steepness, used by movement, audio, and the map hillshade. */
export function slope(x: number, z: number): number {
  const g = grad(x, z)
  return Math.hypot(g.x, g.z)
}

/** Slope in a specific unit direction — the directional derivative. */
export function slopeInDirection(x: number, z: number, dirX: number, dirZ: number): number {
  const g = grad(x, z)
  return g.x * dirX + g.z * dirZ
}

/** Exact Hessian (fxx, fxz, fzz) — used in tests to certify the saddle. */
export function hessian(x: number, z: number): { xx: number; xz: number; zz: number } {
  let xx = 0
  let xz = 0
  let zz = 0
  for (const g of LANDFORMS) {
    const dx = x - g.cx
    const dz = z - g.cz
    const s2 = g.s * g.s
    const e = g.a * Math.exp(-(dx * dx + dz * dz) / s2)
    const k = -2 / s2
    xx += e * (k + k * k * dx * dx)
    zz += e * (k + k * k * dz * dz)
    xz += e * k * k * dx * dz
  }
  for (const [a, fx, fz, px, pz] of WAVES) {
    xx += -a * fx * fx * Math.sin(fx * x + px) * Math.cos(fz * z + pz)
    zz += -a * fz * fz * Math.sin(fx * x + px) * Math.cos(fz * z + pz)
    xz += -a * fx * fz * Math.cos(fx * x + px) * Math.sin(fz * z + pz)
  }
  return { xx, xz, zz }
}

/**
 * Gradient descent from a starting point — the flare's physics and the tests'
 * oracle. Returns the path (sampled) and the settling point.
 */
export function descend(
  x0: number,
  z0: number,
  opts: { step?: number; maxIter?: number; settleSlope?: number } = {},
): { path: Vec2[]; end: Vec2; settled: boolean } {
  const step = opts.step ?? 0.6
  const maxIter = opts.maxIter ?? 4000
  const settleSlope = opts.settleSlope ?? 0.015
  let x = x0
  let z = z0
  const path: Vec2[] = [{ x, z }]
  for (let i = 0; i < maxIter; i++) {
    const g = grad(x, z)
    const m = Math.hypot(g.x, g.z)
    if (m < settleSlope) return { path, end: { x, z }, settled: true }
    x -= (g.x / m) * step * Math.min(1, m * 4)
    z -= (g.z / m) * step * Math.min(1, m * 4)
    x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, x))
    z = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, z))
    if (i % 4 === 0) path.push({ x, z })
  }
  return { path, end: { x, z }, settled: false }
}

/** Numeric argmax over a region (used to place the summit helipad exactly). */
export function findPeak(x0: number, z0: number, x1: number, z1: number): Vec2 {
  let best = { x: x0, z: z0 }
  let bestH = -Infinity
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      const h = height(x, z)
      if (h > bestH) {
        bestH = h
        best = { x, z }
      }
    }
  }
  // refine by gradient ascent
  let { x, z } = best
  for (let i = 0; i < 500; i++) {
    const g = grad(x, z)
    x += g.x * 0.3
    z += g.z * 0.3
  }
  return { x, z }
}

/** Numeric saddle finder: minimum of |∇f| in a region, certified by the tests. */
export function findSaddle(x0: number, z0: number, x1: number, z1: number): Vec2 {
  let best = { x: x0, z: z0 }
  let bestM = Infinity
  for (let x = x0; x <= x1; x += 0.5) {
    for (let z = z0; z <= z1; z += 0.5) {
      const m = slope(x, z)
      if (m < bestM) {
        bestM = m
        best = { x, z }
      }
    }
  }
  return best
}

// ------------------------------------------------------------- places -------

export const WATER_LEVEL = -5.2

/** Named locations. Peaks/saddle are computed from f itself so the level
 *  design can never drift out of sync with the math. */
export const PLACES = (() => {
  const summit = findPeak(-70, -80, -20, -30)
  const crag = findPeak(30, -60, 65, -25)
  const saddle = findSaddle(-15, -70, 30, -25)
  const basin = descend(30, 40).end // follow the water: the basin floor
  return {
    trailhead: { x: 124, z: 22 }, // a short, honest climb below the station
    station: { x: 112, z: 2 }, // perched on the east knoll, overlooking the basin
    summit,
    crag,
    saddle,
    basin,
    caller: { x: basin.x - 6, z: basin.z + 4 }, // by the water in the bowl
    northWall: { x: -58, z: -92 }, // photographer, under the steep face
    guide: { x: 5, z: -85 }, // NORTH of the ridge — the saddle is the only sane door
    helipad: summit,
  }
})()
