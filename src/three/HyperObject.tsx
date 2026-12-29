import { useMemo } from 'react'
import * as THREE from 'three'
import { packEdges, packNodes, type Geometry4 } from '../core/math4'
import { edgeFragment, edgeVertex, faceFragment, faceVertex, nodeFragment, nodeVertex } from '../shaders/hyper'
import { COLORS } from './palette'

export type HyperUniforms = {
  uRot: { value: THREE.Matrix4 }
  uDist: { value: number }
  uUnfold: { value: number }
  uTime: { value: number }
  uDraw: { value: number }
  uThickness: { value: number }
  uSize: { value: number }
  uColorLow: { value: THREE.Color }
  uColorHigh: { value: THREE.Color }
  uColorCore: { value: THREE.Color }
  uEmissive: { value: number }
  uOpacity: { value: number }
  uHot: { value: number }
  uActiveCell: { value: number }
  uSweep: { value: number }
}

export function createHyperUniforms(overrides: Partial<{ [K in keyof HyperUniforms]: HyperUniforms[K]['value'] }> = {}): HyperUniforms {
  const u: HyperUniforms = {
    uRot: { value: new THREE.Matrix4() },
    uDist: { value: 3.2 },
    uUnfold: { value: 0 },
    uTime: { value: 0 },
    uDraw: { value: 0 },
    uThickness: { value: 0.022 },
    uSize: { value: 0.045 },
    uColorLow: { value: COLORS.ultraviolet.clone() },
    uColorHigh: { value: COLORS.cyan.clone() },
    uColorCore: { value: COLORS.core.clone() },
    uEmissive: { value: 1.6 },
    uOpacity: { value: 1 },
    uHot: { value: 0 },
    uActiveCell: { value: -1 },
    uSweep: { value: -2 },
  }
  for (const [k, v] of Object.entries(overrides)) {
    ;(u as unknown as Record<string, { value: unknown }>)[k].value = v
  }
  return u
}

interface Props {
  geometry: Geometry4
  uniforms: HyperUniforms
  faces?: boolean
  nodes?: boolean
  edgeSegments?: number
  renderOrder?: number
  position?: [number, number, number]
  /** rendered inside a y-flipped group: cull the other side */
  mirror?: boolean
}

/**
 * Renders a Geometry4 as instanced tubes (edges), additive membranes (faces) and
 * instanced spheres (vertices). All three share the same uniform objects, so the
 * parent drives rotation / morph / glow once per frame for the whole object.
 */
export function HyperObject({ geometry, uniforms, faces = true, nodes = true, edgeSegments = 6, renderOrder = 0, position, mirror = false }: Props) {
  const { edgeGeo, faceGeo, nodeGeo, edgeCount, nodeCount } = useMemo(() => {
    const e = packEdges(geometry)
    const base = new THREE.CylinderGeometry(1, 1, 1, edgeSegments, 1, true)
    base.translate(0, 0.5, 0)
    const edgeGeo = new THREE.InstancedBufferGeometry()
    edgeGeo.index = base.index
    edgeGeo.attributes.position = base.attributes.position
    edgeGeo.setAttribute('aStart', new THREE.InstancedBufferAttribute(e.start, 4))
    edgeGeo.setAttribute('aEnd', new THREE.InstancedBufferAttribute(e.end, 4))
    edgeGeo.setAttribute('aNetStart', new THREE.InstancedBufferAttribute(e.netStart, 3))
    edgeGeo.setAttribute('aNetEnd', new THREE.InstancedBufferAttribute(e.netEnd, 3))
    edgeGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(e.center, 3))
    edgeGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(e.seed, 1))
    edgeGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(e.cell, 1))
    edgeGeo.instanceCount = e.count
    edgeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)

    const faceGeo = new THREE.BufferGeometry()
    faceGeo.setAttribute('aPos4', new THREE.BufferAttribute(geometry.positions, 4))
    faceGeo.setAttribute('aNet', new THREE.BufferAttribute(geometry.net, 3))
    faceGeo.setAttribute('aCenter', new THREE.BufferAttribute(geometry.centers, 3))
    faceGeo.setAttribute('aCell', new THREE.BufferAttribute(geometry.cells, 1))
    // three.js needs a `position` attribute for bounding; give it the net positions
    faceGeo.setAttribute('position', new THREE.BufferAttribute(geometry.net, 3))
    faceGeo.setIndex(new THREE.BufferAttribute(geometry.faces, 1))
    faceGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)

    const n = packNodes(geometry)
    const sphere = new THREE.IcosahedronGeometry(1, 1)
    const nodeGeo = new THREE.InstancedBufferGeometry()
    nodeGeo.index = sphere.index
    nodeGeo.attributes.position = sphere.attributes.position
    nodeGeo.attributes.normal = sphere.attributes.normal
    nodeGeo.setAttribute('aPos4', new THREE.InstancedBufferAttribute(n.pos, 4))
    nodeGeo.setAttribute('aNet', new THREE.InstancedBufferAttribute(n.net, 3))
    nodeGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(n.center, 3))
    nodeGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(n.seed, 1))
    nodeGeo.instanceCount = n.count
    nodeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)

    return { edgeGeo, faceGeo, nodeGeo, edgeCount: e.count, nodeCount: n.count }
  }, [geometry, edgeSegments])

  const edgeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: edgeVertex,
        fragmentShader: edgeFragment,
        uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
        transparent: true,
        depthWrite: !mirror,
        side: mirror ? THREE.BackSide : THREE.FrontSide,
        blending: mirror ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: false,
      }),
    [uniforms, mirror],
  )
  const faceMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: faceVertex,
        fragmentShader: faceFragment,
        uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  )
  const nodeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: nodeVertex,
        fragmentShader: nodeFragment,
        uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
        transparent: true,
        depthWrite: !mirror,
        side: mirror ? THREE.BackSide : THREE.FrontSide,
        blending: mirror ? THREE.AdditiveBlending : THREE.NormalBlending,
        toneMapped: false,
      }),
    [uniforms, mirror],
  )

  return (
    <group position={position}>
      {faces && geometry.faces.length > 0 && <mesh geometry={faceGeo} material={faceMat} renderOrder={renderOrder} frustumCulled={false} />}
      {edgeCount > 0 && <mesh geometry={edgeGeo} material={edgeMat} renderOrder={renderOrder + 1} frustumCulled={false} />}
      {nodes && nodeCount > 0 && <mesh geometry={nodeGeo} material={nodeMat} renderOrder={renderOrder + 2} frustumCulled={false} />}
    </group>
  )
}
