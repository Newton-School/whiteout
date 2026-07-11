import { useEffect, useRef, useState } from 'react'
import { useWhiteout, loadSave } from '../state/store'
import { ACTS } from '../story/acts'
import { WhiteoutWorld } from '../game/world'
import { Hud } from './Hud'
import { Briefing } from './Briefing'
import { SurveyMap } from './SurveyMap'
import { FieldManual } from './FieldManual'
import { audio } from '../game/audio'

function TitleScreen() {
  const startAct = useWhiteout((s) => s.startAct)
  const [acts, setActs] = useState(false)
  const save = loadSave()
  return (
    <div className="screen title-screen fade-in">
      <div className="title-sub">KESTREL RIDGE · SEARCH &amp; RESCUE</div>
      <div className="title-word">WHITEOUT</div>
      <div className="title-sub">one night · one mountain · three souls</div>
      <div className="title-rule" />
      {!acts ? (
        <>
          <button
            className="primary"
            onClick={() => {
              audio.ensure()
              startAct(0)
            }}
          >
            Begin the Night
          </button>
          {save && save.actIdx > 0 && save.actIdx < ACTS.length && (
            <button
              onClick={() => {
                audio.ensure()
                startAct(save.actIdx)
              }}
            >
              Resume — {ACTS[save.actIdx].title}
            </button>
          )}
          <button onClick={() => setActs(true)}>Acts</button>
        </>
      ) : (
        <>
          <div className="act-list">
            {ACTS.map((a, i) => (
              <button
                key={a.id}
                onClick={() => {
                  audio.ensure()
                  startAct(i)
                }}
              >
                <span>
                  {i}. {a.title}
                </span>
                <span className="n">{a.sub.split('·')[1] ?? ''}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setActs(false)}>Back</button>
        </>
      )}
      <div className="title-sub" style={{ marginTop: 20, fontSize: 10 }}>
        HEADPHONES RECOMMENDED · WASD + MOUSE · NEWTON SCHOOL OF TECHNOLOGY
      </div>
    </div>
  )
}

function GameView({ actIdx }: { actIdx: number }) {
  const mountRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const world = new WhiteoutWorld(mountRef.current!, actIdx)
    return () => world.dispose()
  }, [actIdx])
  return (
    <div className="game-root">
      <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />
      <Hud />
      <SurveyMap />
      <FieldManual />
      <Briefing />
    </div>
  )
}

export function App() {
  const screen = useWhiteout((s) => s.screen)
  const actIdx = useWhiteout((s) => s.actIdx)
  if (screen === 'title') return <TitleScreen />
  return <GameView key={actIdx} actIdx={actIdx} />
}
