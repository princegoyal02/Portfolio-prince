import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ChromaticAberration, Noise } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import * as THREE from 'three'
import { useStore } from '../core/state'
import { Simulation } from './Simulation'
import { Rig } from './Rig'
import { Artifact } from './Artifact'
import { NameGlyphs } from './NameGlyphs'
import { Satellites } from './Satellites'
import { LinkThreads } from './LinkThreads'
import { FarField, Horizon, LightCone, Residue, SpacetimeSheet } from './Environment'
import { COLORS } from './palette'

function Effects() {
  const tier = useStore((s) => s.tier)
  if (tier === 'low') return null
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom luminanceThreshold={0.7} luminanceSmoothing={0.3} intensity={tier === 'high' ? 0.85 : 0.7} mipmapBlur radius={0.7} />
      <ChromaticAberration offset={new THREE.Vector2(0.0006, 0.0004)} radialModulation modulationOffset={0.4} />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.14} />
      <Vignette eskil={false} offset={0.25} darkness={0.85} />
    </EffectComposer>
  )
}

export function Scene() {
  const tier = useStore((s) => s.tier)
  const hidden = useStore((s) => s.hidden)
  const setTier = useStore((s) => s.setTier)
  const [dpr, setDpr] = useState<number>(() => Math.min(window.devicePixelRatio, tier === 'high' ? 2 : 1.5))

  useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio, tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1))
  }, [tier])

  return (
    <Canvas
      className="stage"
      dpr={dpr}
      frameloop={hidden ? 'never' : 'always'}
      camera={{ fov: 42, near: 0.1, far: 120, position: [0, 4.5, 18] }}
      gl={{ antialias: tier !== 'low', powerPreference: 'high-performance', alpha: false, stencil: false, depth: true }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor(COLORS.void, 1)
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        scene.fog = new THREE.FogExp2(COLORS.void.getHex(), 0.028)
      }}
      events={undefined}
    >
      <PerformanceMonitor
        onDecline={() => {
          setDpr((d) => Math.max(0.75, d - 0.25))
        }}
        onIncline={() => {
          setDpr((d) => Math.min(window.devicePixelRatio, tier === 'low' ? 1 : 2, d + 0.25))
        }}
        onFallback={() => {
          if (useStore.getState().tier !== 'low') setTier('medium')
        }}
        flipflops={3}
      />
      <Suspense fallback={null}>
        <Simulation />
        <Rig />
        <Horizon />
        <FarField count={tier === 'low' ? 500 : 1400} />
        <SpacetimeSheet segments={tier === 'low' ? 80 : 160} />
        <LightCone />
        <Artifact />
        <NameGlyphs />
        <Satellites />
        <LinkThreads />
        {tier !== 'low' && <Residue count={tier === 'high' ? 800 : 400} />}
        <Effects />
      </Suspense>
    </Canvas>
  )
}
