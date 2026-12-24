/**
 * HYPERGLYPH — a stroke alphabet designed for this site.
 *
 * Each glyph is a set of polylines on a 2 x 4 grid. A glyph becomes a 4D object by
 * extruding every stroke along the W axis (w = -depth and w = +depth) and joining the
 * two copies with rungs: the same construction that turns a square into a cube and a
 * cube into a tesseract. At rest the two W-layers project to slightly different sizes,
 * producing the double contour that is the visual signature of the typeface. Rotating
 * through the fourth dimension pulls the layers apart.
 */

import type { Geometry4, Vec4 } from './math4'

type Stroke = [number, number][]

const GLYPHS: Record<string, Stroke[]> = {
  P: [
    [[0, 0], [0, 4], [1.5, 4], [2, 3.5], [2, 2.5], [1.5, 2], [0, 2]],
  ],
  R: [
    [[0, 0], [0, 4], [1.5, 4], [2, 3.5], [2, 2.5], [1.5, 2], [0, 2]],
    [[0.9, 2], [2, 0]],
  ],
  I: [
    [[1, 0], [1, 4]],
    [[0.4, 4], [1.6, 4]],
    [[0.4, 0], [1.6, 0]],
  ],
  N: [
    [[0, 0], [0, 4], [2, 0], [2, 4]],
  ],
  C: [
    [[2, 3.3], [1.3, 4], [0.7, 4], [0, 3.3], [0, 0.7], [0.7, 0], [1.3, 0], [2, 0.7]],
  ],
  E: [
    [[2, 4], [0, 4], [0, 0], [2, 0]],
    [[0, 2], [1.5, 2]],
  ],
  G: [
    [[2, 3.3], [1.3, 4], [0.7, 4], [0, 3.3], [0, 0.7], [0.7, 0], [1.3, 0], [2, 0.7], [2, 1.8], [1.1, 1.8]],
  ],
  O: [
    [[0.6, 4], [1.4, 4], [2, 3.4], [2, 0.6], [1.4, 0], [0.6, 0], [0, 0.6], [0, 3.4], [0.6, 4]],
  ],
  Y: [
    [[0, 4], [1, 2.2], [2, 4]],
    [[1, 2.2], [1, 0]],
  ],
  A: [
    [[0, 0], [0, 2.8], [1, 4], [2, 2.8], [2, 0]],
    [[0, 1.4], [2, 1.4]],
  ],
  L: [
    [[0, 4], [0, 0], [2, 0]],
  ],
}

export const GLYPH_WIDTH = 2
export const GLYPH_HEIGHT = 4
const LETTER_GAP = 0.9
const WORD_GAP = 1.7

export function measure(text: string): number {
  let w = 0
  for (const ch of text) {
    if (ch === ' ') w += WORD_GAP
    else w += GLYPH_WIDTH + LETTER_GAP
  }
  return w - LETTER_GAP
}

export interface GlyphOptions {
  /** world units per grid unit */
  scale: number
  /** extrusion along W (world units, in the 4D projection space) */
  depth: number
  /** world-space origin of the baseline's left end */
  origin: [number, number, number]
}

/**
 * Convert a text string to 4D geometry. Each letter rotates about its own centre so
 * the word stays legible as a whole while every glyph twists individually.
 */
export function textToGeometry4(text: string, opts: GlyphOptions): Geometry4 {
  const positions: number[] = []
  const net: number[] = []
  const centers: number[] = []
  const edges: number[] = []
  const faces: number[] = []

  let cursor = 0
  for (const ch of text) {
    if (ch === ' ') {
      cursor += WORD_GAP
      continue
    }
    const strokes = GLYPHS[ch.toUpperCase()]
    if (!strokes) {
      cursor += GLYPH_WIDTH + LETTER_GAP
      continue
    }
    const cx = opts.origin[0] + (cursor + GLYPH_WIDTH / 2) * opts.scale
    const cy = opts.origin[1] + (GLYPH_HEIGHT / 2) * opts.scale
    const cz = opts.origin[2]

    for (const stroke of strokes) {
      // two copies of the polyline at w = -depth and w = +depth
      const idxLow: number[] = []
      const idxHigh: number[] = []
      for (const [gx, gy] of stroke) {
        const lx = (gx - GLYPH_WIDTH / 2) * opts.scale
        const ly = (gy - GLYPH_HEIGHT / 2) * opts.scale
        for (const w of [-opts.depth, opts.depth]) {
          const p: Vec4 = [lx, ly, 0, w]
          positions.push(...p)
          net.push(lx, ly, 0)
          centers.push(cx, cy, cz)
          ;(w < 0 ? idxLow : idxHigh).push(positions.length / 4 - 1)
        }
      }
      for (let i = 0; i < idxLow.length; i++) {
        // rungs between W layers
        edges.push(idxLow[i], idxHigh[i])
        if (i > 0) {
          edges.push(idxLow[i - 1], idxLow[i])
          edges.push(idxHigh[i - 1], idxHigh[i])
          // the stroke's W-extrusion is a ribbon: two triangles per segment
          faces.push(idxLow[i - 1], idxLow[i], idxHigh[i], idxLow[i - 1], idxHigh[i], idxHigh[i - 1])
        }
      }
    }
    cursor += GLYPH_WIDTH + LETTER_GAP
  }

  return {
    positions: new Float32Array(positions),
    net: new Float32Array(net),
    centers: new Float32Array(centers),
    cells: new Float32Array(positions.length / 4).fill(-1),
    edges: new Uint16Array(edges),
    faces: new Uint16Array(faces),
    vertexCount: positions.length / 4,
  }
}
