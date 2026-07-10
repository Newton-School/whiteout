import { useWhiteout } from '../state/store'

/** The only place symbols exist in the entire game — and it's optional. */
const PAGES: { title: string; body: string; symbol: string }[] = [
  {
    title: 'PAGE 1 · GROUND THAT ARGUES',
    body: 'Tonight you felt it: the same legs, the same effort — and the mountain decides your speed. What changes is not you; it is how fast the ground rises in the direction you are walking. Rangers call it grade. Walk a different direction from the same spot and you get a different grade: the number belongs to the direction, not the place.',
    symbol: 'The slope you feel walking in direction u is the directional derivative: D_u f = ∇f · u.',
  },
  {
    title: 'PAGE 2 · EVERYTHING LOOSE FINDS THE BOTTOM',
    body: 'Rain, flares, lost hikers: anything loose rolls the one way the ground falls fastest, and it keeps rolling until there is nowhere lower to go. That resting place is the bottom of a bowl — a basin. This is why we search low ground first, and why a thrown flare is a search plan.',
    symbol: 'Steepest descent follows −∇f, and it stops where ∇f = 0 at a local minimum.',
  },
  {
    title: 'PAGE 3 · THE RINGS',
    body: 'The survey map draws a ring through every point at the same height — one ring per fixed climb. Where rings crowd, the ground stands up like a wall; where they spread, it lies down. You never saw the north face tonight. You read it off paper, and it was enough.',
    symbol: 'A contour is a level set {(x,y) : f(x,y) = c}. Contour spacing ∝ 1/|∇f|: dense rings = steep.',
  },
  {
    title: 'PAGE 4 · THE DOOR IN THE RIDGE',
    body: 'Between two peaks there is one point where the high ground dips: forward and back you descend, left and right you climb. Every mountain range leaves these doors, and every road, trade route, and rescue crosses there. Find where two families of rings kiss, and you have found the door.',
    symbol: 'A saddle point: ∇f = 0, but the Hessian is indefinite — a maximum along one axis, a minimum along the other.',
  },
  {
    title: 'PAGE 5 · CLIMBING BLIND',
    body: 'In the whiteout you had no eyes, only the needle — and the needle was enough. Face the heading where it reads highest and step. Repeat. When every direction reads downhill, stop: there is nothing above you. That is not a trick; that is what a summit IS.',
    symbol: 'Gradient ascent: step along ∇f (the direction that maximizes D_u f). At the top, ∇f = 0.',
  },
  {
    title: 'PAGE 6 · WHAT THE VALLEY PEOPLE DO',
    body: 'When a machine learns, it wanders a landscape where height means error, feeling for the downhill, one steepest step at a time, until it rests in a basin where the error is small. It is your night on the mountain, run a million times a second. They call it gradient descent. You did it in boots.',
    symbol: 'θ ← θ − η∇L(θ): every step of machine learning is a flare rolling downhill on the loss landscape.',
  },
]

export function FieldManual() {
  const pageOpen = useWhiteout((s) => s.pageOpen)
  const openPage = useWhiteout((s) => s.openPage)
  if (pageOpen === null) return null
  const page = PAGES[pageOpen]
  if (!page) return null
  return (
    <div className="overlay" onClick={() => openPage(null)}>
      <div className="manual-page" onClick={(e) => e.stopPropagation()}>
        <h2>RANGER'S FIELD MANUAL — {page.title}</h2>
        <div>{page.body}</div>
        <div className="sym">{page.symbol}</div>
        <button className="close" onClick={() => openPage(null)}>
          Close
        </button>
      </div>
    </div>
  )
}

export const PAGE_COUNT = PAGES.length
