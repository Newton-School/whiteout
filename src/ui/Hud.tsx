import { useEffect, useRef, useState } from 'react'
import { useWhiteout } from '../state/store'
import { audio } from '../game/audio'

/** Tilting-needle slope gauge: reads the directional derivative ahead. */
function SlopeMeter({ value }: { value: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    const W = 92
    const H = 58
    c.width = W * 2
    c.height = H * 2
    ctx.scale(2, 2)
    ctx.clearRect(0, 0, W, H)
    // dial arc
    ctx.strokeStyle = '#2c4260'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(W / 2, H - 6, 38, Math.PI, Math.PI * 2)
    ctx.stroke()
    // tick marks at level / moderate / steep
    for (const s of [-1, -0.5, 0, 0.5, 1]) {
      const a = Math.PI + ((s + 1) / 2) * Math.PI
      ctx.strokeStyle = s === 0 ? '#8fd8e8' : '#3c5578'
      ctx.beginPath()
      ctx.moveTo(W / 2 + Math.cos(a) * 33, H - 6 + Math.sin(a) * 33)
      ctx.lineTo(W / 2 + Math.cos(a) * 38, H - 6 + Math.sin(a) * 38)
      ctx.stroke()
    }
    // needle: map slope (rise per run) -1..+1 to the arc
    const clamped = Math.max(-1, Math.min(1, value))
    const a = Math.PI + ((clamped + 1) / 2) * Math.PI
    const steepness = Math.abs(clamped)
    ctx.strokeStyle = steepness > 0.62 ? '#ef7066' : steepness > 0.3 ? '#e8b45a' : '#7fd982'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(W / 2, H - 6)
    ctx.lineTo(W / 2 + Math.cos(a) * 34, H - 6 + Math.sin(a) * 34)
    ctx.stroke()
    ctx.fillStyle = '#64748c'
    ctx.font = '7px ui-monospace, Menlo, monospace'
    ctx.fillText('DOWN', 4, H - 2)
    ctx.fillText('UP', W - 16, H - 2)
  }, [value])
  return <canvas ref={ref} style={{ width: 92, height: 58 }} />
}

/** The radio: non-blocking dialogue bar with a typewriter and crackle. */
function RadioBar() {
  const line = useWhiteout((s) => s.radio)
  const queueLen = useWhiteout((s) => s.radioQueue.length)
  const advance = useWhiteout((s) => s.advanceRadio)
  const [chars, setChars] = useState(0)

  useEffect(() => {
    if (!line) return
    setChars(0)
    audio.radioCrackle()
    const iv = setInterval(() => setChars((c) => c + 2), 18)
    return () => clearInterval(iv)
  }, [line])

  useEffect(() => {
    if (!line) return
    if (chars < line.text.length) return
    // auto-advance after reading time
    const t = setTimeout(() => advance(), 1400 + line.text.length * 26)
    return () => clearTimeout(t)
  }, [chars, line, advance])

  if (!line) return null
  const done = chars >= line.text.length
  return (
    <div
      className="radio-bar"
      onClick={() => (done ? advance() : setChars(line.text.length))}
    >
      <div className={`who ${line.speaker}`}>▌ {line.speaker} — RADIO</div>
      <div className="text">
        {line.text.slice(0, chars)}
        {!done && <span style={{ opacity: 0.5 }}>▋</span>}
      </div>
      <div className="more">{queueLen > 0 ? `+${queueLen} · ` : ''}CLICK TO {done ? 'CONTINUE' : 'SKIP'}</div>
    </div>
  )
}

export function Hud() {
  const s = useWhiteout()
  return (
    <>
      <div className="hud-top">
        <div className="hud-obj">
          <div className="act">▌ {s.actLabel}</div>
          {s.objective || '—'}
        </div>
        <div className="spacer" />
        <div className="hud-btns">
          {s.tools.map && (
            <button onClick={() => s.toggleMap()} title="Survey map">
              MAP [M]
            </button>
          )}
          {s.tools.visor && (
            <button
              onClick={() => s.toggleVisor()}
              style={s.visorOn ? { borderColor: 'var(--ice)', color: 'var(--ice)' } : {}}
              title="Survey visor: paint the level lines on the world"
            >
              VISOR [V]
            </button>
          )}
          <button onClick={() => audio.toggleMute()}>SOUND</button>
          <button onClick={() => s.backToTitle()}>QUIT</button>
        </div>
      </div>

      <div className="hud-keys">
        <b>WASD</b> move · <b>drag</b> look · <b>wheel</b> zoom
        {s.tools.flares && (
          <>
            {' '}
            · <b>F</b> flare
          </>
        )}
      </div>

      <div className="hud-bottom-right">
        {s.pages.length > 0 && (
          <div className="pages-row">
            {s.pages
              .slice()
              .sort((a, b) => a - b)
              .map((n) => (
                <button key={n} onClick={() => s.openPage(n)} title="Field manual page">
                  ✦ {n + 1}
                </button>
              ))}
          </div>
        )}
        {s.tools.flares && (
          <div className="instrument">
            <div className="flare-count">{s.flaresLeft}</div>
            <div className="label">FLARES</div>
          </div>
        )}
        {s.tools.slopemeter && (
          <div className="instrument">
            <SlopeMeter value={s.slopeAhead} />
            <div className="label">SLOPE AHEAD</div>
          </div>
        )}
        {s.tools.altimeter && (
          <div className="instrument">
            <div className="alt-value">
              {Math.round(s.altitude * 10) / 10}
              <span className="unit"> m</span>
            </div>
            <div className="label">ALTITUDE</div>
          </div>
        )}
      </div>

      <RadioBar />
      {s.whiteout && <div className="whiteout-veil" />}
    </>
  )
}
