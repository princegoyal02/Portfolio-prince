import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { coneFragment, coneVertex, floorFragment, floorVertex, residueFragment, residueVertex } from '../shaders/hyper'
import { hyperMass, sim, useStore } from '../core/state'
import { COLORS } from './palette'
import { ARTIFACT_POS, FLOOR_Y } from './layout'
import { sharedMatrix } from './Simulation'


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

/* ------------------------------------------------------------------ */
/* Horizon: a glow where the spacetime sheet meets the void             */
/* ------------------------------------------------------------------ */

const horizonVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const horizonFragment = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // vUv.y = 0.5 is the horizon line
  float d = vUv.y - 0.5;
  float above = smoothstep(0.0, 0.42, d);
  float band = exp(-abs(d) * 14.0);
  float wide = exp(-abs(d) * 4.0) * 0.12;
  float xfade = 1.0 - smoothstep(0.1, 0.5, abs(vUv.x - 0.5));
  vec3 col = mix(uColorA, uColorB, smoothstep(-0.05, 0.25, d));
  float a = (band * 0.55 + wide) * xfade * uIntensity;
  a *= 1.0 - 0.5 * above;
  a *= 1.0 + 0.04 * sin(uTime * 0.3 + vUv.x * 6.0);
  gl_FragColor = vec4(col, a);
}
`

export function Horizon() {
  const uniforms = useMemo(
    () => ({
      uColorA: { value: new THREE.Color('#3b2590') },
      uColorB: { value: new THREE.Color('#1a6f8c') },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    }),
    [],
  )
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: horizonVertex,
        fragmentShader: horizonFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  )
  useFrame(() => {
    uniforms.uTime.value = sim.time
    uniforms.uIntensity.value = 0.55 * sim.draw
  })
  // a tall quad far behind the artifact; its vertical centre sits on the floor line
  return (
    <mesh material={material} position={[0, FLOOR_Y, -48]} renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[220, 90]} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */
/* Far field: faint stars that live in 4D and drift with the rotation   */
/* ------------------------------------------------------------------ */

const starVertex = /* glsl */ `
uniform mat4 uRot;
uniform float uTime;
uniform float uPixelRatio;
uniform float uDraw;
attribute vec4 aPos4;
attribute float aSeed;
varying float vA;
void main() {
  vec4 r = uRot * aPos4;
  vec3 p = r.xyz;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
  float twinkle = 0.65 + 0.35 * sin(uTime * (0.4 + aSeed * 1.2) + aSeed * 40.0);
  vA = twinkle * (0.25 + 0.75 * aSeed) * uDraw * smoothstep(-0.4, 0.4, r.w / 30.0);
  gl_PointSize = (0.8 + 1.6 * aSeed) * uPixelRatio;
  gl_Position = projectionMatrix * mv;
}
`
const starFragment = /* glsl */ `
uniform vec3 uColor;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.1, length(c)) * vA;
  gl_FragColor = vec4(uColor, a);
}
`

export function FarField({ count = 1400 }: { count?: number }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 4)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      // a shell of radius ~60 in R^4, kept above the sheet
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
      } while (n > 1 || n < 0.2)
      const r = 55 + Math.random() * 12
      pos[i * 4] = (x / n) * r
      pos[i * 4 + 1] = Math.abs(y / n) * r * 0.7 + FLOOR_Y + 1
      pos[i * 4 + 2] = (z / n) * r - 10
      pos[i * 4 + 3] = (w / n) * r * 0.5
      seed[i] = Math.random()
    }
    g.setAttribute('aPos4', new THREE.BufferAttribute(pos, 4))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200)
    return g
  }, [count])
  const uniforms = useMemo(
    () => ({
      uRot: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uDraw: { value: 0 },
      uColor: { value: new THREE.Color('#cfd9ff') },
    }),
    [],
  )
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  )
  const rot = useMemo(() => new THREE.Matrix4(), [])
  useFrame(() => {
    // the far field turns with a whisper of the hand's rotation
    const a = sim.angles
    rot.makeRotationY(a.xw * 0.08 + a.zw * 0.05).multiply(new THREE.Matrix4().makeRotationX(a.yw * 0.05))
    uniforms.uRot.value.copy(rot)
    uniforms.uTime.value = sim.time
    uniforms.uPixelRatio.value = dpr
    uniforms.uDraw.value = sim.draw
  })
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-9} />
}
