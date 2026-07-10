import type { RadioLine, Tools } from '../state/store'
import { PLACES } from '../engine/heightfield'

export type PlaceName = keyof typeof PLACES | 'shoulder'

export const EXTRA_PLACES = {
  shoulder: { x: -16, z: -46 }, // the summit shoulder, on the gentle side
}

export function placeOf(name: PlaceName): { x: number; z: number } {
  if (name === 'shoulder') return EXTRA_PLACES.shoulder
  return PLACES[name]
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
  | {
      kind: 'goto'
      place: PlaceName
      radius: number
      beacon: boolean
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
  steps: Step[]
}

const T = (text: string): RadioLine => ({ speaker: 'TOVA', text })

export const ACTS: Act[] = [
  // ------------------------------------------------------------- ACT 0 ----
  {
    id: 'act0',
    title: 'LAST LIGHT',
    sub: 'KESTREL RIDGE · 17:40 · STORM FRONT INBOUND',
    steps: [
      { kind: 'label', text: 'LAST LIGHT' },
      { kind: 'teleport', place: 'trailhead' },
      { kind: 'storm', value: 0.25 },
      {
        kind: 'radio',
        lines: [
          T('There you are. Radio check — new ranger, first night, and a storm front two hours out. Perfect first shift.'),
          T("Get up to the station before the weather closes. It's the lit hut north of you, up the rise. Move — WASD or arrows, drag the view with your mouse."),
        ],
      },
      { kind: 'objective', text: 'Reach Kestrel Ridge Station before the storm closes.' },
      {
        kind: 'goto',
        place: 'station',
        radius: 8,
        beacon: true,
        hints: [
          {
            after: 30,
            lines: [T("Feel how the ground argues when you climb, and hurries you when you drop? Learn that feeling. It's the only instrument that never runs out of batteries.")],
          },
        ],
      },
      {
        kind: 'radio',
        lines: [
          T('Inside. Good. Kettle\'s on the— hold on.'),
          { speaker: 'BASE', text: 'ALL STATIONS: three persons unaccounted for on the Kestrel massif. Storm has closed the road. Nearest unit: Kestrel Ridge.' },
          T("...That's us. That's you, Ranger. Take the wrist altimeter from the rack — it reads your height on the mountain. You'll want it."),
        ],
      },
      { kind: 'unlock', tool: 'altimeter' },
      { kind: 'unlock', tool: 'slopemeter' },
      {
        kind: 'radio',
        lines: [
          T('And the slope needle beside it — it reads how hard the ground climbs in the direction you face. Watch it move as you turn in place. Tonight it will matter more than your eyes.'),
        ],
      },
      { kind: 'page', n: 0 },
      { kind: 'end' },
    ],
  },
  // ------------------------------------------------------------- ACT 1 ----
  {
    id: 'act1',
    title: 'THE CALLER',
    sub: 'KESTREL RIDGE · 21:15 · SEARCH ONE',
    steps: [
      { kind: 'label', text: 'THE CALLER' },
      { kind: 'teleport', place: 'station' },
      { kind: 'storm', value: 0.45 },
      { kind: 'npc', id: 'caller', place: 'caller' },
      {
        kind: 'radio',
        lines: [
          { speaker: 'CALLER', text: "—hello? Is anyone— I got off the trail before dark. I did what my mum taught me, I found the stream and followed it down— but there's no bridge, there's nothing—" },
          T("Stay by the water, love. Don't move. We're coming."),
          T('Ranger — she followed water downhill. So the mountain has already told us where she is: water only ever takes the steepest way down, and it stops where there\'s nowhere lower to go. She\'s in the low ground south of you. In the bowl.'),
        ],
      },
      { kind: 'unlock', tool: 'flares' },
      { kind: 'flares', count: 5 },
      {
        kind: 'radio',
        lines: [
          T("Grab the roll-flares from the locker. Throw one on a slope (F) and watch it: it rolls exactly the road water takes, and it stops exactly where water stops. Let the mountain do the navigating — follow the flare."),
        ],
      },
      { kind: 'objective', text: 'Throw a flare (F) and follow it down to where it rests.' },
      {
        kind: 'awaitFlareSettle',
        near: 'basin',
        radius: 34,
        hints: [
          { after: 30, lines: [T('Throw the flare downhill of you — F — and just watch it awhile.')] },
          { after: 75, lines: [T("It only ever rolls one way, Ranger: the steepest way down. Same as the rain. If it stopped short, throw another from where it rests.")] },
        ],
      },
      {
        kind: 'radio',
        lines: [T('It stopped rolling — that means the ground stopped falling. She\'ll be close to it, by the water. Go.')],
      },
      { kind: 'objective', text: 'Find the caller near where the flare came to rest.' },
      {
        kind: 'goto',
        place: 'caller',
        radius: 6,
        beacon: false,
        beaconAfter: 90,
        hints: [
          { after: 45, lines: [T('Look for her strobe near the waterline. The flare found the bottom of the bowl for you — she can\'t be far from it.')] },
        ],
      },
      { kind: 'rescue', id: 'caller', radius: 5 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'CALLER', text: 'I thought following the water was stupid— it just kept getting darker—' },
          T("Following the water was the one smart thing tonight. Water solves the mountain, love. It always finds the bottom."),
          T('Sweep team is on her, Ranger. File this one away: everything loose on a mountain — rain, flares, lost hikers — rolls the steepest way down and collects in the basins. You\'ll use it again before sunrise.'),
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
    steps: [
      { kind: 'label', text: 'THE PHOTOGRAPHER' },
      { kind: 'teleport', place: 'station' },
      { kind: 'storm', value: 0.6 },
      { kind: 'npc', id: 'mara', place: 'northWall' },
      {
        kind: 'radio',
        lines: [
          { speaker: 'MARA', text: "This is Mara— I'm under the big wall on the north side. I came up for the storm light, the north face at dusk, you don't underst— my ankle's bad. It's very steep here. Please hurry." },
          T("The north face. Photographers. Ranger — that wall has killed people in daylight. You are not climbing it in a storm; you're going AROUND it, and for that you need to see the mountain the way I do."),
        ],
      },
      { kind: 'unlock', tool: 'map' },
      { kind: 'unlock', tool: 'visor' },
      {
        kind: 'radio',
        lines: [
          T("I'm pushing the survey kit to your gear. Two pieces. The MAP (M): it draws a line through every height the ground passes — one ring per twenty meters of climb. Where the rings sit far apart, the ground is lazy. Where they crowd together, it's a wall."),
          T('And the VISOR (V): paints those same rings onto the world in front of you. Try both right now. Then come north — the long way, where the rings are generous.'),
        ],
      },
      { kind: 'objective', text: 'Reach Mara under the north face — route around the crowded contour lines, not through them.' },
      {
        kind: 'goto',
        place: 'northWall',
        radius: 7,
        beacon: true,
        hints: [
          { after: 40, lines: [T('Open the map (M). North of the summit the rings pack tight as book pages — that\'s her wall. Swing wide of the crowding and come along the base.')] },
          { after: 100, lines: [T('If your slope needle spikes red, you\'ve wandered into the tight rings. Back out, find the wide ones.')] },
        ],
      },
      { kind: 'rescue', id: 'mara', radius: 5 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'MARA', text: 'You came around the shoulder... I watched your lamp the whole way. How did you know not to come straight?' },
          T("She read your wall off a piece of paper, Mara. Lines close together, ground stands up. Lines far apart, ground lies down. Twenty meters between every ring; the spacing is the slope."),
          T('Splint her ankle; the sweep team has her from here. Two down, Ranger. One to go — and he\'s on the wrong side of the mountain.'),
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
    steps: [
      { kind: 'label', text: 'THE PASS' },
      { kind: 'teleport', place: 'station' },
      { kind: 'storm', value: 0.75 },
      { kind: 'npc', id: 'guide', place: 'guide' },
      {
        kind: 'radio',
        lines: [
          { speaker: 'GUIDE', text: 'Kestrel Station, this is Aldous — the guide from the school group. Clients are down safe at the road. I went back up for a dropped pack and my knee has quit on me. I\'m east of Vane Crag, out of the wind. No hurry. But I won\'t walk out alone.' },
          T('That man once carried ME off this mountain, so we\'re going to go get him. Problem: he\'s on the far side of the range. Over the top is a summit climb in a storm; around the north is Mara\'s wall; around the south adds hours he doesn\'t have at his age, in this cold.'),
          T("So we take the high ground's one weakness. Open the map. Between the summit and Vane Crag the rings of one peak and the rings of the other almost touch — a low gate in the ridge. Mapmakers call it a saddle. Cross there, and the mountain barely notices you."),
        ],
      },
      { kind: 'objective', text: 'Find the saddle — where the two peaks\' contour rings kiss — and cross the ridge.' },
      {
        kind: 'goto',
        place: 'saddle',
        radius: 9,
        beacon: false,
        beaconAfter: 120,
        hints: [
          { after: 45, lines: [T('Two families of rings on the map — one around each peak. Aim for the gap where they lean toward each other.')] },
          { after: 90, lines: [T('You\'ll know the saddle when you stand in it: downhill ahead of you, downhill behind you, uphill on both sides. The only spot on the ridge that does that.')] },
        ],
      },
      {
        kind: 'radio',
        lines: [
          T("That's it. You're standing in the doorway of the mountain. Forward or back, you descend; left or right, you climb. Remember what this feels like — every range on Earth has these gates, and they're where every road and every rescue crosses."),
        ],
      },
      { kind: 'objective', text: 'Descend the far side and find Aldous, east of Vane Crag.' },
      {
        kind: 'goto',
        place: 'guide',
        radius: 6,
        beacon: true,
        hints: [{ after: 60, lines: [T('He said out of the wind — check the leeward hollows. Watch for the strobe.')] }],
      },
      { kind: 'rescue', id: 'guide', radius: 5 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'GUIDE', text: 'You came through the pass. Good. Forty years I\'ve told people: the mountain always leaves one door open. You found it in the dark, in a storm, first shift.' },
          T('Don\'t flatter her yet, Aldous. Ranger — his knee is gone and the wind is worse. The road is closed. This one, we carry.'),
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
    steps: [
      { kind: 'label', text: 'THE CARRY' },
      { kind: 'teleport', place: 'guide' },
      { kind: 'storm', value: 0.9 },
      { kind: 'carry', on: true },
      {
        kind: 'radio',
        lines: [
          T('Sled\'s rigged. Now listen, because this is the part where people die politely: with a loaded sled you cannot take steep ground. Not up — it drags you flat. Not down — it runs you over.'),
          T("So you do what rescue teams have always done: you walk the LEVEL line. Keep the slope needle asleep near zero and follow the ground around the bowl, not over it. It's longer. It's alive. Take the traverse to the summit's west shoulder."),
        ],
      },
      { kind: 'objective', text: 'Sled traverse: keep the needle near zero — follow the level line to the west shoulder.' },
      {
        kind: 'goto',
        place: 'shoulder',
        radius: 8,
        beacon: true,
        hints: [
          { after: 50, lines: [T('If the sled digs in, you\'ve drifted onto steep ground. Turn until the needle settles near zero, then walk. The level line is a road the mountain built for you.')] },
          { after: 110, lines: [T('You\'re tracing one of the map\'s rings with your boots, Ranger. That\'s all a traverse is.')] },
        ],
      },
      {
        kind: 'radio',
        lines: [
          T('Sweep team\'s at the shoulder — they take Aldous from here. But the helicopter can\'t fly the valleys in this wind. The only pad above the cloud is the summit, and the pilot needs the beacon lit. Closest ranger: you.'),
          { speaker: 'GUIDE', text: 'Ranger. Up there it\'s a whiteout — you won\'t see your own boots. Old trick: you don\'t need eyes to find a summit. Every step that climbs is a step toward it. The needle knows. Go.' },
        ],
      },
      { kind: 'carry', on: false },
      { kind: 'whiteout', on: true },
      { kind: 'storm', value: 1.0 },
      { kind: 'objective', text: 'WHITEOUT. Climb blind: face where the needle reads highest, and keep climbing.' },
      {
        kind: 'goto',
        place: 'helipad',
        radius: 6,
        beacon: false,
        altHints: [
          { alt: 24, lines: [T('Turn your body until the needle peaks — that heading IS uphill. Trust it, not your eyes.')] },
          { alt: 30, lines: [T('Wind\'s screaming — means you\'re high. Needle at the top of its arc. Keep it there.')] },
          { alt: 34, lines: [T('Almost. When every direction reads downhill... there\'s nothing left above you. That\'s the summit, Ranger. That\'s the definition of one.')] },
        ],
        hints: [
          { after: 120, lines: [T('If the needle reads level or falling, you\'re walking along the mountain or off it. Turn until it climbs, then walk.')] },
        ],
      },
      { kind: 'whiteout', on: false },
      { kind: 'storm', value: 0.4 },
      {
        kind: 'radio',
        lines: [
          { speaker: 'BASE', text: 'Beacon visual. Helicopter inbound to the Kestrel pad. All souls accounted for.' },
          T('...All souls accounted for. First shift. Come down the easy side, Ranger. The kettle\'s still on.'),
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
    steps: [
      { kind: 'label', text: 'DAWN' },
      { kind: 'teleport', place: 'station' },
      { kind: 'storm', value: 0.12 },
      {
        kind: 'radio',
        lines: [
          T('Debrief, unofficial. Three people came home tonight because of four ideas, and I watched you learn all four in the dark.'),
          T('You found the girl because loose things roll the steepest way down and rest in the basins. You reached Mara because crowded rings mean standing ground. You crossed to Aldous through the one gate where the rings kiss. And you found a summit with your eyes closed, one steepest step at a time.'),
          T("One more thing, and then sleep. The machine people down in the valley have a name for your night — when their computers learn, they wander a landscape of mistakes feeling for the downhill, one steepest step at a time, until they rest in a basin. They call it gradient descent. They pay a fortune to do what you did in boots."),
          T('Good first shift, Ranger. The mountain writes in rings and slopes. You can read it now.'),
        ],
      },
      { kind: 'page', n: 5 },
      { kind: 'end' },
    ],
  },
]
