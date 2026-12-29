import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GLYPH_HEIGHT, measure, textToGeometry4 } from '../core/hyperglyph'
import { sim, useStore } from '../core/state'
import { createHyperUniforms, HyperObject } from './HyperObject'
import { rotationMatrix4, type Angles4 } from '../core/math4'
import { ARTIFACT_POS } from './layout'

const FIRST = 'PRINCE'
const LAST = 'GOYAL'
const WORD_GAP = 1.7 // grid units, same as the alphabet's word gap
const DEPTH = 1.15 // W extrusion in grid units

/**
 * The name as 4D typography, composed around the artifact: on wide screens the two
 * words stand either side of the tesseract at its height; on narrow screens they sit
 * together beneath it. Every letter turns around its own centre with the hand's
 * rotation (soft-limited so the name never flips) and recedes while reading.
 */
export function NameGlyphs() {
  const first = useMemo(() => textToGeometry4(FIRST, { scale: 1, depth: DEPTH, origin: [-measure(FIRST) / 2, 0, 0] }), [])
  const last = useMemo(() => textToGeometry4(LAST, { scale: 1, depth: DEPTH, origin: [-measure(LAST) / 2, 0, 0] }), [])
  const uniforms = useMemo(
    () =>
      createHyperUniforms({
        uThickness: 0.13, // in grid units; the group scale brings it to world size
        uSize: 0.03,
        uEmissive: 1.55,
        uDist: 28, // W extrusion is applied by the group scale too, so the 4D eye sits further out
        uColorLow: new THREE.Color('#9d8cff'),
        uColorHigh: new THREE.Color('#dffbff'),
      }),
    [],
  )
  const firstGroup = useRef<THREE.Group>(null)
  const lastGroup = useRef<THREE.Group>(null)
  const viewport = useThree((s) => s.viewport)
  const camera = useThree((s) => s.camera)
  const relative = useMemo(() => ({ xy: 0, xz: 0, yz: 0, xw: 0, yw: 0, zw: 0 }) as Angles4, [])
  const rotArr = useMemo(() => new Float32Array(16), [])
  const targetFirst = useMemo(() => new THREE.Vector3(), [])
  const targetLast = useMemo(() => new THREE.Vector3(), [])
  const scaleRef = useRef(0.2)

  useFrame((_, dt) => {
    for (const k of Object.keys(relative) as (keyof Angles4)[]) relative[k] = Math.tanh(sim.angles[k] - sim.nameHome[k])
    rotationMatrix4(relative, rotArr)
    uniforms.uRot.value.fromArray(rotArr)
    uniforms.uTime.value = sim.time
    uniforms.uDraw.value = THREE.MathUtils.clamp((sim.draw - 0.3) / 0.7, 0, 1)
    uniforms.uUnfold.value = 0
    const st = useStore.getState()
    const target = st.mode === 'read' ? 0 : st.hovered ? 0.55 : 1
    uniforms.uOpacity.value += (target - uniforms.uOpacity.value) * (1 - Math.exp(-dt * 4))
    uniforms.uEmissive.value = 1.55 * Math.max(uniforms.uOpacity.value, 0.001)
    const visible = uniforms.uOpacity.value > 0.01
    if (firstGroup.current) firstGroup.current.visible = visible
    if (lastGroup.current) lastGroup.current.visible = visible

    // ---- layout: visible half-width at the name's depth
    const zName = -0.4
    const dist = Math.max(1, camera.position.z - zName)
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 42
    const halfW = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dist * viewport.aspect
    const wFirst = measure(FIRST)
    const wLast = measure(LAST)
    let scale: number
    if (viewport.aspect >= 1.5) {
      // split: each word gets the slot between the artifact and the screen edge
      const slot = halfW - 0.3 - 2.05
      scale = THREE.MathUtils.clamp(slot / Math.max(wFirst, wLast), 0.08, 0.175)
      const centre = 2.05 + slot / 2
      // flanking the lower half of the artifact: clear of the orbit, which passes the sides higher up
      const y = ARTIFACT_POS[1] - 1.05 - (GLYPH_HEIGHT / 2) * scale
      targetFirst.set(-centre, y, zName)
      targetLast.set(centre, y, zName)
    } else {
      // stacked beneath the artifact, both words on one line
      const total = wFirst + WORD_GAP + wLast
      scale = THREE.MathUtils.clamp((halfW * 2 - 0.5) / total, 0.06, 0.15)
      const y = -1.72 + (1 - scale / 0.15) * 0.3
      targetFirst.set((-total / 2 + wFirst / 2) * scale, y, zName)
      targetLast.set((total / 2 - wLast / 2) * scale, y, zName)
    }
    scaleRef.current += (scale - scaleRef.current) * (1 - Math.exp(-dt * 6))
    const k = 1 - Math.exp(-dt * 6)
    if (firstGroup.current) {
      firstGroup.current.position.lerp(targetFirst, k)
      firstGroup.current.scale.setScalar(scaleRef.current)
    }
    if (lastGroup.current) {
      lastGroup.current.position.lerp(targetLast, k)
      lastGroup.current.scale.setScalar(scaleRef.current)
    }
  })

  return (
    <>
      <group ref={firstGroup} position={[-3.3, 0.2, 0.2]} scale={0.2}>
        <HyperObject geometry={first} uniforms={uniforms} edgeSegments={5} nodes={false} />
      </group>
      <group ref={lastGroup} position={[3.3, 0.2, 0.2]} scale={0.2}>
        <HyperObject geometry={last} uniforms={uniforms} edgeSegments={5} nodes={false} />
      </group>
    </>
  )
}
