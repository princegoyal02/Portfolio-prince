import { useEffect, useState } from 'react'
import { CHAMBERS } from '../core/content'
import { flyToChamber, useStore } from '../core/state'

/**
 * The chamber reader. It shows the part of the archive held by the tesseract cell
 * that is currently nearest to our 3-space. Changing chamber is a physical act:
 * the index strip and the number keys turn the lattice until the chosen cell
 * enters 3-space, then the lines write themselves in.
 */
export function Chamber() {
  const chamber = useStore((s) => s.chamber)
  const unfolded = useStore((s) => s.unfolded)
  const phase = useStore((s) => s.phase)
  const touch = useStore((s) => s.touch)
  const [open, setOpen] = useState(!touch)
  const [shown, setShown] = useState(chamber)
  const [leaving, setLeaving] = useState(false)

  // swap content with a short exit so the lines never pop
  useEffect(() => {
    if (chamber === shown) return
    setLeaving(true)
    const id = window.setTimeout(() => {
      setShown(chamber)
      setLeaving(false)
    }, 220)
    return () => window.clearTimeout(id)
  }, [chamber, shown])

  const c = CHAMBERS[shown]
  const hidden = phase !== 'live' || unfolded

  return (
    <section className={`chamber ${hidden ? 'is-hidden' : ''} ${leaving ? 'is-leaving' : ''}`} aria-live="polite" aria-label="Archive">
      <header className="chamber__head">
        <span className="chamber__cell">cell {String(shown + 1).padStart(2, '0')} / 08</span>
        {touch ? (
          <button className="chamber__title chamber__title--btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} key={`t${shown}`}>
            {c.title}
            <span className="chamber__caret" aria-hidden="true">{open ? '−' : '+'}</span>
          </button>
        ) : (
          <h2 className="chamber__title" key={`t${shown}`}>
            {c.title}
          </h2>
        )}
      </header>
      <ol className={`chamber__lines ${open ? '' : 'is-closed'}`} key={`l${shown}`}>
        {c.lines.map((line, i) => (
          <li className="chamber__line" style={{ animationDelay: `${0.08 + i * 0.09}s` }} key={i}>
            {line.em && <strong className="chamber__em">{line.em}</strong>}
            {line.href ? (
              <a href={line.href} className="chamber__text chamber__link">
                {line.text}
              </a>
            ) : (
              <span className="chamber__text">{line.text}</span>
            )}
            {line.meta && <span className="chamber__meta">{line.meta}</span>}
          </li>
        ))}
      </ol>
      <nav className="chamber__index" aria-label="Chambers">
        {CHAMBERS.map((ch, i) => (
          <button
            key={ch.key}
            className={`chamber__tick ${i === chamber ? 'is-on' : ''}`}
            onClick={() => flyToChamber(i)}
            aria-label={`${ch.title} (key ${i + 1})`}
            aria-current={i === chamber ? 'true' : undefined}
          >
            <span className="chamber__tickbar" />
            <span className="chamber__tickname">{ch.key}</span>
          </button>
        ))}
      </nav>
    </section>
  )
}
