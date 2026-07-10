import { describe, it, expect } from 'vitest'
import {
  height,
  grad,
  hessian,
  slope,
  slopeInDirection,
  descend,
  PLACES,
  WATER_LEVEL,
  WORLD_HALF,
} from './heightfield'

describe('analytic gradient', () => {
  it('matches central finite differences everywhere we sample', () => {
    const h = 1e-4
    for (let i = 0; i < 200; i++) {
      const x = (i * 37.7) % (2 * WORLD_HALF) - WORLD_HALF
      const z = (i * 53.3) % (2 * WORLD_HALF) - WORLD_HALF
      const g = grad(x, z)
      const fdx = (height(x + h, z) - height(x - h, z)) / (2 * h)
      const fdz = (height(x, z + h) - height(x, z - h)) / (2 * h)
      expect(g.x).toBeCloseTo(fdx, 5)
      expect(g.z).toBeCloseTo(fdz, 5)
    }
  })

  it('hessian matches finite differences of the gradient', () => {
    const h = 1e-4
    for (const [x, z] of [[0, 0], [-45, -55], [20, -48], [60, 70]] as const) {
      const H = hessian(x, z)
      const fxx = (grad(x + h, z).x - grad(x - h, z).x) / (2 * h)
      const fzz = (grad(x, z + h).z - grad(x, z - h).z) / (2 * h)
      const fxz = (grad(x, z + h).x - grad(x, z - h).x) / (2 * h)
      expect(H.xx).toBeCloseTo(fxx, 4)
      expect(H.zz).toBeCloseTo(fzz, 4)
      expect(H.xz).toBeCloseTo(fxz, 4)
    }
  })
})

describe('directional derivative', () => {
  it('is maximal along the gradient direction (the whole point of Act 4)', () => {
    const x = 12
    const z = -20
    const g = grad(x, z)
    const m = Math.hypot(g.x, g.z)
    const along = slopeInDirection(x, z, g.x / m, g.z / m)
    expect(along).toBeCloseTo(m, 9)
    for (let a = 0; a < Math.PI * 2; a += 0.17) {
      expect(slopeInDirection(x, z, Math.cos(a), Math.sin(a))).toBeLessThanOrEqual(m + 1e-9)
    }
  })

  it('is ~zero along a contour direction (Act 4 traverse)', () => {
    const x = -30
    const z = -20
    const g = grad(x, z)
    const m = Math.hypot(g.x, g.z)
    // perpendicular to the gradient = along the level set
    expect(slopeInDirection(x, z, -g.z / m, g.x / m)).toBeCloseTo(0, 9)
  })
})

describe('the authored mountain', () => {
  it('summit is the highest named place and sits above the snow line', () => {
    const hs = height(PLACES.summit.x, PLACES.summit.z)
    for (const [name, p] of Object.entries(PLACES)) {
      if (name === 'summit' || name === 'helipad') continue
      expect(hs).toBeGreaterThan(height(p.x, p.z))
    }
    expect(hs).toBeGreaterThan(30)
  })

  it('summit and crag are true local maxima (gradient ~0, negative-definite Hessian)', () => {
    for (const p of [PLACES.summit, PLACES.crag]) {
      expect(slope(p.x, p.z)).toBeLessThan(0.02)
      const H = hessian(p.x, p.z)
      expect(H.xx).toBeLessThan(0)
      expect(H.xx * H.zz - H.xz * H.xz).toBeGreaterThan(0)
    }
  })

  it('the saddle is a certified saddle point (near-zero gradient, indefinite Hessian)', () => {
    const s = PLACES.saddle
    expect(slope(s.x, s.z)).toBeLessThan(0.05)
    const H = hessian(s.x, s.z)
    expect(H.xx * H.zz - H.xz * H.xz).toBeLessThan(0)
  })

  it('the saddle sits between the two peaks and below both', () => {
    const s = PLACES.saddle
    expect(s.x).toBeGreaterThan(PLACES.summit.x)
    expect(s.x).toBeLessThan(PLACES.crag.x)
    const hSaddle = height(s.x, s.z)
    expect(hSaddle).toBeLessThan(height(PLACES.summit.x, PLACES.summit.z))
    expect(hSaddle).toBeLessThan(height(PLACES.crag.x, PLACES.crag.z))
    // ...but it is the high road: above the valley floor
    expect(hSaddle).toBeGreaterThan(height(PLACES.basin.x, PLACES.basin.z))
  })

  it('the north wall is genuinely steep (the photographer was right)', () => {
    expect(slope(PLACES.northWall.x, PLACES.northWall.z)).toBeGreaterThan(0.8)
  })

  it('the basin floor is under the water line and the station is dry', () => {
    expect(height(PLACES.basin.x, PLACES.basin.z)).toBeLessThan(WATER_LEVEL)
    expect(height(PLACES.station.x, PLACES.station.z)).toBeGreaterThan(WATER_LEVEL)
  })
})

describe('flare physics (gradient descent)', () => {
  it('a flare thrown on the south slopes settles in the creek basin', () => {
    const { end, settled } = descend(35, 35)
    expect(settled).toBe(true)
    const d = Math.hypot(end.x - PLACES.basin.x, end.z - PLACES.basin.z)
    expect(d).toBeLessThan(25)
    expect(height(end.x, end.z)).toBeLessThan(WATER_LEVEL + 3)
  })

  it('descent always ends lower than it starts, never higher', () => {
    for (const [x, z] of [[-20, 30], [80, 10], [-100, -40], [10, -100]] as const) {
      const { path, end } = descend(x, z)
      expect(height(end.x, end.z)).toBeLessThanOrEqual(height(x, z) + 1e-6)
      // monotone within tolerance along the sampled path
      for (let i = 1; i < path.length; i++) {
        expect(height(path[i].x, path[i].z)).toBeLessThanOrEqual(
          height(path[i - 1].x, path[i - 1].z) + 0.05,
        )
      }
    }
  })

  it('a flare dropped at the summit stays put (already a critical point)', () => {
    const { end } = descend(PLACES.summit.x, PLACES.summit.z, { maxIter: 50 })
    const d = Math.hypot(end.x - PLACES.summit.x, end.z - PLACES.summit.z)
    expect(d).toBeLessThan(1)
  })
})
