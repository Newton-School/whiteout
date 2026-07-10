import { useEffect, useRef } from 'react'
import { height, grad, WORLD_HALF, WATER_LEVEL, PLACES } from '../engine/heightfield'
import { worldInfo } from '../game/world'
import { useWhiteout } from '../state/store'

const RES = 320 // sampling resolution
const SIZE = 560 // css pixels

/** Hypsometric tints + hillshade + contour lines, computed once from f. */
let baseLayer: HTMLCanvasElement | null = null

function buildBaseLayer(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = RES
  c.height = RES
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(RES, RES)
  const lightDir = { x: -0.55, z: -0.6, y: 0.58 }
  for (let j = 0; j < RES; j++) {
    for (let i = 0; i < RES; i++) {
      const x = (i / (RES - 1)) * 2 * WORLD_HALF - WORLD_HALF
      const z = (j / (RES - 1)) * 2 * WORLD_HALF - WORLD_HALF
      const h = height(x, z)
      const g = grad(x, z)

      let r: number, gr: number, b: number
      if (h < WATER_LEVEL) {
        r = 38
        gr = 72
        b = 104
      } else {
        // hypsometric tint
        const t = Math.max(0, Math.min(1, (h + 8) / 46))
        if (t < 0.3) {
          r = 42 + t * 90
          gr = 66 + t * 60
          b = 46 + t * 40
        } else if (t < 0.6) {
          const u = (t - 0.3) / 0.3
          r = 70 + u * 60
          gr = 84 + u * 40
          b = 58 + u * 44
        } else {
          const u = (t - 0.6) / 0.4
          r = 130 + u * 110
          gr = 124 + u * 116
          b = 102 + u * 140
        }
        // hillshade from the exact gradient
        const inv = 1 / Math.hypot(g.x, 1, g.z)
        const shade =
          Math.max(0, -g.x * inv * lightDir.x + inv * lightDir.y + -g.z * inv * lightDir.z) * 0.75 + 0.5
        r *= shade
        gr *= shade
        b *= shade
        // contour lines every 4 m, index line every 20 m
        const m = Math.hypot(g.x, g.z)
        const pxH = (m * 2 * WORLD_HALF) / RES // height change per pixel
        const d4 = Math.abs(h / 4 - Math.round(h / 4)) * 4
        const d20 = Math.abs(h / 20 - Math.round(h / 20)) * 20
        if (d20 < pxH * 0.9) {
          r *= 0.42
          gr *= 0.5
          b *= 0.46
        } else if (d4 < pxH * 0.55) {
          r *= 0.62
          gr *= 0.68
          b *= 0.64
        }
      }
      const idx = (j * RES + i) * 4
      img.data[idx] = Math.min(255, r * 1.45)
      img.data[idx + 1] = Math.min(255, gr * 1.45)
      img.data[idx + 2] = Math.min(255, b * 1.45)
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

const toPx = (x: number) => ((x + WORLD_HALF) / (2 * WORLD_HALF)) * SIZE

export function SurveyMap() {
  const open = useWhiteout((s) => s.mapOpen)
  const toggle = useWhiteout((s) => s.toggleMap)
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!open || !ref.current) return
    if (!baseLayer) baseLayer = buildBaseLayer()
    const canvas = ref.current
    canvas.width = SIZE * 2
    canvas.height = SIZE * 2
    const ctx = canvas.getContext('2d')!
    ctx.scale(2, 2)

    const draw = () => {
      // terrain layer
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(baseLayer!, 0, 0, SIZE, SIZE)

      // fog of war: darken everything not yet walked
      const fog = document.createElement('canvas')
      fog.width = SIZE
      fog.height = SIZE
      const fctx = fog.getContext('2d')!
      fctx.fillStyle = 'rgba(3, 5, 9, 0.93)'
      fctx.fillRect(0, 0, SIZE, SIZE)
      fctx.globalCompositeOperation = 'destination-out'
      for (const b of worldInfo.breadcrumbs) {
        const r = 54
        const gx = toPx(b.x)
        const gz = toPx(b.z)
        const grad2 = fctx.createRadialGradient(gx, gz, 0, gx, gz, r)
        grad2.addColorStop(0, 'rgba(0,0,0,0.95)')
        grad2.addColorStop(1, 'rgba(0,0,0,0)')
        fctx.fillStyle = grad2
        fctx.beginPath()
        fctx.arc(gx, gz, r, 0, Math.PI * 2)
        fctx.fill()
      }
      ctx.drawImage(fog, 0, 0)

      // station (always known — it's home)
      ctx.fillStyle = '#e8b45a'
      ctx.font = '11px ui-monospace, Menlo, monospace'
      const sx = toPx(PLACES.station.x)
      const sz = toPx(PLACES.station.z)
      ctx.fillRect(sx - 3, sz - 3, 6, 6)
      ctx.fillText('STATION', sx + 7, sz + 3)

      // flare trails / rest points
      for (const f of worldInfo.flares) {
        ctx.fillStyle = f.settled ? '#ff8855' : '#ff5533'
        ctx.beginPath()
        ctx.arc(toPx(f.x), toPx(f.z), 3, 0, Math.PI * 2)
        ctx.fill()
      }
      // people
      for (const n of worldInfo.npcs) {
        ctx.strokeStyle = n.rescued ? '#7fd982' : '#ff9a3d'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(toPx(n.x), toPx(n.z), 5, 0, Math.PI * 2)
        ctx.stroke()
      }
      // objective beacon
      if (worldInfo.beacon) {
        const bx = toPx(worldInfo.beacon.x)
        const bz = toPx(worldInfo.beacon.z)
        ctx.strokeStyle = '#8fd8e8'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(bx, bz, 8, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(bx - 12, bz)
        ctx.lineTo(bx + 12, bz)
        ctx.moveTo(bx, bz - 12)
        ctx.lineTo(bx, bz + 12)
        ctx.stroke()
      }
      // you
      const px = toPx(worldInfo.player.x)
      const pz = toPx(worldInfo.player.z)
      const a = worldInfo.player.heading
      ctx.fillStyle = '#dfeaf5'
      ctx.beginPath()
      ctx.moveTo(px + Math.sin(a) * 8, pz + Math.cos(a) * 8)
      ctx.lineTo(px + Math.sin(a + 2.5) * 5, pz + Math.cos(a + 2.5) * 5)
      ctx.lineTo(px + Math.sin(a - 2.5) * 5, pz + Math.cos(a - 2.5) * 5)
      ctx.closePath()
      ctx.fill()
    }

    draw()
    const iv = setInterval(draw, 600)
    return () => clearInterval(iv)
  }, [open])

  if (!open) return null
  return (
    <div className="overlay" onClick={() => toggle()}>
      <div className="map-frame" onClick={(e) => e.stopPropagation()}>
        <div className="map-title">
          <span>KESTREL MASSIF — SURVEY SHEET 7</span>
          <span>RING INTERVAL 4 m · INDEX 20 m</span>
        </div>
        <canvas ref={ref} style={{ width: SIZE, height: SIZE, maxWidth: '80vw', maxHeight: '70vh' }} />
        <div className="map-legend">
          <b>Rings close together = steep ground.</b> Far apart = gentle. The map only knows
          where you have walked. <b>[M]</b> to close.
        </div>
      </div>
    </div>
  )
}
