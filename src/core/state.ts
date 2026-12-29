import { create } from 'zustand'
import { zeroAngles, type Angles4 } from './math4'

/* ------------------------------------------------------------------ */
/* Profiles — the only content the site has                            */
/* ------------------------------------------------------------------ */

export type ProfileId = 'github' | 'linkedin' | 'instagram' | 'leetcode'

export interface Profile {
  id: ProfileId
  label: string
  handle: string
  url: string
  polytope: string
  behaviour: string
  /** what the door leads to */
  what: string
}

export const PROFILES: Profile[] = [
  {
    id: 'github',
    label: 'GitHub',
    handle: 'princegoyal02',
    url: 'https://github.com/princegoyal02',
    polytope: '5-cell',
    behaviour: 'fork',
    what: 'what I build',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'prince-goyal',
    url: 'https://www.linkedin.com/in/prince-goyal-2b8a80284/',
    polytope: '16-cell',
    behaviour: 'link',
    what: 'who I work with',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: 'princegoyal8555',
    url: 'https://www.instagram.com/princegoyal8555/',
    polytope: '24-cell',
    behaviour: 'aperture',
    what: 'what I see',
  },
  {
    id: 'leetcode',
    label: 'LeetCode',
    handle: '300+ solved',
    url: 'https://leetcode.com/u/l4BXIEV04l/',
    polytope: '600-cell',
    behaviour: 'cascade',
    what: 'how I train',
  },
]

/* ------------------------------------------------------------------ */
/* Per-frame simulation state (mutable, never triggers React renders)   */
/* ------------------------------------------------------------------ */

export interface Sim {
  angles: Angles4
  velocity: Angles4
  /** 0..1 draw-in progress of the whole scene */
  draw: number
  /** 0..1 tesseract ↔ net */
  unfold: number
  unfoldTarget: number
  /** seconds since last user input (wall clock) */
  idle: number
  lastInputAt: number
  /** rotation speed magnitude, smoothed */
  speed: number
  /** normalised pointer -1..1 for camera parallax */
  pointer: { x: number; y: number }
  dragging: boolean
  /** last gravity pulse */
  pulse: { t: number; x: number; z: number }
  /** per-satellite activation (0..1) and activation timestamp */
  activation: Record<ProfileId, number>
  activatedAt: Record<ProfileId, number>
  time: number
  /** target orientation while flying to a chamber, null when free */
  goal: Angles4 | null
  /** orientation the name is legible in: the last navigated-to chamber, or rest */
  nameHome: Angles4
}

/** The rest orientation: a slight turn in XW/YW so the tesseract reads as a hypercube, not a cube-in-cube. */
export const REST_ANGLES: Angles4 = { xy: 0, xz: 0, yz: 0, xw: 0.42, yw: -0.3, zw: 0.18 }

export const sim: Sim = {
  angles: { ...REST_ANGLES },
  velocity: zeroAngles(),
  draw: 0,
  unfold: 0,
  unfoldTarget: 0,
  idle: 0,
  lastInputAt: typeof performance !== 'undefined' ? performance.now() : 0,
  speed: 0,
  pointer: { x: 0, y: 0 },
  dragging: false,
  pulse: { t: 1e9, x: 0, z: 0 },
  activation: { github: 0, linkedin: 0, instagram: 0, leetcode: 0 },
  activatedAt: { github: -1e9, linkedin: -1e9, instagram: -1e9, leetcode: -1e9 },
  time: 0,
  goal: null,
  nameHome: { ...REST_ANGLES },
}

export function resetAlignment() {
  const a = sim.angles
  const v = sim.velocity
  for (const k of Object.keys(a) as (keyof Angles4)[]) {
    // bring every angle back to the nearest multiple of 2π smoothly via velocity decay target
    const rel = a[k] - REST_ANGLES[k]
    a[k] = REST_ANGLES[k] + ((((rel + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI)
    v[k] = 0
  }
  sim.nameHome = { ...REST_ANGLES }
  sim.goal = null
  useStore.getState().setAligning(true)
}

/** A measure of how far the artifact is turned out of our 3-space, 0..1. */
export function hyperMass(a: Angles4) {
  const s = Math.abs(Math.sin(a.xw)) + Math.abs(Math.sin(a.yw)) + Math.abs(Math.sin(a.zw))
  return Math.min(1, s / 2.2)
}

/* ------------------------------------------------------------------ */
/* UI state                                                             */
/* ------------------------------------------------------------------ */

export type Phase = 'boot' | 'intro' | 'live'
/** orbit = overview around the artifact; read = one chamber per full-screen slide */
export type Mode = 'orbit' | 'read'
export type Tier = 'high' | 'medium' | 'low'

interface Store {
  phase: Phase
  mode: Mode
  tier: Tier
  reducedMotion: boolean
  touch: boolean
  hovered: ProfileId | null
  /** chamber (index into CHAMBERS) currently nearest to our 3-space */
  chamber: number
  unfolded: boolean
  dreaming: boolean
  audio: boolean
  audioSince: number
  aligning: boolean
  interacted: { drag: boolean; wheel: boolean; satellite: boolean }
  hidden: boolean
  setPhase: (p: Phase) => void
  setMode: (m: Mode) => void
  setTier: (t: Tier) => void
  setHovered: (id: ProfileId | null) => void
  setChamber: (i: number) => void
  setUnfolded: (v: boolean) => void
  setDreaming: (v: boolean) => void
  setAudio: (v: boolean) => void
  setAligning: (v: boolean) => void
  markInteracted: (k: keyof Store['interacted']) => void
  setHidden: (v: boolean) => void
}

const reduced =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(window.location.search).has('still'))
const touch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window)

export const useStore = create<Store>((set) => ({
  phase: 'boot',
  mode: 'orbit',
  tier: 'high',
  reducedMotion: !!reduced,
  touch: !!touch,
  hovered: null,
  chamber: 0,
  unfolded: false,
  dreaming: false,
  audio: false,
  audioSince: 0,
  aligning: false,
  interacted: { drag: false, wheel: false, satellite: false },
  hidden: false,
  setPhase: (phase) => set({ phase }),
  setMode: (mode) => set({ mode }),
  setTier: (tier) => set({ tier }),
  setHovered: (hovered) => set({ hovered }),
  setChamber: (chamber) => set({ chamber }),
  setUnfolded: (unfolded) => {
    sim.unfoldTarget = unfolded ? 1 : 0
    set({ unfolded })
  },
  setDreaming: (dreaming) => set({ dreaming }),
  setAudio: (audio) => set({ audio, audioSince: audio ? performance.now() : 0 }),
  setAligning: (aligning) => set({ aligning }),
  markInteracted: (k) => set((s) => (s.interacted[k] ? s : { interacted: { ...s.interacted, [k]: true } })),
  setHidden: (hidden) => set({ hidden }),
}))

export function noteInput() {
  sim.idle = 0
  sim.lastInputAt = performance.now()
  const s = useStore.getState()
  if (s.dreaming) s.setDreaming(false)
}

/* ------------------------------------------------------------------ */
/* Chambers: flying the lattice so that a given facet enters 3-space    */
/* ------------------------------------------------------------------ */

import { CHAMBERS } from './content'

/**
 * Orientation that brings the chamber's facet to W = +1 (nearest to the 4D eye).
 * A facet on +axis needs a quarter turn in the (axis, w) plane; -axis the opposite;
 * the -w facet a half turn.
 */
export function goalForChamber(index: number): Angles4 {
  const c = CHAMBERS[index]
  const g = zeroAngles()
  const q = Math.PI / 2
  if (c.axis === 0) g.xw = c.sign * q
  if (c.axis === 1) g.yw = c.sign * q
  if (c.axis === 2) g.zw = c.sign * q
  if (c.axis === 3 && c.sign < 0) g.xw = Math.PI
  // keep a hint of the rest tilt so the cube never collapses to a flat square
  g.xy = 0.08
  return g
}

export function flyToChamber(index: number) {
  const n = CHAMBERS.length
  const i = ((index % n) + n) % n
  const goal = goalForChamber(i)
  // choose the shortest way round for every plane
  for (const k of Object.keys(goal) as (keyof Angles4)[]) {
    const current = sim.angles[k]
    const turns = Math.round((current - goal[k]) / (Math.PI * 2))
    goal[k] += turns * Math.PI * 2
  }
  sim.goal = goal
  sim.nameHome = { ...goal }
  for (const k of Object.keys(sim.velocity) as (keyof Angles4)[]) sim.velocity[k] = 0
  if (useStore.getState().unfolded) useStore.getState().setUnfolded(false)
  noteInput()
}

/** Open the archive: one chamber per slide. Flies the lattice to the chamber in view. */
export function enterArchive(index?: number) {
  const s = useStore.getState()
  if (s.unfolded) s.setUnfolded(false)
  s.setMode('read')
  flyToChamber(index ?? s.chamber)
}

export function exitArchive() {
  const s = useStore.getState()
  s.setMode('orbit')
  sim.goal = null
  noteInput()
}
