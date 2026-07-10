# WHITEOUT

*A night search & rescue game on a mathematically real mountain.*

You are the newest ranger at Kestrel Ridge Station. A storm closes over the massif at
dusk; three people are missing. You have a headlamp, a radio, a slope needle — and a
mountain that only ever tells you what's under your boots.

**Play it:** https://newton-school.github.io/whiteout/

## The design bet

This is a **game first** — the learning is a byproduct. There are no equations on
screen, no quizzes, no scores. One analytic heightfield `f(x, z)` generates *everything*:

| What you experience | What it actually is |
|---|---|
| The terrain and its moonlit shading | `f` and its exact gradient (normals) |
| Uphill slog, downhill speed, scree slides | the directional derivative in your heading |
| The slope needle on your wrist | `∇f · u` — never named in-game |
| Flares that roll and settle in the basin | gradient descent, converging to a local minimum |
| The survey map's rings, and the visor | level sets; contour density = `1/|∇f|` steepness |
| The pass between the peaks (Act 3) | a certified saddle point (the tests check its Hessian) |
| Climbing blind in the whiteout (Act 4) | gradient ascent — the finale IS the algorithm |
| Wind that swells with altitude and storm | procedural WebAudio driven by `f` and the weather |

TOVA, the station chief on the radio, names each idea casually *after* you've used it
to save someone. The optional Ranger's Field Manual (collectible pages) is the only
place symbols exist — the bridge to class, for those who want it.

## One night, six acts

| Act | | Teaches through |
|---|---|---|
| 0 | Last Light | slope as felt resistance (no HUD at all) |
| 1 | The Caller | follow a thrown flare downhill — things rest in basins |
| 2 | The Photographer | read the map: crowded rings are a wall |
| 3 | The Pass | cross the ridge where two ring systems kiss |
| 4 | The Carry | sled traverse along a level line, then a blind gradient-ascent summit |
| 5 | Dawn | the debrief — "they call it gradient descent; you did it in boots" |

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # vitest on the math core — includes certifying the saddle's Hessian
npm run build
```

Stack: Three.js + TypeScript + Vite + zustand. The mountain is authored in
`src/engine/heightfield.ts` (sum of gaussians + sines — exact analytic gradient, no
noise textures); the level design is *derived from f* (`PLACES` computes the summit,
saddle, and basin numerically), so the story can never drift out of sync with the math.
All assets procedural: terrain shader, low-poly ranger, particle snow, synthesized wind.

Changes land via pull request. GitHub Pages deploys `main`.
