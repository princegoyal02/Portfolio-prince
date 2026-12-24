import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { fiveCell, rotationMatrix4, sixHundredCell, sixteenCell, twentyFourCell, zeroAngles, type Geometry4 } from '../core/math4'
import { noteInput, PROFILES, sim, useStore, type Profile, type ProfileId } from '../core/state'
import { createHyperUniforms, HyperObject, type HyperUniforms } from './HyperObject'
import { sharedMatrix } from './Simulation'
import { ARTIFACT_POS } from './Artifact'
import { PROFILE_TINT } from './palette'
import { irisFragment, irisVertex } from '../shaders/hyper'
import { hyperAudio } from '../core/audio'

const ORBIT_RADIUS = 2.9
const ORBIT_TILT = 0.85
const ORBIT_SPEED = 0.04
const COUNT = PROFILES.length

const GEOMETRY: Record<ProfileId, () => Geometry4> = {
  github: () => fiveCell(0.5),
  linkedin: () => sixteenCell(0.46),
  instagram: () => twentyFourCell(0.42),
  leetcode: () => sixHundredCell(0.46),
}

const PITCH: Record<ProfileId, number> = { github: 392, linkedin: 494, instagram: 587, leetcode: 659 }

/** 0..1 envelope of a satellite's activation, from the time it was clicked. */
export function activationEnvelope(id: ProfileId) {
  const age = sim.time - sim.activatedAt[id]
  if (age < 0 || age > 1.8) return 0
  const rise = THREE.MathUtils.smoothstep(age, 0, 0.18)
  const fall = 1 - THREE.MathUtils.smoothstep(age, 0.7, 1.8)
  return rise * fall
}

export function orbitPosition(index: number, t: number, out: THREE.Vector3) {
  const phase = (index / COUNT) * Math.PI * 2 + 0.9
  const ang = phase + t
  out.set(Math.cos(ang) * ORBIT_RADIUS, ARTIFACT_POS[1] + 0.25 - Math.sin(ang) * ORBIT_TILT, Math.sin(ang) * ORBIT_RADIUS)
  return out
}

/** orbit time shared by all three so they stay evenly spaced */
export const orbit = { t: 0, speed: ORBIT_SPEED }

export function Satellites() {
  useFrame((_, dt) => {
    const s = useStore.getState()
    // the orbit slows to a halt while a satellite is hovered so it can be clicked
    const target = s.hovered || s.reducedMotion ? 0 : ORBIT_SPEED
    orbit.speed += (target - orbit.speed) * (1 - Math.exp(-dt * 3))
    orbit.t += orbit.speed * dt
  }, -5)

  return (
    <>
      {PROFILES.map((p, i) => (
        <Satellite key={p.id} profile={p} index={i} />
      ))}
    </>
  )
}

const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')

function Satellite({ profile, index }: { profile: Profile; index: number }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const screen = useMemo(() => new THREE.Vector3(), [])
  const geometry = useMemo(() => GEOMETRY[profile.id](), [profile.id])
  const tint = PROFILE_TINT[profile.id]
  const uniforms = useMemo(
    () =>
      createHyperUniforms({
        uThickness: profile.id === 'leetcode' ? 0.0055 : 0.015,
        uSize: profile.id === 'leetcode' ? 0.016 : 0.03,
        uEmissive: profile.id === 'leetcode' ? 1.15 : 1.7,
        uDist: 2.6,
        uColorLow: tint.low.clone(),
        uColorHigh: tint.high.clone(),
      }),
    [tint, profile.id],
  )
  const group = useRef<THREE.Group>(null)
  const hovered = useStore((s) => s.hovered === profile.id)
  const touch = useStore((s) => s.touch)
  const reading = useStore((s) => s.mode === 'read')
  const setHovered = useStore((s) => s.setHovered)
  const spin = useRef(zeroAngles())
  const spinMat = useMemo(() => new THREE.Matrix4(), [])
  const spinArr = useMemo(() => new Float32Array(16), [])
  const hot = useRef(0)
  const pos = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dt) => {
    const t = sim.time
    const act = activationEnvelope(profile.id)
    const hotTarget = (hovered ? 0.6 : 0) + act
    hot.current += (hotTarget - hot.current) * (1 - Math.exp(-dt * 7))
    uniforms.uHot.value = Math.min(1, hot.current)
    const reading = useStore.getState().mode === 'read'
    const dim = reading && !hovered && act === 0 ? 0.35 : 1
    uniforms.uOpacity.value += (dim - uniforms.uOpacity.value) * (1 - Math.exp(-dt * 4))
    uniforms.uEmissive.value = (1.5 + hot.current * 1.6) * uniforms.uOpacity.value
    uniforms.uTime.value = t
    uniforms.uDraw.value = THREE.MathUtils.clamp((sim.draw - 0.55 - index * 0.1) / 0.35, 0, 1)

    // each polytope has its own idle rotation plane; hovering wakes it, activation spins it hard
    const base = 0.25 + index * 0.08
    const rate = base + hot.current * 2.4 + act * 6
    if (profile.id === 'github') spin.current.yw += rate * dt
    if (profile.id === 'linkedin') spin.current.zw += rate * dt
    if (profile.id === 'instagram') spin.current.xw += rate * dt
    if (profile.id === 'leetcode') spin.current.xw += rate * 0.5 * dt
    // cascade: a band of light travels through the 600-cell's fourth dimension
    if (profile.id === 'leetcode') {
      const age = t - sim.activatedAt.leetcode
      uniforms.uSweep.value = age > 0 && age < 1.6 ? -0.9 + (age / 1.6) * 1.8 : -2
    }
    spin.current.xy += 0.1 * dt
    rotationMatrix4(spin.current, spinArr)
    spinMat.fromArray(spinArr)
    uniforms.uRot.value.copy(sharedMatrix).multiply(spinMat)

    if (group.current) {
      orbitPosition(index, orbit.t, pos)
      group.current.position.copy(pos)
      const scale = (1 + hot.current * 0.25 + act * 0.2) * (0.6 + 0.4 * sim.draw) * (reading ? 0.8 : 1)
      group.current.scale.setScalar(scale)
      if (DEBUG) {
        screen.copy(pos).project(camera)
        const w = window as unknown as { __sat?: Record<string, [number, number]> }
        w.__sat = w.__sat ?? {}
        w.__sat[profile.id] = [((screen.x + 1) / 2) * size.width, ((1 - screen.y) / 2) * size.height]
      }
    }
  })

  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    noteInput()
    // open synchronously inside the user gesture so pop-up blockers allow it
    window.open(profile.url, '_blank', 'noopener,noreferrer')
    sim.activatedAt[profile.id] = sim.time
    useStore.getState().markInteracted('satellite')
    hyperAudio.blip(PITCH[profile.id])
  }

  const onOver = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    setHovered(profile.id)
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    if (useStore.getState().hovered === profile.id) setHovered(null)
    document.body.style.cursor = ''
  }

  return (
    <group ref={group}>
      <HyperObject geometry={geometry} uniforms={uniforms} edgeSegments={profile.id === 'leetcode' ? 3 : 5} renderOrder={4} faces={profile.id !== 'leetcode'} nodes={profile.id !== 'leetcode'} />
      <mesh onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <sphereGeometry args={[0.58, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      {profile.id === 'github' && <ForkGhosts geometry={geometry} main={uniforms} />}
      {profile.id === 'instagram' && <Aperture hovered={hovered} />}
      <Html center position={[0, -0.95, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }} className={`beacon ${hovered || (touch && !reading) ? 'is-on' : ''} ${reading && !hovered ? 'is-dim' : ''}`}>
        <span className="beacon__poly">{profile.polytope}</span>
        <span className="beacon__label">{profile.label}</span>
        <span className="beacon__handle">{profile.handle}</span>
      </Html>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* GitHub: fork — the 5-cell splits into two copies along W            */
/* ------------------------------------------------------------------ */

function ForkGhosts({ geometry, main }: { geometry: Geometry4; main: HyperUniforms }) {
  const left = useMemo(() => createHyperUniforms({ uThickness: 0.01, uSize: 0.02, uDist: 2.6, uColorLow: PROFILE_TINT.github.low.clone(), uColorHigh: PROFILE_TINT.github.high.clone() }), [])
  const right = useMemo(() => createHyperUniforms({ uThickness: 0.01, uSize: 0.02, uDist: 2.6, uColorLow: PROFILE_TINT.github.low.clone(), uColorHigh: PROFILE_TINT.github.high.clone() }), [])
  const a = useRef<THREE.Group>(null)
  const b = useRef<THREE.Group>(null)
  const tmp = useMemo(() => new THREE.Matrix4(), [])
  const ang = useMemo(() => zeroAngles(), [])
  const arr = useMemo(() => new Float32Array(16), [])

  useFrame(() => {
    const act = activationEnvelope('github')
    const vis = act > 0.001
    if (a.current) a.current.visible = vis
    if (b.current) b.current.visible = vis
    if (!vis) return
    for (const [u, sign] of [
      [left, -1],
      [right, 1],
    ] as const) {
      ang.xw = sign * act * 1.4
      rotationMatrix4(ang, arr)
      tmp.fromArray(arr)
      u.uRot.value.copy(main.uRot.value).multiply(tmp)
      u.uTime.value = sim.time
      u.uDraw.value = 1
      u.uOpacity.value = act * 0.9
      u.uEmissive.value = 1.2 + act
      u.uHot.value = act
    }
    const spread = act * 1.1
    a.current?.position.set(-spread, spread * 0.2, 0)
    b.current?.position.set(spread, -spread * 0.2, 0)
  })

  return (
    <>
      <group ref={a} visible={false}>
        <HyperObject geometry={geometry} uniforms={left} edgeSegments={4} renderOrder={4} faces={false} />
      </group>
      <group ref={b} visible={false}>
        <HyperObject geometry={geometry} uniforms={right} edgeSegments={4} renderOrder={4} faces={false} />
      </group>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Instagram: aperture — a nine-blade iris opens and flashes            */
/* ------------------------------------------------------------------ */

function Aperture({ hovered }: { hovered: boolean }) {
  const camera = useThree((s) => s.camera)
  const mesh = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(
    () => ({
      uOpen: { value: 0 },
      uFlash: { value: 0 },
      uColor: { value: new THREE.Color('#ffd1f4') },
    }),
    [],
  )
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: irisVertex,
        fragmentShader: irisFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  )

  useFrame((_, dt) => {
    const act = activationEnvelope('instagram')
    const open = Math.max(hovered ? 0.35 : 0, act)
    uniforms.uOpen.value += (open - uniforms.uOpen.value) * (1 - Math.exp(-dt * 8))
    const age = sim.time - sim.activatedAt.instagram
    // the flash is the moment the shutter is fully open
    uniforms.uFlash.value = age > 0.15 && age < 0.6 ? Math.exp(-(age - 0.15) * 9) : 0
    if (mesh.current) {
      mesh.current.quaternion.copy(camera.quaternion)
      const vis = hovered || act > 0.001 || uniforms.uOpen.value > 0.01
      mesh.current.visible = vis
      mesh.current.scale.setScalar(1.25 + uniforms.uOpen.value * 0.5)
    }
  })

  return (
    <mesh ref={mesh} material={material} renderOrder={6}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}
