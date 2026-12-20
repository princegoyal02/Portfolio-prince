import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ARTIFACT_POS } from './Artifact'
import { activationEnvelope, orbit, orbitPosition } from './Satellites'
import { PROFILES } from '../core/state'

const THREADS = 14
const SEGMENTS = 10

/**
 * LinkedIn: link — when activated, the 16-cell throws threads of light to the
 * artifact. Each thread is a bezier that draws itself from the satellite outward.
 */
export function LinkThreads() {
  const index = PROFILES.findIndex((p) => p.id === 'linkedin')
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const positions = new Float32Array(THREADS * SEGMENTS * 2 * 3)
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)
    return g
  }, [])
  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: new THREE.Color('#9be9ff'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  )
  const lines = useRef<THREE.LineSegments>(null)
  const targets = useMemo(() => {
    // fixed anchor points on the artifact's shell so threads are stable while drawing
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < THREADS; i++) {
      const u = Math.random() * Math.PI * 2
      const v = Math.acos(2 * Math.random() - 1)
      pts.push(new THREE.Vector3(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)).multiplyScalar(1.15).add(new THREE.Vector3(...ARTIFACT_POS)))
    }
    return pts
  }, [])
  const sagSeeds = useMemo(() => Array.from({ length: THREADS }, () => (Math.random() - 0.5) * 1.6), [])
  const from = useMemo(() => new THREE.Vector3(), [])
  const ctrl = useMemo(() => new THREE.Vector3(), [])
  const a = useMemo(() => new THREE.Vector3(), [])
  const b = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const act = activationEnvelope('linkedin')
    if (!lines.current) return
    lines.current.visible = act > 0.001
    if (act <= 0.001) return
    material.opacity = Math.min(1, act * 1.6)
    orbitPosition(index, orbit.t, from)
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    // threads draw outward: the visible fraction of each curve follows the envelope
    const reach = THREE.MathUtils.smoothstep(act, 0, 0.75)
    let k = 0
    for (let i = 0; i < THREADS; i++) {
      const to = targets[i]
      ctrl.lerpVectors(from, to, 0.5)
      ctrl.y += sagSeeds[i]
      ctrl.x += sagSeeds[(i + 3) % THREADS] * 0.6
      for (let sgm = 0; sgm < SEGMENTS; sgm++) {
        const t0 = (sgm / SEGMENTS) * reach
        const t1 = ((sgm + 1) / SEGMENTS) * reach
        quadratic(from, ctrl, to, t0, a)
        quadratic(from, ctrl, to, t1, b)
        arr[k++] = a.x
        arr[k++] = a.y
        arr[k++] = a.z
        arr[k++] = b.x
        arr[k++] = b.y
        arr[k++] = b.z
      }
    }
    attr.needsUpdate = true
  })

  return <lineSegments ref={lines} geometry={geometry} material={material} visible={false} renderOrder={5} frustumCulled={false} />
}

function quadratic(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, t: number, out: THREE.Vector3) {
  const mt = 1 - t
  out.set(
    mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    mt * mt * p0.z + 2 * mt * t * p1.z + t * t * p2.z,
  )
}
