import * as THREE from 'three'

/** The site's palette. W-depth maps ultraviolet → cyan; silver-white is the core. */
export const COLORS = {
  void: new THREE.Color('#030308'),
  ultraviolet: new THREE.Color('#8b5cf6'),
  cyan: new THREE.Color('#6ff3ff'),
  core: new THREE.Color('#e6f1ff'),
  silver: new THREE.Color('#c9d3e0'),
  floorLow: new THREE.Color('#2a2f66'),
  floorHigh: new THREE.Color('#58d8ff'),
}

export const PROFILE_TINT = {
  github: { low: new THREE.Color('#a78bfa'), high: new THREE.Color('#dfe7ff') },
  linkedin: { low: new THREE.Color('#5b7cff'), high: new THREE.Color('#7ff0ff') },
  instagram: { low: new THREE.Color('#c084fc'), high: new THREE.Color('#ffd1f4') },
  leetcode: { low: new THREE.Color('#d4b45a'), high: new THREE.Color('#fff7d6') },
}
