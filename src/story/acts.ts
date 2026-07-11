import type { RadioLine, Tools } from '../state/store'
import { PLACES } from '../engine/heightfield'

export type PlaceName = keyof typeof PLACES | 'shoulder' | 'southTrack' | 'westFork' | 'ridgeGate'

export const EXTRA_PLACES = {
  shoulder: { x: -16, z: -46 }, // the summit shoulder, on the gentle side
  southTrack: { x: 82, z: 42 }, // upper rim of the creek bowl (Act 1 time-cut)
  westFork: { x: -20, z: -10 }, // west of the station, hours in (Act 2 time-cut)
  ridgeGate: { x: 60, z: -20 }, // below Vane Crag's south flank (Act 3 time-cut)
}

export function placeOf(name: PlaceName): { x: number; z: number } {
  if (name in EXTRA_PLACES) return EXTRA_PLACES[name as keyof typeof EXTRA_PLACES]
  return PLACES[name as keyof typeof PLACES]
}

export type Step =
  | { kind: 'label'; text: string }
  | { kind: 'teleport'; place: PlaceName }
  | { kind: 'storm'; value: number }
  | { kind: 'whiteout'; on: boolean }
  | { kind: 'carry'; on: boolean }
  | { kind: 'radio'; lines: RadioLine[] }
  | { kind: 'objective'; text: string }
  | { kind: 'unlock'; tool: keyof Tools }
  | { kind: 'flares'; count: number }
  | { kind: 'npc'; id: string; place: PlaceName }
  | { kind: 'tutorial'; id: 'walk' | 'look' | 'zoom'; text: string }
  | {
      kind: 'goto'
      place: PlaceName
      radius: number
      beacon: boolean
      /** objective-arrow label; omit to leave the player without navigation */
      navLabel?: string
      /** turn the beacon on anyway after this many seconds lost */
      beaconAfter?: number
      hints?: { after: number; lines: RadioLine[] }[]
      /** radio triggered by crossing altitude milestones (whiteout ascent) */
      altHints?: { alt: number; lines: RadioLine[] }[]
    }
  | { kind: 'awaitFlareSettle'; near: PlaceName; radius: number; hints?: { after: number; lines: RadioLine[] }[] }
  | { kind: 'rescue'; id: string; radius: number }
  | { kind: 'page'; n: number }
  | { kind: 'end' }

export interface Act {
  id: string
  title: string
  sub: string
  /** Night Briefing card: 2–3 short lines of situation + job */
  briefing: string[]
  steps: Step[]
}

const T = (text: string): RadioLine => ({ speaker: 'TOVA', text })

export const ACTS: Act[] = [
  // ------------------------------------------------------------- ACT 0 ----
  {
    id: 'act0',
    title: 'LAST LIGHT',
    sub: 'KESTREL RIDGE · 17:40 · STORM FRONT INBOUND',
    briefing: [
      'You are the new ranger at Kestrel Ridge. A storm closes over the mountain at dusk.',
      'First job: reach the station — the lit hut up the rise, to the north.',
      'The mountain speaks through slope. Learn to listen with your feet.',
    ],
    steps: [
      { kind: 'label', text: 'LAST LIGHT' },
      { kind: 'teleport', place: 'trailhead' },
      { kind: 'storm', value: 0.25 },
      { kind: 'tutorial', id: 'walk', text: 'HOLD W — walk up the trail' },
      { kind: 'tutorial', id: 'look', text: 'DRAG THE MOUSE — look around' },
      { kind: 'tutorial', id: 'zoom', text: 'SCROLL — zoom the camera' },
      {
        kind: 'radio',
        lines: [T('Radio check, Ranger. Storm front is an hour out — get up to the station before it closes. Follow the arrow.')],
      },
      { kind: 'objective', text: 'Reach Kestrel Ridge Station before the storm closes.' },
      {
        kind: 'goto',
        place: 'station',
        radius: 8,
        beacon: true,
        navLabel: 'STATION',
        hints: [
          {
            after: 12,
            lines: [
              { speaker: 'BASE', text: 'ALL STATIONS: three persons unaccounted for on the Kestrel massif. Road is closed. Nearest unit: Kestrel Ridge.' },
              T("...That's us. That's you. Get up here — and notice how the ground argues when you climb. That feeling is tonight's most important instrument."),
            ],
          },
        ],
      },
      {
        kind: 'radio',
        lines: [
          T('Inside. Take the altimeter and the slope needle from the rack — the needle reads how hard the ground climbs in the direction you face. Turn in place and watch it swing.'),
        ],
      },
      { kind: 'unlock', tool: 'altimeter' },
      { kind: 'unlock', tool: 'slopemeter' },
      { kind: 'page', n: 0 },
      { kind: 'end' },
    ],
  },
  // ------------------------------------------------------------- ACT 1 ----
  {
    id: 'act1',
    title: 'THE CALLER',
    sub: 'KESTREL RIDGE · 21:15 · SEARCH ONE',
    briefing: [
      'A hiker called in: lost in the dark, she followed the stream downhill. Smart — water always finds the bottom.',
      'Everything that rolls — water, flares, people losing height — comes to rest in the same low places.',
      'You are on the south track above the bowl. Flares are in your pack.',
    ],
    steps: [
      { kind: 'label', text: 'THE CALLER' },
      { kind: 'teleport', place: 'southTrack' },
      { kind: 'storm', value: 0.45 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'CALLER', text: "—hello? I got off the trail before dark— I found the stream and followed it down, but there's nothing here— please—" },
          T("Stay by the water, love. We're coming. — Ranger: she went downhill, so the mountain already knows where she is. Throw a flare (F). It rolls the road water rolls, and stops where there's nowhere lower. Follow it."),
        ],
      },
      { kind: 'unlock', tool: 'flares' },
      { kind: 'flares', count: 5 },
      { kind: 'objective', text: 'Throw a flare (F) and follow it down to where it rests.' },
      {
        kind: 'awaitFlareSettle',
        near: 'basin',
        radius: 34,
        hints: [
          { after: 15, lines: [T('F. Throw it downhill of you and just watch it a moment.')] },
          { after: 40, lines: [T('It only ever rolls one way: the steepest way down. If it stalls short, throw the next one from where it rests.')] },
        ],
      },
      { kind: 'npc', id: 'caller', place: 'caller' },
      {
        kind: 'radio',
        lines: [T("There — a strobe, right near where it came to rest. That's her. Go.")],
      },
      { kind: 'objective', text: 'Reach the strobe by the water.' },
      {
        kind: 'goto',
        place: 'caller',
        radius: 6,
        beacon: false,
        beaconAfter: 60,
        navLabel: 'STROBE',
        hints: [{ after: 30, lines: [T('By the waterline, close to the flare.')] }],
      },
      { kind: 'rescue', id: 'caller', radius: 5 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'CALLER', text: 'I thought following the water was stupid—' },
          T('It was the one smart thing tonight. Sweep team\'s on her. File this away, Ranger: everything loose on a mountain collects in the basins. You\'ll use it again before dawn.'),
        ],
      },
      { kind: 'page', n: 1 },
      { kind: 'end' },
    ],
  },
  // ------------------------------------------------------------- ACT 2 ----
  {
    id: 'act2',
    title: 'THE PHOTOGRAPHER',
    sub: 'KESTREL RIDGE · 23:50 · SEARCH TWO',
    briefing: [
      'Mara, a photographer, is hurt at the base of the north face — the steepest wall on the massif.',
      'You cannot climb her wall. You will go AROUND it — by reading the map.',
      'Two hours of hiking are behind you. The survey kit is now on your belt.',
    ],
    steps: [
      { kind: 'label', text: 'THE PHOTOGRAPHER' },
      { kind: 'teleport', place: 'westFork' },
      { kind: 'storm', value: 0.6 },
      { kind: 'npc', id: 'mara', place: 'northWall' },
      {
        kind: 'radio',
        lines: [
          { speaker: 'MARA', text: "I'm under the big wall— north side— I came up for the storm light and my ankle's gone. It's very steep here. Hurry." },
          T("The north face. That wall kills people in daylight, so you're going around it. Survey kit is live: the MAP (M) draws a ring through every height — where rings crowd together, the ground is a wall. The VISOR (V) paints them on the world. Use both."),
        ],
      },
      { kind: 'unlock', tool: 'map' },
      { kind: 'unlock', tool: 'visor' },
      { kind: 'objective', text: 'Reach Mara — route around the crowded rings, never through them.' },
      {
        kind: 'goto',
        place: 'northWall',
        radius: 7,
        beacon: true,
        navLabel: 'MARA',
        hints: [
          { after: 25, lines: [T('Open the map (M). The rings packed tight north of the summit — that\'s her wall. The arrow points straight at her; the mountain disagrees. Swing wide where the rings spread.')] },
          { after: 70, lines: [T('Needle spiking red means you\'ve walked into the crowding. Back out and go around.')] },
        ],
      },
      { kind: 'rescue', id: 'mara', radius: 5 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'MARA', text: 'You came around the shoulder... how did you know not to come straight?' },
          T('She read your wall off a piece of paper, Mara. Rings close together: ground stands up. Rings apart: it lies down. That\'s the whole language.'),
        ],
      },
      { kind: 'page', n: 2 },
      { kind: 'end' },
    ],
  },
  // ------------------------------------------------------------- ACT 3 ----
  {
    id: 'act3',
    title: 'THE PASS',
    sub: 'KESTREL RIDGE · 02:30 · SEARCH THREE',
    briefing: [
      'Aldous — the old guide — is on the FAR side of the ridge with a dead knee.',
      'Over the top is a storm summit. Around is hours he does not have.',
      'Every ridge leaves one door: the saddle, where the two peaks\' rings kiss. Cross there.',
    ],
    steps: [
      { kind: 'label', text: 'THE PASS' },
      { kind: 'teleport', place: 'ridgeGate' },
      { kind: 'storm', value: 0.75 },
      { kind: 'npc', id: 'guide', place: 'guide' },
      {
        kind: 'radio',
        lines: [
          { speaker: 'GUIDE', text: 'Kestrel Station, Aldous. Clients are down safe; my knee is not. North side of the ridge, out of the wind. No hurry — but I won\'t walk out alone.' },
          T('That man once carried ME off this mountain. He\'s beyond the high ground — and the one honest way through is the low gate between the peaks, where one peak\'s rings lean into the other\'s. The saddle. Cross there, or don\'t cross at all.'),
        ],
      },
      { kind: 'objective', text: 'Cross the ridge through the saddle — where the two ring systems kiss.' },
      {
        kind: 'goto',
        place: 'saddle',
        radius: 9,
        beacon: false,
        beaconAfter: 60,
        navLabel: 'THE SADDLE',
        hints: [
          { after: 25, lines: [T('Two families of rings on the map, one per peak. The gate is where they lean together.')] },
          { after: 55, lines: [T('You\'ll know it standing in it: downhill ahead and behind, uphill both sides. Nowhere else on the ridge does that.')] },
        ],
      },
      {
        kind: 'radio',
        lines: [T('That\'s the doorway. Forward or back you descend; left or right you climb. Every road and every rescue crosses a ridge at one of these.')],
      },
      { kind: 'objective', text: 'Descend the north side and find Aldous.' },
      {
        kind: 'goto',
        place: 'guide',
        radius: 6,
        beacon: true,
        navLabel: 'ALDOUS',
        hints: [{ after: 30, lines: [T('Out of the wind means the leeward hollows. Watch for his strobe.')] }],
      },
      { kind: 'rescue', id: 'guide', radius: 5 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'GUIDE', text: 'Through the pass, in the dark, first shift. The mountain always leaves one door open.' },
          T('His knee is gone and the road is closed. This one, we carry.'),
        ],
      },
      { kind: 'page', n: 3 },
      { kind: 'end' },
    ],
  },
  // ------------------------------------------------------------- ACT 4 ----
  {
    id: 'act4',
    title: 'THE CARRY',
    sub: 'KESTREL RIDGE · 04:10 · EVACUATION',
    briefing: [
      'Aldous rides the sled. Under load, steep ground kills — uphill drags you flat, downhill runs you over.',
      'Walk the LEVEL line: keep the needle asleep near zero and go around the bowl, never over it.',
      'The helicopter meets you above the cloud. That last part, you climb alone.',
    ],
    steps: [
      { kind: 'label', text: 'THE CARRY' },
      { kind: 'teleport', place: 'guide' },
      { kind: 'storm', value: 0.9 },
      { kind: 'carry', on: true },
      {
        kind: 'radio',
        lines: [
          T('Sled\'s rigged. The rule of the carry: no steep ground, either direction. Keep the needle near zero and walk the level line to the summit\'s west shoulder. It\'s longer. It\'s alive.'),
        ],
      },
      { kind: 'objective', text: 'Sled traverse: keep the needle near zero — the level line to the shoulder.' },
      {
        kind: 'goto',
        place: 'shoulder',
        radius: 8,
        beacon: true,
        navLabel: 'SHOULDER',
        hints: [
          { after: 35, lines: [T('Sled digging in? You\'ve drifted onto slope. Turn until the needle settles, then walk.')] },
          { after: 80, lines: [T('You\'re walking one of the map\'s rings with your boots, Ranger. That\'s all a traverse is.')] },
        ],
      },
      {
        kind: 'radio',
        lines: [
          T('Sweep team takes Aldous here. Last job: the pilot needs the summit beacon lit, and the summit is inside the whiteout. Up there your arrow and map are gone — the needle is not. Every step that climbs is a step toward the top.'),
        ],
      },
      { kind: 'carry', on: false },
      { kind: 'whiteout', on: true },
      { kind: 'storm', value: 1.0 },
      { kind: 'objective', text: 'WHITEOUT. Face where the needle peaks. Climb.' },
      {
        kind: 'goto',
        place: 'helipad',
        radius: 6,
        beacon: false,
        altHints: [
          { alt: 24, lines: [T('Turn your body until the needle peaks — that heading IS uphill. Trust it, not your eyes.')] },
          { alt: 30, lines: [T('Wind screaming means you\'re high. Keep the needle at the top of its arc.')] },
          { alt: 34, lines: [T('Almost. When every direction reads downhill, there is nothing left above you. That is what a summit IS.')] },
        ],
        hints: [
          { after: 75, lines: [T('Needle level or falling? You\'re walking along the mountain, not up it. Turn until it climbs.')] },
        ],
      },
      { kind: 'whiteout', on: false },
      { kind: 'storm', value: 0.4 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'BASE', text: 'Beacon visual. Helicopter inbound to the Kestrel pad. All souls accounted for.' },
          T('...All souls. First shift. Come down the easy side, Ranger — the kettle\'s still on.'),
        ],
      },
      { kind: 'page', n: 4 },
      { kind: 'end' },
    ],
  },
  // ------------------------------------------------------------- ACT 5 ----
  {
    id: 'act5',
    title: 'DAWN',
    sub: 'KESTREL RIDGE · 06:55 · AFTER',
    briefing: ['Dawn. The kettle is on.'],
    steps: [
      { kind: 'label', text: 'DAWN' },
      { kind: 'teleport', place: 'station' },
      { kind: 'storm', value: 0.12 },
      {
        kind: 'radio',
        lines: [
          T('Debrief, unofficial. Three people came home on four ideas: loose things roll the steepest way down and rest in the basins. Crowded rings are walls. Every ridge keeps one door — the saddle. And a summit can be found blind, one steepest step at a time.'),
          T('The valley people have a name for your night. Their machines learn by wandering a landscape of mistakes, feeling for the downhill, one steepest step at a time, until they rest in a basin where the error is small. Gradient descent. They pay fortunes to do what you did in boots.'),
          T('The mountain writes in rings and slopes, Ranger. You can read it now. Sleep.'),
        ],
      },
      { kind: 'page', n: 5 },
      { kind: 'end' },
    ],
  },
]
