import { create } from 'zustand'

export interface RadioLine {
  speaker: 'TOVA' | 'CALLER' | 'MARA' | 'GUIDE' | 'YOU' | 'BASE'
  text: string
}

export interface Tools {
  altimeter: boolean
  slopemeter: boolean
  flares: boolean
  map: boolean
  visor: boolean
}

interface WhiteoutState {
  screen: 'title' | 'game'
  actIdx: number
  /** live telemetry, written by the world loop for the HUD */
  altitude: number
  slopeAhead: number
  speed: number
  storm: number
  whiteout: boolean
  carrying: boolean
  /** tools & inventory */
  tools: Tools
  flaresLeft: number
  visorOn: boolean
  mapOpen: boolean
  paused: boolean
  briefingOpen: boolean
  tutorialPrompt: { id: 'walk' | 'look' | 'zoom'; text: string } | null
  objectiveTarget: { x: number; z: number; label: string } | null
  /** radio */
  radio: RadioLine | null
  radioQueue: RadioLine[]
  objective: string
  actLabel: string
  /** manual pages collected (field manual) */
  pages: number[]
  pageOpen: number | null

  startAct: (idx: number) => void
  backToTitle: () => void
  setTelemetry: (t: Partial<Pick<WhiteoutState, 'altitude' | 'slopeAhead' | 'speed' | 'storm' | 'whiteout' | 'carrying'>>) => void
  unlockTool: (tool: keyof Tools) => void
  addFlares: (n: number) => void
  useFlare: () => boolean
  toggleVisor: () => void
  toggleMap: () => void
  setPaused: (p: boolean) => void
  closeBriefing: () => void
  setTutorialPrompt: (p: { id: 'walk' | 'look' | 'zoom'; text: string } | null) => void
  setObjectiveTarget: (t: { x: number; z: number; label: string } | null) => void
  enqueueRadio: (lines: RadioLine[]) => void
  advanceRadio: () => void
  radioIdle: () => boolean
  setObjective: (text: string) => void
  setActLabel: (text: string) => void
  collectPage: (n: number) => void
  openPage: (n: number | null) => void
}

const SAVE_KEY = 'whiteout-progress-v1'

export function loadSave(): { actIdx: number } | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw)
    if (typeof p.actIdx === 'number') return p
  } catch {
    /* no save */
  }
  return null
}

export function persistAct(actIdx: number) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ actIdx }))
  } catch {
    /* storage unavailable */
  }
}

export const useWhiteout = create<WhiteoutState>((set, get) => ({
  screen: 'title',
  actIdx: 0,
  altitude: 0,
  slopeAhead: 0,
  speed: 0,
  storm: 0.25,
  whiteout: false,
  carrying: false,
  tools: { altimeter: false, slopemeter: false, flares: false, map: false, visor: false },
  flaresLeft: 0,
  visorOn: false,
  mapOpen: false,
  paused: false,
  briefingOpen: false,
  tutorialPrompt: null,
  objectiveTarget: null,
  radio: null,
  radioQueue: [],
  objective: '',
  actLabel: '',
  pages: [],
  pageOpen: null,

  startAct: (idx) => {
    persistAct(idx)
    set({
      screen: 'game',
      actIdx: idx,
      radio: null,
      radioQueue: [],
      objective: '',
      mapOpen: false,
      visorOn: false,
      pageOpen: null,
      paused: false,
      briefingOpen: true,
      tutorialPrompt: null,
      objectiveTarget: null,
    })
  },
  backToTitle: () => set({ screen: 'title', radio: null, radioQueue: [], paused: false }),
  setTelemetry: (t) => set(t),
  unlockTool: (tool) => set((s) => ({ tools: { ...s.tools, [tool]: true } })),
  addFlares: (n) => set((s) => ({ flaresLeft: s.flaresLeft + n })),
  useFlare: () => {
    const s = get()
    if (!s.tools.flares || s.flaresLeft <= 0) return false
    set({ flaresLeft: s.flaresLeft - 1 })
    return true
  },
  toggleVisor: () => set((s) => (s.tools.visor ? { visorOn: !s.visorOn } : {})),
  toggleMap: () => set((s) => (s.tools.map ? { mapOpen: !s.mapOpen } : {})),
  setPaused: (p) => set({ paused: p }),
  closeBriefing: () => set({ briefingOpen: false }),
  setTutorialPrompt: (p) => set({ tutorialPrompt: p }),
  setObjectiveTarget: (t) => set({ objectiveTarget: t }),
  enqueueRadio: (lines) =>
    set((s) => {
      if (!s.radio) {
        const [first, ...rest] = lines
        return { radio: first ?? null, radioQueue: [...s.radioQueue, ...rest] }
      }
      return { radioQueue: [...s.radioQueue, ...lines] }
    }),
  advanceRadio: () =>
    set((s) => {
      const [next, ...rest] = s.radioQueue
      return { radio: next ?? null, radioQueue: rest }
    }),
  radioIdle: () => !get().radio && get().radioQueue.length === 0,
  setObjective: (text) => set({ objective: text }),
  setActLabel: (text) => set({ actLabel: text }),
  collectPage: (n) => set((s) => ({ pages: s.pages.includes(n) ? s.pages : [...s.pages, n] })),
  openPage: (n) => set({ pageOpen: n }),
}))
