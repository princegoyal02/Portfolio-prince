# Creative exploration — Prince Goyal portfolio

Goal: a single-page sci-fi experience from ~2100 that is explored, not scrolled.
Content is deliberately minimal: the name, three social profiles, the experience itself.

## Five candidate concepts

### 1. HYPERLATTICE — a 4-dimensional artifact
The visitor finds a dormant hyperdimensional object (a tesseract and its dual) floating in
a void. Dragging the mouse does not orbit a camera — it rotates the object in the XW/YW
planes of 4-space, so it visibly turns "inside out" in ways no 3D object can. The name is
carved as 4D glyphs (strokes extruded along W) that only read clearly when the artifact is
aligned with our 3-space. Social profiles are three smaller regular polytopes (5-cell,
16-cell, 24-cell) orbiting the artifact, each with its own 4D behaviour. Hidden: the
tesseract can be unfolded into its 3D net (the Dalí cross).

- Originality: very high (real 4D projection as the primary input model, not a camera orbit)
- Visual impact: high (impossible motion, every frame is a shape nobody has seen before)
- Feasibility: high — pure math; a few hundred edges on the GPU, instanced, one shader
- Interactivity: high — rotation, hover, click, wheel, keyboard, touch all map to 4D space
- Performance: excellent — tiny geometry, work done in the vertex shader

### 2. SIGNAL ARCHAEOLOGY — deep-space receiver
The visitor operates a 2100 receiver dish tuning through a spectrum. Frequencies decode
into the name; three "stations" are the social profiles. Waveform + spectrogram shaders.

- Originality: high; Visual impact: medium (mostly 2D waveforms); Feasibility: high;
  Interactivity: medium (one axis — tuning); Performance: excellent.
- Risk: can read as an audio-plugin UI; weak 3D presence.

### 3. GRAVITY LOOM — mass-driven typography
The letters of the name are massive bodies warping a spacetime sheet; the cursor is a
movable mass. Social profiles are captured moons. Physics-based n-body interactions.

- Originality: medium-high (gravity wells have been done; letters as masses less so)
- Visual impact: high; Feasibility: medium (stability of n-body + readability of the name)
- Interactivity: high; Performance: good.
- Risk: close to "mouse-following distortion" effects; readability of the name suffers.

### 4. REALITY COMPILER — simulation chamber
A wireframe chamber where surfaces solidify only where the visitor "compiles" them by
looking/holding. Material states (wire → voxel → solid) transition under the gaze.

- Originality: medium (resembles existing "scan/reveal" effects)
- Visual impact: high; Feasibility: medium-high; Interactivity: medium; Performance: medium.
- Risk: reads as a cyberpunk dashboard / hologram cliché.

### 5. CHRONOGLYPH — scrubbing time
A crystalline event (an object shattering into the name) can be scrubbed forward and
backward in time by dragging. Social profiles are three fragments with their own timelines.

- Originality: medium-high; Visual impact: high; Feasibility: medium (precomputed
  fragment trajectories); Interactivity: medium (one axis); Performance: good.
- Risk: a horizontal drag timeline is "scroll storytelling" in disguise.

## Decision

Concept 1 (HYPERLATTICE) is selected, strengthened with the one compatible idea from the
others that adds meaning rather than noise:

- From Chronoglyph: a single scalar that morphs the artifact between states
  (folded tesseract ↔ unfolded 3D net) as a hidden discovery.
- From Gravity Loom: the void floor is a spacetime sheet whose curvature follows the
  artifact's projected mass — it is a readout of the 4D state, not decoration.

Why it wins: the signature interaction (turning a real four-dimensional object with your
hand) has no common equivalent on the web, is mathematically honest, is cheap to render,
works on touch, and makes visitors ask "how is it doing that?".

## Visual identity

- Palette: void black `#030308`, hyper-cyan `#6ff3ff`, ultraviolet `#8b5cf6`,
  cold silver `#c9d3e0`, neutral white. No red.
- Depth along W is colour: W<0 cools to ultraviolet, W>0 warms to cyan-white. The colour
  of any edge tells you where it is in the fourth dimension.
- Typography: a custom stroke alphabet ("Hyperglyph") designed for this site — the name
  is built from it as 4D geometry; the HUD uses a wide-tracked monospace.
- Lighting: emissive geometry + bloom; a volumetric cone of light under the artifact;
  no textured surfaces — everything is procedural.

## Cinematic layer

- The name stands either side of the artifact (stacked beneath it on narrow screens).
- A line of horizon light where the spacetime sheet meets the void, a far field of 4D stars,
  a ghost reflection of the lattice in the sheet, film grain and a corner frame.
- Four stations along the bottom name the doors by behaviour: FORK, LINK, APERTURE, CASCADE.
- While reading, the artifact and the HUD take the accent colour of the chamber in view.
- Text resolves out of glyph noise (tagline, slide titles).

## Interaction architecture

| Input | Effect |
|---|---|
| Drag (mouse / one finger) | Rotate in XW (horizontal) and YW (vertical) planes |
| Wheel / two-finger vertical | Rotate in ZW plane |
| Arrow keys, Q/E | Same rotations, keyboard |
| Hover a polytope | It wakes: self-rotation in 4D, label, camera lean |
| Click / tap a polytope | Signature collapse animation + opens profile (new tab) |
| Double-click the void | Gravity pulse through the spacetime sheet |
| Type `prince` | Unfolds the tesseract into its 3D net (Dalí cross) |
| `R` | Return the artifact to alignment |
| Idle 35 s | The artifact "dreams": autonomous 4D drift, ultraviolet shift |
| `M` or HUD toggle | Optional procedural audio (muted by default) |

Content (added with the CV): the eight cells of the tesseract are the chambers of the
archive. Reading is navigation in 4-space — the cell nearest to our 3-space is the one shown.

Satellites (social profiles):
- GitHub → 5-cell (hypertetrahedron). Behaviour: *fork* — duplicates itself along W.
- LinkedIn → 16-cell. Behaviour: *link* — threads of light connect it to the artifact.
- Instagram → 24-cell. Behaviour: *aperture* — iris flash, shutter.
- LeetCode → 600-cell. Behaviour: *cascade* — a band of light sweeps through its fourth dimension.
