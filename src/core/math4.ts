/**
 * Four-dimensional geometry: rotations in the six coordinate planes of R^4,
 * regular polytope generators and the geometry packing used by the GPU.
 *
 * Every renderable object is a list of 4-vectors plus an index list of edges and
 * triangles. The projection to 3-space happens in the vertex shader (see shaders/),
 * the CPU only composes the 4x4 rotation matrix each frame.
 */

export type Vec4 = [number, number, number, number]
export type Vec3 = [number, number, number]

export interface Angles4 {
  xy: number
  xz: number
  yz: number
  xw: number
  yw: number
  zw: number
}

export const zeroAngles = (): Angles4 => ({ xy: 0, xz: 0, yz: 0, xw: 0, yw: 0, zw: 0 })

/** Column-major 4x4 rotation in plane (a,b) by angle t. */
function planeRotation(a: number, b: number, t: number): Float32Array {
  const m = new Float32Array(16)
  m[0] = m[5] = m[10] = m[15] = 1
  const c = Math.cos(t)
  const s = Math.sin(t)
  // column-major: m[col*4 + row]
  m[a * 4 + a] = c
  m[b * 4 + b] = c
  m[b * 4 + a] = -s
  m[a * 4 + b] = s
  return m
}

function mul4(out: Float32Array, A: Float32Array, B: Float32Array) {
  const r = new Float32Array(16)
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let acc = 0
      for (let k = 0; k < 4; k++) acc += A[k * 4 + row] * B[col * 4 + k]
      r[col * 4 + row] = acc
    }
  }
  out.set(r)
  return out
}

/** Compose the six plane rotations into one column-major matrix (written into out). */
export function rotationMatrix4(angles: Angles4, out: Float32Array): Float32Array {
  out.fill(0)
  out[0] = out[5] = out[10] = out[15] = 1
  if (angles.xy) mul4(out, planeRotation(0, 1, angles.xy), out)
  if (angles.xz) mul4(out, planeRotation(0, 2, angles.xz), out)
  if (angles.yz) mul4(out, planeRotation(1, 2, angles.yz), out)
  if (angles.xw) mul4(out, planeRotation(0, 3, angles.xw), out)
  if (angles.yw) mul4(out, planeRotation(1, 3, angles.yw), out)
  if (angles.zw) mul4(out, planeRotation(2, 3, angles.zw), out)
  return out
}

/* ------------------------------------------------------------------ */
/* Geometry containers                                                 */
/* ------------------------------------------------------------------ */

export interface Geometry4 {
  /** 4D positions, 4 floats per vertex */
  positions: Float32Array
  /** Alternative 3D positions used when morphing (e.g. the unfolded net). Zero if unused. */
  net: Float32Array
  /** Per-vertex 3D centre the vertex rotates around (letters rotate around their own centre). */
  centers: Float32Array
  /** per-vertex cell id (0..7 for the tesseract's cubes), -1 where meaningless */
  cells: Float32Array
  /** vertex index pairs */
  edges: Uint16Array
  /** vertex index triples */
  faces: Uint16Array
  vertexCount: number
}

function dist4(p: Float32Array, i: number, j: number) {
  const dx = p[i * 4] - p[j * 4]
  const dy = p[i * 4 + 1] - p[j * 4 + 1]
  const dz = p[i * 4 + 2] - p[j * 4 + 2]
  const dw = p[i * 4 + 3] - p[j * 4 + 3]
  return Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw)
}

/**
 * Build a polytope from its vertices: edges join vertices at the shortest
 * pairwise distance, faces are triangles whose three sides are all edges.
 * Works for every regular polytope with triangular faces (5-cell, 16-cell, 24-cell).
 */
export function polytopeFromVertices(verts: Vec4[], withFaces = true): Geometry4 {
  const n = verts.length
  const positions = new Float32Array(n * 4)
  verts.forEach((v, i) => positions.set(v, i * 4))

  let minD = Infinity
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) minD = Math.min(minD, dist4(positions, i, j))
  }
  const isEdge: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false))
  const edges: number[] = []
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(dist4(positions, i, j) - minD) < 1e-4) {
        isEdge[i][j] = isEdge[j][i] = true
        edges.push(i, j)
      }
    }
  }
  const faces: number[] = []
  if (withFaces) {
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++)
        if (isEdge[i][j])
          for (let k = j + 1; k < n; k++) if (isEdge[i][k] && isEdge[j][k]) faces.push(i, j, k)
  }
  return {
    positions,
    net: new Float32Array(n * 3),
    centers: new Float32Array(n * 3),
    cells: new Float32Array(n).fill(-1),
    edges: new Uint16Array(edges),
    faces: new Uint16Array(faces),
    vertexCount: n,
  }
}

/** 5-cell (hypertetrahedron): 5 vertices, 10 edges, 10 triangles. */
export function fiveCell(scale = 1): Geometry4 {
  const r5 = Math.sqrt(5)
  const raw: Vec4[] = [
    [1, 1, 1, -1 / r5],
    [1, -1, -1, -1 / r5],
    [-1, 1, -1, -1 / r5],
    [-1, -1, 1, -1 / r5],
    [0, 0, 0, r5 - 1 / r5],
  ]
  const norm = Math.sqrt(3 + 1 / 5)
  return polytopeFromVertices(raw.map((v) => v.map((c) => (c / norm) * scale) as Vec4))
}

/** 16-cell (hyperoctahedron): 8 vertices, 24 edges, 32 triangles. */
export function sixteenCell(scale = 1): Geometry4 {
  const verts: Vec4[] = []
  for (let axis = 0; axis < 4; axis++) {
    for (const sign of [1, -1]) {
      const v: Vec4 = [0, 0, 0, 0]
      v[axis] = sign * scale
      verts.push(v)
    }
  }
  return polytopeFromVertices(verts)
}

/** 24-cell: 24 vertices, 96 edges, 96 triangles. */
export function twentyFourCell(scale = 1): Geometry4 {
  const verts: Vec4[] = []
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      for (const sa of [1, -1]) {
        for (const sb of [1, -1]) {
          const v: Vec4 = [0, 0, 0, 0]
          v[a] = sa * scale * Math.SQRT1_2
          v[b] = sb * scale * Math.SQRT1_2
          verts.push(v)
        }
      }
    }
  }
  return polytopeFromVertices(verts)
}

/**
 * 600-cell: 120 vertices (the unit icosians), 720 edges, 1200 triangles.
 * Vertices: 8 permutations of (±1,0,0,0), 16 of (±½,±½,±½,±½) and 96 even
 * permutations of (±φ/2, ±½, ±1/(2φ), 0).
 */
export function sixHundredCell(scale = 1): Geometry4 {
  const phi = (1 + Math.sqrt(5)) / 2
  const verts: Vec4[] = []
  for (let axis = 0; axis < 4; axis++) {
    for (const s of [1, -1]) {
      const v: Vec4 = [0, 0, 0, 0]
      v[axis] = s
      verts.push(v)
    }
  }
  for (let m = 0; m < 16; m++) {
    verts.push([m & 1 ? 0.5 : -0.5, m & 2 ? 0.5 : -0.5, m & 4 ? 0.5 : -0.5, m & 8 ? 0.5 : -0.5])
  }
  const evenPerms = [
    [0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0],
    [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1], [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0],
  ]
  const base = [phi / 2, 0.5, 1 / (2 * phi), 0]
  for (const p of evenPerms) {
    for (let m = 0; m < 8; m++) {
      const v: Vec4 = [0, 0, 0, 0]
      v[p[0]] = (m & 1 ? 1 : -1) * base[0]
      v[p[1]] = (m & 2 ? 1 : -1) * base[1]
      v[p[2]] = (m & 4 ? 1 : -1) * base[2]
      v[p[3]] = 0
      verts.push(v)
    }
  }
  return polytopeFromVertices(verts.map((v) => v.map((c) => c * scale) as Vec4))
}

/**
 * Tesseract built cell by cell (8 cubes, 64 vertices) so that it can morph into
 * its unfolded 3D net — the cross of eight cubes made famous by Dalí.
 */
export function tesseractWithNet(scale = 1, netScale = 0.5): Geometry4 {
  const positions: number[] = []
  const net: number[] = []
  const cellIds: number[] = []
  const edges: number[] = []
  const faces: number[] = []

  type CellDef = { fixedAxis: number; fixedSign: number; place: (x: number, y: number, z: number, w: number) => Vec3 }
  const cells: CellDef[] = [
    { fixedAxis: 3, fixedSign: -1, place: (x, y, z) => [x, y, z] },
    { fixedAxis: 0, fixedSign: 1, place: (_x, y, z, w) => [2 + w, y, z] },
    { fixedAxis: 0, fixedSign: -1, place: (_x, y, z, w) => [-2 - w, y, z] },
    { fixedAxis: 1, fixedSign: 1, place: (x, _y, z, w) => [x, 2 + w, z] },
    { fixedAxis: 1, fixedSign: -1, place: (x, _y, z, w) => [x, -2 - w, z] },
    { fixedAxis: 2, fixedSign: 1, place: (x, y, _z, w) => [x, y, 2 + w] },
    { fixedAxis: 2, fixedSign: -1, place: (x, y, _z, w) => [x, y, -2 - w] },
    { fixedAxis: 3, fixedSign: 1, place: (x, y, z) => [x, -4 - y, z] },
  ]

  const cubeEdges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ]
  const cubeFaces = [
    [0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3],
  ]

  cells.forEach((cell, ci) => {
    const base = ci * 8
    for (let corner = 0; corner < 8; corner++) {
      const free = [corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1]
      const p: Vec4 = [0, 0, 0, 0]
      let fi = 0
      for (let axis = 0; axis < 4; axis++) {
        p[axis] = axis === cell.fixedAxis ? cell.fixedSign : free[fi++]
      }
      positions.push(p[0] * scale, p[1] * scale, p[2] * scale, p[3] * scale)
      const n = cell.place(p[0], p[1], p[2], p[3])
      net.push(n[0] * netScale, (n[1] + 1) * netScale, n[2] * netScale)
      cellIds.push(ci)
    }
    for (const [a, b] of cubeEdges) edges.push(base + a, base + b)
    for (const [a, b, c, d] of cubeFaces) faces.push(base + a, base + b, base + c, base + a, base + c, base + d)
  })

  return {
    positions: new Float32Array(positions),
    net: new Float32Array(net),
    centers: new Float32Array((positions.length / 4) * 3),
    cells: new Float32Array(cellIds),
    edges: new Uint16Array(edges),
    faces: new Uint16Array(faces),
    vertexCount: positions.length / 4,
  }
}

/** Merge several geometries into one draw call. */
export function mergeGeometry4(parts: Geometry4[]): Geometry4 {
  const vertexCount = parts.reduce((n, p) => n + p.vertexCount, 0)
  const positions = new Float32Array(vertexCount * 4)
  const net = new Float32Array(vertexCount * 3)
  const centers = new Float32Array(vertexCount * 3)
  const cells = new Float32Array(vertexCount)
  const edges: number[] = []
  const faces: number[] = []
  let offset = 0
  for (const p of parts) {
    positions.set(p.positions, offset * 4)
    net.set(p.net, offset * 3)
    centers.set(p.centers, offset * 3)
    cells.set(p.cells, offset)
    for (let i = 0; i < p.edges.length; i++) edges.push(p.edges[i] + offset)
    for (let i = 0; i < p.faces.length; i++) faces.push(p.faces[i] + offset)
    offset += p.vertexCount
  }
  return { positions, net, centers, cells, edges: new Uint16Array(edges), faces: new Uint16Array(faces), vertexCount }
}

/* ------------------------------------------------------------------ */
/* GPU packing                                                          */
/* ------------------------------------------------------------------ */

export interface EdgeBuffers {
  count: number
  start: Float32Array // vec4 per edge
  end: Float32Array // vec4 per edge
  netStart: Float32Array // vec3
  netEnd: Float32Array // vec3
  center: Float32Array // vec3
  seed: Float32Array // float
  cell: Float32Array // float
}

export function packEdges(g: Geometry4, seedFn: (edgeIndex: number, a: number, b: number) => number = () => Math.random()): EdgeBuffers {
  const count = g.edges.length / 2
  const b: EdgeBuffers = {
    count,
    start: new Float32Array(count * 4),
    end: new Float32Array(count * 4),
    netStart: new Float32Array(count * 3),
    netEnd: new Float32Array(count * 3),
    center: new Float32Array(count * 3),
    seed: new Float32Array(count),
    cell: new Float32Array(count),
  }
  for (let e = 0; e < count; e++) {
    const i = g.edges[e * 2]
    const j = g.edges[e * 2 + 1]
    b.start.set(g.positions.subarray(i * 4, i * 4 + 4), e * 4)
    b.end.set(g.positions.subarray(j * 4, j * 4 + 4), e * 4)
    b.netStart.set(g.net.subarray(i * 3, i * 3 + 3), e * 3)
    b.netEnd.set(g.net.subarray(j * 3, j * 3 + 3), e * 3)
    b.center.set(g.centers.subarray(i * 3, i * 3 + 3), e * 3)
    b.seed[e] = seedFn(e, i, j)
    b.cell[e] = g.cells[i]
  }
  return b
}

export interface NodeBuffers {
  count: number
  pos: Float32Array
  net: Float32Array
  center: Float32Array
  seed: Float32Array
  cell: Float32Array
}

export function packNodes(g: Geometry4): NodeBuffers {
  const n = g.vertexCount
  const seed = new Float32Array(n)
  for (let i = 0; i < n; i++) seed[i] = Math.random()
  return { count: n, pos: g.positions, net: g.net, center: g.centers, seed, cell: g.cells }
}
