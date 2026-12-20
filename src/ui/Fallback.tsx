import { PROFILES } from '../core/state'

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
      <p className="fallback__sub">a four-dimensional artifact · {reason}</p>
      <nav className="fallback__links" aria-label="Profiles">
        {PROFILES.map((p, i) => (
          <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer">
            <span>0{i + 1}</span>
            <strong>{p.label}</strong>
            <em>{p.polytope}</em>
          </a>
        ))}
      </nav>
    </main>
  )
}
