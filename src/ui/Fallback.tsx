import { PROFILES } from '../core/state'
import { CHAMBERS, PERSON } from '../core/content'

/**
 * Shown when WebGL is unavailable or the renderer throws. Pure CSS; the name and
 * the three profiles remain reachable whatever the device can or cannot draw.
 */
export function Fallback({ reason }: { reason: string }) {
  return (
    <main className="fallback">
      <div className="fallback__lattice" aria-hidden="true">
        <span />
        <span />
      </div>
      <h1 className="fallback__name">
        <span>Prince</span>
        <span>Goyal</span>
      </h1>
      <p className="fallback__sub">{PERSON.role}</p>
      <p className="fallback__sub">{reason}</p>
      <nav className="fallback__links" aria-label="Profiles">
        {PROFILES.map((p, i) => (
          <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer">
            <span>0{i + 1}</span>
            <strong>{p.label}</strong>
            <em>{p.polytope}</em>
          </a>
        ))}
      </nav>
      <div className="fallback__archive">
        {CHAMBERS.map((c) => (
          <section key={c.key} className="fallback__chamber">
            <h2>{c.title}</h2>
            <ul>
              {c.lines.map((l, i) => (
                <li key={i}>
                  {l.em && <strong>{l.em} </strong>}
                  {l.href ? <a href={l.href}>{l.text}</a> : l.text}
                  {l.meta && <em> — {l.meta}</em>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
