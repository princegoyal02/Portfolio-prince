import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { coneFragment, coneVertex, floorFragment, floorVertex, residueFragment, residueVertex } from '../shaders/hyper'
import { hyperMass, sim, useStore } from '../core/state'
import { COLORS } from './palette'
import { ARTIFACT_POS } from './Artifact'
import { sharedMatrix } from './Simulation'

export const FLOOR_Y = -2.75

/** The spacetime sheet: its curvature is a live readout of how far the artifact is turned out of 3-space. */
export function SpacetimeSheet({ segments = 160 }: { segments?: number }) {
  const uniforms = useMemo(
    () => ({
      uMass: { value: 0 },
      uPulseT: { value: 1e9 },
      uPulseOrigin: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uColorLow: { value: COLORS.floorLow.clone() },
      uColorHigh: { value: COLORS.floorHigh.clone() },
    }),
    [],
  )
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: floorVertex,
        fragmentShader: floorFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  )
  useFrame((_, dt) => {
    const mass = hyperMass(sim.angles) * (1 - sim.unfold) + sim.unfold * 0.35
    uniforms.uMass.value += (mass - uniforms.uMass.value) * (1 - Math.exp(-dt * 4))
    uniforms.uTime.value = sim.time
    uniforms.uPulseT.value = sim.pulse.t
    uniforms.uPulseOrigin.value.set(sim.pulse.x, sim.pulse.z)
  })
  return (
    <mesh material={material} rotation-x={-Math.PI / 2} position={[0, FLOOR_Y, 0]} renderOrder={-2} frustumCulled={false}>
      <planeGeometry args={[70, 70, segments, segments]} />
    </mesh>
  )
}

/** A soft volumetric cone of light that the artifact casts onto the sheet. */
export function LightCone() {
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color('#79e6ff') }, uTime: { value: 0 }, uIntensity: { value: 1 } }), [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coneVertex,
        fragmentShader: coneFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  )
  useFrame(() => {
    uniforms.uTime.value = sim.time
    uniforms.uIntensity.value = sim.draw * (0.7 + hyperMass(sim.angles) * 0.8) * (1 - sim.unfold * 0.5)
  })
  const height = ARTIFACT_POS[1] - FLOOR_Y
  return (
    <mesh material={material} position={[0, FLOOR_Y + height / 2, 0]} renderOrder={-1}>
      <cylinderGeometry args={[0.35, 2.4, height, 48, 1, true]} />
    </mesh>
  )
}

/** W-residue: dust that lives in 4D and only becomes visible while the lattice turns. */
export function Residue({ count = 700 }: { count?: number }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 4)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      // random direction in R^4, radius 2..6
      let x = 0
      let y = 0
      let z = 0
      let w = 0
      let n = 0
      do {
        x = Math.random() * 2 - 1
        y = Math.random() * 2 - 1
        z = Math.random() * 2 - 1
        w = Math.random() * 2 - 1
        n = Math.hypot(x, y, z, w)
      } while (n > 1 || n < 0.1)
      const r = 2 + Math.pow(Math.random(), 0.6) * 4
      pos[i * 4] = (x / n) * r
      pos[i * 4 + 1] = (y / n) * r * 0.6
      pos[i * 4 + 2] = (z / n) * r
      pos[i * 4 + 3] = (w / n) * r * 0.35
      seed[i] = Math.random()
    }
    g.setAttribute('aPos4', new THREE.BufferAttribute(pos, 4))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)
    return g
  }, [count])
  const uniforms = useMemo(
    () => ({
      uRot: { value: new THREE.Matrix4() },
      uDist: { value: 6 },
      uUnfold: { value: 0 },
      uTime: { value: 0 },
      uSpeed: { value: 0 },
      uPixelRatio: { value: 1 },
      uColorLow: { value: COLORS.ultraviolet.clone() },
      uColorHigh: { value: COLORS.cyan.clone() },
      uColorCore: { value: COLORS.core.clone() },
      uEmissive: { value: 1 },
      uOpacity: { value: 1 },
      uHot: { value: 0 },
    }),
    [],
  )
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: residueVertex,
        fragmentShader: residueFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  )
  const points = useRef<THREE.Points>(null)
  useFrame(() => {
    uniforms.uRot.value.copy(sharedMatrix)
    uniforms.uTime.value = sim.time
    uniforms.uSpeed.value = sim.speed * (1 - sim.unfold)
    uniforms.uPixelRatio.value = dpr
    if (points.current) points.current.visible = sim.speed > 0.01 && !useStore.getState().reducedMotion
  })
  return <points ref={points} geometry={geometry} material={material} position={ARTIFACT_POS} frustumCulled={false} />
}
