import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useStore } from './core/state'
import { detectTier, webglAvailable } from './core/tier'
import { HUD } from './ui/HUD'
import { Fallback } from './ui/Fallback'

const Scene = lazy(() => import('./three/Scene').then((m) => ({ default: m.Scene })))

class RenderBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function App() {
  const [webgl] = useState(() => webglAvailable())
  const [crashed, setCrashed] = useState(false)
  const setTier = useStore((s) => s.setTier)

  useEffect(() => {
    setTier(detectTier())
  }, [setTier])

  if (!webgl) return <Fallback reason="this device does not project 3D" />
  if (crashed) return <Fallback reason="the projection failed on this device" />

  return (
    <>
      <RenderBoundary onError={() => setCrashed(true)}>
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </RenderBoundary>
      <HUD />
    </>
  )
}
