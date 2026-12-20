# Prince Goyal — HYPERLATTICE

A single-page, four-dimensional portfolio. There is no scrolling, no navigation bar and no
content grid: the visitor finds a tesseract floating in a void and turns it through the
fourth dimension with their hand. The name is carved in a custom stroke alphabet
(*Hyperglyph*) as 4D geometry; the three social profiles are the three other regular
polytopes orbiting the artifact.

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
| Click the artifact | Kicks it into a plane your hand cannot reach |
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

Deploy to Vercel as a Vite project (`vercel.json` included). Optional query flags for QA:
`?tier=high|medium|low`, `?still` (skip intro), `?unfold`, `?debug`.
