import type { Act, Step } from '../story/acts'
import { placeOf } from '../story/acts'
import { useWhiteout } from '../state/store'
import { audio } from './audio'

export interface WorldControl {
  teleport(x: number, z: number): void
  setStormTarget(v: number): void
  setWhiteout(on: boolean): void
  setCarry(on: boolean): void
  spawnNPC(id: string, x: number, z: number): void
  rescueNPC(id: string): void
  npcDist(id: string): number
  setBeacon(pos: { x: number; z: number } | null): void
  flareSettledNear(x: number, z: number, r: number): boolean
  playerPos(): { x: number; z: number }
  altitude(): number
  onActEnd(): void
}

/** Walks an act's steps: applies instant steps immediately, waits on the rest. */
export class MissionRunner {
  private idx = 0
  private elapsed = 0
  private firedHints = new Set<string>()
  private beaconLate = false
  private done = false

  constructor(
    private act: Act,
    private world: WorldControl,
  ) {}

  private get step(): Step | undefined {
    return this.act.steps[this.idx]
  }

  private advance() {
    this.idx++
    this.elapsed = 0
    this.firedHints.clear()
    this.beaconLate = false
  }

  update(dt: number) {
    if (this.done) return
    const store = useWhiteout.getState()

    // apply all consecutive instant steps in one frame
    for (let guard = 0; guard < 40; guard++) {
      const s = this.step
      if (!s) return
      switch (s.kind) {
        case 'label':
          store.setActLabel(s.text)
          this.advance()
          continue
        case 'teleport': {
          const p = placeOf(s.place)
          this.world.teleport(p.x, p.z)
          this.advance()
          continue
        }
        case 'storm':
          this.world.setStormTarget(s.value)
          this.advance()
          continue
        case 'whiteout':
          this.world.setWhiteout(s.on)
          this.advance()
          continue
        case 'carry':
          this.world.setCarry(s.on)
          this.advance()
          continue
        case 'objective':
          store.setObjective(s.text)
          this.advance()
          continue
        case 'unlock':
          store.unlockTool(s.tool)
          this.advance()
          continue
        case 'flares':
          store.addFlares(s.count)
          this.advance()
          continue
        case 'npc': {
          const p = placeOf(s.place)
          this.world.spawnNPC(s.id, p.x, p.z)
          this.advance()
          continue
        }
        case 'page':
          store.collectPage(s.n)
          this.advance()
          continue
        case 'radio':
          if (!this.firedHints.has('radio-sent')) {
            store.enqueueRadio(s.lines)
            this.firedHints.add('radio-sent')
          }
          if (store.radioIdle()) {
            this.advance()
            continue
          }
          return
        case 'goto': {
          this.elapsed += dt
          const p = placeOf(s.place)
          const showBeacon = s.beacon || (s.beaconAfter !== undefined && this.elapsed > s.beaconAfter) || this.beaconLate
          if (showBeacon) {
            this.beaconLate = true
            this.world.setBeacon(p)
          }
          for (const h of s.hints ?? []) {
            const key = `hint-${h.after}`
            if (this.elapsed > h.after && !this.firedHints.has(key)) {
              this.firedHints.add(key)
              store.enqueueRadio(h.lines)
            }
          }
          for (const h of s.altHints ?? []) {
            const key = `alt-${h.alt}`
            if (this.world.altitude() >= h.alt && !this.firedHints.has(key)) {
              this.firedHints.add(key)
              store.enqueueRadio(h.lines)
            }
          }
          const me = this.world.playerPos()
          if (Math.hypot(me.x - p.x, me.z - p.z) <= s.radius) {
            this.world.setBeacon(null)
            audio.uiBlip()
            this.advance()
            continue
          }
          return
        }
        case 'awaitFlareSettle': {
          this.elapsed += dt
          for (const h of s.hints ?? []) {
            const key = `hint-${h.after}`
            if (this.elapsed > h.after && !this.firedHints.has(key)) {
              this.firedHints.add(key)
              store.enqueueRadio(h.lines)
            }
          }
          const p = placeOf(s.near)
          if (this.world.flareSettledNear(p.x, p.z, s.radius)) {
            audio.uiBlip()
            this.advance()
            continue
          }
          return
        }
        case 'rescue': {
          if (this.world.npcDist(s.id) <= s.radius) {
            this.world.rescueNPC(s.id)
            audio.uiBlip()
            this.advance()
            continue
          }
          return
        }
        case 'end':
          this.done = true
          this.world.onActEnd()
          return
      }
    }
  }
}
