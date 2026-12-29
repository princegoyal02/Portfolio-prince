import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { exitArchive, PROFILES, resetAlignment, sim, useStore, type ProfileId } from '../core/state'
import { hyperAudio } from '../core/audio'
import { Chamber } from './Chamber'
import { Decode } from './Decode'
import { CHAMBERS } from '../core/content'
import { PERSON } from '../core/content'

const rad2deg = (r: number) => {
  const d = ((r * 180) / Math.PI) % 360
  return (d < 0 ? d + 360 : d).toFixed(0).padStart(3, '0')
}

/** Numeric readout of the 4D orientation. Written straight to the DOM, no React re-render per frame. */
function Readout() {
  const xw = useRef<HTMLSpanElement>(null)
  const yw = useRef<HTMLSpanElement>(null)
  const zw = useRef<HTMLSpanElement>(null)
  const unfolded = useStore((s) => s.unfolded)
  const dreaming = useStore((s) => s.dreaming)
  const chamber = useStore((s) => s.chamber)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (xw.current) xw.current.textContent = rad2deg(sim.angles.xw)
      if (yw.current) yw.current.textContent = rad2deg(sim.angles.yw)
      if (zw.current) zw.current.textContent = rad2deg(sim.angles.zw)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="readout" aria-hidden="true">
      <div className="readout__row">
        <span className="readout__k">XW</span>
        <span ref={xw} className="readout__v">000</span>
      </div>
      <div className="readout__row">
        <span className="readout__k">YW</span>
        <span ref={yw} className="readout__v">000</span>
      </div>
      <div className="readout__row">
        <span className="readout__k">ZW</span>
        <span ref={zw} className="readout__v">000</span>
      </div>
      <div className="readout__state">{unfolded ? 'NET · 8 CELLS' : dreaming ? 'DREAMING' : `CELL ${String(chamber + 1).padStart(2, '0')} · ${CHAMBERS[chamber].key.toUpperCase()}`}</div>
    </div>
  )
}

function Hint() {
  const phase = useStore((s) => s.phase)
  const interacted = useStore((s) => s.interacted)
  const touch = useStore((s) => s.touch)
  const unfolded = useStore((s) => s.unfolded)
  const dreaming = useStore((s) => s.dreaming)
  const audioSince = useStore((s) => s.audioSince)
  const audio = useStore((s) => s.audio)
  const mode = useStore((s) => s.mode)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), audio && !hyperAudio.isRunning ? 1000 : 6000)
    return () => window.clearInterval(id)
  }, [audio])
  if (phase !== 'live') return null
  let text: string | null = null
  if (audio && !hyperAudio.isRunning) text = 'click once to let the browser play sound'
  else if (audioSince && performance.now() - audioSince < 6000) text = touch ? 'signal on · tap the dot to mute' : 'signal on · m mutes'
  else if (mode === 'read') text = null
  else if (unfolded) text = touch ? 'the hypercube, unfolded into eight cubes' : 'the hypercube, unfolded · type the name again to fold it'
  else if (dreaming) text = 'the artifact is dreaming · touch it to wake it'
  else if (!interacted.drag) text = 'drag to turn the fourth dimension'
  else if (!interacted.wheel) text = touch ? 'two fingers turn the zw plane' : 'scroll turns the zw plane · arrows, q, e · r realigns'
  else if (!interacted.satellite) text = 'the four polytopes in orbit are doors'
  else if (tick % 4 === 3) text = touch ? 'open the archive to read the eight chambers' : 'enter opens the archive · keys 1 – 8 jump to a chamber'
  else if (!audio && tick % 3 === 0) text = 'm switches the sound on'
  else if (tick % 3 === 1) text = 'double-click the void'
  else if (tick % 3 === 2) text = 'there is a word that unfolds it'
  return (
    <p className={`hint ${text ? 'is-on' : ''}`} aria-live="polite">
      {text}
    </p>
  )
}

function Intro() {
  const phase = useStore((s) => s.phase)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (phase === 'live') {
      const id = window.setTimeout(() => setGone(true), 900)
      return () => window.clearTimeout(id)
    }
  }, [phase])
  if (gone) return null
  return (
    <div className={`intro ${phase === 'live' ? 'is-leaving' : ''}`} aria-hidden="true">
      <div className="intro__line" />
      <div className="intro__text">
        <span>projecting</span>
        <span className="intro__dim">R⁴ → R³</span>
        <span className="intro__cue">click anywhere for sound</span>
      </div>
    </div>
  )
}

function Beacons() {
  const hovered = useStore((s) => s.hovered)
  const setHovered = useStore((s) => s.setHovered)
  const onEnter = (id: ProfileId) => () => setHovered(id)
  const onLeave = (id: ProfileId) => () => {
    if (useStore.getState().hovered === id) setHovered(null)
  }
  return (
    <nav className="beacons" aria-label="Profiles">
      {PROFILES.map((p, i) => (
        <a
          key={p.id}
          className={`beacons__item ${hovered === p.id ? 'is-on' : ''}`}
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          onMouseEnter={onEnter(p.id)}
          onMouseLeave={onLeave(p.id)}
          onFocus={onEnter(p.id)}
          onBlur={onLeave(p.id)}
          onClick={() => {
            sim.activatedAt[p.id] = sim.time
          }}
        >
          <span className="beacons__rule" aria-hidden="true" />
          <span className="beacons__index">0{i + 1}</span>
          <span className="beacons__name">{p.behaviour}</span>
          <span className="beacons__what">
            {p.what} <em>/</em> <span className="beacons__label">{p.label}</span>
          </span>
          <span className="beacons__handle">{p.handle}</span>
          <span className="beacons__poly">{p.polytope}</span>
          <span className="beacons__go" aria-hidden="true">
            open
          </span>
        </a>
      ))}
    </nav>
  )
}

function Controls() {
  const audio = useStore((s) => s.audio)
  const setAudio = useStore((s) => s.setAudio)
  const unfolded = useStore((s) => s.unfolded)
  const setUnfolded = useStore((s) => s.setUnfolded)
  const touch = useStore((s) => s.touch)
  const reading = useStore((s) => s.mode === 'read')
  return (
    <div className="controls">
      {reading && (
        <button className="ctl ctl--accent" onClick={() => exitArchive()}>
          <span className="ctl__dot" />
          overview{touch ? '' : ' · esc'}
        </button>
      )}
      {touch && !reading && (
        <button className={`ctl ${unfolded ? 'is-on' : ''}`} onClick={() => setUnfolded(!unfolded)} aria-pressed={unfolded}>
          <span className="ctl__dot" />
          {unfolded ? 'fold' : 'unfold'}
        </button>
      )}
      <button className="ctl" onClick={() => resetAlignment()}>
        <span className="ctl__dot" />
        realign
      </button>
      <button
        className={`ctl ${audio ? 'is-on' : ''}`}
        onClick={() => {
          setAudio(!audio)
          void hyperAudio.setEnabled(!audio)
        }}
        aria-pressed={audio}
        aria-label={audio ? 'Sound on' : 'Sound off'}
      >
        <span className="ctl__dot" />
        {audio ? (hyperAudio.isRunning ? 'signal on' : 'signal · click') : 'signal off'}
      </button>
    </div>
  )
}

export function HUD() {
  const phase = useStore((s) => s.phase)
  const mode = useStore((s) => s.mode)
  const chamber = useStore((s) => s.chamber)
  const accent = mode === 'read' ? CHAMBERS[chamber].accent : '#6ff3ff'
  return (
    <div className={`hud ${phase === 'live' ? 'is-live' : ''} ${mode === 'read' ? 'is-read' : ''}`} style={{ '--accent': accent } as CSSProperties}>
      <span className="frame frame--tl" aria-hidden="true" />
      <span className="frame frame--tr" aria-hidden="true" />
      <span className="frame frame--bl" aria-hidden="true" />
      <span className="frame frame--br" aria-hidden="true" />
      <header className="mark">
        <h1 className="mark__name">
          <span>Prince</span>
          <span>Goyal</span>
        </h1>
        <p className="mark__sub">
          <Decode text={PERSON.role} duration={1400} delay={300} />
        </p>
        <p className="mark__sub mark__sub--dim">
          <Decode text="a four-dimensional archive" duration={1200} delay={900} />
        </p>
      </header>
      <Readout />
      <Chamber />
      <Beacons />
      <Controls />
      <Hint />
      <Intro />
    </div>
  )
}
