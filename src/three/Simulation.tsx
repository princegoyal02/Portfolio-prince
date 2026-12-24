import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { enterArchive, exitArchive, flyToChamber, hyperMass, noteInput, resetAlignment, REST_ANGLES, sim, useStore } from '../core/state'
import { chamberForFacet } from '../core/content'
import { rotationMatrix4, type Angles4 } from '../core/math4'
import { audioPreferred, hyperAudio } from '../core/audio'

/** Shared 4x4 rotation of the whole lattice, column-major, updated once per frame. */
export const sharedRotation = new Float32Array(16)
export const sharedMatrix = new THREE.Matrix4()

const ANGLE_KEYS: (keyof Angles4)[] = ['xy', 'xz', 'yz', 'xw', 'yw', 'zw']
const DREAM_AFTER = 35

const SECRET = 'prince'
const DEBUG = new URLSearchParams(location.search).has('debug')

/**
 * Integrates the 4D rotation, handles every input device and owns the intro timing.
 * Runs before every other useFrame (priority -10).
 */
export function Simulation() {
  const gl = useThree((s) => s.gl)
  const phase = useStore((s) => s.phase)
  const reducedMotion = useStore((s) => s.reducedMotion)
  const typed = useRef('')

  /* ------------------------------ input ------------------------------ */
  useEffect(() => {
    const el = gl.domElement
    const store = useStore.getState()
    let lastX = 0
    let lastY = 0
    let lastT = 0
    let pinchY = 0
    const pointers = new Map<number, { x: number; y: number }>()
    // the soundscape starts on the first real gesture (browsers refuse earlier) unless the visitor muted it before
    let audioOffered = false
    const offerAudio = () => {
      if (audioOffered) return
      audioOffered = true
      const st = useStore.getState()
      if (!st.audio && audioPreferred()) {
        st.setAudio(true)
        void hyperAudio.setEnabled(true, false)
      }
    }

    let downX = 0
    let downY = 0
    const onDown = (e: PointerEvent) => {
      offerAudio()
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      downX = e.clientX
      downY = e.clientY
      if (pointers.size === 1) {
        sim.dragging = true
        sim.goal = null
        lastX = e.clientX
        lastY = e.clientY
        lastT = performance.now()
        el.setPointerCapture?.(e.pointerId)
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()]
        pinchY = (pts[0].y + pts[1].y) / 2
      }
      noteInput()
    }
    const onMove = (e: PointerEvent) => {
      const w = window.innerWidth
      const h = window.innerHeight
      sim.pointer.x = (e.clientX / w) * 2 - 1
      sim.pointer.y = -((e.clientY / h) * 2 - 1)
      if (!pointers.has(e.pointerId)) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      noteInput()
      if (pointers.size === 2) {
        // two fingers: vertical movement turns the ZW plane
        const pts = [...pointers.values()]
        const y = (pts[0].y + pts[1].y) / 2
        const dy = y - pinchY
        pinchY = y
        sim.angles.zw += dy * 0.008
        sim.velocity.zw = dy * 0.008 * 30
        useStore.getState().markInteracted('wheel')
        return
      }
      if (!sim.dragging) return
      const now = performance.now()
      const dt = Math.max(1, now - lastT) / 1000
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      lastT = now
      const k = 0.0062 * (Math.min(w, h) < 600 ? 1.5 : 1)
      sim.angles.xw += dx * k
      sim.angles.yw += dy * k
      // velocity for inertia on release; smoothed to avoid spikes
      sim.velocity.xw = THREE.MathUtils.lerp(sim.velocity.xw, (dx * k) / dt, 0.5)
      sim.velocity.yw = THREE.MathUtils.lerp(sim.velocity.yw, (dy * k) / dt, 0.5)
      if (Math.abs(dx) + Math.abs(dy) > 3) useStore.getState().markInteracted('drag')
    }
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      if (pointers.size === 0) {
        sim.dragging = false
        // a clear vertical swipe while reading turns the page
        const dx = e.clientX - downX
        const dy = e.clientY - downY
        if (e.pointerType === 'touch' && useStore.getState().mode === 'read' && Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) {
          turnPage(dy < 0 ? 1 : -1)
          sim.velocity.xw = 0
          sim.velocity.yw = 0
          return
        }
        // clamp fling speed
        const max = 4
        sim.velocity.xw = THREE.MathUtils.clamp(sim.velocity.xw, -max, max)
        sim.velocity.yw = THREE.MathUtils.clamp(sim.velocity.yw, -max, max)
      }
    }
    let lastPage = 0
    const turnPage = (dir: number) => {
      const now = performance.now()
      if (now - lastPage < 650) return
      lastPage = now
      flyToChamber(useStore.getState().chamber + dir)
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      noteInput()
      if (useStore.getState().mode === 'read') {
        // reading: the wheel turns pages (chambers), not the ZW plane
        if (Math.abs(e.deltaY) > 8) turnPage(e.deltaY > 0 ? 1 : -1)
        return
      }
      const d = THREE.MathUtils.clamp(e.deltaY, -120, 120)
      sim.velocity.zw += d * 0.0045
      sim.goal = null
      useStore.getState().markInteracted('wheel')
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      noteInput()
      if (e.key !== 'm' && e.key !== 'M') offerAudio()
      const step = 0.9
      const reading = useStore.getState().mode === 'read'
      switch (e.key) {
        case 'ArrowLeft':
          if (reading) turnPage(-1)
          else sim.velocity.xw -= step
          break
        case 'ArrowRight':
          if (reading) turnPage(1)
          else sim.velocity.xw += step
          break
        case 'ArrowUp':
          if (reading) turnPage(-1)
          else sim.velocity.yw -= step
          break
        case 'ArrowDown':
          if (reading) turnPage(1)
          else sim.velocity.yw += step
          break
        case 'Enter':
          if (!reading) enterArchive()
          break
        case ' ':
          if (reading) turnPage(e.shiftKey ? -1 : 1)
          else enterArchive()
          e.preventDefault()
          break
        case 'q':
        case 'Q':
          sim.velocity.zw -= step
          break
        case 'e':
        case 'E':
          sim.velocity.zw += step
          break
        case 'r':
        case 'R':
          resetAlignment()
          break
        case 'm':
        case 'M': {
          const s = useStore.getState()
          s.setAudio(!s.audio)
          void hyperAudio.setEnabled(!s.audio)
          break
        }
        case 'Escape':
          if (useStore.getState().unfolded) useStore.getState().setUnfolded(false)
          else if (reading) exitArchive()
          break
      }
      if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        if (!reading) sim.goal = null
      }
      if (/^[1-8]$/.test(e.key)) enterArchive(Number(e.key) - 1)
      if (e.key === 'Tab') {
        e.preventDefault()
        if (reading) turnPage(e.shiftKey ? -1 : 1)
        else enterArchive()
      }
      if (e.key.length === 1) {
        typed.current = (typed.current + e.key.toLowerCase()).slice(-SECRET.length)
        if (typed.current === SECRET) {
          typed.current = ''
          const s = useStore.getState()
          s.setUnfolded(!s.unfolded)
          hyperAudio.blip(330)
        }
      }
    }
    const onDouble = (e: MouseEvent) => {
      if (useStore.getState().hovered) return
      // gravity pulse at the pointer's position on the floor plane (approximate: screen → floor x/z)
      const nx = (e.clientX / window.innerWidth) * 2 - 1
      const ny = (e.clientY / window.innerHeight) * 2 - 1
      sim.pulse = { t: 0, x: nx * 6, z: ny * 4 }
      // kick the lattice as well
      sim.velocity.zw += 0.9 * (nx >= 0 ? 1 : -1)
      hyperAudio.pulse()
    }
    const onVisibility = () => store.setHidden(document.hidden)

    el.addEventListener('pointerdown', onDown)
    // touch / trackpad activations only count on release or click
    el.addEventListener('pointerup', offerAudio)
    el.addEventListener('click', offerAudio)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    el.addEventListener('dblclick', onDouble)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', offerAudio)
      el.removeEventListener('click', offerAudio)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      el.removeEventListener('dblclick', onDouble)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [gl])

  /* --------------------------- intro timing -------------------------- */
  useEffect(() => {
    const s = useStore.getState()
    if (phase !== 'boot') return
    if (reducedMotion) {
      sim.draw = 1
      s.setPhase('live')
      if (new URLSearchParams(location.search).has('unfold')) {
        s.setUnfolded(true)
        sim.unfold = 1
      }
    } else {
      const id = window.setTimeout(() => s.setPhase('intro'), 350)
      return () => window.clearTimeout(id)
    }
  }, [phase, reducedMotion])

  /* ------------------------------ frame ------------------------------ */
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 30)
    const s = useStore.getState()
    sim.time += dt
    sim.idle = (performance.now() - sim.lastInputAt) / 1000
    if (DEBUG) {
      ;(window as unknown as { __frames: number }).__frames = ((window as unknown as { __frames?: number }).__frames ?? 0) + 1
      if ((window as unknown as { __frames: number }).__frames % 20 === 1) console.log('frame', (window as unknown as { __frames: number }).__frames, 'phase', s.phase, 'draw', sim.draw.toFixed(2), 'tier', s.tier, 'rm', s.reducedMotion)
    }
    sim.pulse.t += dt

    if (s.phase === 'intro') {
      sim.draw = Math.min(1, sim.draw + dt / 3.4)
      if (sim.draw >= 1) s.setPhase('live')
    }

    const a = sim.angles
    const v = sim.velocity

    if (s.aligning) {
      let done = true
      for (const k of ANGLE_KEYS) {
        a[k] += (REST_ANGLES[k] - a[k]) * (1 - Math.exp(-dt * 5))
        v[k] = 0
        if (Math.abs(a[k] - REST_ANGLES[k]) > 0.0015) done = false
      }
      if (done) {
        for (const k of ANGLE_KEYS) a[k] = REST_ANGLES[k]
        s.setAligning(false)
      }
    } else if (sim.goal) {
      const g = sim.goal
      let done = true
      for (const k of ANGLE_KEYS) {
        a[k] += (g[k] - a[k]) * (1 - Math.exp(-dt * 3.2))
        v[k] = 0
        if (Math.abs(a[k] - g[k]) > 0.002) done = false
      }
      if (done) sim.goal = null
    } else {
      if (!sim.dragging) {
        const damp = Math.exp(-dt * 1.7)
        for (const k of ANGLE_KEYS) v[k] *= damp
      }
      if (s.dreaming) {
        const t = sim.time
        const blend = 1 - Math.exp(-dt * 0.8)
        v.xw += (0.16 * Math.sin(t * 0.21) - v.xw) * blend
        v.yw += (0.12 * Math.cos(t * 0.17) - v.yw) * blend
        v.zw += (0.1 * Math.sin(t * 0.13 + 1) - v.zw) * blend
      } else if (!s.reducedMotion && !sim.dragging && s.phase === 'live' && sim.unfold < 0.5) {
        // gentle autonomous drift so the artifact never looks frozen
        const blend = 1 - Math.exp(-dt * 0.6)
        v.zw += (0.05 - v.zw) * blend
        v.xy += (0.025 - v.xy) * blend
      }
      for (const k of ANGLE_KEYS) a[k] += v[k] * dt
    }

    const rawSpeed = Math.hypot(v.xw, v.yw, v.zw)
    sim.speed += (rawSpeed - sim.speed) * (1 - Math.exp(-dt * 6))

    sim.unfold += (sim.unfoldTarget - sim.unfold) * (1 - Math.exp(-dt * 2.2))

    rotationMatrix4(a, sharedRotation)
    sharedMatrix.fromArray(sharedRotation)

    // which facet of the tesseract is nearest to the 4D eye? column `axis` of the
    // rotation holds R·e_axis; its w component (row 3) times the sign is the facet's W
    let bestW = -Infinity
    let bestAxis = 3
    let bestSign = 1
    for (let axis = 0; axis < 4; axis++) {
      const w = sharedRotation[axis * 4 + 3]
      for (const sign of [1, -1]) {
        if (w * sign > bestW) {
          bestW = w * sign
          bestAxis = axis
          bestSign = sign
        }
      }
    }
    const chamber = chamberForFacet(bestAxis, bestSign)
    if (chamber >= 0 && chamber !== s.chamber && sim.unfold < 0.5) s.setChamber(chamber)

    if (s.phase === 'live' && !s.reducedMotion && !s.dreaming && sim.idle > DREAM_AFTER && !s.unfolded) {
      s.setDreaming(true)
    }

    hyperAudio.update(sim.speed, hyperMass(a), s.dreaming)
  }, -10)

  return null
}
