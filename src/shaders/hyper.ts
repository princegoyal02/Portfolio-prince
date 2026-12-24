/**
 * GLSL for the 4D pipeline. All objects share `project4` — a perspective projection
 * from R^4 to R^3 along the W axis, applied after the 4x4 rotation uniform.
 */

export const PROJECT4 = /* glsl */ `
uniform mat4 uRot;      // rotation in R^4 (column-major)
uniform float uDist;    // distance of the 4D eye from the hyperplane w = 0
uniform float uUnfold;  // 0 = 4D object, 1 = 3D morph target (net)
uniform float uTime;

// returns projected position in xyz, perspective scale in w
vec4 project4(vec4 p, vec3 netPos, vec3 center) {
  vec4 r = uRot * p;
  float s = uDist / (uDist - r.w);
  vec3 proj = r.xyz * s;
  vec3 pos = mix(proj, netPos, uUnfold) + center;
  return vec4(pos, mix(s, 1.0, uUnfold));
}
float depthW(vec4 p) {
  return mix((uRot * p).w, 0.0, uUnfold);
}
`

export const PALETTE = /* glsl */ `
uniform vec3 uColorLow;   // ultraviolet  (w < 0)
uniform vec3 uColorHigh;  // hyper-cyan   (w > 0)
uniform vec3 uColorCore;  // white-silver
uniform float uEmissive;
uniform float uOpacity;
uniform float uHot;       // excitement 0..1 (hover / activation)
uniform float uActiveCell; // cell id in view (-1 = none)
uniform float uSweep;      // a band of light travelling through W (-2 = off)

vec3 wColor(float w) {
  float t = smoothstep(-1.0, 1.0, w);
  vec3 c = mix(uColorLow, uColorHigh, t);
  return mix(c, uColorCore, uHot * 0.6);
}
`

/* ------------------------------------------------------------------ */
/* Edges: unit cylinder (y in 0..1) instanced per edge                  */
/* ------------------------------------------------------------------ */

export const edgeVertex = /* glsl */ `
${PROJECT4}
uniform float uThickness;
uniform float uDraw;        // 0..1 draw-in progress
attribute vec4 aStart;
attribute vec4 aEnd;
attribute vec3 aNetStart;
attribute vec3 aNetEnd;
attribute vec3 aCenter;
attribute float aSeed;
attribute float aCell;
uniform float uActiveCell;

varying float vW;
varying float vT;
varying float vSeed;
varying float vActive;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDraw;

void main() {
  vec4 p0 = project4(aStart, aNetStart, aCenter);
  vec4 p1 = project4(aEnd, aNetEnd, aCenter);

  // per-edge draw-in, staggered by seed
  float t = clamp((uDraw - aSeed * 0.55) / 0.45, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vDraw = t;
  vec3 end = mix(p0.xyz, p1.xyz, t);

  vec3 axis = end - p0.xyz;
  float len = max(length(axis), 1e-5);
  vec3 dir = axis / len;
  vec3 helper = abs(dir.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 n1 = normalize(cross(dir, helper));
  vec3 n2 = cross(dir, n1);

  float s = mix(p0.w, p1.w, position.y);
  float radius = uThickness * (0.6 + 0.4 * s) * (1.0 + 0.04 * aSeed) * smoothstep(0.0, 0.15, t);
  vec3 ring = n1 * position.x + n2 * position.z;
  vec3 local = p0.xyz + dir * (len * position.y) + ring * radius;

  vec4 world = modelMatrix * vec4(local, 1.0);
  vNormal = normalize(mat3(modelMatrix) * ring);
  vViewDir = normalize(cameraPosition - world.xyz);
  vW = mix(depthW(aStart), depthW(aEnd), position.y);
  vT = position.y;
  vSeed = aSeed;
  vActive = abs(aCell - uActiveCell) < 0.5 ? 1.0 : 0.0;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const edgeFragment = /* glsl */ `
${PALETTE}
uniform float uTime;
varying float vW;
varying float vT;
varying float vSeed;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDraw;
varying float vActive;

void main() {
  float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 1.5);
  vec3 base = wColor(vW);
  // a slow charge travelling along each edge — the artifact is "alive" but quiet
  float charge = smoothstep(0.75, 1.0, sin(vT * 6.2831 - uTime * 1.3 + vSeed * 6.2831) * 0.5 + 0.5);
  vec3 col = base * (0.85 + 0.8 * rim) + uColorCore * (charge * 0.4 + 0.3 * rim);
  col *= uEmissive;
  // the chamber in view burns white
  col = mix(col, uColorCore * (1.6 + 0.6 * rim), vActive * 0.75);
  // a band of light travelling through the fourth dimension (600-cell cascade)
  float band = 1.0 - smoothstep(0.0, 0.22, abs(vW - uSweep));
  col += uColorCore * band * 2.5;
  // the leading tip of a drawing edge burns bright
  col += uColorCore * (1.0 - vDraw) * 0.8;
  gl_FragColor = vec4(col, uOpacity);
}
`

/* ------------------------------------------------------------------ */
/* Faces: translucent cell membranes                                    */
/* ------------------------------------------------------------------ */

export const faceVertex = /* glsl */ `
${PROJECT4}
attribute vec4 aPos4;
attribute vec3 aNet;
attribute vec3 aCenter;
attribute float aCell;
uniform float uActiveCell;
varying float vW;
varying vec3 vWorld;
varying vec3 vViewDir;
varying float vActive;
void main() {
  vec4 p = project4(aPos4, aNet, aCenter);
  vec4 world = modelMatrix * vec4(p.xyz, 1.0);
  vWorld = world.xyz;
  vViewDir = normalize(cameraPosition - world.xyz);
  vW = depthW(aPos4);
  vActive = abs(aCell - uActiveCell) < 0.5 ? 1.0 : 0.0;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const faceFragment = /* glsl */ `
${PALETTE}
uniform float uTime;
varying float vW;
varying vec3 vWorld;
varying vec3 vViewDir;
varying float vActive;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float facing = abs(dot(n, normalize(vViewDir)));
  float fres = pow(1.0 - facing, 2.0);
  vec3 col = wColor(vW);
  float a = (0.012 + 0.11 * fres) * uOpacity;
  // faint interference pattern moving across the membrane
  float inter = 0.5 + 0.5 * sin(vWorld.x * 9.0 + vWorld.y * 7.0 - uTime * 0.6 + vW * 3.0);
  a *= 0.8 + 0.4 * inter;
  // the chamber in view: its membranes glow and fill
  a += vActive * (0.05 + 0.08 * fres);
  float band = 1.0 - smoothstep(0.0, 0.25, abs(vW - uSweep));
  a += band * 0.35;
  gl_FragColor = vec4(mix(col, uColorCore, vActive * 0.5) * (0.7 + uHot * 0.6 + band), a);
}
`

/* ------------------------------------------------------------------ */
/* Nodes: instanced spheres at vertices                                 */
/* ------------------------------------------------------------------ */

export const nodeVertex = /* glsl */ `
${PROJECT4}
uniform float uSize;
uniform float uDraw;
attribute vec4 aPos4;
attribute vec3 aNet;
attribute vec3 aCenter;
attribute float aSeed;
varying float vW;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vec4 p = project4(aPos4, aNet, aCenter);
  float appear = smoothstep(0.0, 0.3, uDraw - aSeed * 0.5);
  float pulse = 1.0 + 0.18 * sin(uTime * 2.0 + aSeed * 12.0);
  vec3 local = p.xyz + position * (uSize * p.w * appear * pulse);
  vec4 world = modelMatrix * vec4(local, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - world.xyz);
  vW = depthW(aPos4);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const nodeFragment = /* glsl */ `
${PALETTE}
varying float vW;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  float f = dot(normalize(vNormal), normalize(vViewDir));
  vec3 col = mix(wColor(vW), uColorCore, smoothstep(0.3, 1.0, f));
  gl_FragColor = vec4(col * uEmissive * 1.4, uOpacity);
}
`

/* ------------------------------------------------------------------ */
/* Residue: 4D dust that becomes visible only while the lattice turns   */
/* ------------------------------------------------------------------ */

export const residueVertex = /* glsl */ `
${PROJECT4}
uniform float uSpeed;
uniform float uPixelRatio;
attribute vec4 aPos4;
attribute float aSeed;
varying float vW;
varying float vAlpha;
void main() {
  vec4 p = project4(aPos4, vec3(0.0), vec3(0.0));
  vec4 world = modelMatrix * vec4(p.xyz, 1.0);
  vec4 mv = viewMatrix * world;
  vW = depthW(aPos4);
  float vis = smoothstep(0.02, 0.5, uSpeed) * (0.4 + 0.6 * aSeed);
  vAlpha = vis * smoothstep(-1.2, 0.2, vW);
  gl_PointSize = (1.5 + 2.5 * aSeed) * p.w * uPixelRatio * (12.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`

export const residueFragment = /* glsl */ `
${PALETTE}
varying float vW;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d) * vAlpha;
  gl_FragColor = vec4(wColor(vW) * 1.6, a);
}
`

/* ------------------------------------------------------------------ */
/* Spacetime sheet: the floor reads out the 4D state as curvature       */
/* ------------------------------------------------------------------ */

export const floorVertex = /* glsl */ `
uniform float uMass;        // how far the artifact is turned out of alignment
uniform float uPulseT;      // seconds since the last gravity pulse (large = none)
uniform vec2 uPulseOrigin;
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorld;
varying float vWell;
void main() {
  vec3 p = position;
  float r = length(p.xz);
  float well = exp(-r * r * 0.22) * (0.9 + 2.2 * uMass);
  // ring travelling outward from a pulse
  float ring = 0.0;
  if (uPulseT < 6.0) {
    float pr = uPulseT * 4.5;
    float d = length(p.xz - uPulseOrigin);
    ring = exp(-pow((d - pr) * 1.2, 2.0)) * 0.6 * exp(-uPulseT * 0.7);
  }
  p.y -= well;
  p.y += ring;
  vWell = well;
  vUv = uv;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const floorFragment = /* glsl */ `
uniform vec3 uColorLow;
uniform vec3 uColorHigh;
uniform float uTime;
uniform float uMass;
varying vec2 vUv;
varying vec3 vWorld;
varying float vWell;

float gridLine(vec2 p, float width) {
  vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
  float line = min(g.x, g.y);
  return 1.0 - smoothstep(0.0, width, line);
}

void main() {
  float r = length(vWorld.xz);
  float fade = exp(-r * 0.11);
  float major = gridLine(vWorld.xz * 0.5, 1.2);
  float minor = gridLine(vWorld.xz * 2.0, 1.0) * 0.35;
  float grid = max(major, minor);
  // the sheet glows where it is curved most: the artifact's gravity
  float glow = smoothstep(0.0, 2.6, vWell);
  vec3 col = mix(uColorLow, uColorHigh, glow * 0.8 + 0.1 * sin(uTime * 0.4));
  float a = grid * fade * (0.22 + 0.9 * glow) + glow * 0.07 * fade;
  gl_FragColor = vec4(col * (0.9 + uMass * 0.7), a);
}
`

/* ------------------------------------------------------------------ */
/* Volumetric cone under the artifact                                  */
/* ------------------------------------------------------------------ */

export const coneVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const coneFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;
varying vec3 vWorld;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  // vUv.y: 1 at the artifact, 0 at the floor
  float along = vUv.y;
  float dust = noise(vec2(vUv.x * 6.0, along * 3.0 - uTime * 0.15)) * 0.5 + noise(vec2(vUv.x * 14.0 + 3.0, along * 7.0 - uTime * 0.3)) * 0.5;
  float a = pow(along, 1.6) * (0.35 + 0.65 * dust) * uIntensity;
  a *= smoothstep(0.0, 0.08, along);
  gl_FragColor = vec4(uColor, a * 0.22);
}
`

/* ------------------------------------------------------------------ */
/* Aperture ring (Instagram satellite)                                 */
/* ------------------------------------------------------------------ */

export const irisVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const irisFragment = /* glsl */ `
uniform float uOpen;   // 0 closed .. 1 fully open
uniform float uFlash;
uniform vec3 uColor;
varying vec2 vUv;
#define PI 3.14159265
void main() {
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;
  float ang = atan(c.y, c.x);
  // nine blades
  float blade = cos(ang * 9.0 + uOpen * 4.0) * 0.07;
  float inner = mix(0.05, 0.86, uOpen) + blade;
  float ring = smoothstep(inner, inner + 0.02, r) * (1.0 - smoothstep(0.93, 0.97, r));
  float edge = smoothstep(inner - 0.015, inner, r) * (1.0 - smoothstep(inner, inner + 0.03, r));
  float a = ring * 0.18 + edge * 1.2 + uFlash * (1.0 - smoothstep(0.0, 0.97, r)) * 0.9;
  gl_FragColor = vec4(uColor * (1.0 + uFlash * 2.0), a);
}
`
