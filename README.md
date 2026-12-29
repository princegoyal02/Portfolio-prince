# Prince Goyal — HYPERLATTICE

A single-page, four-dimensional portfolio. There is no scrolling, no navigation bar and no
content grid: the visitor finds a tesseract floating in a void and turns it through the
fourth dimension with their hand. A tesseract has eight cubic cells, and each cell is a
chamber of the archive — identity, education, internship, the three projects,
achievements, skills (`src/core/content.ts`, every line taken from the CV). Opening the archive (Enter, or the
invitation on the left) switches to reading mode: one chamber per full-screen slide, the
artifact standing in the right third. Scroll, arrow keys, Space, swipe, the pager or keys 1–8
turn the lattice until the next chamber enters 3-space; Esc returns to the overview. The name is carved in
a custom stroke alphabet (*Hyperglyph*) as 4D geometry; GitHub, LinkedIn, Instagram and
LeetCode are the other regular polytopes (5-, 16-, 24- and 600-cell) orbiting the artifact.

See `CONCEPTS.md` for the five concepts explored and why this one was chosen.

## Controls

| Input | Effect |
|---|---|
| Drag / one finger | Rotate the lattice in the XW (horizontal) and YW (vertical) planes |
| Scroll / two fingers | Rotate in the ZW plane |
| Arrow keys, Q / E | Same rotations from the keyboard |
| R | Realign the artifact |
| Hover a polytope | It wakes; the orbit halts so it can be clicked |
| Click a polytope | Its signature behaviour (fork / link / aperture) + opens the profile in a new tab |
| Enter / click the artifact / keys 1–8 | Open the archive (reading mode) |
| Scroll, ← → ↑ ↓, Space, swipe, pager | Next / previous chamber while reading |
| Esc / overview | Back to the overview |
| Double-click the void | Gravity pulse through the spacetime sheet |
| Type `prince` | Unfolds the tesseract into its 3D net (Dalí cross); type again to fold |
| M / signal toggle | Ambient sound on or off (starts on the first gesture, your choice is remembered) |
| 35 s idle | The artifact dreams |

## Stack

React 18 + TypeScript, Vite, three.js, React Three Fiber, drei (Html, PerformanceMonitor),
@react-three/postprocessing (bloom, chromatic aberration, vignette), zustand.
All geometry is procedural; all shaders are custom GLSL (`src/shaders/hyper.ts`).
No fonts, textures or models are downloaded.

## Performance & accessibility

- Device tiering (`src/core/tier.ts`) + runtime `PerformanceMonitor` that steps the pixel ratio.
- Rendering stops while the tab is hidden.
- `prefers-reduced-motion`: no intro, no autonomous drift, no residue particles; the lattice still responds to input.
- The three profile links are real anchors in the HUD; a CSS-only fallback renders when WebGL is unavailable or the renderer throws; a `<noscript>` block covers no-JS.
- Audio is generated with the Web Audio API (drone, wind, bells, reverb — no files). Browsers block sound until a gesture, so it starts on the first click/drag/key and can be muted with M; muting is remembered across visits.

## Develop / deploy

```
npm install
npm run dev
npm run build      # type-check + production build → dist/
```

Deploy to Vercel as a Vite project (`vercel.json` included), or to Render as a **Static Site**
(`render.yaml` included: build `npm install && npm run build`, publish directory `dist`).
If you use a Render *Web Service* instead, set the start command to `npm start`. Optional query flags for QA:
`?tier=high|medium|low`, `?still` (skip intro), `?unfold`, `?debug`.
