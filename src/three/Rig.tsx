import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PROFILES, sim, useStore } from '../core/state'
import { orbit, orbitPosition } from './Satellites'

const REST = new THREE.Vector3(0, 0.35, 7.9)
const INTRO_START = new THREE.Vector3(0, 4.5, 18)
const LOOK = new THREE.Vector3(0, -0.25, 0)
/** reading: the artifact sits in the right third of the screen, a little closer */
const READ = new THREE.Vector3(-2.2, 0.45, 7.6)
const READ_LOOK = new THREE.Vector3(-2.2, 0.1, 0)
/** reading on a portrait screen: the artifact sits in the lower half */
const READ_PORTRAIT = new THREE.Vector3(0, 3.4, 14.5)
const READ_PORTRAIT_LOOK = new THREE.Vector3(0, 2.9, 0)

/**
 * Camera: a slow cinematic dolly during the intro, then a damped rig that leans with
 * the pointer and toward whichever satellite is being inspected. Dragging never
 * moves the camera — the hand turns the fourth dimension, not the viewpoint.
 */
export function Rig() {
  const camera = useThree((s) => s.camera)
  const viewport = useThree((s) => s.viewport)
  const target = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => LOOK.clone(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const satPos = useMemo(() => new THREE.Vector3(), [])
  const shake = useRef(0)

  useFrame((_, dt) => {
    const s = useStore.getState()
    // portrait screens: step back so the full lattice and name stay in frame
    const portrait = THREE.MathUtils.clamp(1.25 / viewport.aspect, 1, 1.9)
    const introT = s.reducedMotion ? 1 : THREE.MathUtils.smoothstep(sim.draw, 0, 1)
    const ease = 1 - Math.pow(1 - introT, 3)
    const reading = s.mode === 'read'
    const isPortrait = viewport.aspect < 0.9
    const rest = reading ? (isPortrait ? READ_PORTRAIT : READ) : REST
    target.lerpVectors(INTRO_START, rest, ease)
    if (!reading || !isPortrait) {
      target.z *= portrait
      target.y += (portrait - 1) * 0.4
    }

    // parallax from the pointer (not while dragging — dragging is for the lattice)
    const px = sim.dragging ? 0 : sim.pointer.x
    const py = sim.dragging ? 0 : sim.pointer.y
    target.x += px * (reading ? 0.2 : 0.45)
    target.y += py * (reading ? 0.1 : 0.25)
    lookTarget.copy(reading ? (isPortrait ? READ_PORTRAIT_LOOK : READ_LOOK) : LOOK)

    if (s.hovered) {
      const i = PROFILES.findIndex((p) => p.id === s.hovered)
      orbitPosition(i, orbit.t, satPos)
      target.x += satPos.x * 0.12
      target.y += (satPos.y - 0.3) * 0.1
      lookTarget.lerp(satPos, 0.18)
    }

    // the gravity pulse shakes the viewpoint briefly
    if (sim.pulse.t < 0.6) shake.current = Math.max(shake.current, (0.6 - sim.pulse.t) * 0.06)
    shake.current *= Math.exp(-dt * 8)
    target.x += (Math.random() - 0.5) * shake.current
    target.y += (Math.random() - 0.5) * shake.current

    const k = 1 - Math.exp(-dt * (introT < 1 ? 2.2 : reading ? 2.4 : 3.2))
    camera.position.lerp(target, k)
    look.lerp(lookTarget, k)
    camera.lookAt(look)
    // a touch of dutch angle while the lattice spins fast
    camera.rotation.z += THREE.MathUtils.clamp(sim.velocity.xw, -1, 1) * 0.015
  })
  return null
}
