import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { measure, textToGeometry4 } from '../core/hyperglyph'
import { sim, useStore } from '../core/state'
import { rotationMatrix4, type Angles4 } from '../core/math4'
import { createHyperUniforms, HyperObject } from './HyperObject'

const NAME = 'PRINCE GOYAL'
const SCALE = 0.148

/**
 * The name as 4D typography. Every stroke is extruded along W, each letter turns
 * around its own centre with the same hyper-rotation as the artifact.
 */
export function NameGlyphs() {
  const geometry = useMemo(() => {
    const width = measure(NAME) * SCALE
    return textToGeometry4(NAME, { scale: SCALE, depth: 0.17, origin: [-width / 2, 0, 0] })
  }, [])
  const uniforms = useMemo(
    () =>
      createHyperUniforms({
        uThickness: 0.021,
        uSize: 0.03,
        uEmissive: 1.55,
        uDist: 4.2,
        uColorLow: new THREE.Color('#9d8cff'),
        uColorHigh: new THREE.Color('#dffbff'),
      }),
    [],
  )
  const group = useRef<THREE.Group>(null)
  const viewport = useThree((s) => s.viewport)
  const relative = useMemo(() => ({ xy: 0, xz: 0, yz: 0, xw: 0, yw: 0, zw: 0 }) as Angles4, [])
  const rotArr = useMemo(() => new Float32Array(16), [])

  useFrame(() => {
    // the name turns relative to the rest orientation: legible at rest, smeared when the hand turns it
    // the name turns with the hand but never flips: each relative angle is soft-limited to ±1 rad
    for (const k of Object.keys(relative) as (keyof Angles4)[]) relative[k] = Math.tanh(sim.angles[k] - sim.nameHome[k])
    rotationMatrix4(relative, rotArr)
    uniforms.uRot.value.fromArray(rotArr)
    uniforms.uTime.value = sim.time
    // the name writes itself after the artifact has formed
    uniforms.uDraw.value = THREE.MathUtils.clamp((sim.draw - 0.3) / 0.7, 0, 1)
    // the name keeps its 4D nature even when the artifact is unfolded
    uniforms.uUnfold.value = 0
    const st = useStore.getState()
    const target = st.mode === 'read' ? 0 : st.hovered ? 0.55 : 1
    uniforms.uOpacity.value = THREE.MathUtils.lerp(uniforms.uOpacity.value, target, 0.08)
    uniforms.uEmissive.value = 1.55 * Math.max(uniforms.uOpacity.value, 0.001)
    if (group.current) {
      // keep the full name inside the viewport on portrait screens
      const fit = THREE.MathUtils.clamp(viewport.aspect / 1.35, 0.5, 1)
      group.current.scale.setScalar(fit)
      group.current.position.y = -1.95 + (1 - fit) * 0.35
    }
  })

  return (
    <group ref={group} position={[0, -1.95, 0.2]}>
      <HyperObject geometry={geometry} uniforms={uniforms} edgeSegments={5} nodes={false} />
    </group>
  )
}
