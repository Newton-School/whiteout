import * as THREE from 'three'
import { height, PLACES, WORLD_HALF } from '../engine/heightfield'
import { buildTerrain, buildWater, buildStars, buildStation, buildBeacon } from './terrain'
import { Player } from './player'
import { FlareSystem } from './flare'
import { Snow } from './snow'
import { NPC } from './npc'
import { MissionRunner, type WorldControl } from './missions'
import { ACTS } from '../story/acts'
import { useWhiteout, persistAct } from '../state/store'
import { audio } from './audio'

/** Shared with the survey map overlay (read-only). */
export const worldInfo = {
  breadcrumbs: [] as { x: number; z: number }[],
  flares: [] as { x: number; z: number; settled: boolean }[],
  npcs: [] as { x: number; z: number; rescued: boolean }[],
  beacon: null as { x: number; z: number } | null,
  player: { x: 0, z: 0, heading: 0 },
  camYaw: 0,
  tutorialProgress: 0,
}

const NIGHT_FOG = new THREE.Color(0.045, 0.06, 0.085)
const WHITEOUT_FOG = new THREE.Color(0.58, 0.62, 0.67)

export class WhiteoutWorld implements WorldControl {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private terrain: THREE.Mesh
  private terrainU: Record<string, THREE.IUniform>
  private stars: THREE.Points
  private player: Player
  private flareSys = new FlareSystem()
  private snow = new Snow()
  private npcs = new Map<string, NPC>()
  private beacon: THREE.Mesh
  private runner: MissionRunner
  private fog: THREE.FogExp2

  private keys = new Set<string>()
  private camYaw = 2.4
  private camPitch = 0.55
  private camDist = 13
  private dragging = false
  private storm = 0.3
  private stormTarget = 0.3
  private whiteout = false
  private lastCrumb = { x: 9999, z: 9999 }
  private tutMetric = { id: null as null | 'walk' | 'look' | 'zoom', walk: 0, look: 0, zoomed: false }
  private strainT = 0
  private lastStrainComm = -999
  private raf = 0
  private disposed = false
  private clock = new THREE.Clock()
  private telemetryTimer = 0
  private actEnded = false

  constructor(
    private mount: HTMLElement,
    private actIdx: number,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(this.renderer.domElement)

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1200)
    this.fog = new THREE.FogExp2(NIGHT_FOG.getHex(), 0.006)
    this.scene.fog = this.fog
    this.scene.background = NIGHT_FOG.clone()

    this.terrain = buildTerrain()
    this.terrainU = (this.terrain.material as THREE.ShaderMaterial).uniforms
    this.scene.add(this.terrain)
    this.scene.add(buildWater())
    this.stars = buildStars()
    this.scene.add(this.stars)
    this.scene.add(buildStation(PLACES.station.x, PLACES.station.z))
    this.beacon = buildBeacon()
    this.scene.add(this.beacon)
    this.scene.add(this.flareSys.group)
    this.scene.add(this.snow.points)

    this.scene.add(new THREE.AmbientLight(0x24344d, 1.1))
    const moon = new THREE.DirectionalLight(0x8fa8cc, 0.55)
    moon.position.set(35, 80, 45)
    this.scene.add(moon)

    const start = PLACES.trailhead
    this.player = new Player(start.x, start.z)
    this.scene.add(this.player.group)

    this.runner = new MissionRunner(ACTS[this.actIdx], this)

    this.bind()
    this.raf = requestAnimationFrame(this.loop)
    // debug/testing handle (harmless in production; used by e2e playthroughs)
    ;(window as unknown as { __whiteout?: WhiteoutWorld }).__whiteout = this
  }

  // ------------------------------------------------------------ input -----
  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return
    audio.ensure()
    const s = useWhiteout.getState()
    this.keys.add(e.code)
    if (e.code === 'KeyF' && s.useFlare()) {
      this.flareSys.throw(this.player.x, this.player.z, this.player.heading.x, this.player.heading.z)
      audio.flareFizz()
    }
    if (e.code === 'KeyV') {
      s.toggleVisor()
      audio.uiBlip()
    }
    if (e.code === 'KeyM') {
      if (this.whiteout && !s.mapOpen) {
        s.enqueueRadio([{ speaker: 'TOVA', text: 'Survey link is down in this weather. You have the needle, Ranger. The needle is enough.' }])
      } else {
        s.toggleMap()
        audio.uiBlip()
      }
    }
  }
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code)
  private onPointerDown = (e: PointerEvent) => {
    audio.ensure()
    this.dragging = true
    this.renderer.domElement.setPointerCapture(e.pointerId)
  }
  private onPointerUp = () => (this.dragging = false)
  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return
    this.camYaw -= e.movementX * 0.0042
    this.camPitch = Math.max(0.12, Math.min(1.25, this.camPitch + e.movementY * 0.0032))
    this.tutMetric.look += Math.abs(e.movementX) + Math.abs(e.movementY)
  }
  private onWheel = (e: WheelEvent) => {
    this.camDist = Math.max(7, Math.min(24, this.camDist + e.deltaY * 0.01))
    this.tutMetric.zoomed = true
  }

  private bind() {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    const el = this.renderer.domElement
    el.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('pointermove', this.onPointerMove)
    el.addEventListener('wheel', this.onWheel, { passive: true })
  }

  // --------------------------------------------------- WorldControl -------
  teleport(x: number, z: number) {
    this.player.x = x
    this.player.z = z
    worldInfo.breadcrumbs.push({ x, z })
  }
  setStormTarget(v: number) {
    this.stormTarget = v
  }
  setWhiteout(on: boolean) {
    this.whiteout = on
    const s = useWhiteout.getState()
    s.setTelemetry({ whiteout: on })
    if (on && s.mapOpen) s.toggleMap()
  }
  setCarry(on: boolean) {
    this.player.carrying = on
    useWhiteout.getState().setTelemetry({ carrying: on })
  }
  spawnNPC(id: string, x: number, z: number) {
    if (this.npcs.has(id)) return
    const npc = new NPC(id, x, z)
    this.npcs.set(id, npc)
    this.scene.add(npc.group)
  }
  rescueNPC(id: string) {
    const npc = this.npcs.get(id)
    if (npc) npc.rescued = true
  }
  npcDist(id: string): number {
    const npc = this.npcs.get(id)
    if (!npc) return Infinity
    return npc.distTo(this.player.x, this.player.z)
  }
  setBeacon(pos: { x: number; z: number } | null) {
    worldInfo.beacon = pos
    if (!pos) {
      this.beacon.visible = false
      return
    }
    this.beacon.visible = true
    this.beacon.position.set(pos.x, height(pos.x, pos.z) + 30, pos.z)
  }
  flareSettledNear(x: number, z: number, r: number): boolean {
    return this.flareSys.settledNear(x, z, r)
  }
  playerPos() {
    return { x: this.player.x, z: this.player.z }
  }
  startTutorial(id: 'walk' | 'look' | 'zoom') {
    this.tutMetric = { id, walk: 0, look: 0, zoomed: false }
  }
  tutorialProgress(id: 'walk' | 'look' | 'zoom'): number {
    if (id === 'walk') return Math.min(1, this.tutMetric.walk / 6)
    if (id === 'look') return Math.min(1, this.tutMetric.look / 260)
    return this.tutMetric.zoomed ? 1 : 0
  }
  /** e2e: camera yaw + the forward direction W must produce. */
  debugCamera() {
    return { camYaw: this.camYaw, fwdX: -Math.sin(this.camYaw), fwdZ: -Math.cos(this.camYaw) }
  }
  altitude() {
    return height(this.player.x, this.player.z)
  }
  onActEnd() {
    if (this.actEnded) return
    this.actEnded = true
    const s = useWhiteout.getState()
    const next = this.actIdx + 1
    setTimeout(() => {
      if (next < ACTS.length) {
        persistAct(next)
        s.startAct(next)
      } else {
        s.backToTitle()
      }
    }, 1200)
  }

  // ------------------------------------------------------------- loop -----
  private loop = () => {
    if (this.disposed) return
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.elapsedTime
    const store = useWhiteout.getState()

    // resize
    const w = this.mount.clientWidth
    const h = this.mount.clientHeight
    if (w > 0 && h > 0) {
      const cur = this.renderer.getSize(new THREE.Vector2())
      if (cur.x !== w || cur.y !== h) {
        this.renderer.setSize(w, h, false)
        this.camera.aspect = w / h
        this.camera.updateProjectionMatrix()
      }
    }

    const inputBlocked =
      store.mapOpen || store.pageOpen !== null || store.paused || store.briefingOpen
    const input = inputBlocked
      ? { fwd: 0, strafe: 0 }
      : {
          // fwd +1 = away from the camera (W), -1 = toward it (S)
          fwd:
            (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) +
            (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? -1 : 0),
          strafe:
            (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) +
            (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? -1 : 0),
        }
    const beforeX = this.player.x
    const beforeZ = this.player.z
    this.player.update(dt, input, this.camYaw)
    this.tutMetric.walk += Math.hypot(this.player.x - beforeX, this.player.z - beforeZ)

    // concept gate feedback: sustained strain against un-walkable ground
    if (this.player.strained) this.strainT += dt
    else this.strainT = 0
    if (this.strainT > 1.5 && t - this.lastStrainComm > 30 && !this.whiteout) {
      this.lastStrainComm = t
      store.enqueueRadio([
        {
          speaker: 'TOVA',
          text: store.carrying
            ? 'Too steep for the sled. Turn until the needle settles near zero — the level line, Ranger.'
            : 'Too steep. The rings are telling you: around, not up.',
        },
      ])
    }

    // storm eases toward its target
    this.storm += (this.stormTarget - this.storm) * Math.min(1, dt * 0.4)

    // camera: orbit + terrain clamp
    const px = this.player.x
    const pz = this.player.z
    const py = this.player.pos.y
    const cx = px + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist
    const cz = pz + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist
    let cy = py + Math.sin(this.camPitch) * this.camDist + 1.2
    cy = Math.max(cy, height(cx, cz) + 1.4)
    this.camera.position.set(cx, cy, cz)
    this.camera.lookAt(px, py + 1.8, pz)

    // fog & palette follow the storm
    const fogColor = this.whiteout ? WHITEOUT_FOG : NIGHT_FOG
    const density = 0.004 + this.storm * 0.007 + (this.whiteout ? 0.035 : 0)
    this.fog.color.lerp(fogColor, Math.min(1, dt * 1.5))
    this.fog.density += (density - this.fog.density) * Math.min(1, dt * 1.5)
    ;(this.scene.background as THREE.Color).lerp(fogColor, Math.min(1, dt * 1.5))
    ;(this.stars.material as THREE.PointsMaterial).opacity = Math.max(0, 0.75 - this.storm)

    // terrain shader uniforms
    this.terrainU.uCamPos.value.copy(this.camera.position)
    this.terrainU.uFogDensity.value = this.fog.density
    ;(this.terrainU.uFogColor.value as THREE.Color).copy(this.fog.color)
    this.terrainU.uVisor.value = store.visorOn ? 1 : 0
    const lampWorld = new THREE.Vector3()
    this.player.lamp.getWorldPosition(lampWorld)
    this.terrainU.uLampPos.value.copy(lampWorld)
    const lampTargetWorld = new THREE.Vector3()
    this.player.lampTarget.getWorldPosition(lampTargetWorld)
    this.terrainU.uLampDir.value.copy(lampTargetWorld.sub(lampWorld).normalize())
    const flareLights = this.flareSys.lightUniforms()
    ;(this.terrainU.uFlare1.value as THREE.Vector3).copy(flareLights[0])
    ;(this.terrainU.uFlare2.value as THREE.Vector3).copy(flareLights[1])

    // systems
    this.flareSys.update(dt, t)
    this.snow.update(dt, this.camera.position, this.storm, t)
    for (const npc of this.npcs.values()) npc.update(t)
    this.beacon.visible = worldInfo.beacon !== null
    if (this.beacon.visible) {
      ;(this.beacon.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.07 * Math.sin(t * 2.2)
    }
    if (!store.briefingOpen) this.runner.update(dt)

    // breadcrumbs for the survey map's fog of war
    if (Math.hypot(px - this.lastCrumb.x, pz - this.lastCrumb.z) > 5) {
      this.lastCrumb = { x: px, z: pz }
      worldInfo.breadcrumbs.push({ x: px, z: pz })
      if (worldInfo.breadcrumbs.length > 4000) worldInfo.breadcrumbs.splice(0, 500)
    }
    worldInfo.flares = this.flareSys.positions()
    worldInfo.npcs = [...this.npcs.values()].map((n) => ({ x: n.x, z: n.z, rescued: n.rescued }))
    worldInfo.player = { x: px, z: pz, heading: Math.atan2(this.player.heading.x, this.player.heading.z) }
    worldInfo.camYaw = this.camYaw
    worldInfo.tutorialProgress = this.tutMetric.id ? this.tutorialProgress(this.tutMetric.id) : 0

    // audio
    const altNorm = Math.max(0, Math.min(1, (py + 5) / 45))
    audio.update(dt, { altNorm, storm: this.storm, speed: this.player.speed, whiteout: this.whiteout })

    // telemetry to the HUD at ~12 Hz
    this.telemetryTimer += dt
    if (this.telemetryTimer > 0.08) {
      this.telemetryTimer = 0
      store.setTelemetry({
        altitude: py,
        slopeAhead: this.player.slopeAhead(),
        speed: this.player.speed,
        storm: this.storm,
      })
    }

    this.renderer.render(this.scene, this.camera)
    this.raf = requestAnimationFrame(this.loop)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('pointermove', this.onPointerMove)
    this.renderer.dispose()
    if (this.renderer.domElement.parentElement === this.mount) {
      this.mount.removeChild(this.renderer.domElement)
    }
  }
}

export { WORLD_HALF }
