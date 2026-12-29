import { useEffect, useState } from 'react'
import { CHAMBERS } from '../core/content'
import { enterArchive, flyToChamber, useStore } from '../core/state'
import { Decode } from './Decode'

/**
 * Overview: a single invitation to open the archive.
 * Reading: one chamber per full-screen slide. Changing slide is a physical act — the
 * lattice turns until the chosen cell enters our 3-space, then the lines write in.
 */
export function Chamber() {
  const chamber = useStore((s) => s.chamber)
  const unfolded = useStore((s) => s.unfolded)
  const phase = useStore((s) => s.phase)
  const mode = useStore((s) => s.mode)
  const touch = useStore((s) => s.touch)
  const [shown, setShown] = useState(chamber)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (chamber === shown) return
    setLeaving(true)
    const id = window.setTimeout(() => {
      setShown(chamber)
      setLeaving(false)
    }, 240)
    return () => window.clearTimeout(id)
  }, [chamber, shown])

  if (phase !== 'live') return null

  if (mode === 'orbit') {
    return (
      <button className={`archive-open ${unfolded ? 'is-hidden' : ''}`} onClick={() => enterArchive()}>
        <span className="archive-open__k">archive</span>
        <span className="archive-open__t">eight chambers inside the hypercube</span>
        <span className="archive-open__cta">open {touch ? '' : '· enter'}</span>
      </button>
    )
  }

  const c = CHAMBERS[shown]
  const n = CHAMBERS.length

  return (
    <>
      <section className={`slide ${leaving ? 'is-leaving' : ''}`} aria-live="polite" aria-label="Archive">
        <div className="slide__cell" key={`c${shown}`}>
          <span className="slide__num">{String(shown + 1).padStart(2, '0')}</span>
          <span className="slide__of">/ {String(n).padStart(2, '0')}</span>
          <span className="slide__key">cell {c.key}</span>
        </div>
        <h2 className="slide__title" key={`t${shown}`}>
          <Decode text={c.title} duration={800} />
        </h2>
        <ol className="slide__lines" key={`l${shown}`}>
          {c.lines.map((line, i) => (
            <li className="slide__line" style={{ animationDelay: `${0.12 + i * 0.1}s` }} key={i}>
              {line.em && <strong className="slide__em">{line.em}</strong>}
              {line.href ? (
                <a href={line.href} className="slide__text slide__link">
                  {line.text}
                </a>
              ) : (
                <span className="slide__text">{line.text}</span>
              )}
              {line.meta && <span className="slide__meta">{line.meta}</span>}
            </li>
          ))}
        </ol>
      </section>

      <nav className="pager" aria-label="Chambers">
        <button className="pager__arrow" onClick={() => flyToChamber(chamber - 1)} aria-label="Previous chamber">
          ←
        </button>
        <div className="pager__ticks">
          {CHAMBERS.map((ch, i) => (
            <button
              key={ch.key}
              className={`pager__tick ${i === chamber ? 'is-on' : ''}`}
              onClick={() => flyToChamber(i)}
              aria-label={`${ch.title} (key ${i + 1})`}
              aria-current={i === chamber ? 'true' : undefined}
            >
              <span className="pager__bar" />
              <span className="pager__name">{ch.key}</span>
            </button>
          ))}
        </div>
        <button className="pager__arrow" onClick={() => flyToChamber(chamber + 1)} aria-label="Next chamber">
          →
        </button>
      </nav>
    </>
  )
}
