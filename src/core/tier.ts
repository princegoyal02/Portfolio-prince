import type { Tier } from './state'

/** Does the browser give us a usable WebGL context at all? */
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    return !!gl
  } catch {
    return false
  }
}

/**
 * A rough device tier used for the initial quality. The PerformanceMonitor in the
 * scene adapts the pixel ratio at runtime; this decides whether post-processing
 * and the heavier layers start enabled at all.
 */
export function detectTier(): Tier {
  const forced = new URLSearchParams(window.location.search).get('tier')
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced
  const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number }
  const cores = nav.hardwareConcurrency ?? 4
  const memory = nav.deviceMemory ?? 4
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 500

  let renderer = ''
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    if (gl && info) renderer = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)).toLowerCase()
  } catch {
    /* ignore */
  }
  const software = /swiftshader|llvmpipe|software/.test(renderer)

  if (software || cores <= 2 || memory <= 2) return 'low'
  if (coarse || smallScreen || cores <= 4 || memory <= 4) return 'medium'
  return 'high'
}
