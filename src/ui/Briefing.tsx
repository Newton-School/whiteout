import { useWhiteout } from '../state/store'
import { ACTS } from '../story/acts'
import { audio } from '../game/audio'

function Key({ k, wide }: { k: string; wide?: boolean }) {
  return <span className={`keycap ${wide ? 'wide' : ''}`}>{k}</span>
}

/** The Night Briefing: what's happening, what your job is, how to do it. */
export function Briefing() {
  const open = useWhiteout((s) => s.briefingOpen)
  const actIdx = useWhiteout((s) => s.actIdx)
  const close = useWhiteout((s) => s.closeBriefing)
  if (!open) return null
  const act = ACTS[actIdx]
  return (
    <div className="overlay briefing-overlay">
      <div className="briefing">
        <div className="briefing-kicker">NIGHT BRIEFING — {act.sub}</div>
        <div className="briefing-title">{act.title}</div>
        <div className="briefing-bullets">
          {act.briefing.map((b, i) => (
            <div key={i} className="briefing-bullet">
              <span className="tick">▸</span> {b}
            </div>
          ))}
        </div>
        {actIdx === 0 && (
          <div className="controls-grid">
            <div className="controls-row">
              <Key k="W" />
              <Key k="A" />
              <Key k="S" />
              <Key k="D" />
              <span className="ctl-label">move</span>
            </div>
            <div className="controls-row">
              <Key k="MOUSE DRAG" wide />
              <span className="ctl-label">look around</span>
            </div>
            <div className="controls-row">
              <Key k="SCROLL" wide />
              <span className="ctl-label">zoom</span>
            </div>
            <div className="controls-row">
              <Key k="F" />
              <Key k="M" />
              <Key k="V" />
              <span className="ctl-label">tools — you earn these tonight</span>
            </div>
          </div>
        )}
        <button
          className="primary"
          onClick={() => {
            audio.ensure()
            audio.uiBlip()
            close()
          }}
        >
          {actIdx === 0 ? 'Start the Shift' : 'Move Out'}
        </button>
      </div>
    </div>
  )
}
