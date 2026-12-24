import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sixteenCell, tesseractWithNet } from '../core/math4'
import { enterArchive, flyToChamber, hyperMass, sim, useStore } from '../core/state'
import { CHAMBERS, cellIndexOfChamber } from '../core/content'
import { createHyperUniforms, HyperObject } from './HyperObject'
import { sharedMatrix } from './Simulation'
import { COLORS } from './palette'
import { hyperAudio } from '../core/audio'

export const ARTIFACT_POS: [number, number, number] = [0, 0.55, 0]

const DREAM_LOW = new THREE.Color('#5b21b6')
const DREAM_HIGH = new THREE.Color('#a78bfa')

/**
 * The artifact: a tesseract whose eight cells can unfold into the Dalí cross, with
 * its dual (a 16-cell) suspended inside. Clicking it kicks the lattice in a plane the
 * visitor cannot reach by dragging.
 */
export function Artifact() {
  const shell = useMemo(() => tesseractWithNet(1, 0.52), [])
  const core = useMemo(() => sixteenCell(0.62), [])
  const shellU = useMemo(() => createHyperUniforms({ uThickness: 0.024, uSize: 0.05, uEmissive: 1.7 }), [])
  const coreU = useMemo(
    () =>
      createHyperUniforms({
        uThickness: 0.014,
        uSize: 0.03,
        uEmissive: 2.2,
        uColorLow: new THREE.Color('#c4b5fd'),
        uColorHigh: new THREE.Color('#ffffff'),
      }),
    [],
  )
  const group = useRef<THREE.Group>(null)
  const kick = useRef(0)
  const hot = useRef(0)
  const coreMatrix = useMemo(() => new THREE.Matrix4(), [])
  const coreRot = useMemo(() => new THREE.Matrix4(), [])

  useFrame((_, dt) => {
    const s = useStore.getState()
    const t = sim.time
    shellU.uRot.value.copy(sharedMatrix)
    // the dual turns against the shell in the XY/ZW planes so the two are never static
    coreRot.makeRotationZ(t * 0.25)
    coreMatrix.copy(sharedMatrix).multiply(coreRot)
    coreU.uRot.value.copy(coreMatrix)

    shellU.uTime.value = coreU.uTime.value = t
    shellU.uDraw.value = sim.draw
    coreU.uDraw.value = Math.max(0, (sim.draw - 0.35) / 0.65)
    shellU.uUnfold.value = sim.unfold
    // the core fades away while the shell is unfolded: there is no "inside" any more
    coreU.uOpacity.value = 1 - sim.unfold
    coreU.uEmissive.value = 2.2 * (1 - sim.unfold)

    const mass = hyperMass(sim.angles)
    shellU.uEmissive.value = 1.6 + mass * 0.6 + kick.current * 1.5
    // the chamber in view burns white (not while unfolded: the net has no inside)
    shellU.uActiveCell.value = sim.unfold < 0.5 ? cellIndexOfChamber(CHAMBERS[s.chamber]) : -1
    hot.current += (kick.current - hot.current) * (1 - Math.exp(-dt * 6))
    shellU.uHot.value = hot.current
    kick.current *= Math.exp(-dt * 3)

    // dreaming shifts the palette to ultraviolet
    const dream = s.dreaming ? 1 : 0
    shellU.uColorLow.value.lerp(dream ? DREAM_LOW : COLORS.ultraviolet, 1 - Math.exp(-dt * 1.5))
    shellU.uColorHigh.value.lerp(dream ? DREAM_HIGH : COLORS.cyan, 1 - Math.exp(-dt * 1.5))

    if (group.current) {
      // unfolded, the net is a 3D object: dragging turns it in ordinary space
      group.current.rotation.y = sim.unfold * sim.angles.xw * 0.6
      group.current.rotation.x = sim.unfold * sim.angles.yw * 0.4
      const breathe = 1 + Math.sin(t * 0.7) * 0.012
      group.current.scale.setScalar(breathe)
    }
  })

  const onClick = () => {
    // a satellite passing behind the artifact keeps priority
    if (useStore.getState().hovered) return
    kick.current = 1
    // clicking the artifact opens the archive; while reading it turns the page
    const st = useStore.getState()
    if (st.mode === 'read') flyToChamber(st.chamber + 1)
    else enterArchive()
    hyperAudio.blip(220)
  }

  return (
    <group ref={group} position={ARTIFACT_POS}>
      <HyperObject geometry={shell} uniforms={shellU} edgeSegments={8} />
      <HyperObject geometry={core} uniforms={coreU} edgeSegments={5} renderOrder={3} />
      {/* invisible hit target */}
      <mesh
        onClick={onClick}
        onPointerOver={() => {
          if (!useStore.getState().hovered) document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          if (!useStore.getState().hovered) document.body.style.cursor = ''
        }}
      >
        <sphereGeometry args={[1.05, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}
