// Aura Clash UI <aura-hold> by finktheartist (Justin Finkelman), MIT licence (assets/js/aura-clash-LICENSE.txt),
// https://github.com/finktheartist/aura-clash-ui (game copy made by tools/vendor-aura-hold.py: Arabic words, drive() for loading)
// Aura Clash UI · <aura-hold> · MIT · https://github.com/finktheartist/aura-clash-ui
// Built from src/ by tools/build.mjs. Edit src/, not this file.
var Ne=`#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,Ot=`#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform float uDpr;
uniform float uDark;     // 0.0 = warm paper light, 1.0 = midnight dojo dark
uniform int uMode;       // 0=flameBar, 1=spectralRing, 2=kiAura, 3=beamClash, 4=sealVortex, 5=burstFlare
uniform vec4 uBox;       // cx, cy, hw, hh (CSS px, y-down)
uniform float uRad;      // corner radius (CSS px)
uniform float uLit;      // global visibility 0..1
uniform float uLevel;    // intensity / progress 0..3
uniform float uHeight;   // flame/aura reach (CSS px)
uniform float uSpeed;    // animation speed multiplier
uniform float uParam1;   // mode-specific
uniform float uParam2;   // mode-specific
uniform float uParam3;   // mode-specific
uniform vec3 uOuter;
uniform vec3 uMid;
uniform vec3 uCore;
uniform vec3 uRim;

layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outBloom;

// --- Clean isotropic 2D Simplex Noise ---
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                     -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);

// Smooth 2-octave painterly noise (sculptural anime silhouettes, ZERO pixel grit!)
float fbm2(vec2 p) {
  float f = 0.64 * (snoise(p) * 0.5 + 0.5);
  p = ROT * p * 2.02 + vec2(11.3, 7.1);
  f += 0.36 * (snoise(p) * 0.5 + 0.5);
  return f;
}

// 3-octave fluid noise for internal flow & beam plasma
float fbm3(vec2 p) {
  float f = 0.56 * (snoise(p) * 0.5 + 0.5);
  p = ROT * p * 2.04 + vec2(17.3, 9.2);
  f += 0.29 * (snoise(p) * 0.5 + 0.5);
  p = ROT * p * 2.08 + vec2(5.7, 13.4);
  f += 0.15 * (snoise(p) * 0.5 + 0.5);
  return f;
}

float ridged2(vec2 p) {
  float n1 = 1.0 - abs(snoise(p));
  p = ROT * p * 2.05 + vec2(6.1, 14.3);
  float n2 = 1.0 - abs(snoise(p));
  return 0.68 * n1 * n1 + 0.32 * n2 * n2;
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

// Fast 2D Voronoi cellular F1 distance (drives Stylized-Sword-Aura & Godot-style cel flame erosion)
float voronoiF1(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float md = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      vec2 r = g + o - f;
      md = min(md, dot(r, r));
    }
  }
  return sqrt(md);
}

float sdRR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Unified cel-fire compositing shader language across ALL 12 controls!):
// Razor-sharp 3-band stepped cel tiers + deep shadow-tip curl + bold dark-ink calligraphic outline
// on BOTH Warm Paper and Midnight Dojo + selective optical outer halo strictly outside the ink contour.
vec4 shadeSakuga(float field, float temp, float distFromCore, float glowReach) {
  float aa = 0.032;
  float body = smoothstep(-aa, aa, field);

  // Crisp calligraphic anime dark-ink contour tracing every flame tongue on BOTH Paper & Dark!
  float inkW = mix(0.115, 0.095, uDark);
  float innerBody = smoothstep(inkW - aa, inkW + aa, field);
  vec3 cInk   = mix(uRim * 0.72, uRim * 0.34, uDark);
  vec3 cDeep  = mix(uOuter * 0.62, mix(uRim * 0.85, uOuter * 0.72, 0.5), uDark);
  vec3 cOuter = mix(uOuter * 0.94, uOuter * 1.12, uDark);
  vec3 cHot   = mix(uCore, vec3(1.0, 0.996, 0.98), 0.86);

  // Razor-sharp stepped anime luminance ladder (shadow curl -> primary -> neon mid -> white-hot heart!)
  float bandPri  = smoothstep(0.14, 0.19, temp);
  float bandMid  = smoothstep(0.38, 0.43, temp);
  float bandCore = smoothstep(0.66, 0.71, temp);
  float bandHot  = smoothstep(0.84, 0.88, temp);

  vec3 col = mix(cDeep, cOuter, bandPri);
  col = mix(col, uMid, bandMid);
  col = mix(col, uCore, bandCore);
  col = mix(col, cHot, bandHot);
  col = mix(cInk, col, innerBody);

  // Selective luminous optical bloom strictly behind the crisp dark-ink silhouette
  float outside = max(0.0, -field);
  float haloFall = exp(-outside * mix(6.8, 3.6, uDark)) * (1.0 - smoothstep(0.0, glowReach, distFromCore));
  float haloA = (1.0 - body) * haloFall * mix(0.16, 0.48, uDark);
  vec3 haloCol = mix(uOuter, uMid, 0.52);

  float a = clamp(body + haloA * (1.0 - body), 0.0, 1.0);
  vec3 rgb = (col * body + haloCol * haloA * (1.0 - body)) / max(a, 0.0001);
  return vec4(rgb, a);
}

// =========================================================================
// MODE 0: SCULPTED CALLIGRAPHIC SAKUGA FIRE ON SUPER METER & TOAST
// Escalates dramatically from calm LV.1 edge lick -> LV.2 billowing plumes
// -> LV.3 MAX OVERDRIVE (double-layer overdrive aura shroud, side plasma
// jets, vertical ki wind-streaks, incandescent reactor core, detached wisps).
// =========================================================================
vec4 modeFlameBar(vec2 px, vec2 sizeCss) {
  vec2 rel = px - uBox.xy;
  float d = sdRR(rel, uBox.zw, uRad);
  float dOut = max(0.0, d);

  // Smooth boundary safety margin so flames NEVER crop at the canvas edge
  float mFade = smoothstep(0.0, 38.0, px.x) * smoothstep(sizeCss.x, sizeCss.x - 38.0, px.x)
              * smoothstep(0.0, 48.0, px.y) * smoothstep(sizeCss.y, sizeCss.y - 28.0, px.y);

  // Escalation kicks into overdrive EARLY \u2014 starting right at the 2nd notch (LV.2)!
  float od2 = smoothstep(1.35, 2.05, uLevel); // 0 at LV.1, 1.0 at LV.2+
  float od3 = smoothstep(2.25, 3.00, uLevel); // ramps into ULTRA GOD MODE at LV.3!
  float od  = clamp(od2 * 0.52 + od3 * 0.68, 0.0, 1.2);

  float xLeft = uBox.x - uBox.z;
  float xHot = uParam1;
  float sideReachPad = 24.0 + od2 * 44.0 + od3 * 64.0;
  float xMask = smoothstep(xLeft - sideReachPad, xLeft + 2.0, px.x)
              * smoothstep(xHot + sideReachPad, xHot - 4.0, px.x);
  if (xMask < 0.002) return vec4(0.0);

  float above = max(0.0, -rel.y - uBox.w);
  float below = max(0.0, rel.y - uBox.w);
  float topFace = smoothstep(uBox.w * 0.45, -uBox.w * 0.55, rel.y);
  float t = uTime * uSpeed;

  // Fluid S-curve curl warp: strictly capped so flames stay razor-graphic \u2014 ZERO woodgrain marbling!
  float hotDist = abs(px.x - xHot);
  float hotBoost = exp(-(hotDist * hotDist) / (1050.0 + uLevel * 380.0)) * (0.45 + 0.25 * uParam3);
  float wind = uParam2 * (0.26 + 0.24 * hotBoost);

  float xNorm = clamp(rel.x / max(uBox.z, 1.0), -1.6, 1.6);
  float fanOut = (od2 * 0.10 + od3 * 0.14) * xNorm * above;

  float curlAmp = min(22.0 + 4.0 * od3, 9.0 + above * 0.16);
  float curlX = snoise(vec2(px.x * 0.016, px.y * 0.011 + t * 1.75)) * curlAmp;
  float curlY = snoise(vec2(px.x * 0.017 + 13.7, px.y * 0.012 + t * 1.55)) * min(9.0, 4.5 + above * 0.05);
  vec2 q = vec2(px.x + curlX - above * wind - fanOut, px.y + curlY);

  // Sculptural rolling flame billows (2-octave smooth noise -> sweeping anime tongues!)
  float macroBillow = fbm2(vec2(q.x * 0.013 - t * 0.48, t * 0.85));
  float lickShape   = fbm2(vec2(q.x * 0.031, q.y * 0.014 + t * 2.35));
  float sharpTip    = pow(clamp(fbm2(vec2(q.x * 0.045 + 4.2, q.y * 0.019 + t * 3.0)), 0.0, 1.0), 1.45);

  float fullBarMix = smoothstep(0.85, 1.55, uLevel);
  float leadFocus = mix(exp(-pow(max(0.0, xHot - px.x) / 105.0, 1.5)), 1.0, fullBarMix);
  float edgeTaper = smoothstep(xLeft - (16.0 * od2 + 34.0 * od3), xLeft + 18.0, px.x)
                  * smoothstep(xHot + 16.0 + (22.0 * od2 + 44.0 * od3), xHot - 12.0, px.x);
  float arch = 1.0 - (0.14 * od2 + 0.16 * od3) * clamp(xNorm * xNorm, 0.0, 1.3);

  // Furious reactor throb at LV.2 -> LV.3 ULTRA!
  float pulse = 1.0 + od2 * (0.08 * sin(t * 14.0)) + od3 * (0.15 * sin(t * 19.0) + 0.09 * sin(t * 31.0));

  float localH = uHeight * arch * (0.40 + 0.74 * macroBillow) * (0.50 + 0.90 * lickShape)
               * (1.0 + hotBoost) * pulse * (0.36 + 0.64 * edgeTaper) * (0.30 + 0.70 * leadFocus);

  // MASSIVE blazing wing-jets blasting horizontally & diagonally outward off BOTH rounded caps!
  float capSide = smoothstep(uBox.z - 16.0, uBox.z + 10.0, abs(rel.x));
  float capBand = exp(-pow((rel.y + 4.0 * od3) / (26.0 + 18.0 * od3), 2.0));
  float jetStream = fbm2(vec2(abs(rel.x) * 0.030 - t * (3.6 + 2.2 * od3), rel.y * 0.055 + sign(rel.x) * 4.3));
  float jetTip    = fbm2(vec2(abs(rel.x) * 0.052 - t * 5.2, rel.y * 0.085));
  float capJet = capSide * capBand * ((28.0 + 26.0 * jetStream) * od2 + (46.0 + 44.0 * jetStream * (0.6 + 0.6 * jetTip)) * od3) * pulse;

  // Under-bar blazing flames hugging & licking violently around the underside at LV.2 -> LV.3!
  float underNoise = fbm2(vec2(q.x * 0.044, q.y * 0.035 - t * 3.2));
  float rimBot = (2.6 + uLevel * 1.4 + od2 * 8.0 * underNoise + od3 * 16.0 * underNoise)
               * smoothstep(uBox.w + 8.0 + od2 * 14.0 + od3 * 22.0, -uBox.w * 0.2, rel.y);
  float flameReach = max(rimBot, max(capJet, localH * topFace));

  float rawField = (flameReach - dOut) / max(flameReach, 1.0);
  float tipCarve = smoothstep(0.16, 0.92, above / max(uHeight, 1.0));
  // Voronoi crescent anime flame erosion (matches fire!)
  float vorBar = voronoiF1(vec2(q.x * 0.025, (q.y + t * (82.0 + 48.0 * od)) * 0.021));
  float vorCarve = ((1.0 - vorBar) - 0.52) * (0.42 + 0.38 * tipCarve);
  float field = rawField + ((sharpTip - 0.38) * 0.32 + vorCarve) * max(topFace, capSide * od2);

  // Detached calligraphic teardrop flame droplets flying high out of the inferno
  vec2 dq = vec2(q.x * 0.040, (q.y + t * (62.0 + 45.0 * od)) * 0.025);
  float dropN = snoise(dq);
  float dropZone = (1.0 - smoothstep(uHeight * 0.44, uHeight * 1.65, above))
                 * smoothstep(10.0, 26.0, above) * edgeTaper * topFace;
  if (dropZone > 0.02) {
    float dropField = (dropN - (0.65 - 0.08 * od)) * 3.9;
    field = max(field, mix(-2.0, dropField, dropZone));
  }

  // Internal temperature: white-hot ionized reactor core -> electric neon mid -> saturated primary -> shadow curl tips!
  float contact = exp(-dOut / (8.0 + uLevel * 3.0 + od3 * 8.0)) * (0.44 + 0.56 * topFace + 0.30 * od);
  float innerFlow = fbm2(vec2(q.x * 0.036, q.y * 0.017 + t * 2.9));
  float temp = clamp(field * 0.52 + contact * (0.58 + 0.22 * od) + (innerFlow - 0.46) * 0.28, 0.0, 1.0);

  vec4 res = shadeSakuga(field, temp, dOut, uHeight * (1.35 + 0.45 * od));

  // --- OVERDRIVE VERTICAL KI SPIRES (STARTS AT LV.2, GOES NUCLEAR AT LV.3 ULTRA!) ---
  if (od > 0.02) {
    float sx = (rel.x - fanOut * 0.55) * 0.035 + sin(above * 0.028 + t * 5.8) * 0.24;
    float s1 = pow(clamp(1.0 - abs(snoise(vec2(sx, (px.y + t * (145.0 + 75.0 * od3)) * 0.0042))), 0.0, 1.0), 2.2);
    float s2 = pow(clamp(1.0 - abs(snoise(vec2(sx * 1.95 + 8.7, (px.y + t * (215.0 + 95.0 * od3)) * 0.0062))), 0.0, 1.0), 2.5);
    float spires = max(s1, s2 * 0.88);

    float spireMaxH = uHeight * (1.30 + 0.42 * od3) * arch * (0.52 + 0.68 * s1) * pulse;
    float hMask = smoothstep(spireMaxH, 6.0, above) * smoothstep(2.0, 16.0, above)
                * smoothstep(uBox.z + 32.0 + 36.0 * od3, uBox.z * 0.45, abs(rel.x)) * topFace;

    float spireBody = smoothstep(0.24, 0.50, spires * (0.50 + 0.98 * hMask)) * hMask;
    float spireCore = smoothstep(0.52, 0.76, spires * (0.58 + 0.98 * hMask)) * hMask;
    // Element-reactive overdrive spires (Arcane violet / Thunder cyan-gold / Solar crimson-gold!)
    vec3 spireLow = mix(uOuter, uOuter * 1.18, uDark);
    vec3 spireMid = mix(uMid, mix(uMid, uCore, 0.35), uDark);
    vec3 spireCol = mix(spireLow, spireMid, smoothstep(0.20, 0.56, spires));
    vec3 hotTip   = mix(uCore, vec3(1.0, 0.99, 0.96), 0.55 + od3 * 0.30);
    spireCol = mix(spireCol, hotTip, spireCore * mix(0.75, 1.0, uDark));

    float backGlow = exp(-dOut / (38.0 + 22.0 * od3 + 18.0 * uDark)) * smoothstep(uBox.w + 20.0, -uBox.w, rel.y)
                   * edgeTaper * od * mix(0.28, 0.52, uDark);
    float spireA = clamp(spireBody * mix(0.84, 0.92, uDark) * clamp(od * 1.1, 0.0, 1.0) + backGlow, 0.0, 1.0);
    vec3 backCol = mix(uMid, spireCol, clamp(spireBody * 1.5, 0.0, 1.0));

    float outA = clamp(res.a + spireA * (1.0 - res.a), 0.0, 1.0);
    res.rgb = (res.rgb * res.a + backCol * spireA * (1.0 - res.a)) / max(outA, 0.0001);
    res.a = outA;
  }

  // Rising glowing ember streaks (dense blazing storm from LV.2 -> LV.3!)
  vec2 spGrid = vec2(px.x / (22.0 - 7.0 * clamp(od, 0.0, 1.0)), (px.y + t * (58.0 + 62.0 * od)) / 26.0);
  vec2 si = floor(spGrid), sf = fract(spGrid) - 0.5;
  float sh = hash21(si + vec2(3.1, 7.7));
  if (sh > (0.85 - 0.14 * clamp(od, 0.0, 1.0))) {
    vec2 dp = sf - (vec2(hash21(si + 1.3), hash21(si + 9.1)) - 0.5) * 0.45;
    dp.x += dp.y * (0.20 - 0.14 * clamp(od, 0.0, 1.0));
    float sd = length(vec2(dp.x * 3.2, dp.y * 0.9));
    float sLife = smoothstep(uHeight * (2.0 + 0.6 * od), 8.0, above) * smoothstep(3.0, 14.0, above) * edgeTaper;
    float sp = (1.0 - smoothstep(0.05, 0.15, sd)) * sLife;
    res.rgb = mix(res.rgb, mix(uCore, vec3(1.0), 0.85), sp);
    res.a = max(res.a, sp * 0.98);
  }

  float outsidePill = smoothstep(-1.5, 1.0, d);
  res.a *= outsidePill * xMask * mFade;
  return res;
}

// =========================================================================
// MODE 1: SLEEK SPECTRAL GHOST-FLAME PERIMETER (CHECKBOX OVERDRIVE)
// =========================================================================
vec4 modeSpectralRing(vec2 px, vec2 sizeCss) {
  vec2 rel = px - uBox.xy;
  float d = sdRR(rel, uBox.zw, uRad);
  float dOut = max(0.0, d);
  float mFade = smoothstep(0.0, 12.0, px.x) * smoothstep(sizeCss.x, sizeCss.x - 12.0, px.x)
              * smoothstep(0.0, 14.0, px.y) * smoothstep(sizeCss.y, sizeCss.y - 10.0, px.y);

  float t = uTime * uSpeed;
  float above = max(0.0, -rel.y - uBox.w);
  float topBias = smoothstep(uBox.w * 0.45, -uBox.w * 0.85, rel.y);

  // Smooth calligraphic sway for ghost-flame crest (zero speckled noise!)
  float swayX = snoise(vec2(rel.x * 0.032, rel.y * 0.025 + t * 1.7)) * (7.0 + above * 0.32);
  vec2 q = vec2(rel.x + swayX, rel.y);

  float crestWave = fbm2(vec2(q.x * 0.052, q.y * 0.030 + t * 2.1));
  float centerTaper = exp(-(rel.x * rel.x) / (uBox.z * uBox.z * 1.35));
  float topReach = uHeight * (0.42 + 0.82 * centerTaper) * (0.55 + 0.75 * crestWave);

  // Crisp glowing aura rim hugging all 4 sides, licking slightly upward on sides, clean bottom!
  float rimWob = fbm2(vec2(q.x * 0.06 + q.y * 0.05, t * 2.3));
  float rimWidth = (3.8 + 3.4 * rimWob) * (0.62 + 0.48 * topBias);

  float onSide = smoothstep(uBox.z - 4.0, uBox.z + 2.0, abs(rel.x)) * smoothstep(uBox.w * 0.55, -uBox.w * 0.4, rel.y);
  float sideLick = fbm2(vec2(sign(rel.x) * 2.5, (rel.y + t * 40.0) * 0.055));
  float sideReach = onSide * (4.5 + 8.5 * sideLick);

  float topZone = smoothstep(uBox.z + 10.0, uBox.z * 0.3, abs(rel.x)) * smoothstep(4.0, -uBox.w * 0.5, rel.y);
  float reach = max(rimWidth, max(sideReach, topReach * topZone));

  float field = (reach - dOut) / max(reach, 1.0);
  // Smooth sharp tip pinch on top ghost tongue
  float tipPinch = fbm2(vec2(q.x * 0.068 + 3.1, q.y * 0.036 + t * 2.6));
  field += (tipPinch - 0.46) * (0.24 + 0.28 * smoothstep(4.0, uHeight, above));

  // Clean detached soul teardrop rising cleanly off the crest
  float wispZone = smoothstep(uHeight * 1.75, uHeight * 0.55, above)
                 * smoothstep(10.0, 22.0, above)
                 * smoothstep(uBox.z + 8.0, 0.0, abs(rel.x));
  float wn = snoise(vec2(q.x * 0.068, (q.y + t * 48.0) * 0.048));
  field = max(field, (wn - 0.68) * 3.8 * wispZone - (1.0 - wispZone) * 2.0);

  float contact = exp(-dOut / 5.5);
  float temp = clamp(field * 0.72 + contact * 0.56 + (crestWave - 0.45) * 0.24, 0.0, 1.0);

  vec4 res = shadeSakuga(field, temp, dOut, uHeight * 1.4);
  res.a *= smoothstep(-1.4, 1.0, d) * mFade;
  return res;
}

// =========================================================================
// MODE 2: VERTICAL KI POWER-CHARGE SHROUD (TEXT INPUT & ACTIVE TAB)
// =========================================================================
vec4 modeKiAura(vec2 px, vec2 sizeCss) {
  vec2 rel = px - uBox.xy;
  float d = sdRR(rel, uBox.zw, uRad);
  float dOut = max(0.0, d);
  float mFade = smoothstep(0.0, 14.0, px.x) * smoothstep(sizeCss.x, sizeCss.x - 14.0, px.x)
              * smoothstep(0.0, 18.0, px.y) * smoothstep(sizeCss.y, sizeCss.y - 10.0, px.y);

  float t = uTime * uSpeed;
  float above = max(0.0, -rel.y - uBox.w);
  float topBias = smoothstep(uBox.w * 0.45, -uBox.w * 0.85, rel.y);

  // Smooth calligraphic upward-sweeping ki curtains (arched naturally, ZERO flat top ceiling!)
  float sway = snoise(vec2(rel.x * 0.022, rel.y * 0.014 + t * 1.8)) * (8.0 + above * 0.24);
  vec2 q = vec2(rel.x + sway, rel.y);

  // Natural hero arch: taller irregular pillars across the width, gracefully tapering toward corners
  float xNorm = clamp(rel.x / max(uBox.z + 8.0, 1.0), -1.0, 1.0);
  float arch = 0.52 + 0.48 * (1.0 - xNorm * xNorm * 0.68);
  float pillars = fbm2(vec2(q.x * 0.036, q.y * 0.013 + t * 2.2));
  float streaks = fbm2(vec2(q.x * 0.062 + 7.1, q.y * 0.016 + t * 2.9));

  float topReach = uHeight * arch * (0.42 + 0.88 * pillars) * (0.65 + 0.55 * streaks) * topBias;
  float rimReach = (3.4 + 3.0 * pillars) * (1.0 - smoothstep(-uBox.w * 0.4, uBox.w + 8.0, rel.y));
  float reach = max(rimReach, topReach);

  // Voronoi crescent cel flame carving (matches Tabs & Command Input!)
  float vorKi = voronoiF1(vec2(q.x * 0.032, (q.y + t * 78.0) * 0.024));
  float field = (reach - dOut) / max(reach, 1.0)
              + ((streaks - 0.48) * 0.26 + ((1.0 - vorKi) - 0.52) * 0.44) * topBias;
  float contact = exp(-dOut / 6.0);
  float temp = clamp(field * 0.54 + contact * 0.62 + (streaks - 0.48) * 0.24, 0.0, 1.0);

  vec4 res = shadeSakuga(field, temp, dOut, uHeight * 1.4);

  // Floating ink-rimmed 4-point anime diamond mana sparks rising off the cel ki shroud!
  vec2 spK = vec2(q.x / 26.0, (-rel.y - t * 48.0) / 28.0);
  vec2 ki = floor(spK), kf = fract(spK) - 0.5;
  if (hash21(ki + vec2(5.1, 8.7)) > 0.78) {
    vec2 dp = kf - (hash22(ki + 2.7) - 0.5) * 0.44;
    float dDia = abs(dp.x) * 2.1 + abs(dp.y) * 1.15;
    float sZone = smoothstep(6.0, 22.0, above) * (1.0 - smoothstep(uHeight * 1.0, uHeight * 1.65, above))
                * (1.0 - smoothstep(uBox.z * 0.82, uBox.z * 1.18, abs(rel.x)));
    if (sZone > 0.02) {
      float diaOut = (1.0 - smoothstep(0.14, 0.19, dDia)) * sZone;
      float diaIn  = (1.0 - smoothstep(0.07, 0.11, dDia)) * sZone;
      vec3 cInkK = mix(uRim * 0.72, uRim * 0.34, uDark);
      vec3 dCol = mix(cInkK, mix(uMid, vec3(1.0), 0.72), diaIn);
      res.rgb = mix(res.rgb, dCol, diaOut);
      res.a = clamp(res.a + diaOut * (1.0 - res.a), 0.0, 1.0);
    }
  }

  res.a *= smoothstep(-1.2, 1.1, d) * mFade;
  return res;
}

// =========================================================================
// MODE 3: REAL-TIME DUAL ENERGY BEAM CLASH (SLIDER)
// =========================================================================
// =========================================================================
// MODE 3: REAL-TIME DUAL ENERGY BEAM CLASH (CONCEPT A \xB7 SLIDER)
// Left = Electric Cyan-Blue beam flowing RIGHTWARD
// Right = Blazing Solar Crimson-Gold beam flowing LEFTWARD
// uLevel: 0.0 (Deadlock) -> 1.0 (Overpowering) -> 2.0 (Beam Break Finish!)
// uParam1: clash X (CSS px), uParam2: push (-1..1), uParam3: surge (0..1.6)
// =========================================================================
vec4 modeBeamClash(vec2 px, vec2 sizeCss) {
  float cx = uParam1;
  float cy = uBox.y;
  float x0 = uBox.x - uBox.z;
  float x1 = uBox.x + uBox.z;
  float push = clamp(uParam2, -1.0, 1.0);
  float surge = clamp(uParam3, 0.0, 1.6);
  float ovp = smoothstep(0.18, 0.95, uLevel); // 0->1 overpowering
  float brk = smoothstep(1.15, 2.00, uLevel); // 0->1 BEAM BREAK FINISH!
  float t = uTime * uSpeed;

  // Generous self-contained feather so beams & explosions NEVER crop on canvas edges
  float mFade = smoothstep(0.0, 44.0, px.x) * smoothstep(sizeCss.x, sizeCss.x - 44.0, px.x)
              * smoothstep(0.0, 38.0, px.y) * smoothstep(sizeCss.y, sizeCss.y - 38.0, px.y);

  float dy = px.y - cy;
  float ady = abs(dy);
  float dx = px.x - cx;

  // Parabolic bow-shock curve bending violently away from the overpowering beam
  float bowOffset = (dy * dy) * (-0.011 * push * (1.0 + 0.5 * ovp) + 0.002 * sin(t * 16.0));
  float seamDx = dx - bowOffset;
  float nearCore = exp(-(seamDx * seamDx) / (1550.0 + 900.0 * ovp));
  float pulse = 1.0 + ovp * 0.07 * sin(t * 18.0) + brk * (0.14 * sin(t * 25.0) + 0.08 * sin(t * 39.0));

  float cyanWin = smoothstep(0.05, 0.45, push);
  float redWin  = smoothstep(-0.05, -0.45, push);

  // When BEAM BREAK hits at right cap (cyanWin) or left cap (redWin), super-beam blasts PAST the rail!
  float blastReachR = 118.0 * brk * cyanWin;
  float blastReachL = 118.0 * brk * redWin;

  // --- LEFT BEAM: Electric Cyan-Blue flowing RIGHTWARD (tapered aerodynamic anime spear tips!) ---
  float tipLx = x0 - 44.0;
  float uTipL = clamp((px.x - tipLx) / 92.0, 0.0, 1.0);
  float pointL = pow(uTipL, 0.72); // smooth pointed spear cone from 0px tip to full beam body!
  float uBlastR = clamp((x1 + blastReachR - px.x) / max(42.0, blastReachR * 0.92), 0.0, 1.0);
  float pointBlastR = mix(1.0, pow(uBlastR, 0.72), brk * cyanWin);
  float endTaperL = pointL * pointBlastR;

  float leftActive = smoothstep(tipLx - 2.0, tipLx + 4.0, px.x)
                   * mix(1.0 - smoothstep(-5.0, 10.0, seamDx), 1.0 - smoothstep(x1 + blastReachR - 4.0, x1 + blastReachR + 4.0, px.x), brk * cyanWin);
  float nL1 = fbm2(vec2(px.x * 0.022 - t * (6.2 + 3.8 * ovp + 2.8 * brk), dy * 0.055));
  float nL2 = fbm2(vec2(px.x * 0.042 - t * (9.5 + 4.5 * brk), dy * 0.088 + (nL1 - 0.5) * 0.85));
  float baseL = (11.5 + 3.5 * surge + 6.8 * ovp * cyanWin + 12.0 * brk * cyanWin + 6.5 * nearCore * (1.0 - brk * 0.5)) * pulse;
  float halfHL = baseL * (0.76 + 0.44 * nL1) * endTaperL;
  halfHL += exp(-pow(max(0.0, -seamDx) / 34.0, 1.5)) * (8.0 + 8.0 * surge + 6.0 * ovp) * nL2 * (1.0 - brk * 0.5) * endTaperL;
  // Crisp contained cap flare where the beam blows out the endcap!
  float capFlareR = exp(-pow((px.x - x1) / 36.0, 2.0)) * exp(-ady / 44.0) * brk * cyanWin * (18.0 + 12.0 * nL2) * pointBlastR;
  halfHL += capFlareR;
  float safeHL = max(halfHL, 0.35);
  float fieldL = (halfHL - ady) / safeHL + (nL2 - 0.48) * (0.22 + 0.10 * ovp) * smoothstep(0.08, 0.45, endTaperL);
  // Keep pointed spear tips razor-clean with crisp outline
  float tipCleanL = smoothstep(0.02, 0.12, endTaperL);
  float maskL = smoothstep(-0.05, 0.05, fieldL) * leftActive * tipCleanL;
  float coreL = smoothstep(0.30, 0.70, fieldL + (1.0 - ady / max(safeHL * 0.58, 0.35)) * 0.48) * leftActive * tipCleanL;
  float hotL  = smoothstep(0.66, 0.90, fieldL + exp(-ady / (4.4 + 3.6 * brk * cyanWin)) * 0.62) * leftActive * tipCleanL;

  vec3 colL = mix(vec3(0.08, 0.34, 0.98), vec3(0.14, 0.88, 1.0), smoothstep(0.16, 0.52, fieldL + nL1 * 0.22));
  // At BEAM BREAK, add incandescent golden-white energy edge inside the cyan energy blast!
  colL = mix(colL, vec3(1.0, 0.86, 0.32), brk * cyanWin * smoothstep(x1 - 22.0, x1 + 48.0, px.x) * (1.0 - coreL) * 0.55);
  colL = mix(colL, vec3(0.78, 0.98, 1.0), coreL);
  colL = mix(colL, vec3(1.0, 1.0, 1.0), hotL);
  colL = mix(colL, vec3(0.05, 0.10, 0.34), maskL * (1.0 - smoothstep(0.03, 0.13, fieldL)) * mix(0.62, 0.34, uDark));
  float haloL = (1.0 - maskL) * exp(-max(0.0, -fieldL) * mix(5.4, 3.2, uDark)) * exp(-ady / 54.0) * leftActive * endTaperL * mix(0.24 + 0.12 * brk, 0.64, uDark);

  // --- RIGHT BEAM: Blazing Solar Crimson-Gold flowing LEFTWARD (tapered aerodynamic anime spear tips!) ---
  float tipRx = x1 + 44.0;
  float uTipR = clamp((tipRx - px.x) / 92.0, 0.0, 1.0);
  float pointR = pow(uTipR, 0.72);
  float uBlastL = clamp((px.x - (x0 - blastReachL)) / max(42.0, blastReachL * 0.92), 0.0, 1.0);
  float pointBlastL = mix(1.0, pow(uBlastL, 0.72), brk * redWin);
  float endTaperR = pointR * pointBlastL;

  float rightActive = (1.0 - smoothstep(tipRx - 4.0, tipRx + 2.0, px.x))
                    * mix(smoothstep(-10.0, 5.0, seamDx), smoothstep(x0 - blastReachL - 4.0, x0 - blastReachL + 4.0, px.x), brk * redWin);
  // Suppress losing beam completely during opponent's BEAM BREAK
  leftActive  *= (1.0 - brk * redWin);
  rightActive *= (1.0 - brk * cyanWin);

  float nR1 = fbm2(vec2(px.x * 0.022 + t * (6.2 + 3.8 * ovp + 2.8 * brk), dy * 0.055 + 7.3));
  float nR2 = fbm2(vec2(px.x * 0.042 + t * (9.5 + 4.5 * brk), dy * 0.088 + (nR1 - 0.5) * 0.85));
  float baseR = (11.5 + 3.5 * surge + 6.8 * ovp * redWin + 12.0 * brk * redWin + 6.5 * nearCore * (1.0 - brk * 0.5)) * pulse;
  float halfHR = baseR * (0.76 + 0.44 * nR1) * endTaperR;
  halfHR += exp(-pow(max(0.0, seamDx) / 34.0, 1.5)) * (8.0 + 8.0 * surge + 6.0 * ovp) * nR2 * (1.0 - brk * 0.5) * endTaperR;
  float capFlareL = exp(-pow((px.x - x0) / 36.0, 2.0)) * exp(-ady / 44.0) * brk * redWin * (18.0 + 12.0 * nR2) * pointBlastL;
  halfHR += capFlareL;
  float safeHR = max(halfHR, 0.35);
  float fieldR = (halfHR - ady) / safeHR + (nR2 - 0.48) * (0.22 + 0.10 * ovp) * smoothstep(0.08, 0.45, endTaperR);
  float tipCleanR = smoothstep(0.02, 0.12, endTaperR);
  float maskR = smoothstep(-0.05, 0.05, fieldR) * rightActive * tipCleanR;
  float coreR = smoothstep(0.30, 0.70, fieldR + (1.0 - ady / max(safeHR * 0.58, 0.35)) * 0.48) * rightActive * tipCleanR;
  float hotR  = smoothstep(0.66, 0.90, fieldR + exp(-ady / (4.4 + 3.6 * brk * redWin)) * 0.62) * rightActive * tipCleanR;

  vec3 colR = mix(vec3(0.92, 0.09, 0.32), vec3(1.0, 0.70, 0.12), smoothstep(0.16, 0.52, fieldR + nR1 * 0.22));
  colR = mix(colR, vec3(1.0, 0.95, 0.58), coreR);
  colR = mix(colR, vec3(1.0, 0.995, 0.96), hotR);
  colR = mix(colR, vec3(0.30, 0.04, 0.12), maskR * (1.0 - smoothstep(0.03, 0.13, fieldR)) * mix(0.62, 0.34, uDark));
  float haloR = (1.0 - maskR) * exp(-max(0.0, -fieldR) * mix(5.4, 3.2, uDark)) * exp(-ady / 54.0) * rightActive * endTaperR * mix(0.24 + 0.12 * brk, 0.64, uDark);

  // --- CLASH CORE REACTOR ORB / SHATTERED CAP EXPLOSION CORE ---
  float orbX = mix(cx, cyanWin > 0.5 ? x1 + 2.0 : x0 - 2.0, brk);
  vec2 cRel = px - vec2(orbX, cy);
  float r = length(cRel);
  float ang = atan(cRel.y, cRel.x);
  float spikes = ridged2(vec2(cos(ang) * 2.2 + t * 2.6, sin(ang) * 2.2 - t * 2.2));
  float clashR = (18.0 + 5.5 * surge + 7.5 * ovp + 18.0 * brk) * (0.78 + 0.46 * spikes) * pulse;
  float coreField = (clashR - r) / max(clashR, 1.0);
  float coreBody = smoothstep(-0.05, 0.05, coreField);
  float coreWhite = smoothstep(0.24, 0.60, coreField);
  float sideMix = smoothstep(-6.0, 6.0, seamDx);
  vec3 clashCyan = vec3(0.18, 0.86, 1.0);
  vec3 clashGold = vec3(1.0, 0.62, 0.14);
  vec3 sphereEdge = mix(mix(clashCyan, clashGold, sideMix), cyanWin > 0.5 ? vec3(1.0, 0.78, 0.22) : vec3(1.0, 0.34, 0.18), brk);
  vec3 sphereCol = mix(sphereEdge, vec3(1.0, 0.995, 0.95), coreWhite);
  sphereCol = mix(sphereCol, mix(vec3(0.07, 0.16, 0.45), vec3(0.36, 0.05, 0.18), sideMix),
                  coreBody * (1.0 - smoothstep(0.04, 0.14, coreField)) * mix(0.44, 0.08, uDark));
  float sphereHalo = (1.0 - coreBody) * exp(-max(0.0, -coreField) * mix(4.8, 2.8, uDark)) * exp(-r / 68.0) * mix(0.32 + 0.16 * brk, 0.74, uDark);

  float aL = clamp(maskL + haloL, 0.0, 1.0);
  vec3 rgbL = (colL * maskL + vec3(0.16, 0.72, 1.0) * haloL) / max(aL, 0.0001);
  float aR = clamp(maskR + haloR, 0.0, 1.0);
  vec3 rgbR = (colR * maskR + vec3(1.0, 0.48, 0.16) * haloR) / max(aR, 0.0001);

  float wL = aL * (1.0 - sideMix * 0.5 * (1.0 - brk));
  float wR = aR * (0.5 + sideMix * 0.5);
  float beamA = clamp(aL + aR * (1.0 - aL * 0.6), 0.0, 1.0);
  vec3 beamRgb = (rgbL * wL + rgbR * wR) / max(wL + wR, 0.0001);

  float aS = clamp(coreBody + sphereHalo, 0.0, 1.0);
  vec3 rgbS = (sphereCol * coreBody + sphereEdge * sphereHalo) / max(aS, 0.0001);

  float outA = clamp(aS + beamA * (1.0 - coreBody), 0.0, 1.0);
  vec3 outRgb = mix(beamRgb, rgbS, clamp(coreBody + sphereHalo * (1.0 - beamA * 0.5), 0.0, 1.0));
  return vec4(outRgb, outA * mFade);
}

// =========================================================================
// MODE 4: CONCEPT B \xB7 SINGULARITY HOLD (SELF-CONTAINED ZERO-CROP VORTEX & FLAME RING)
// uLevel: hold progress 0..1 (0..0.36 Awakening golden-crimson flames -> 0.36..1.0 Gravity Implosion)
// uParam1: blast 0..1 (Domain Detonation starburst & dome)
// =========================================================================
vec4 modeSealVortex(vec2 px, vec2 sizeCss) {
  vec2 rel = px - uBox.xy;
  float r = length(rel);
  float maxR = min(sizeCss.x, sizeCss.y) * 0.45;
  float ringR = uBox.z; // ~66px golden arcane ring radius
  float prog = clamp(uLevel, 0.0, 1.0);
  float blast = clamp(uParam1, 0.0, 1.0);
  float t = uTime * uSpeed;

  // Strict radial safety feather so ZERO glow or flame ever touches the canvas edge
  float env = smoothstep(maxR, maxR * 0.62, r);
  if (env < 0.002) return vec4(0.0);

  vec4 res = vec4(0.0);

  if (prog > 0.005 && blast < 0.85) {
    float chargeVis = smoothstep(0.0, 0.08, prog) * (1.0 - blast);
    float imp = smoothstep(0.32, 0.56, prog); // 0 = Awakening flame ring, 1 = Gravity Implosion
    float pinch = smoothstep(0.88, 1.0, prog);
    float ang = atan(rel.y, rel.x);

    // --- STAGE 1: ELEMENT-SYNCED VORONOI CEL CURLING FLAMES AROUND THE RUNES ---
    float flameFade = (1.0 - imp * 0.72) * chargeVis;
    if (flameFade > 0.01) {
      float swirlDist = r - ringR;
      float curlA = ang - t * 1.35 - max(0.0, swirlDist) * 0.026;
      float lick1 = fbm2(vec2(cos(curlA) * 1.85 + t * 0.65, sin(curlA) * 1.85 - t * 0.72));
      float lick2 = fbm2(vec2(cos(curlA * 2.0 + 2.4) * 2.1 - t * 1.05, sin(curlA * 2.0) * 2.1 + t * 0.85));
      float vorS = voronoiF1(vec2(cos(curlA) * 3.1 + t * 0.9, sin(curlA) * 3.1 - t * 0.9));
      float flameReach = (28.0 + 20.0 * smoothstep(0.0, 0.35, prog)) * (0.44 + 0.96 * lick1 * lick2);
      float outerBand = (flameReach - max(0.0, swirlDist)) / max(flameReach, 1.0);
      float innerCut = smoothstep(ringR - 12.0, ringR - 2.0, r);
      float fField = (outerBand + (lick2 - 0.44) * 0.36 + ((1.0 - vorS) - 0.52) * 0.44) * innerCut - (1.0 - innerCut) * 1.8;
      float fTemp = clamp(fField * 0.56 + exp(-abs(swirlDist) / 10.0) * 0.68, 0.0, 1.0);
      vec4 fRes = shadeSakuga(fField, fTemp, max(0.0, swirlDist), 56.0);
      fRes.a *= flameFade * env;
      res = fRes;
    }

    // --- STAGE 2: SELF-CONTAINED INWARD GRAVITY SINGULARITY VORTEX (Element-Synced!) ---
    if (imp > 0.01) {
      vec2 pillRel = rel / vec2(1.56, 0.84);
      float pr = length(pillRel);
      float swirlAng = atan(pillRel.y, pillRel.x) + log(max(pr, 16.0)) * (2.6 + imp * 1.6) + t * (4.4 + imp * 3.8);
      vec2 sp = vec2(cos(swirlAng), sin(swirlAng)) * (2.2 + (pr / maxR) * 3.0);
      float wisp = fbm2(sp + vec2(t * 1.2, -t * 0.9));
      float reach = mix(ringR * 1.56, ringR * 0.98, pinch);
      float band = smoothstep(ringR * 0.44, ringR * 0.84, pr) * (1.0 - smoothstep(ringR * 0.78, reach, pr));
      float vField = (band * (0.58 + 0.88 * wisp) - 0.32) * 2.5;
      float vBody = smoothstep(-0.06, 0.06, vField);
      float armPhase = sin(swirlAng * 2.0);
      vec3 vCol = mix(uOuter, uMid, smoothstep(-0.25, 0.25, armPhase));
      vCol = mix(uRim * 1.25, vCol, smoothstep(0.18, 0.72, vField));
      vCol = mix(vCol, mix(uCore, vec3(1.0), 0.75), smoothstep(0.68, 0.96, vField) * 0.60 + pinch * 0.45);
      float vHalo = exp(-abs(pr - ringR * 0.86) / (14.0 + 8.0 * imp)) * (0.24 + 0.30 * imp) * mix(0.30, 0.72, uDark);
      float va = clamp((vBody * mix(0.46, 0.62, uDark) + vHalo) * imp * chargeVis * env, 0.0, 0.90);
      vec3 vrgb = mix(uOuter, vCol, clamp(vBody + 0.35, 0.0, 1.0));
      res.rgb = mix(res.rgb, vrgb, va);
      res.a = clamp(res.a + va * (1.0 - res.a * 0.50), 0.0, 1.0);
    }
  }

  // --- STAGE 3: SELF-CONTAINED DOMAIN DETONATION STARBURST & ENERGY DOME (Element-Synced!) ---
  if (blast > 0.001) {
    float ease = 1.0 - pow(1.0 - blast, 3.0);
    float domeR = mix(ringR * 0.72, maxR * 0.86, ease);
    float fade = 1.0 - smoothstep(0.38, 1.0, blast);
    float ang = atan(rel.y, rel.x);
    float edgeNoise = snoise(vec2(cos(ang) * 3.6, sin(ang) * 3.6 + t * 5.0)) * 3.5 * (1.0 - blast * 0.5);
    float rd = r + edgeNoise;

    float shell = exp(-abs(rd - domeR) / (7.0 + 9.0 * (1.0 - blast)));
    float innerGlow = exp(-r / (52.0 * (1.0 - blast * 0.45))) * (1.0 - blast * 0.7);
    vec3 domeCol = mix(uOuter, uMid, smoothstep(0.25, 0.75, shell + innerGlow));
    domeCol = mix(domeCol, mix(uCore, vec3(1.0), 0.85), smoothstep(0.45, 0.88, shell + innerGlow));
    float domeA = clamp((shell * 0.92 + innerGlow * 0.78) * fade * env, 0.0, 1.0);

    res.rgb = mix(res.rgb, domeCol, domeA);
    res.a = clamp(res.a + domeA * (1.0 - res.a * 0.35), 0.0, 1.0);
  }
  return res;
}

// =========================================================================
// MODE 5: RADIAL FINISHING-BLOW KI FLARE BURST (UNLEASH PRIMARY BUTTON)
// =========================================================================
vec4 modeBurstFlare(vec2 px, vec2 sizeCss) {
  vec2 rel = px - uBox.xy;
  float r = length(rel);
  float maxR = min(sizeCss.x, sizeCss.y) * 0.48;
  float k = clamp(uParam1, 0.0, 1.0);
  float t = uTime * uSpeed;

  float env = smoothstep(maxR, maxR * 0.65, r);
  if (env < 0.002 || k <= 0.001 || k >= 0.999) return vec4(0.0);

  float ang = atan(rel.y, rel.x);
  float easeOut = 1.0 - pow(1.0 - k, 3.0);
  float fade = 1.0 - smoothstep(0.48, 1.0, k);

  float petals = ridged2(vec2(cos(ang) * 3.4, sin(ang) * 3.4) + vec2(r * 0.014 - k * 3.2, t * 0.4));
  float sub    = fbm2(vec2(cos(ang) * 5.2 + 4.1, sin(ang) * 5.2) - vec2(k * 3.6));

  float outerR = mix(26.0, maxR * 0.96, easeOut) * (0.64 + 0.62 * petals);
  float innerHole = mix(0.0, maxR * 0.56, smoothstep(0.18, 0.95, k)) * (0.80 + 0.32 * sub);

  float field = min((outerR - r) / max(outerR, 1.0), (r - innerHole) / max(outerR * 0.4, 1.0));
  field += (petals - 0.5) * 0.38;

  float temp = clamp(field * 0.72 + (1.0 - k) * 0.52 + (sub - 0.45) * 0.28, 0.0, 1.0);
  vec4 res = shadeSakuga(field, temp, max(0.0, r - outerR * 0.5), maxR * 0.5);
  res.a *= fade * env;
  return res;
}

// =========================================================================
// MODE 6: UPGRADE 01 \xB7 RISING 3-BAND STEPPED CEL-ERODED KI AURA (CONTROL 01)
// Inspired by IRCSS/Stylized-Sword-Aura & GDQuest/godot-shaders:
// Voronoi-eroded organic rising anime flame tongues with crisp 3-band stepped
// cel shading, bold dark-ink calligraphic outline, and detached diamond sparks.
// =========================================================================
vec4 modeCelKiFlame(vec2 px, vec2 sizeCss) {
  vec2 rel = px - uBox.xy;
  float dPill = sdRR(rel, uBox.zw, uRad);
  float t = uTime * uSpeed;
  float lvl = clamp(uLevel, 0.25, 1.65);

  // Soft canvas margin fade so curling tips never clip cleanly
  float mFade = smoothstep(0.0, 18.0, px.x) * (1.0 - smoothstep(sizeCss.x - 18.0, sizeCss.x, px.x))
              * smoothstep(0.0, 22.0, px.y) * (1.0 - smoothstep(sizeCss.y - 12.0, sizeCss.y, px.y));
  if (mFade < 0.002) return vec4(0.0);

  // Coordinate measured upward from the pill top lip (yUp = 0 at pill center, > hh above pill)
  float yUp = -rel.y;
  float above = max(0.0, yUp - uBox.w * 0.45);
  float flameH = uHeight * (0.72 + 0.46 * lvl);
  float hNorm = above / max(flameH, 1.0);

  // Sculptural multi-fingered S-curve flame sway + curling tips (closer to
  float sway = snoise(vec2(rel.x * 0.017, yUp * 0.015 - t * 2.2)) * (13.0 + above * 0.28)
             + sin(yUp * 0.055 - t * 4.9) * (4.5 + above * 0.10);
  float xTaper = 1.0 + hNorm * 0.68;
  vec2 q = vec2((rel.x + sway) * xTaper, yUp);

  // Hero multi-tongue flame crown: tall curling central spire + twin flanking curling hook tongues!
  float xHalf = uBox.z * (0.96 + 0.08 * lvl);
  float xEnv = 1.0 - pow(abs(q.x) / max(xHalf, 1.0), 1.85);
  float centralArch = exp(-pow(q.x / (xHalf * 0.42), 2.0)) * 0.56;
  float sideTongues = exp(-pow((abs(q.x) - xHalf * 0.58) / (xHalf * 0.22), 2.0)) * 0.40;

  // Dual-scale Voronoi + scrolling FBM cel erosion (carves dramatic concave anime flame bites & curling fingers!)
  float vor1 = voronoiF1(vec2(q.x * 0.026, (yUp - t * 82.0) * 0.020));
  float vor2 = voronoiF1(vec2(q.x * 0.044 + 4.3, (yUp - t * 116.0) * 0.032));
  float fbm  = fbm2(vec2(q.x * 0.030 + 3.1, (yUp - t * 94.0) * 0.023));
  float erode = (1.0 - vor1) * 0.52 + (1.0 - vor2) * 0.24 + fbm * 0.42;

  // Smooth vertical reach profile (ZERO hard box cutoff, ZERO side horizontal smudge!)
  float horizEnv = 1.0 - smoothstep(xHalf * 0.78, xHalf * 1.08, abs(rel.x));
  float maxReach = flameH * clamp(xEnv * 0.58 + centralArch + sideTongues, 0.0, 1.36) * horizEnv;
  float baseField = (maxReach - above) / max(flameH * 0.44, 1.0);
  float erodeMask = smoothstep(0.05, 0.30, hNorm);
  float field = baseField + (erode - 0.55) * (0.58 + 0.56 * erodeMask) * horizEnv;
  // Pull far-side pixels cleanly negative so no horizontal ink smudge ever appears off-shoulder!
  field = mix(-2.2, field, smoothstep(0.02, 0.22, horizEnv));

  // Crisp bottom hug so flame wraps around pill shoulders without spilling below bottom edge
  float belowCut = smoothstep(-uBox.w * 0.25, uBox.w * 0.62, yUp);
  field = mix(-2.2, field, belowCut);

  // Detached curling upper flame wisp tongue floating cleanly above the peak!
  float wispMask = (1.0 - smoothstep(flameH * 0.72, flameH * 1.55, above)) * horizEnv * belowCut;
  if (wispMask > 0.01) {
    float wispY = yUp - (uBox.w + flameH * 0.98);
    float wispX = rel.x + sin(t * 2.8) * 9.0 + sway * 0.55;
    float wispR = length(vec2(wispX * 1.55, wispY * 0.66));
    float wispN = snoise(vec2(wispX * 0.05, (wispY - t * 55.0) * 0.04));
    float wispField = (16.0 * lvl - wispR) / 14.0 + wispN * 0.45;
    field = max(field, mix(-2.2, wispField, wispMask));
  }

  // --- RAZOR-SHARP 4-TIER STEPPED CEL SHADING + DEEP SHADOW CURL + BOLD DARK-INK OUTLINE ---
  float aa = 0.028;
  float outerMask = smoothstep(-aa, aa, field);
  // Crisp anime sumi/deep-indigo ink outline around the outer silhouette!
  float inkWidth = mix(0.115, 0.10, uDark);
  float innerBody = smoothstep(inkWidth - aa, inkWidth + aa, field);

  // Stepped internal temperature (deep shadow outer curl tips -> royal primary -> vivid neon mid -> jagged white mini-flame!)
  float lipHeat = exp(-above / max(flameH * 0.26, 1.0)) * (1.0 - smoothstep(xHalf * 0.10, xHalf * 0.84, abs(rel.x)));
  float coreCurl = fbm2(vec2(q.x * 0.040 + 7.4, (yUp - t * 124.0) * 0.032));
  float temp = clamp(field * 0.36 + lipHeat * 0.78 + (coreCurl - 0.48) * 0.28, 0.0, 1.0);

  float bandPri = smoothstep(0.16, 0.21, temp);
  float bandMid = smoothstep(0.42, 0.47, temp);
  float bandHot = smoothstep(0.76, 0.81, temp);

  vec3 cDeep  = mix(uOuter * 0.58, mix(uRim * 0.90, uOuter * 0.62, 0.55), uDark);
  vec3 cOuter = mix(uOuter * 0.94, uOuter * 1.12, uDark);
  vec3 cMid   = uMid;
  vec3 cHot   = mix(uCore, vec3(1.0, 0.996, 0.99), 0.90);
  vec3 cInk   = mix(uRim * 0.72, uRim * 0.32, uDark);

  vec3 bodyCol = mix(cDeep, cOuter, bandPri);
  bodyCol = mix(bodyCol, cMid, bandMid);
  bodyCol = mix(bodyCol, cHot, bandHot);
  vec3 fillCol = mix(cInk, bodyCol, innerBody);

  // Subtle luminous optical outer aura ONLY behind the dark-ink contour (strictly bounded horizontally!)
  float outside = max(0.0, -field);
  float glowFall = exp(-outside * mix(6.2, 3.4, uDark)) * (1.0 - smoothstep(0.0, flameH * 1.45, above)) * belowCut * horizEnv;
  float glowA = (1.0 - outerMask) * glowFall * mix(0.18, 0.56, uDark);
  vec3 glowCol = mix(uOuter, uMid, 0.55);

  float a = clamp(outerMask + glowA * (1.0 - outerMask), 0.0, 1.0);
  vec3 rgb = (fillCol * outerMask + glowCol * glowA * (1.0 - outerMask)) / max(a, 0.0001);

  // --- DETACHED 4-POINT ANIME DIAMOND MANA SPARKS FLOATING AROUND THE FLAME! ---
  vec2 spGrid = vec2((rel.x + sway * 0.35) / 28.0, (yUp - t * 52.0) / 30.0);
  vec2 si = floor(spGrid), sf = fract(spGrid) - 0.5;
  float sh = hash21(si + vec2(4.7, 9.3));
  if (sh > 0.76) {
    vec2 jitter = (hash22(si + vec2(1.9, 6.1)) - 0.5) * 0.46;
    vec2 dp = sf - jitter;
    float dDia = abs(dp.x) * 2.15 + abs(dp.y) * 1.12;
    float sR = 0.14 + 0.10 * hash21(si + vec2(2.3, 5.1));
    float sZone = smoothstep(8.0, 28.0, above) * (1.0 - smoothstep(flameH * 1.15, flameH * 1.65, above))
                * (1.0 - smoothstep(xHalf * 0.85, xHalf * 1.42, abs(rel.x)));
    if (sZone > 0.02) {
      float diaOut = (1.0 - smoothstep(sR - 0.025, sR + 0.025, dDia)) * sZone;
      float diaIn  = (1.0 - smoothstep(sR * 0.58 - 0.02, sR * 0.58 + 0.02, dDia)) * sZone;
      vec3 diaCol  = mix(cInk, mix(uMid, vec3(1.0), 0.65), diaIn);
      float outA = clamp(a + diaOut * (1.0 - a), 0.0, 1.0);
      rgb = mix(rgb, diaCol, diaOut);
      a = outA;
    }
  }

  // Cleanly mask out the pill interior so the flame emerges seamlessly from behind the Obsidian rim
  float outPill = smoothstep(-2.0, 1.2, dPill);
  a *= outPill * mFade;
  return vec4(rgb, a);
}

// =========================================================================
// MODE 8: UPGRADE 03 \xB7 TAPERED UV-SCROLLED ELEMENTAL BRUSH RIBBONS
// Inspired by AvatarCastingAbilitiesThreeJS & stylized-components:
// Sweeping tilted elliptical calligraphic brushstroke wrapping around Obsidian UI
// pills (02 Slider, 05 Toggle, 06 Tabs) with Arcane Void Swirl (0), Thunder
// Zigzag Lightning Vein (1), or Solar Fire Tongues (2) + sumi ink rim.
// uParam1 = sweep phase/intensity (0..1), uParam2 = style (0=arcane,1=thunder,2=solar),
// uParam3 = depth pass (0=full with pill-front cut, -1=back, +1=front)
// =========================================================================
vec4 modeBrushRibbon(vec2 px, vec2 sizeCss) {
  vec2 rel = px - uBox.xy;
  float dPill = sdRR(rel, uBox.zw, uRad);
  float t = uTime * uSpeed;
  float lvl = clamp(uLevel, 0.0, 1.5);
  float style = uParam2;

  float mFade = smoothstep(0.0, 16.0, px.x) * (1.0 - smoothstep(sizeCss.x - 16.0, sizeCss.x, px.x))
              * smoothstep(0.0, 16.0, px.y) * (1.0 - smoothstep(sizeCss.y - 16.0, sizeCss.y, px.y));
  if (mFade < 0.002 || lvl < 0.01) return vec4(0.0);

  // Tilted 3D elliptical brushstroke orbit wrapping organically around the Obsidian Glass pill
  float tilt = -0.26;
  float ct = cos(tilt), st = sin(tilt);
  vec2 rp = vec2(rel.x * ct - rel.y * st, rel.x * st + rel.y * ct);

  float rx = max(uBox.z + 24.0, 48.0);
  float ry = max(uBox.w + 26.0, 34.0);
  vec2 ep = vec2(rp.x / rx, rp.y / ry);
  float eRad = length(ep);
  float ang = atan(ep.y, ep.x); // -PI..PI

  // Quick reject far from orbital band
  if (eRad < 0.35 || eRad > 1.72) return vec4(0.0);

  // Continuous sweeping arc head rotating smoothly (or surging faster on interaction uParam1!)
  float sweepHead = -t * (1.55 + uParam1 * 2.2);
  // Arc coordinate uArc in [0..1] along the 285-degree calligraphic stroke
  float dAng = mod(ang - sweepHead + 6.2831853, 6.2831853);
  float arcSpan = 4.95; // ~284 deg open calligraphic C-sweep (leaving a dramatic breathing gap!)
  float uArc = dAng / arcSpan;
  float inArc = smoothstep(0.0, 0.05, uArc) * (1.0 - smoothstep(0.95, 1.0, uArc));

  // Tapered calligraphic brush width: needle tail -> sweeping crest -> razor-whip leading tip!
  float taper = pow(sin(clamp(uArc, 0.0, 1.0) * 3.14159265), 0.70) * inArc;

  // Approximate Euclidean distance to ellipse curve (strictly bounded by eRad!)
  vec2 grad = vec2(ep.x / rx, ep.y / ry);
  float distToArc = (eRad - 1.0) / max(length(grad), 1e-4);

  // Organic calligraphic edge modulation per element style!
  float scrollU = uArc * 5.2 - t * 2.6;
  float edgeNoise = fbm2(vec2(scrollU * 1.4, distToArc * 0.05 + 2.3));
  float lick = 0.0;
  if (style > 1.5) {
    // Solar: curling stepped fire tongues licking off outer edge!
    float flameLick = fbm2(vec2(scrollU * 2.2, (distToArc - t * 22.0) * 0.055));
    lick = smoothstep(0.42, 0.85, flameLick) * 9.5 * smoothstep(-2.0, 8.0, distToArc);
  } else if (style > 0.5) {
    // Thunder: sharp angular electric notch spurs!
    float jag = abs(snoise(vec2(scrollU * 3.6, 1.7)));
    lick = smoothstep(0.55, 0.92, jag) * 5.2;
  } else {
    // Arcane Void: silky trailing speed-whip split strands!
    float silk = fbm2(vec2(scrollU * 1.9, distToArc * 0.08));
    lick = (silk - 0.45) * 6.5;
  }

  float halfW = (11.5 * lvl) * taper + lick * taper;
  float ribField = (halfW - abs(distToArc)) / max(halfW + 3.0, 1.0);

  // Secondary delicate trailing whip filament offset cleanly outside the main brush sweep!
  float distWhip = distToArc - (7.5 + 3.5 * sin(scrollU * 2.2));
  float whipW = (2.8 * lvl) * pow(sin(clamp(uArc * 1.08 - 0.04, 0.0, 1.0) * 3.14159265), 0.9) * inArc;
  float whipField = (whipW - abs(distWhip)) / max(whipW + 2.0, 1.0);
  float field = max(ribField, whipField * 0.85);

  float aa = 0.05;
  float outerMask = smoothstep(-aa, aa, field);
  // Bold Japanese calligraphy sumi-ink outline on EVERY ribbon edge (crisp on Paper & Dark!)
  float inkT = mix(0.20, 0.14, uDark);
  float innerBody = smoothstep(inkT - aa, inkT + aa, field);
  vec3 cInk = mix(vec3(0.08, 0.06, 0.12), uRim * 0.45, uDark);

  // Normalized cross-ribbon coordinate vRib in [-1..1]
  float vRib = clamp(distToArc / max(halfW, 1.0), -1.0, 1.0);
  vec3 ribCol = uOuter;

  if (style > 1.5) {
    // SOLAR: vermilion outer -> blazing gold mid -> incandescent core + black sumi inner swirl!
    float fireBand = fbm2(vec2(scrollU * 2.6, vRib * 1.8));
    float midStep = smoothstep(0.35, 0.45, (1.0 - abs(vRib)) * 0.72 + fireBand * 0.45);
    float hotStep = smoothstep(0.72, 0.80, (1.0 - abs(vRib)) * 0.88 + fireBand * 0.25);
    ribCol = mix(uOuter, uMid, midStep);
    ribCol = mix(ribCol, mix(uCore, vec3(1.0), 0.70), hotStep);
    // Crisp dark sumi calligraphic swirl line weaving inside the fire ribbon
    float sumiLine = (1.0 - smoothstep(0.04, 0.14, abs(vRib - 0.34 * sin(scrollU * 2.4)))) * smoothstep(0.25, 0.75, taper);
    ribCol = mix(ribCol, cInk, sumiLine * mix(0.82, 0.55, uDark));
  } else if (style > 0.5) {
    // THUNDER BREATHING: turquoise cyan body + RAZOR-SHARP GOLDEN-WHITE ZIGZAG LIGHTNING VEIN!
    float zig = sin(scrollU * 5.5) * 0.38 + (fract(scrollU * 2.1) - 0.5) * 0.42;
    float dVein = abs(vRib - zig * 0.65);
    float veinMask = 1.0 - smoothstep(0.12, 0.24, dVein);
    float veinCore = 1.0 - smoothstep(0.03, 0.10, dVein);
    float cyanBand = smoothstep(-0.3, 0.45, 0.55 - abs(vRib) + edgeNoise * 0.25);
    ribCol = mix(uOuter, mix(uMid, vec3(0.20, 0.94, 1.0), 0.5), cyanBand);
    ribCol = mix(ribCol, vec3(1.0, 0.84, 0.22), veinMask);
    ribCol = mix(ribCol, vec3(1.0, 1.0, 0.94), veinCore);
  } else {
    // ARCANE VOID: stepped royal violet -> orchid magenta -> razor white silk speed-streaks!
    float streak1 = 1.0 - smoothstep(0.10, 0.22, abs(vRib + 0.16 * sin(scrollU * 2.0)));
    float streak2 = 1.0 - smoothstep(0.05, 0.14, abs(vRib - 0.42));
    float midBand = smoothstep(0.26, 0.36, (1.0 - abs(vRib)) * 0.72 + edgeNoise * 0.34);
    ribCol = mix(uOuter, uMid, midBand);
    ribCol = mix(ribCol, mix(uCore, vec3(1.0), 0.88), max(streak1 * 0.85, streak2 * 0.55));
  }

  vec3 fillCol = mix(cInk, ribCol, innerBody);

  // Subtle luminous glow behind the ribbon on Midnight Dojo
  float outside = max(0.0, -field);
  float haloFall = exp(-outside * mix(7.0, 3.4, uDark)) * inArc;
  float haloA = (1.0 - outerMask) * haloFall * mix(0.14, 0.52, uDark);
  vec3 haloCol = mix(uOuter, uMid, 0.5);

  float a = clamp(outerMask + haloA * (1.0 - outerMask), 0.0, 1.0);
  vec3 rgb = (fillCol * outerMask + haloCol * haloA * (1.0 - outerMask)) / max(a, 0.0001);

  // Floating 4-point diamond sparks / embers orbiting just outside the brush ribbon!
  vec2 spP = vec2(uArc * 10.0 - t * 1.4, (distToArc + 14.0) / 14.0);
  vec2 si = floor(spP), sf = fract(spP) - 0.5;
  if (hash21(si + vec2(3.7, 8.1)) > 0.74 && inArc > 0.2) {
    vec2 dp = sf - (hash22(si + 2.1) - 0.5) * 0.45;
    float dDia = abs(dp.x) * 1.8 + abs(dp.y) * 1.8;
    float sM = (1.0 - smoothstep(0.12, 0.20, dDia)) * inArc;
    vec3 sCol = style > 0.5 ? vec3(1.0, 0.86, 0.28) : mix(uMid, vec3(1.0), 0.75);
    rgb = mix(rgb, sCol, sM);
    a = max(a, sM * 0.95);
  }

  // True 3D wrap illusion: keep pill interior text crisp while front lower sweep hugs outer rim cleanly!
  // (When uParam3 == -1 back half; when +1 front half; when 0 duck behind pill interior!)
  float isFrontHalf = smoothstep(-0.08, 0.14, rp.y);
  if (uParam3 < -0.5) {
    a *= (1.0 - isFrontHalf) * smoothstep(-2.0, 1.5, dPill);
  } else if (uParam3 > 0.5) {
    a *= isFrontHalf;
  } else {
    float insidePill = 1.0 - smoothstep(-1.5, 1.5, dPill);
    float hideBehind = mix(insidePill, insidePill * 0.82, isFrontHalf);
    a *= (1.0 - hideBehind);
  }

  a *= clamp(lvl, 0.0, 1.0) * mFade;
  return vec4(rgb, a);
}

void main() {
  vec2 sizeCss = uRes / uDpr;
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;

  vec4 c = vec4(0.0);
  if (uMode == 0)      c = modeFlameBar(px, sizeCss);
  else if (uMode == 1) c = modeSpectralRing(px, sizeCss);
  else if (uMode == 2) c = modeKiAura(px, sizeCss);
  else if (uMode == 3) c = modeBeamClash(px, sizeCss);
  else if (uMode == 4) c = modeSealVortex(px, sizeCss);
  else if (uMode == 5) c = modeBurstFlare(px, sizeCss);
  else if (uMode == 6) c = modeCelKiFlame(px, sizeCss);
  else if (uMode == 8) c = modeBrushRibbon(px, sizeCss);

  float alpha = clamp(c.a * uLit, 0.0, 1.0);
  outColor = vec4(c.rgb * alpha, alpha);

  // Selective HDR bloom extraction: incandescent cores & neon inner energy ONLY (never dark ink outlines!)
  float peak = max(c.r, max(c.g, c.b));
  float bMask = smoothstep(0.54, 0.94, peak) * alpha;
  float boost = 0.90 + 0.95 * smoothstep(0.84, 1.0, peak);
  outBloom = vec4(c.rgb * bMask * boost, bMask);
}`,Ft=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec2 uUvMax;
uniform float uOff;
out vec4 fragColor;
vec2 cl(vec2 uv) {
  return clamp(uv, uTexel * 0.5, max(uTexel * 0.5, uUvMax - uTexel * 0.5));
}
void main() {
  vec2 uv = vUv * uUvMax;
  vec2 d = uTexel * uOff;
  vec4 c = texture(uTex, cl(uv)) * 0.25;
  c += texture(uTex, cl(uv + vec2( d.x,  d.y))) * 0.1875;
  c += texture(uTex, cl(uv + vec2(-d.x,  d.y))) * 0.1875;
  c += texture(uTex, cl(uv + vec2( d.x, -d.y))) * 0.1875;
  c += texture(uTex, cl(uv + vec2(-d.x, -d.y))) * 0.1875;
  fragColor = c;
}`,_t=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uB1;
uniform sampler2D uB2;
uniform vec2 uScMax;
uniform vec2 uB1Max;
uniform vec2 uB2Max;
uniform vec2 uScTexel;
uniform vec2 uB1Texel;
uniform vec2 uB2Texel;
uniform float uDark;
out vec4 fragColor;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 uvSc = clamp(vUv * uScMax, uScTexel * 0.5, max(uScTexel * 0.5, uScMax - uScTexel * 0.5));
  vec2 uvB1 = clamp(vUv * uB1Max, uB1Texel * 0.5, max(uB1Texel * 0.5, uB1Max - uB1Texel * 0.5));
  vec2 uvB2 = clamp(vUv * uB2Max, uB2Texel * 0.5, max(uB2Texel * 0.5, uB2Max - uB2Texel * 0.5));

  vec4 sc = texture(uScene, uvSc);
  vec3 b1 = texture(uB1, uvB1).rgb;
  vec3 b2 = texture(uB2, uvB2).rgb;
  vec3 bloom = b1 * 0.44 + b2 * 0.62;

  if (uDark > 0.5) {
    // Theatrical selective Dual-Kawase HDR bloom + ACES tone-mapping while preserving razor-sharp dark-ink strokes!
    vec3 straight = sc.a > 0.002 ? (sc.rgb / sc.a) : vec3(0.0);
    float darkInk = (1.0 - smoothstep(0.08, 0.24, max(straight.r, max(straight.g, straight.b)))) * sc.a;
    vec3 bloomAdd = bloom * 0.72 * (1.0 - darkInk * 0.85);
    vec3 hdrPremul = sc.rgb + bloomAdd;
    float bLum = max(bloomAdd.r, max(bloomAdd.g, bloomAdd.b));
    float outA = clamp(max(sc.a, bLum * 0.86), 0.0, 1.0);
    vec3 unpremul = outA > 0.002 ? (hdrPremul / outA) : vec3(0.0);
    vec3 mapped = mix(aces(unpremul * 1.12), straight, darkInk);
    fragColor = vec4(mapped * outA, outA);
  } else {
    // Warm Paper: ultra-crisp cel art + subtle incandescent core gleam (zero muddy bloom halo!)
    vec3 gleam = bloom * 0.20 * sc.a;
    vec3 rgb = clamp(sc.rgb + gleam, 0.0, sc.a);
    fragColor = vec4(rgb, sc.a);
  }
}`,Ie=O=>[parseInt(O.slice(1,3),16)/255,parseInt(O.slice(3,5),16)/255,parseInt(O.slice(5,7),16)/255],Ut={solar:{outer:"#e8194a",mid:"#ff9e18",core:"#fff5b8",rim:"#2a0610"},overdrive:{outer:"#ff2442",mid:"#ffb420",core:"#fff5a8",rim:"#2e0812"},spectral:{outer:"#7b4dff",mid:"#14e09e",core:"#e6fff6",rim:"#160d34"},volt:{outer:"#0ea5e9",mid:"#28f2ff",core:"#fffad0",rim:"#07182c"},arcane:{outer:"#6e24f4",mid:"#e84aff",core:"#fff2ff",rim:"#16072c"},gale:{outer:"#0fa880",mid:"#48f2b8",core:"#ecfff8",rim:"#092a22"},plasma:{outer:"#7e3aff",mid:"#1ad8ff",core:"#ecfeff",rim:"#140b34"},parryGold:{outer:"#14bfff",mid:"#ffcb30",core:"#fffbe0",rim:"#140e28"}},Nt={flameBar:0,spectralRing:1,kiAura:2,beamClash:3,sealVortex:4,burstFlare:5,celKiFlame:6,brushRibbon:8},He=class{constructor(){if(this.cv=document.createElement("canvas"),this.gl=this.cv.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"}),!this.gl)return;let e=this.gl;this.halfFloat=!!e.getExtension("EXT_color_buffer_float"),this.internalFmt=this.halfFloat?e.RGBA16F:e.RGBA8,this.texType=this.halfFloat?e.HALF_FLOAT:e.UNSIGNED_BYTE;let a=(r,f)=>{let l=e.createShader(r);if(e.shaderSource(l,f),e.compileShader(l),!e.getShaderParameter(l,e.COMPILE_STATUS))throw new Error("AuraGL shader error: "+e.getShaderInfoLog(l));return l},o=(r,f)=>{let l=e.createProgram();if(e.attachShader(l,a(e.VERTEX_SHADER,r)),e.attachShader(l,a(e.FRAGMENT_SHADER,f)),e.linkProgram(l),!e.getProgramParameter(l,e.LINK_STATUS))throw new Error("AuraGL link error: "+e.getProgramInfoLog(l));return l};this.pr=o(Ne,Ot),this.prKawase=o(Ne,Ft),this.prComp=o(Ne,_t);let i=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,i),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0);let n=(r,f)=>{let l={};for(let p of f)l[p]=e.getUniformLocation(r,p);return l};this.u=n(this.pr,["uRes","uTime","uDpr","uDark","uMode","uBox","uRad","uLit","uLevel","uHeight","uSpeed","uParam1","uParam2","uParam3","uOuter","uMid","uCore","uRim"]),this.uKawase=n(this.prKawase,["uTex","uTexel","uUvMax","uOff"]),this.uComp=n(this.prComp,["uScene","uB1","uB2","uScMax","uB1Max","uB2Max","uScTexel","uB1Texel","uB2Texel","uDark"]),this.w=0,this.h=0,this.targets=null}_makeTex(e,a){let o=this.gl,i=o.createTexture();return o.bindTexture(o.TEXTURE_2D,i),o.texImage2D(o.TEXTURE_2D,0,this.internalFmt,e,a,0,o.RGBA,this.texType,null),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),i}_makeFbo(e){let a=this.gl,o=a.createFramebuffer();a.bindFramebuffer(a.FRAMEBUFFER,o);let i=[];return e.forEach((n,r)=>{a.framebufferTexture2D(a.FRAMEBUFFER,a.COLOR_ATTACHMENT0+r,a.TEXTURE_2D,n,0),i.push(a.COLOR_ATTACHMENT0+r)}),a.drawBuffers(i),a.bindFramebuffer(a.FRAMEBUFFER,null),o}_ensureTargets(e,a){if(this.w>=e&&this.h>=a&&this.targets)return;let o=this.gl;if(this.targets)for(let s of Object.keys(this.targets)){let T=this.targets[s];T.fbo&&o.deleteFramebuffer(T.fbo),T.tex&&o.deleteTexture(T.tex),T.tex2&&o.deleteTexture(T.tex2)}this.w=Math.max(this.w,e),this.h=Math.max(this.h,a),this.cv.width=this.w,this.cv.height=this.h;let i=this._makeTex(this.w,this.h),n=this._makeTex(this.w,this.h),r=Math.max(4,this.w>>1),f=Math.max(4,this.h>>1),l=Math.max(4,this.w>>2),p=Math.max(4,this.h>>2),y=this._makeTex(r,f),k=this._makeTex(l,p);this.targets={scene:{fbo:this._makeFbo([i,n]),tex:i,tex2:n,w:this.w,h:this.h},b1:{fbo:this._makeFbo([y]),tex:y,w:r,h:f},b2:{fbo:this._makeFbo([k]),tex:k,w:l,h:p}}}renderTo(e,a,o,i,n){let r=this.gl;if(!r)return;this._ensureTargets(a,o);let f=this.targets,l=Math.max(2,a>>1),p=Math.max(2,o>>1),y=Math.max(2,a>>2),k=Math.max(2,o>>2);r.disable(r.BLEND),r.enable(r.SCISSOR_TEST),r.bindFramebuffer(r.FRAMEBUFFER,f.scene.fbo),r.viewport(0,0,a,o),r.scissor(0,0,a,o),r.clearColor(0,0,0,0),r.clear(r.COLOR_BUFFER_BIT),r.useProgram(this.pr);let s=this.u;r.uniform2f(s.uRes,a,o),r.uniform1f(s.uTime,n.time),r.uniform1f(s.uDpr,i),r.uniform1f(s.uDark,n.dark?1:0),r.uniform1i(s.uMode,n.mode),r.uniform4f(s.uBox,n.box.cx,n.box.cy,n.box.hw,n.box.hh),r.uniform1f(s.uRad,n.box.r??12),r.uniform1f(s.uLit,n.lit),r.uniform1f(s.uLevel,n.level),r.uniform1f(s.uHeight,n.height),r.uniform1f(s.uSpeed,n.speed),r.uniform1f(s.uParam1,n.p1??0),r.uniform1f(s.uParam2,n.p2??0),r.uniform1f(s.uParam3,n.p3??0),r.uniform3fv(s.uOuter,n.pal.outer),r.uniform3fv(s.uMid,n.pal.mid),r.uniform3fv(s.uCore,n.pal.core),r.uniform3fv(s.uRim,n.pal.rim),r.drawArrays(r.TRIANGLES,0,3),r.bindFramebuffer(r.FRAMEBUFFER,f.b1.fbo),r.viewport(0,0,l,p),r.scissor(0,0,l,p),r.useProgram(this.prKawase),r.activeTexture(r.TEXTURE0),r.bindTexture(r.TEXTURE_2D,f.scene.tex2),r.uniform1i(this.uKawase.uTex,0),r.uniform2f(this.uKawase.uTexel,1/f.scene.w,1/f.scene.h),r.uniform2f(this.uKawase.uUvMax,a/f.scene.w,o/f.scene.h),r.uniform1f(this.uKawase.uOff,1.35),r.drawArrays(r.TRIANGLES,0,3),r.bindFramebuffer(r.FRAMEBUFFER,f.b2.fbo),r.viewport(0,0,y,k),r.scissor(0,0,y,k),r.activeTexture(r.TEXTURE0),r.bindTexture(r.TEXTURE_2D,f.b1.tex),r.uniform2f(this.uKawase.uTexel,1/f.b1.w,1/f.b1.h),r.uniform2f(this.uKawase.uUvMax,l/f.b1.w,p/f.b1.h),r.uniform1f(this.uKawase.uOff,1.95),r.drawArrays(r.TRIANGLES,0,3),r.bindFramebuffer(r.FRAMEBUFFER,null),r.viewport(0,0,a,o),r.scissor(0,0,a,o),r.clearColor(0,0,0,0),r.clear(r.COLOR_BUFFER_BIT),r.useProgram(this.prComp),r.activeTexture(r.TEXTURE0),r.bindTexture(r.TEXTURE_2D,f.scene.tex),r.uniform1i(this.uComp.uScene,0),r.activeTexture(r.TEXTURE1),r.bindTexture(r.TEXTURE_2D,f.b1.tex),r.uniform1i(this.uComp.uB1,1),r.activeTexture(r.TEXTURE2),r.bindTexture(r.TEXTURE_2D,f.b2.tex),r.uniform1i(this.uComp.uB2,2),r.uniform2f(this.uComp.uScMax,a/f.scene.w,o/f.scene.h),r.uniform2f(this.uComp.uB1Max,l/f.b1.w,p/f.b1.h),r.uniform2f(this.uComp.uB2Max,y/f.b2.w,k/f.b2.h),r.uniform2f(this.uComp.uScTexel,1/f.scene.w,1/f.scene.h),r.uniform2f(this.uComp.uB1Texel,1/f.b1.w,1/f.b1.h),r.uniform2f(this.uComp.uB2Texel,1/f.b2.w,1/f.b2.h),r.uniform1f(this.uComp.uDark,n.dark?1:0),r.drawArrays(r.TRIANGLES,0,3),r.disable(r.SCISSOR_TEST),e.clearRect(0,0,a,o),e.drawImage(this.cv,0,this.h-o,a,o,0,0,a,o)}},Ht=null,Gt=()=>Ht||=new He,ze=class{constructor(e,{mode:a="flameBar",palette:o="solar",height:i=34,speed:n=1.15,z:r=1,quality:f=1}={}){this.cv=document.createElement("canvas"),Object.assign(this.cv.style,{position:"absolute",pointerEvents:"none",zIndex:String(r),opacity:"0"}),e.appendChild(this.cv),this.ctx=this.cv.getContext("2d"),this.mode=typeof a=="number"?a:Nt[a],this.height=i,this.speed=n,this.quality=f,this.setPalette(o),this.x=0,this.y=0,this.w=0,this.h=0,this.box=null,this.lit=0,this.target=0,this.level=1,this.p1=0,this.p2=0,this.p3=0,this.visible=!0,this.dirty=!1,this.t0=performance.now(),this.stepped=!1,this.dark=!1,typeof IntersectionObserver<"u"&&new IntersectionObserver(l=>{this.visible=l[0]?.isIntersecting??!0},{rootMargin:"80px"}).observe(this.cv)}setPalette(e){let a=typeof e=="string"?Ut[e]:e;this.pal={outer:Ie(a.outer),mid:Ie(a.mid),core:Ie(a.core),rim:Ie(a.rim)}}place(e,a,o,i,n){this.x=e,this.y=a,this.w=o,this.h=i,this.box=n,Object.assign(this.cv.style,{left:e+"px",top:a+"px",width:o+"px",height:i+"px"})}set on(e){this.target=e?1:0}snap(e){this.lit=this.target=e}render(e,a){if(!this.box||this.w<2||this.h<2)return;let o=Math.min(1,a*10.5);if(this.lit+=(this.target-this.lit)*o,this.lit<.008&&this.target===0){this.lit=0,this.dirty&&(this.cv.style.opacity="0",this.ctx.clearRect(0,0,this.cv.width,this.cv.height),this.dirty=!1);return}if(!this.visible)return;this.cv.style.opacity="1",this.dirty=!0;let i=Gt(),n=Math.min(2,(window.devicePixelRatio||1)*this.quality),r=Math.max(2,Math.round(this.w*n)),f=Math.max(2,Math.round(this.h*n));(this.cv.width!==r||this.cv.height!==f)&&(this.cv.width=r,this.cv.height=f);let l=(e-this.t0)/1e3;this.stepped&&(l=Math.floor(l*12)/12),i.renderTo(this.ctx,r,f,n,{time:l,dark:this.dark,mode:this.mode,box:this.box,lit:Math.min(1,this.lit),level:this.level,height:this.height,speed:this.speed,p1:this.p1,p2:this.p2,p3:this.p3,pal:this.pal})}},nt=new Set,Ge=performance.now(),it=!1;function lt(O){let e=Math.min(.05,Math.max(.001,(O-Ge)/1e3));Ge=O;for(let a of nt)a.render(O,e);requestAnimationFrame(lt)}function ft(O){return nt.add(O),it||(it=!0,Ge=performance.now(),requestAnimationFrame(lt)),O}var Z=(O,e)=>O+Math.random()*(e-O),ce=(O,e,a)=>Math.max(e,Math.min(a,O));function Se(O,e,a,o,i,n=0){O.save(),O.translate(e,a),O.rotate(n),O.beginPath(),O.moveTo(0,-o),O.quadraticCurveTo(0,0,i,0),O.quadraticCurveTo(0,0,0,o),O.quadraticCurveTo(0,0,-i,0),O.quadraticCurveTo(0,0,0,-o),O.closePath(),O.restore()}function pt(O,e,a,o,i=.24,n=5){let r=Math.hypot(a-O,o-e)||1,f=[],l=0;function p(k,s,T,b,c,S,w,m){if(S<=0){w.push([T,b]);return}let x=T-k,C=b-s,u=Math.hypot(x,C)||1,h=-C/u,_=x/u,B=(Math.random()-.5)*c,A=.42+Math.random()*.16,g=k+x*A+h*B,M=s+C*A+_*B;if(p(k,s,g,M,c*.54,S-1,w,m),m<2&&S>=2&&l<n&&Math.random()<(m===0?.34:.22)){l++;let H=Math.atan2(b-s,T-k)+(Math.random()<.5?-1:1)*Z(.32,.88),z=u*Z(.55,1.05)*(m===0?.85:.65),J=g+Math.cos(H)*z,se=M+Math.sin(H)*z,ie=[[g,M]];p(g,M,J,se,c*.58,Math.max(2,S-1),ie,m+1),f.push({pts:ie,level:m+1})}p(g,M,T,b,c*.54,S-1,w,m)}let y=[[O,e]];return p(O,e,a,o,r*i*1.15,5,y,0),[{pts:y,level:0},...f]}var ct=new Set,dt=!1;function ht(O){for(let e of ct)e.frame(O);requestAnimationFrame(ht)}var Oe=class{constructor(e,{z:a=6,bleed:o=0}={}){this.host=e,this.bleed=o,this.cv=document.createElement("canvas"),Object.assign(this.cv.style,{position:"absolute",left:-o+"px",top:-o+"px",pointerEvents:"none",zIndex:String(a)}),e.appendChild(this.cv),this.ctx=this.cv.getContext("2d"),this.items=[],this.persistent=[],this.stepped=!1,this.dark=!1,this.dirty=!1,this.visible=!0,typeof IntersectionObserver<"u"&&new IntersectionObserver(i=>{this.visible=i[0]?.isIntersecting??!0},{rootMargin:"120px"}).observe(this.cv),ct.add(this),dt||(dt=!0,requestAnimationFrame(ht))}size(){let e=this.host.clientWidth+this.bleed*2,a=this.host.clientHeight+this.bleed*2,o=Math.min(2,window.devicePixelRatio||1),i=Math.max(2,Math.round(e*o)),n=Math.max(2,Math.round(a*o));(this.cv.width!==i||this.cv.height!==n)&&(this.cv.width=i,this.cv.height=n,this.cv.style.width=e+"px",this.cv.style.height=a+"px"),this.ctx.setTransform(o,0,0,o,this.bleed*o,this.bleed*o)}add(e){return e.t0=performance.now()+(e.delay||0),this.items.push(e),e}addPersistent(e){return this.persistent.push(e),()=>{let a=this.persistent.indexOf(e);a>=0&&this.persistent.splice(a,1)}}clear(){this.items.length=0,this.dirty=!0}frame(e){if(!(this.items.length>0||this.persistent.length>0)){this.dirty&&(this.size(),this.ctx.clearRect(-this.bleed,-this.bleed,this.host.clientWidth+this.bleed*2,this.host.clientHeight+this.bleed*2),this.dirty=!1);return}if(!this.visible&&this.items.length===0)return;this.size(),this.dirty=!0;let o=this.ctx;o.clearRect(-this.bleed,-this.bleed,this.host.clientWidth+this.bleed*2,this.host.clientHeight+this.bleed*2);let i=this.stepped?Math.floor(e/83.33)*83.33:e;for(let n of this.persistent)n(o,i,this.dark);this.items=this.items.filter(n=>{let r=(i-n.t0)/n.dur;return r>=1?(n.onDone&&!n._done&&(n._done=!0,n.onDone()),!1):(r>=0&&(o.save(),n.draw(o,ce(r,0,1),i,this.dark),o.restore()),!0)})}bolt(e,a,o,i,{dur:n=270,width:r=2.6,jag:f=.22,coreColor:l="#ffffff",midColor:p="#66e4ff",outerColor:y="#2542e8",outerColorDark:k="#3a86ff",anchorFlare:s=!0,taper:T="both",delay:b=0}={}){let c=pt(e,a,o,i,f,5),S=0,w=m=>m<.14?1:m<.25?.28:m<.4?.96:m<.56?.42:m<.66?.78:Math.max(0,(1-(m-.66)/.34)*.72);return this.add({dur:n,delay:b,draw(m,x,C,u){C-S>72&&x>.22&&x<.72&&Math.random()<.65&&(c=pt(e,a,o,i,f*1.08,4),S=C);let h=w(x);if(h<=.01)return;m.lineCap="round",m.lineJoin="round";let _=(B,A,g,M="source-over")=>{m.save(),m.globalCompositeOperation=M,m.strokeStyle=B;for(let{pts:X,level:H}of c){let z=X.length-1,J=H===0?1:H===1?.52:.3;for(let se=0;se<z;se++){let ie=(se+.5)/z,pe=1;H>0||T==="tip"?pe=Math.max(.18,1-ie*.85):T==="both"&&(pe=.58+.52*Math.sin(ie*Math.PI));let le=Math.max(.45,r*J*pe*A);m.globalAlpha=ce(h*g*(H===0?1:.82),0,1),m.lineWidth=le,m.beginPath(),m.moveTo(X[se][0],X[se][1]),m.lineTo(X[se+1][0],X[se+1][1]),m.stroke()}}m.restore()};if(u?(_(k,4.6,.17,"lighter"),_(p,2,.56,"lighter"),_(l,.72,1,"lighter")):(_(y,3.6,.11,"source-over"),_(y,1.65,.72,"source-over"),_(p,1.05,.94,"source-over"),_(l,.48,1,"source-over")),s&&x<.65){let B=(1-x/.65)*h,A=[[e,a],[o,i]];for(let[g,M]of A)m.save(),m.globalCompositeOperation=u?"lighter":"source-over",m.globalAlpha=B*.65,m.fillStyle=u?p:y,Se(m,g,M,9*B+3,2.2*B+.8,.2),m.fill(),m.globalAlpha=B,m.fillStyle="#ffffff",Se(m,g,M,5.5*B+2,1.3*B+.5,.2),m.fill(),m.restore()}}})}slash(e,a,o,i,{dur:n=280,bend:r=-28,width:f=16,color:l="#e8194a",midColor:p="#ffbe2e",coreColor:y="#ffffff",inkColor:k="#2a0918",delay:s=0}={}){let T=(e+o)/2,b=(a+i)/2,c=o-e,S=i-a,w=Math.hypot(c,S)||1,m=-S/w,x=c/w,C=T+m*r,u=b+x*r,h=A=>{let g=1-A;return[g*g*e+2*g*A*C+A*A*o,g*g*a+2*g*A*u+A*A*i]},_=A=>{let g=2*(1-A)*(C-e)+2*A*(o-C),M=2*(1-A)*(u-a)+2*A*(i-u),X=Math.hypot(g,M)||1;return[-M/X,g/X]},B=(A,g,M,X,H)=>{let J=[],se=[];for(let ie=0;ie<=18;ie++){let pe=ie/18,le=g+(M-g)*pe,[we,Re]=h(le),[Ae,Me]=_(le),Ye=Math.pow(Math.sin(pe*Math.PI),.72)*(.65+.55*pe),xe=X*Ye*.5;J.push([we+Ae*xe,Re+Me*xe]),se.push([we-Ae*xe,Re-Me*xe])}A.beginPath(),A.moveTo(J[0][0],J[0][1]);for(let ie=1;ie<J.length;ie++)A.lineTo(J[ie][0],J[ie][1]);for(let ie=se.length-1;ie>=0;ie--)A.lineTo(se[ie][0],se[ie][1]);A.closePath(),A.fillStyle=H,A.fill()};return this.add({dur:n,delay:s,draw(A,g,M,X){let H=ce(Math.pow(g*1.45,.55),0,1),z=ce((g-.16)/.84,0,1),J=g<.6?1:1-(g-.6)/.4;if(H-z<.02)return;let se=f*(1-g*.45);A.save(),X?(A.globalCompositeOperation="lighter",A.globalAlpha=J*.35,B(A,z,H,se*2.1,l)):(A.globalAlpha=J*.25,B(A,z,H,se*1.75,l),A.globalAlpha=J*.75,B(A,z,H,se*1.15,k)),A.globalAlpha=J*.96,B(A,z,H,se,l),A.globalAlpha=J,B(A,z,H,se*.62,p),B(A,z,H,se*.32,y),A.restore()}})}hexShatter(e,a,o=34,{dur:i=580,delay:n=0}={}){let r=[];for(let p=0;p<14;p++){let y=p/14*Math.PI*2+Z(-.1,.1),k=y+Z(.28,.56),s=Z(.15,.48)*o,T=Z(.75,1.12)*o,b=(y+k)/2,c=(s+T)*.5,S=Math.cos(b)*c,w=Math.sin(b)*c,m=[[Math.cos(y)*s-S,Math.sin(y)*s-w],[Math.cos(y)*T-S,Math.sin(y)*T-w],[Math.cos(k)*T-S,Math.sin(k)*T-w],[Math.cos(k)*s-S,Math.sin(k)*s-w]];r.push({px0:S,py0:w,poly:m,vx:Math.cos(b)*Z(110,235),vy:Math.sin(b)*Z(110,235)-Z(20,65),rotSpd:Z(-11,11),flipSpd:Z(5,13),tint:p%3===0?"#a8f8ff":p%3===1?"#3ee0ff":"#c4a8ff"})}let l=[...Array(7)].map((p,y)=>{let k=y/7*Math.PI*2+Z(-.2,.2),s=[[0,0]],T=0;for(let b=1;b<=3;b++){T=b/3*o;let c=k+Z(-.22,.22);s.push([Math.cos(c)*T,Math.sin(c)*T])}return s});return this.add({dur:i,delay:n,draw(p,y,k,s){if(y<.24){let w=y/.24;p.save(),p.translate(e,a),p.beginPath();for(let m=0;m<6;m++){let x=m/6*Math.PI*2-Math.PI/6,C=Math.cos(x)*o*(.94+.1*w),u=Math.sin(x)*o*(.94+.1*w);m===0?p.moveTo(C,u):p.lineTo(C,u)}p.closePath(),p.fillStyle=s?"rgba(56, 224, 255, 0.24)":"rgba(32, 190, 240, 0.22)",p.fill(),p.strokeStyle=s?"#7ef4ff":"#1680c8",p.lineWidth=2.6,p.stroke(),p.strokeStyle="#ffffff",p.lineWidth=2.2;for(let m of l){p.beginPath(),p.moveTo(m[0][0],m[0][1]);for(let x=1;x<m.length;x++)p.lineTo(m[x][0]*(.4+.65*w),m[x][1]*(.4+.65*w));p.stroke()}p.restore();return}let T=(y-.24)/.76,b=T*(i*.76)/1e3,c=T<.55?1:1-(T-.55)/.45,S=(1-Math.exp(-b*3.8))/3.8;for(let w of r){let m=e+w.px0+w.vx*S,x=a+w.py0+w.vy*S+220*b*b,C=w.rotSpd*b,u=.28+.72*Math.abs(Math.cos(w.flipSpd*b));p.save(),p.translate(m,x),p.rotate(C),p.scale(1,u),p.globalAlpha=c*.92,p.beginPath(),p.moveTo(w.poly[0][0],w.poly[0][1]);for(let h=1;h<w.poly.length;h++)p.lineTo(w.poly[h][0],w.poly[h][1]);p.closePath(),p.fillStyle=w.tint,p.fill(),p.strokeStyle=s?"#ffffff":"#1b3b72",p.lineWidth=1.4,p.stroke(),p.restore()}}})}impactFrame(e,a,{rMax:o=136,spikes:i=28,dur:n=480,colors:r=["#24f0ff","#a84dff","#ffca2c","#ffffff"],delay:f=0}={}){let l=[...Array(i)].map((s,T)=>({a:T/i*Math.PI*2+Z(-.08,.08),len:Z(.56,1.06),w:Z(.028,.074),col:r[T%r.length]})),p=[...Array(56)].map((s,T)=>({a:T/56*Math.PI*2+Z(-.025,.025),inR:Z(.32,.62),w:Z(.01,.036)})),y=[...Array(4)].map((s,T)=>{let b=T*(Math.PI*.5)+Z(-.35,.35),c=[];for(let S=0;S<=6;S++){let w=S/6,m=b+(S>0&&S<6?Z(-.22,.22):0);c.push({a:m,r:w*.96})}return c}),k=[...Array(14)].map(()=>({a:Z(0,Math.PI*2),dist0:Z(.28,.62),dist1:Z(.88,1.28),sz:Z(2.2,5.2),col:r[Math.floor(Z(0,r.length))]}));return this.add({dur:n,delay:f,draw(s,T,b,c){let S=r[0]||"#24f0ff",w=r[1]||"#a84dff",m=r[2]||"#ffca2c";if(T<.24){let B=T<.12,A=.84+.2*(T/.24),g=o*A;s.save(),s.translate(e,a),s.beginPath(),s.arc(0,0,g,0,Math.PI*2),s.clip(),s.fillStyle=B?"#ffffff":"#0b0a14",s.fillRect(-g,-g,g*2,g*2),s.fillStyle=B?"#090812":"#ffffff";for(let M of p){let X=g*M.inR;s.beginPath(),s.moveTo(Math.cos(M.a-M.w)*(g*1.05),Math.sin(M.a-M.w)*(g*1.05)),s.lineTo(Math.cos(M.a)*X,Math.sin(M.a)*X),s.lineTo(Math.cos(M.a+M.w)*(g*1.05),Math.sin(M.a+M.w)*(g*1.05)),s.closePath(),s.fill()}s.beginPath();for(let M=0;M<i;M++){let X=l[M],H=g*X.len*.88,z=g*(M%2===0?.24:.34),J=X.a+Math.PI/i,se=Math.cos(X.a)*H,ie=Math.sin(X.a)*H,pe=Math.cos(J)*z,le=Math.sin(J)*z;M===0?s.moveTo(se,ie):s.lineTo(se,ie),s.lineTo(pe,le)}s.closePath(),s.fillStyle=B?"#090812":"#ffffff",s.fill(),s.beginPath(),s.arc(0,0,g*(B?.28:.22),0,Math.PI*2),s.fillStyle=B?"#ffffff":"#090812",s.fill(),s.save(),s.strokeStyle=S,s.lineWidth=6.5,s.shadowColor=S,s.shadowBlur=22,s.beginPath(),s.arc(0,0,g*.62,0,Math.PI*2),s.stroke(),s.strokeStyle="#ffffff",s.lineWidth=2,s.stroke(),s.restore(),s.save(),s.strokeStyle="#ffffff",s.shadowColor=S,s.shadowBlur=12,s.lineWidth=2.6,s.lineJoin="miter";for(let M of y){s.beginPath();for(let X=0;X<M.length;X++){let H=Math.cos(M[X].a)*g*M[X].r,z=Math.sin(M[X].a)*g*M[X].r;X===0?s.moveTo(H,z):s.lineTo(H,z)}s.stroke()}s.restore(),s.restore();return}let x=(T-.24)/.76,C=1-Math.pow(1-x,3),u=Math.pow(1-x,1.25),h=o*(.44+.72*C);if(s.save(),s.translate(e,a),u>.08){s.save(),s.beginPath(),s.arc(0,0,h,0,Math.PI*2),s.clip();let B=s.createRadialGradient(0,0,h*.52,0,0,h);B.addColorStop(0,"rgba(255,255,255,0)"),B.addColorStop(.76,c?"rgba(255,255,255,0.03)":"rgba(20,16,38,0.02)"),B.addColorStop(.94,S),B.addColorStop(1,"rgba(255,255,255,0)"),s.globalAlpha=u*(c?.24:.14),s.fillStyle=B,s.fillRect(-h,-h,h*2,h*2),s.strokeStyle=c?"rgba(180, 232, 255, 0.22)":"rgba(40, 32, 68, 0.12)",s.lineWidth=1,s.globalAlpha=u*(1-x*.5);let A=Math.max(18,h*.26);for(let M=-h;M<=h;M+=A){let X=M/h*h*.22*(1-x*.4);s.beginPath(),s.moveTo(-h,M),s.quadraticCurveTo(0,M+X,h,M),s.stroke(),s.beginPath(),s.moveTo(M,-h),s.quadraticCurveTo(M+X,0,M,h),s.stroke()}s.save(),s.rotate(-.62);let g=s.createLinearGradient(-h,0,h,0);g.addColorStop(0,"rgba(255,255,255,0)"),g.addColorStop(.5,c?"rgba(220,235,255,0.28)":"rgba(60,55,88,0.14)"),g.addColorStop(1,"rgba(255,255,255,0)"),s.globalAlpha=u*.65,s.fillStyle=g,s.beginPath(),s.ellipse(h*.15*x,-h*.08,h*.85,11*(1-x*.4),0,0,Math.PI*2),s.fill(),s.restore(),s.restore()}c&&(s.globalCompositeOperation="lighter");let _=Math.max(1.2,7.5-5.5*x);if(s.globalAlpha=u*(c?.72:.48),s.strokeStyle=w,s.lineWidth=_*.85,s.beginPath(),s.arc(2.4*(1-x*.5),1.6*(1-x*.5),Math.max(2,h-2.2),0,Math.PI*2),s.stroke(),s.globalAlpha=u*(c?.92:.72),s.strokeStyle=S,s.lineWidth=_,c&&(s.shadowColor=S,s.shadowBlur=14),s.beginPath(),s.arc(0,0,h,0,Math.PI*2),s.stroke(),s.shadowBlur=0,s.globalAlpha=u*.88,s.strokeStyle="#ffffff",s.lineWidth=Math.max(1,_*.36),s.beginPath(),s.arc(0,0,h-.5,-Math.PI*.82,-Math.PI*.24),s.stroke(),s.beginPath(),s.arc(0,0,h-.5,Math.PI*.16,Math.PI*.64),s.stroke(),x<.55){let B=x/.55;for(let A=0;A<l.length;A+=2){let g=l[A],M=o*(.22+.48*B),X=o*g.len*(.68+.38*B),H=g.w*(1-B*.75);s.globalAlpha=(1-B)*.68,s.beginPath(),s.moveTo(Math.cos(g.a-H)*M,Math.sin(g.a-H)*M),s.lineTo(Math.cos(g.a)*X,Math.sin(g.a)*X),s.lineTo(Math.cos(g.a+H)*M,Math.sin(g.a+H)*M),s.closePath(),s.fillStyle=g.col,s.fill()}}for(let B of k){let A=o*(B.dist0+(B.dist1-B.dist0)*C),g=Math.cos(B.a)*A,M=Math.sin(B.a)*A-x*14;s.save(),s.translate(g,M),s.rotate(B.a),s.globalAlpha=u*.92,s.fillStyle=B.col,s.beginPath(),s.ellipse(0,0,B.sz*1.45,B.sz*.58,0,0,Math.PI*2),s.fill(),s.fillStyle="#ffffff",s.beginPath(),s.ellipse(0,0,B.sz*.65,B.sz*.25,0,0,Math.PI*2),s.fill(),s.restore()}s.restore()}})}compressRings(e,a,{hw:o=74,hh:i=26,dur:n=360,pri:r="#24f0ff",sec:f="#a84dff",delay:l=0}={}){return this.add({dur:n,delay:l,draw(p,y,k,s){let T=1-Math.pow(y,1.5),b=Math.sin(y*Math.PI)*(s?.82:.62);if(!(b<=.01)){p.save(),p.translate(e,a),s&&(p.globalCompositeOperation="lighter");for(let c=0;c<3;c++){let S=(12+c*16)*(.28+.72*T),w=o+S,m=i+S*.85;p.globalAlpha=b*(1-c*.25),p.strokeStyle=c%2===0?r:f,p.lineWidth=Math.max(1.1,2.4-c*.5),p.beginPath(),p.ellipse(0,0,w,m,0,Math.PI*.64,Math.PI*1.36),p.stroke(),p.beginPath(),p.ellipse(0,0,w,m,0,-Math.PI*.36,Math.PI*.36),p.stroke()}p.restore()}}})}ring(e,a,{r0:o=12,r1:i=96,dur:n=380,color:r="#ffbe2e",outerColor:f="#e8194a",width:l=8,aspect:p=1,tilt:y=0,delay:k=0}={}){return this.add({dur:n,delay:k,draw(s,T,b,c){let S=1-Math.pow(1-T,3),w=o+(i-o)*S,m=Math.max(.8,l*(1-T*.88)),x=1-T*T;s.save(),s.translate(e,a),s.rotate(y),s.scale(1,p),c&&(s.globalCompositeOperation="lighter"),s.beginPath(),s.arc(0,0,w,0,Math.PI*2);let C=c?1:.68;s.strokeStyle=f,s.globalAlpha=x*(c?.34:.2),s.lineWidth=m*2.4*C,s.stroke(),s.strokeStyle=r,s.globalAlpha=x*(c?.94:.85),s.lineWidth=m*1.05*C,s.stroke(),s.strokeStyle="#ffffff",s.globalAlpha=x,s.lineWidth=Math.max(.8,m*.36*C),s.stroke(),s.restore()}})}sparks(e,a,{n:o=16,speed:i=240,dur:n=520,colors:r=["#ffbe2e","#ff2855","#34d8ff","#ffffff"],dir:f=0,spread:l=Math.PI*2,size:p=4.5,gravity:y=190,debris:k=!1,delay:s=0}={}){let T=[...Array(o)].map((b,c)=>{let S=f+Z(-l/2,l/2),w=i*Z(.38,1.15);return{vx:Math.cos(S)*w,vy:Math.sin(S)*w,col:r[c%r.length],sz:p*Z(.65,1.35),rot:Z(0,Math.PI*2),rotV:Z(-10,10),isCube:k&&c%3===0}});return this.add({dur:n,delay:s,draw(b,c,S,w){let m=c*n/1e3,x=3.4,C=(1-Math.exp(-m*x))/x,u=Math.exp(-m*x),h=c<.55?1:1-(c-.55)/.45;b.save();for(let _ of T){let B=e+_.vx*C,A=a+_.vy*C+.5*y*m*m;if(_.isCube){let J=_.sz*1.45*(1-c*.55);b.save(),b.translate(B,A),b.rotate(_.rot+_.rotV*m),b.globalAlpha=h,b.fillStyle=w?"#2a3048":"#262033",b.fillRect(-J*.5,-J*.5,J,J*.72),b.fillStyle=_.col,b.fillRect(-J*.5,-J*.5,J,J*.26),b.restore();continue}let g=_.vx*u,M=_.vy*u+y*m,X=.042,H=B-g*X,z=A-M*X;b.save(),w&&(b.globalCompositeOperation="lighter"),b.lineCap="round",b.strokeStyle=_.col,b.globalAlpha=h*(w?.5:.4),b.lineWidth=_.sz*1.65*(1-c*.5),b.beginPath(),b.moveTo(H,z),b.lineTo(B,A),b.stroke(),b.globalAlpha=h*.95,b.lineWidth=_.sz*.85*(1-c*.5),b.stroke(),b.strokeStyle="#ffffff",b.globalAlpha=h,b.lineWidth=Math.max(.8,_.sz*.38*(1-c*.5)),b.beginPath(),b.moveTo((H+B)*.5,(z+A)*.5),b.lineTo(B,A),b.stroke(),b.restore()}b.restore()}})}smoke(e,a,{n:o=8,dur:i=760,r:n=14,spread:r=24,rise:f=44,tint:l="cool",delay:p=0}={}){let y=[...Array(o)].map((k,s)=>{let T=s/o*Math.PI*2+Z(-.35,.35);return{ox:Math.cos(T)*Z(.25,1)*r,oy:Math.sin(T)*Z(.2,.8)*r*.6,vx:Math.cos(T)*Z(18,52),vy:-Z(f*.55,f*1.25),r:n*Z(.75,1.38),phase:Z(0,6.28)}});return this.add({dur:i,delay:p,draw(k,s,T,b){let c=s*i/1e3,S=s<.28?.45+s/.28*.72:1.17+(s-.28)*.32,w=s<.32?s/.32:Math.pow(1-(s-.32)/.68,1.35);for(let m of y){let x=e+m.ox+m.vx*c*.75+Math.sin(c*4+m.phase)*3,C=a+m.oy+m.vy*c,u=m.r*S,h=k.createRadialGradient(x-u*.25,C-u*.28,u*.08,x,C,u);if(b){let _=l==="spectral"?`rgba(180, 245, 225, ${.55*w})`:`rgba(210, 206, 232, ${.52*w})`,B=l==="spectral"?`rgba(92, 74, 155, ${.28*w})`:`rgba(108, 102, 134, ${.26*w})`;h.addColorStop(0,_),h.addColorStop(.62,B),h.addColorStop(1,"rgba(80, 76, 110, 0)")}else{let _=l==="spectral"?`rgba(145, 210, 194, ${.65*w})`:`rgba(220, 214, 228, ${.72*w})`,B=l==="spectral"?`rgba(96, 84, 136, ${.42*w})`:`rgba(132, 124, 148, ${.42*w})`;h.addColorStop(0,_),h.addColorStop(.65,B),h.addColorStop(1,"rgba(120, 112, 138, 0)")}k.fillStyle=h,k.beginPath(),k.arc(x,C,u,0,Math.PI*2),k.fill()}}})}homingBolt(e,a,o,i,{dur:n=300,bend:r=55,color:f="#ff2454",midColor:l="#ffbe2e",onHit:p=null,delay:y=0}={}){let k=o-e,s=i-a,T=Math.hypot(k,s)||1,b=-s/T,c=k/T,S=e+k*.28+b*r,w=a+s*.28+c*r,m=e+k*.72+b*(r*.55),x=a+s*.72+c*(r*.55),C=u=>{let h=1-u;return[h*h*h*e+3*h*h*u*S+3*h*u*u*m+u*u*u*o,h*h*h*a+3*h*h*u*w+3*h*u*u*x+u*u*u*i]};return this.add({dur:n,delay:y,onDone:p,draw(u,h,_,B){let A=ce(Math.pow(h,.78),0,1),g=ce(A-.44,0,1),M=16;u.save(),B&&(u.globalCompositeOperation="lighter"),u.lineCap="round";for(let z=0;z<M;z++){let J=g+(A-g)*z/M,se=g+(A-g)*(z+1)/M,ie=C(J),pe=C(se),le=(z+1)/M;u.strokeStyle=f,u.globalAlpha=le*(B?.55:.42),u.lineWidth=le*12,u.beginPath(),u.moveTo(ie[0],ie[1]),u.lineTo(pe[0],pe[1]),u.stroke(),u.strokeStyle=l,u.globalAlpha=le*.95,u.lineWidth=le*5.5,u.stroke(),u.strokeStyle="#ffffff",u.globalAlpha=le,u.lineWidth=Math.max(1,le*2.4),u.stroke()}let[X,H]=C(A);u.fillStyle="#ffffff",u.globalAlpha=1,Se(u,X,H,11,3.4,A*4),u.fill(),u.restore()}})}speedLines(e,a,o,i,{n=9,spreadY:r=22,dur:f=240,color:l="#24d8ff",delay:p=0}={}){let y=[...Array(n)].map(()=>({oy:Z(-r,r),s0:Z(0,.25),s1:Z(.75,1.08),w:Z(1.2,2.8)}));return this.add({dur:f,delay:p,draw(k,s,T,b){let c=1-s;k.save(),b&&(k.globalCompositeOperation="lighter");for(let S of y){let w=S.s0+(S.s1-S.s0)*ce(s*.9,0,1),m=ce(S.s1+s*.15,0,1.15),x=e+(o-e)*w,C=a+(i-a)*w+S.oy,u=e+(o-e)*m,h=a+(i-a)*m+S.oy,_=k.createLinearGradient(x,C,u,h);_.addColorStop(0,"rgba(36, 216, 255, 0)"),_.addColorStop(.6,l),_.addColorStop(1,"#ffffff"),k.strokeStyle=_,k.globalAlpha=c*(b?.95:.85),k.lineWidth=S.w*(1-s*.4),k.beginPath(),k.moveTo(x,C),k.lineTo(u,h),k.stroke()}k.restore()}})}glint(e,a,{r:o=24,dur:i=240,color:n="#ffbe2e",rot:r=.25,delay:f=0}={}){return this.add({dur:i,delay:f,draw(l,p,y,k){let s=p<.35?p/.35:1-(p-.35)/.65;l.save(),k&&(l.globalCompositeOperation="lighter"),l.globalAlpha=s*.85,l.fillStyle=n,Se(l,e,a,o*s*1.25,o*.22*s,r+p*.35),l.fill(),l.globalAlpha=s,l.fillStyle="#ffffff",Se(l,e,a,o*s*.85,o*.12*s,r+p*.35),l.fill(),l.restore()}})}drawPentagram(e,a,o,i,n,r,f){if(n<=.01)return;let l=ce(n,0,1);e.save(),e.translate(a,o),f&&(e.globalCompositeOperation="lighter");let p=f?"#7c3aed":"#4a26d4",y=f?"#c084fc":"#8b3dff",k="#eefaff",s=(S,w)=>{e.lineCap="round",e.lineJoin="round",e.strokeStyle=p,e.globalAlpha=(f?.32:.24)*Math.min(1,l*2.2),e.lineWidth=w*4.2,e.beginPath(),S(),e.stroke(),e.strokeStyle=y,e.globalAlpha=.88*Math.min(1,l*2),e.lineWidth=w*1.7,e.beginPath(),S(),e.stroke(),e.strokeStyle=k,e.globalAlpha=.96*Math.min(1,l*2),e.lineWidth=Math.max(1,w*.68),e.beginPath(),S(),e.stroke()},T=Math.PI*2*ce(l*1.25,0,1),b=r*(.45+l*.9);if(s(()=>{e.arc(0,0,i,-Math.PI/2+b*.35,-Math.PI/2+b*.35+T)},2.4),l>.12){let S=Math.PI*2*ce((l-.12)*1.3,0,1);s(()=>{e.arc(0,0,i*.86,Math.PI/2-b*.5,Math.PI/2-b*.5+S)},1.5)}if(l>.22){let w=Math.floor(24*ce((l-.22)/.68,0,1));e.save(),e.rotate(b*.25),s(()=>{for(let m=0;m<w;m++){let x=m/24*Math.PI*2,C=i*(m%4===0?.82:.87),u=i*(m%4===0?1.03:.98);e.moveTo(Math.cos(x)*C,Math.sin(x)*C),e.lineTo(Math.cos(x)*u,Math.sin(x)*u)}},1.2),e.restore()}let c=ce((l-.15)/.8,0,1);if(c>0){let S=[0,2,4,1,3,0],w=[...Array(5)].map((C,u)=>{let h=-Math.PI/2+u*Math.PI*2/5+b*.15;return[Math.cos(h)*i*.84,Math.sin(h)*i*.84]}),m=5,x=c*m;s(()=>{for(let C=0;C<m;C++){let u=ce(x-C,0,1);if(u<=0)break;let h=w[S[C]],_=w[S[C+1]];e.moveTo(h[0],h[1]),e.lineTo(h[0]+(_[0]-h[0])*u,h[1]+(_[1]-h[1])*u)}},2.6);for(let C=0;C<5;C++)if(x>=C+.25){let[u,h]=w[S[C]];e.save(),e.globalAlpha=.95,e.fillStyle="#ffffff",Se(e,u,h,9+l*6,2.5+l*1.5,r*2),e.fill(),e.restore()}}e.restore()}drawCrater(e,a,o,i,n,r){if(n<=.01)return;e.save(),e.translate(a,o),e.globalAlpha=n;let f=e.createRadialGradient(0,0,i*.35,0,0,i*1.12);r?(f.addColorStop(0,"rgba(6, 5, 14, 0.8)"),f.addColorStop(.58,"rgba(34, 26, 62, 0.42)"),f.addColorStop(1,"rgba(18, 14, 34, 0)")):(f.addColorStop(0,"rgba(36, 28, 48, 0.32)"),f.addColorStop(.55,"rgba(72, 62, 86, 0.16)"),f.addColorStop(1,"rgba(72, 62, 86, 0)")),e.fillStyle=f,e.beginPath(),e.arc(0,0,i*1.12,0,Math.PI*2),e.fill();let l=[{a:.18,len:1.02,w:5,kinks:[.06,-.09,.07,-.04],fork:.42},{a:.92,len:.88,w:4.2,kinks:[-.08,.11,-.05,.03],fork:-.48},{a:1.62,len:1.08,w:5.4,kinks:[.09,-.07,.08,-.06],fork:.38},{a:2.38,len:.82,w:3.8,kinks:[-.07,-.05,.1,-.03],fork:0},{a:3.04,len:1.04,w:4.8,kinks:[.05,.09,-.1,.05],fork:-.4},{a:3.82,len:.9,w:4.2,kinks:[-.09,.06,-.08,.04],fork:.46},{a:4.62,len:1,w:5,kinks:[.08,-.1,.06,-.05],fork:-.44},{a:5.42,len:.86,w:3.6,kinks:[-.06,.08,-.04,.03],fork:0}],p=r?"#7e76a8":"#241c30",y=r?"rgba(180,170,230,0.35)":"rgba(255,250,242,0.55)";for(let s of l){let T=i*.46,b=i*s.len*.68,c=[[Math.cos(s.a)*T,Math.sin(s.a)*T]],S=s.a;for(let x=0;x<s.kinks.length;x++){S+=s.kinks[x];let C=T+b*(x+1)/s.kinks.length;c.push([Math.cos(S)*C,Math.sin(S)*C])}let w=[],m=[];for(let x=0;x<c.length;x++){let C=x/(c.length-1),u=s.w*Math.pow(1-C,1.35)*.5,h=c[x],_=c[Math.min(c.length-1,x+1)],B=c[Math.max(0,x-1)],A=_[0]-B[0],g=_[1]-B[1],M=Math.hypot(A,g)||1,X=-g/M,H=A/M;w.push([h[0]+X*u,h[1]+H*u]),m.push([h[0]-X*u,h[1]-H*u])}e.strokeStyle=y,e.lineWidth=1.1,e.beginPath(),e.moveTo(w[0][0]+.8,w[0][1]+.8);for(let x=1;x<w.length;x++)e.lineTo(w[x][0]+.8,w[x][1]+.8);e.stroke(),e.fillStyle=p,e.beginPath(),e.moveTo(w[0][0],w[0][1]);for(let x=1;x<w.length;x++)e.lineTo(w[x][0],w[x][1]);for(let x=m.length-1;x>=0;x--)e.lineTo(m[x][0],m[x][1]);if(e.closePath(),e.fill(),s.fork){let x=c[2],C=s.a+s.fork,u=i*.24,h=x[0]+Math.cos(C+.08)*u*.5,_=x[1]+Math.sin(C+.08)*u*.5,B=x[0]+Math.cos(C-.06)*u,A=x[1]+Math.sin(C-.06)*u,g=-Math.sin(C),M=Math.cos(C);e.beginPath(),e.moveTo(x[0]+g*1.4,x[1]+M*1.4),e.lineTo(h+g*.7,_+M*.7),e.lineTo(B,A),e.lineTo(h-g*.7,_-M*.7),e.lineTo(x[0]-g*1.4,x[1]-M*1.4),e.closePath(),e.fill()}}e.strokeStyle=r?"rgba(130, 118, 172, 0.45)":"rgba(32, 24, 44, 0.5)",e.lineWidth=2;for(let s=0;s<5;s++){let T=s*1.26+.15;e.beginPath(),e.arc(0,0,i*.68,T,T+.65),e.stroke()}let k=[[.78,-.32,11,7,.4],[-.76,.36,12,8,-.5],[.4,.8,10,7,1.1],[-.52,-.72,11,7,.8],[.68,.58,8,5,-.2],[-.82,-.2,8,5,.5],[.14,-.82,9,6,-.9],[-.22,.82,8,5,.3]];for(let[s,T,b,c,S]of k)e.save(),e.translate(s*i*.9,T*i*.9),e.rotate(S),e.fillStyle=r?"#383254":"#554c66",e.strokeStyle=r?"#110e1c":"#1b1526",e.lineWidth=1.5,e.beginPath(),e.moveTo(-b*.55,c*.32),e.lineTo(-b*.22,-c*.58),e.lineTo(b*.52,-c*.22),e.lineTo(b*.36,c*.52),e.closePath(),e.fill(),e.fillStyle=r?"#5b5282":"#857b98",e.beginPath(),e.moveTo(-b*.52,c*.1),e.lineTo(-b*.22,-c*.56),e.lineTo(b*.48,-c*.22),e.lineTo(0,-c*.05),e.closePath(),e.fill(),e.stroke(),e.restore();e.restore()}};var Ve=`#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,Vt=`#version 300 es
precision highp float;

in vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uDark;
uniform float uSolo;
uniform vec3 uElPri;
uniform vec3 uElSec;
uniform vec3 uElDeep;
uniform vec3 uElHot;
uniform float uWaveU;
uniform vec3 uPrevPri;
uniform vec3 uPrevSec;
uniform vec3 uPrevDeep;
uniform int uPillCount;
uniform vec4 uPills[16];     // cx, cy, hw, hh (CSS px, y-down)
uniform vec4 uPillMeta[16];  // radius, energy, active, pad

layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outBloom;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                     -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);

float fbm2(vec2 p) {
  float f = 0.64 * (snoise(p) * 0.5 + 0.5);
  p = ROT * p * 2.02 + vec2(13.1, 7.7);
  f += 0.36 * (snoise(p) * 0.5 + 0.5);
  return f;
}

float sdRR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Flowing multi-ribbon anime ki energy currents sweeping diagonally across the viewport
vec4 evalKiStreams(vec2 uv, float t, vec3 pri, vec3 sec, vec3 deep) {
  // Diagonal flow coordinate (bottom-left -> top-right, sweeping gently behind controls)
  vec2 p = vec2(uv.x * 1.45 - 0.22, uv.y * 1.15 - 0.08);
  float warpA = snoise(vec2(p.x * 1.35 - t * 0.16, p.y * 1.55 + t * 0.11));
  float warpB = fbm2(vec2(p.x * 2.4 - t * 0.28 + warpA * 0.45, p.y * 2.1 + t * 0.19));

  // Stream 1: Broad hero primary silk ribbon sweeping lower-left to upper-right
  float y1 = 0.72 - p.x * 0.46 + 0.13 * sin(p.x * 3.6 - t * 0.45) + (warpA * 0.09);
  float d1 = abs(p.y - y1);
  float w1 = 0.055 + 0.045 * warpB;
  float s1Body = exp(-pow(d1 / max(0.015, w1), 1.65));
  float s1Silk = pow(clamp(1.0 - abs(sin((p.y - y1) * 44.0 + warpB * 4.5 - t * 1.6)), 0.0, 1.0), 3.2) * s1Body;

  // Stream 2: Secondary accent ribbon weaving gracefully across mid-screen
  float y2 = 0.34 + p.x * 0.26 + 0.11 * cos(p.x * 4.2 + t * 0.38) - (warpA * 0.08);
  float d2 = abs(p.y - y2);
  float w2 = 0.044 + 0.036 * (1.0 - warpB);
  float s2Body = exp(-pow(d2 / max(0.015, w2), 1.75));
  float s2Silk = pow(clamp(1.0 - abs(sin((p.y - y2) * 52.0 - warpB * 3.8 + t * 1.9)), 0.0, 1.0), 3.5) * s2Body;

  // Stream 3: Lower sweeping luminous counter-ribbon near bottom cards
  float y3 = 0.88 - p.x * 0.20 + 0.08 * sin(p.x * 5.0 - t * 0.52 + 1.4) + (warpB - 0.5) * 0.09;
  float d3 = abs(p.y - y3);
  float w3 = 0.038 + 0.028 * warpB;
  float s3Body = exp(-pow(d3 / max(0.014, w3), 1.8));
  float s3Silk = pow(clamp(1.0 - abs(sin((p.y - y3) * 58.0 + warpA * 4.2 - t * 2.1)), 0.0, 1.0), 3.6) * s3Body;

  // Rich elemental silk color ramp (never flat noise, pure luminous silk)
  vec3 c1 = mix(deep, pri, smoothstep(0.10, 0.72, s1Body)) + sec * (s1Silk * 0.72) + uElHot * (s1Silk * s1Silk * 0.85);
  vec3 c2 = mix(pri, sec, smoothstep(0.15, 0.80, s2Body)) + uElHot * (s2Silk * 0.92);
  vec3 c3 = mix(sec, pri, 0.55) * (0.75 + 0.45 * warpB) + uElHot * (s3Silk * 0.80);

  vec3 col = c1 * (s1Body * 0.62 + s1Silk * 0.55)
           + c2 * (s2Body * 0.48 + s2Silk * 0.52)
           + c3 * (s3Body * 0.36 + s3Silk * 0.42);
  float density = clamp(s1Body * 0.62 + s2Body * 0.46 + s3Body * 0.34 + (s1Silk + s2Silk + s3Silk) * 0.45, 0.0, 1.0);
  return vec4(col, density);
}

void main() {
  vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float t = uTime;

  float soloAtten = mix(1.0, 0.45, uSolo);

  // Diagonal Elemental Shockwave Transition Curtain (0..1 sweep across viewport)
  bool waveActive = (uWaveU >= 0.0 && uWaveU <= 1.0);
  float diag = uv.x * 0.78 + uv.y * 0.42;
  float waveFront = -10.0;
  float waveDelta = -10.0;
  float waveEnv = 0.0;
  vec3 curPri = uElPri;
  vec3 curSec = uElSec;
  vec3 curDeep = uElDeep;

  if (waveActive) {
    float ripple = snoise(vec2(uv.y * 5.6 - uWaveU * 3.8, uv.x * 3.4 + t * 1.4)) * 0.032;
    waveFront = mix(-0.18, 1.38, uWaveU) + ripple;
    waveDelta = diag - waveFront; // < 0: behind slash (NEW element), > 0: ahead (PREV element)
    waveEnv = sin(clamp(uWaveU, 0.0, 1.0) * 3.14159265);
    float side = smoothstep(-0.025, 0.025, waveDelta);
    curPri = mix(uElPri, uPrevPri, side);
    curSec = mix(uElSec, uPrevSec, side);
    curDeep = mix(uElDeep, uPrevDeep, side);
  }

  vec4 stream = evalKiStreams(uv, t, curPri, curSec, curDeep);

  // Balanced ambient energy visibility (silky luminous currents on Midnight Dojo that never wash out captions;
  // ultra-clean pure pastel tinted ribbons on Warm Paper with ZERO grey muddiness!)
  float baseStrength = mix(0.18, 0.34, uDark) * soloAtten;
  vec3 paperTint = mix(curPri, curSec, 0.45);
  vec3 scRgb = uDark > 0.5 ? (stream.rgb * baseStrength) : (paperTint * 0.92);
  float scA = uDark > 0.5
    ? clamp(stream.a * 0.48 * soloAtten, 0.0, 0.72)
    : clamp(smoothstep(0.28, 0.92, stream.a) * 0.13 * soloAtten, 0.0, 0.15);
  vec3 bloomRgb = stream.rgb * max(0.0, stream.a - 0.42) * mix(0.08, 0.58, uDark) * soloAtten;

  // Blazing 3-Band Sakuga Diagonal Energy Shockwave Slash + Turbulent Elemental Plasma Wake!
  if (waveActive && waveEnv > 0.01) {
    float wakeN = fbm2(vec2(uv.x * 11.5 - uWaveU * 9.0, uv.y * 11.5 + t * 2.8));
    // Razor-thin hot blade core + vivid colored elemental plasma edge + silky trailing wake (never foggy white!)
    float leadCore = exp(-pow(waveDelta / 0.0042, 2.0)) * waveEnv;
    float midBlade = exp(-pow((waveDelta + 0.011) / 0.016, 2.0)) * waveEnv;
    float backDist = max(0.0, -waveDelta);
    float wakeBand = (1.0 - smoothstep(0.0, 0.13, backDist)) * (1.0 - smoothstep(-0.006, 0.010, waveDelta)) * (0.35 + 0.65 * wakeN) * waveEnv;
    float streakLine = pow(clamp(1.0 - abs(sin((uv.y - uv.x * 0.48) * 72.0 + wakeN * 4.5 - uWaveU * 20.0)), 0.0, 1.0), 4.5) * wakeBand;

    vec3 slashCol = mix(uElSec, uElHot, 0.72) * (leadCore * mix(1.05, 1.55, uDark))
                  + mix(uElPri, uElSec, 0.55) * (midBlade * mix(0.85, 1.45, uDark))
                  + mix(uElDeep, uElPri, wakeN) * ((wakeBand * 0.62 + streakLine * 0.95) * mix(0.55, 1.15, uDark));
    float slashA = clamp(leadCore * 0.94 + midBlade * 0.76 + wakeBand * 0.44 + streakLine * 0.48, 0.0, 0.92);

    scRgb = mix(scRgb, slashCol, clamp(slashA * mix(0.52, 0.88, uDark), 0.0, 0.90)) + uElHot * (leadCore * mix(0.20, 0.45, uDark));
    scA = max(scA, slashA * mix(0.42, 0.90, uDark));
    bloomRgb += (mix(uElSec, uElHot, 0.45) * (leadCore * 1.05) + mix(uElPri, uElSec, 0.45) * (midBlade * 1.15 + wakeBand * 0.48 + streakLine * 0.72)) * mix(0.28, 0.95, uDark);
  }

  // --- DOM-SYNCED PRISMATIC OBSIDIAN GLASS BEVEL REFRACTION ---
  // For every visible Obsidian Glass pill, compute smooth rounded-box SDF bevel normal
  // and refract the underlying WebGL2 ki stream prismatically (R/G/B dispersion!) along the bevel!
  for (int i = 0; i < 16; i++) {
    if (i >= uPillCount) break;
    vec4 box = uPills[i];
    vec4 meta = uPillMeta[i];
    vec2 rel = px - box.xy;
    float d = sdRR(rel, box.zw, meta.x);

    // Quick reject far outside pill influence halo
    if (d > 38.0) continue;

    // Bevel band right along the glass perimeter (-7px inside to +4px outside)
    float bevelMask = exp(-pow((d + 1.2) / 4.2, 2.0));
    // Soft exterior Fresnel spill aura hugging the pill
    float outerAura = (1.0 - smoothstep(0.0, 32.0, max(0.0, d))) * smoothstep(-2.0, 2.0, d);

    if (bevelMask > 0.015 || outerAura > 0.015) {
      // Analytic rounded-box outward normal for prismatic refraction
      vec2 q = abs(rel) - box.zw + meta.x;
      vec2 g = (q.x > 0.0 || q.y > 0.0)
        ? normalize(max(q, 0.0) + 1e-5) * sign(rel)
        : (q.x > q.y ? vec2(sign(rel.x), 0.0) : vec2(0.0, sign(rel.y)));

      // Prismatic RGB chromatic dispersion sampling the live ki streams through the glass bevel!
      vec2 offR = g * (0.012);
      vec2 offG = g * (0.004);
      vec2 offB = g * (-0.010);
      float sR = evalKiStreams(uv + offR, t, curPri, curSec, curDeep).r;
      float sG = evalKiStreams(uv + offG, t, curPri, curSec, curDeep).g;
      float sB = evalKiStreams(uv + offB, t, curPri, curSec, curDeep).b;
      vec3 refrCol = vec3(sR, sG, sB) * 1.45;

      // Extra incandescent bezel ignition right as the diagonal elemental wave hits this pill!
      float waveHit = waveActive ? exp(-pow(waveDelta / 0.065, 2.0)) * waveEnv : 0.0;

      // Top-edge specular glass glint + chromatic Fresnel corner highlight
      float topSpec = (1.0 - smoothstep(-0.85, 0.35, g.y)) * (0.55 + 0.45 * meta.y);
      vec3 fresCol = mix(curPri, curSec, 0.5 + 0.5 * g.x) * (0.65 + 0.55 * meta.y + waveHit * 1.1)
                   + refrCol * (0.75 + 0.5 * uDark)
                   + uElHot * (topSpec * 0.42 + waveHit * 0.95);

      float bAmt = bevelMask * mix(0.24, 0.92, uDark) * (0.65 + 0.55 * meta.y + waveHit * 0.85);
      float aAmt = outerAura * (0.14 + 0.34 * stream.a + 0.24 * meta.y + waveHit * 0.65) * mix(0.18, 0.65, uDark);

      scRgb += fresCol * bAmt + mix(curPri, curSec, 0.35) * aAmt;
      scA = clamp(scA + bAmt * 0.72 + aAmt * 0.55, 0.0, 0.96);

      // Selective HDR Bloom feeds ONLY the luminous glass rim refraction & active corner highlights!
      bloomRgb += fresCol * (bAmt * mix(0.18, 1.15, uDark)) + mix(curPri, curSec, 0.4) * (aAmt * mix(0.10, 0.68, uDark));
    }
  }

  // On Warm Paper, keep strictly non-muddy tinted color without dark premultiply halos
  outColor = vec4(scRgb, scA);
  outBloom = vec4(bloomRgb, clamp(max(bloomRgb.r, max(bloomRgb.g, bloomRgb.b)), 0.0, 1.0));
}`,Wt=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uOff;
out vec4 fragColor;
void main() {
  vec2 d = uTexel * uOff;
  vec4 c = texture(uTex, vUv) * 0.25;
  c += texture(uTex, vUv + vec2( d.x,  d.y)) * 0.1875;
  c += texture(uTex, vUv + vec2(-d.x,  d.y)) * 0.1875;
  c += texture(uTex, vUv + vec2( d.x, -d.y)) * 0.1875;
  c += texture(uTex, vUv + vec2(-d.x, -d.y)) * 0.1875;
  fragColor = c;
}`,qt=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uB1;
uniform sampler2D uB2;
uniform sampler2D uB3;
uniform float uDark;
out vec4 fragColor;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec4 sc = texture(uScene, vUv);
  vec3 b1 = texture(uB1, vUv).rgb;
  vec3 b2 = texture(uB2, vUv).rgb;
  vec3 b3 = texture(uB3, vUv).rgb;
  vec3 bloom = b1 * 0.42 + b2 * 0.55 + b3 * 0.65;

  if (uDark > 0.5) {
    vec3 hdr = sc.rgb + bloom * 0.85;
    vec3 col = aces(hdr);
    float bLum = max(bloom.r, max(bloom.g, bloom.b));
    float a = clamp(max(sc.a, bLum * 0.78), 0.0, 1.0);
    fragColor = vec4(col * a, a);
  } else {
    // Warm Paper: ultra-clean tinted editorial silk (zero grey muddiness!)
    vec3 rgb = clamp(sc.rgb, 0.0, 1.0);
    float a = clamp(sc.a, 0.0, 0.22);
    fragColor = vec4(rgb * a, a);
  }
}`,Fe=class{constructor(){if(this.cv=document.createElement("canvas"),this.cv.id="glass-field-gl",this.cv.setAttribute("aria-hidden","true"),Object.assign(this.cv.style,{position:"fixed",inset:"0",width:"100vw",height:"100vh",pointerEvents:"none",zIndex:"0"}),document.body.prepend(this.cv),this.gl=this.cv.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"}),this.ok=!1,!this.gl)return;let e=this.gl;this.halfFloat=!!e.getExtension("EXT_color_buffer_float"),this.internalFmt=this.halfFloat?e.RGBA16F:e.RGBA8,this.texType=this.halfFloat?e.HALF_FLOAT:e.UNSIGNED_BYTE;let a=(r,f)=>{let l=e.createShader(r);if(e.shaderSource(l,f),e.compileShader(l),!e.getShaderParameter(l,e.COMPILE_STATUS))throw new Error("GlassFieldGL shader error: "+e.getShaderInfoLog(l));return l},o=(r,f)=>{let l=e.createProgram();if(e.attachShader(l,a(e.VERTEX_SHADER,r)),e.attachShader(l,a(e.FRAGMENT_SHADER,f)),e.linkProgram(l),!e.getProgramParameter(l,e.LINK_STATUS))throw new Error("GlassFieldGL link error: "+e.getProgramInfoLog(l));return l};this.prScene=o(Ve,Vt),this.prKawase=o(Ve,Wt),this.prComp=o(Ve,qt),this.vao=e.createVertexArray(),e.bindVertexArray(this.vao);let i=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,i),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),e.bindVertexArray(null);let n=(r,f)=>{let l={};for(let p of f)l[p]=e.getUniformLocation(r,p);return l};this.uScene=n(this.prScene,["uRes","uTime","uDark","uSolo","uElPri","uElSec","uElDeep","uElHot","uWaveU","uPrevPri","uPrevSec","uPrevDeep","uPillCount"]),this.uScene.uPills=e.getUniformLocation(this.prScene,"uPills[0]"),this.uScene.uPillMeta=e.getUniformLocation(this.prScene,"uPillMeta[0]"),this.uKawase=n(this.prKawase,["uTex","uTexel","uOff"]),this.uComp=n(this.prComp,["uScene","uB1","uB2","uB3","uDark"]),this.dark=!1,this.solo=!1,this.stepped=!1,this.el={id:"arcane",pri:[.64,.22,1],sec:[.95,.34,1],deep:[.3,.06,.64],hot:[1,.94,1]},this.prevEl={pri:[...this.el.pri],sec:[...this.el.sec],deep:[...this.el.deep]},this.waveStart=-1,this.waveDur=580,this.waveFreeze=null,this.pillData=new Float32Array(16*4),this.pillMeta=new Float32Array(16*4),this.pillCount=0,this.pillNodes=[],this.rectsDirty=!0,this.w=0,this.h=0,this.cssW=1,this.cssH=1,this.targets=null,this.t0=performance.now(),this.ok=!0,this._bindEvents(),this._resize(),this._start()}_bindEvents(){let e=()=>{this.rectsDirty=!0};window.addEventListener("scroll",e,{passive:!0}),window.addEventListener("resize",()=>{this._resize(),this.rectsDirty=!0},{passive:!0})}trackPills(e){this.pillNodes=[...e].filter(Boolean),this.rectsDirty=!0}setElement(e,{wave:a=!1}={}){e&&(a&&this.el&&e.id!==this.el.id&&(this.prevEl={pri:[...this.el.pri],sec:[...this.el.sec],deep:[...this.el.deep]},this.waveStart=performance.now(),this.waveFreeze=null,this.rectsDirty=!0),this.el=e)}triggerWave(e=null,a=null){e&&(this.prevEl={pri:[...e.pri],sec:[...e.sec],deep:[...e.deep]}),this.waveFreeze=typeof a=="number"?a:null,this.waveStart=performance.now(),this.rectsDirty=!0}setTheme(e){this.dark=!!e}setSolo(e){this.solo=!!e}_makeTex(e,a){let o=this.gl,i=o.createTexture();return o.bindTexture(o.TEXTURE_2D,i),o.texImage2D(o.TEXTURE_2D,0,this.internalFmt,e,a,0,o.RGBA,this.texType,null),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),i}_makeFbo(e){let a=this.gl,o=a.createFramebuffer();a.bindFramebuffer(a.FRAMEBUFFER,o);let i=[];return e.forEach((n,r)=>{a.framebufferTexture2D(a.FRAMEBUFFER,a.COLOR_ATTACHMENT0+r,a.TEXTURE_2D,n,0),i.push(a.COLOR_ATTACHMENT0+r)}),a.drawBuffers(i),a.bindFramebuffer(a.FRAMEBUFFER,null),o}_destroyTargets(){if(!this.targets)return;let e=this.gl;for(let a of Object.keys(this.targets)){let o=this.targets[a];o.fbo&&e.deleteFramebuffer(o.fbo),o.tex&&e.deleteTexture(o.tex),o.tex2&&e.deleteTexture(o.tex2)}this.targets=null}_resize(){if(!this.ok)return;this.cssW=Math.max(1,window.innerWidth),this.cssH=Math.max(1,window.innerHeight);let e=Math.min(1,window.devicePixelRatio||1),a=Math.max(64,Math.round(this.cssW*e)),o=Math.max(64,Math.round(this.cssH*e));if(a===this.w&&o===this.h&&this.targets)return;this.w=a,this.h=o,this.cv.width=a,this.cv.height=o,this._destroyTargets();let i=this._makeTex(a,o),n=this._makeTex(a,o),r=Math.max(16,a>>1),f=Math.max(16,o>>1),l=Math.max(8,a>>2),p=Math.max(8,o>>2),y=Math.max(4,a>>3),k=Math.max(4,o>>3),s=this._makeTex(r,f),T=this._makeTex(l,p),b=this._makeTex(y,k);this.targets={scene:{fbo:this._makeFbo([i,n]),tex:i,tex2:n,w:a,h:o},b1:{fbo:this._makeFbo([s]),tex:s,w:r,h:f},b2:{fbo:this._makeFbo([T]),tex:T,w:l,h:p},b3:{fbo:this._makeFbo([b]),tex:b,w:y,h:k}}}_syncPills(){if(!this.rectsDirty)return;this.rectsDirty=!1;let e=0,a=this.cssH,o=this.cssW;for(let i=0;i<this.pillNodes.length&&e<16;i++){let n=this.pillNodes[i];if(!n||!n.isConnected)continue;let r=n.getBoundingClientRect();if(r.width<12||r.height<10||r.bottom<-40||r.top>a+40||r.right<-40||r.left>o+40)continue;let f=e*4;this.pillData[f]=r.left+r.width*.5,this.pillData[f+1]=r.top+r.height*.5,this.pillData[f+2]=r.width*.5,this.pillData[f+3]=r.height*.5;let l=Math.min(r.height*.5,Number(n.dataset.glassRad)||18),p=n.classList.contains("on")||n.classList.contains("lit")||n.classList.contains("checked")||n.classList.contains("charging")?1:.45;this.pillMeta[f]=l,this.pillMeta[f+1]=p,this.pillMeta[f+2]=1,this.pillMeta[f+3]=0,e++}this.pillCount=e}_kawasePass(e,a,o,i,n){let r=this.gl;r.bindFramebuffer(r.FRAMEBUFFER,a.fbo),r.viewport(0,0,a.w,a.h),r.useProgram(this.prKawase),r.activeTexture(r.TEXTURE0),r.bindTexture(r.TEXTURE_2D,e),r.uniform1i(this.uKawase.uTex,0),r.uniform2f(this.uKawase.uTexel,1/o,1/i),r.uniform1f(this.uKawase.uOff,n),r.drawArrays(r.TRIANGLES,0,3)}_render(e){if(!this.ok||!this.targets||document.hidden)return;this._syncPills();let a=this.gl,o=this.targets,i=(e-this.t0)*.001;this.stepped&&(i=Math.floor(i*12)/12),a.bindVertexArray(this.vao),a.disable(a.BLEND),a.bindFramebuffer(a.FRAMEBUFFER,o.scene.fbo),a.viewport(0,0,o.scene.w,o.scene.h),a.useProgram(this.prScene);let n=this.uScene;a.uniform2f(n.uRes,this.cssW,this.cssH),a.uniform1f(n.uTime,i),a.uniform1f(n.uDark,this.dark?1:0),a.uniform1f(n.uSolo,this.solo?1:0),a.uniform3fv(n.uElPri,this.el.pri),a.uniform3fv(n.uElSec,this.el.sec),a.uniform3fv(n.uElDeep,this.el.deep),a.uniform3fv(n.uElHot,this.el.hot);let r=-1;if(typeof this.waveFreeze=="number")r=this.waveFreeze;else if(this.waveStart>=0){let f=(e-this.waveStart)/this.waveDur;f>=1?this.waveStart=-1:f>=0&&(r=1-Math.pow(1-f,2.2))}a.uniform1f(n.uWaveU,r),a.uniform3fv(n.uPrevPri,this.prevEl.pri),a.uniform3fv(n.uPrevSec,this.prevEl.sec),a.uniform3fv(n.uPrevDeep,this.prevEl.deep),a.uniform1i(n.uPillCount,this.pillCount),a.uniform4fv(n.uPills,this.pillData),a.uniform4fv(n.uPillMeta,this.pillMeta),a.drawArrays(a.TRIANGLES,0,3),this._kawasePass(o.scene.tex2,o.b1,o.scene.w,o.scene.h,1.25),this._kawasePass(o.b1.tex,o.b2,o.b1.w,o.b1.h,1.75),this._kawasePass(o.b2.tex,o.b3,o.b2.w,o.b2.h,2.25),a.bindFramebuffer(a.FRAMEBUFFER,null),a.viewport(0,0,this.w,this.h),a.clearColor(0,0,0,0),a.clear(a.COLOR_BUFFER_BIT),a.useProgram(this.prComp),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,o.scene.tex),a.uniform1i(this.uComp.uScene,0),a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,o.b1.tex),a.uniform1i(this.uComp.uB1,1),a.activeTexture(a.TEXTURE2),a.bindTexture(a.TEXTURE_2D,o.b2.tex),a.uniform1i(this.uComp.uB2,2),a.activeTexture(a.TEXTURE3),a.bindTexture(a.TEXTURE_2D,o.b3.tex),a.uniform1i(this.uComp.uB3,3),a.uniform1f(this.uComp.uDark,this.dark?1:0),a.drawArrays(a.TRIANGLES,0,3),a.bindVertexArray(null)}_start(){let e=0,a=o=>{o-e>450&&(this.rectsDirty=!0,e=o),this._render(o),requestAnimationFrame(a)};requestAnimationFrame(a)}};var be={arcane:{id:"arcane",label:"Arcane",aura:"arcane",sfx:"arcane",pri:[.64,.22,1],sec:[.95,.34,1],deep:[.3,.06,.64],hot:[1,.94,1],ink:[.16,.05,.28],hex:{pri:"#a84dff",sec:"#f056ff",light:"#f0c4ff",deep:"#4c129e",darkInk:"#18082e",sparks:["#a84dff","#f056ff","#e4b6ff","#ffffff"],ring:"#f0c4ff",ringOut:"#9c2eff",boltMid:"#e8b6ff",boltOut:"#7e22ff",boltDark:"#d874ff",slash:"#a83dff",slashMid:"#f486ff",cubeRim:"#d874ff",crest0:"#f2c4ff",crest1:"#a83dff",crest2:"#5812b8"},crystal:{f0D:"#df8cff",f0L:"#cc66ff",f1D:"#9a36f0",f1L:"#8020d8",f2D:"#4c1288",f2L:"#3a0c6e",f3D:"#2d0a56",f3L:"#240748",f4D:"#6e20c4",f4L:"#5814a8",f5D:"#f8dcff",f5L:"#efc6ff",t0D:"#fff2ff",t0L:"#f7d8ff",t1D:"#b850ff",t1L:"#9c34f2",t2D:"#4c1494",t2L:"#400e7e",glow:"#d45cff",glint:"#e69cff",runeD:"rgba(238, 198, 255, 0.78)",runeL:"rgba(138, 52, 214, 0.62)",lineD:"rgba(212, 152, 255, 0.54)",lineL:"rgba(148, 62, 224, 0.46)",innerD:"rgba(196, 128, 255, 0.36)",innerL:"rgba(156, 76, 228, 0.34)",nodeD:"rgba(236, 196, 255, 0.70)",nodeL:"rgba(154, 62, 232, 0.60)"},zCleave:{g0:"#9c28ff",g1:"#f062ff",g2:"#6a12d8",glow:"#d454ff",ink:"#1a062c",whipD:"#f8d2ff",whipL:"#a838ff"}},thunder:{id:"thunder",label:"Thunder",aura:"volt",sfx:"cyan",pri:[.08,.9,.96],sec:[1,.76,.16],deep:[.05,.32,.56],hot:[1,.99,.88],ink:[.05,.18,.24],hex:{pri:"#24f0ff",sec:"#ffca2c",light:"#c2fcff",deep:"#0e4c86",darkInk:"#091826",sparks:["#24f0ff","#ffca2c","#98f8ff","#ffffff"],ring:"#b8fcff",ringOut:"#1698ff",boltMid:"#c4fbff",boltOut:"#1688ff",boltDark:"#38f2ff",slash:"#1698ff",slashMid:"#ffcf38",cubeRim:"#38f2ff",crest0:"#e2ffff",crest1:"#24dcff",crest2:"#0e58b8"},crystal:{f0D:"#9efcff",f0L:"#62e8ff",f1D:"#18a8f0",f1L:"#1084d8",f2D:"#0d4488",f2L:"#0a3670",f3D:"#07224d",f3L:"#051a3c",f4D:"#1c78c8",f4L:"#1462b0",f5D:"#fff6c4",f5L:"#ffe68c",t0D:"#ffffff",t0L:"#e6fcff",t1D:"#38dcff",t1L:"#18b4f0",t2D:"#0d4288",t2L:"#0a3674",glow:"#28f0ff",glint:"#9ef8ff",runeD:"rgba(196, 250, 255, 0.82)",runeL:"rgba(14, 124, 178, 0.68)",lineD:"rgba(92, 236, 255, 0.56)",lineL:"rgba(14, 148, 198, 0.48)",innerD:"rgba(255, 212, 92, 0.40)",innerL:"rgba(218, 148, 18, 0.38)",nodeD:"rgba(255, 224, 120, 0.78)",nodeL:"rgba(20, 148, 198, 0.65)"},zCleave:{g0:"#ff8c12",g1:"#ffd838",g2:"#ff5c10",glow:"#ffaa18",ink:"#1a0c04",whipD:"#fff6ba",whipL:"#ffae18"}},solar:{id:"solar",label:"Solar",aura:"solar",sfx:"solar",pri:[1,.22,.3],sec:[1,.72,.14],deep:[.48,.04,.14],hot:[1,.96,.84],ink:[.22,.04,.08],hex:{pri:"#ff3454",sec:"#ffbe2e",light:"#ffe0a8",deep:"#7a0c26",darkInk:"#240810",sparks:["#ff3454","#ffbe2e","#ff8c42","#ffffff"],ring:"#ffe0a8",ringOut:"#e8194a",boltMid:"#ffe294",boltOut:"#e8194a",boltDark:"#ff6438",slash:"#e8194a",slashMid:"#ffbe2e",cubeRim:"#ff7040",crest0:"#fff0b8",crest1:"#ff5a30",crest2:"#a80c30"},crystal:{f0D:"#ffcf70",f0L:"#ffb048",f1D:"#ff3856",f1L:"#e62044",f2D:"#8a0e2c",f2L:"#6e0a22",f3D:"#4a0618",f3L:"#3a0412",f4D:"#c81c40",f4L:"#a61432",f5D:"#fff0c2",f5L:"#ffe09a",t0D:"#fff6dc",t0L:"#ffedd0",t1D:"#ff5a3c",t1L:"#e83828",t2D:"#7a0a24",t2L:"#62081c",glow:"#ff4258",glint:"#ffd888",runeD:"rgba(255, 224, 174, 0.82)",runeL:"rgba(196, 32, 64, 0.66)",lineD:"rgba(255, 134, 112, 0.56)",lineL:"rgba(214, 42, 74, 0.48)",innerD:"rgba(255, 198, 78, 0.40)",innerL:"rgba(222, 128, 22, 0.36)",nodeD:"rgba(255, 218, 124, 0.78)",nodeL:"rgba(214, 42, 74, 0.64)"},zCleave:{g0:"#e8194a",g1:"#ffbe2e",g2:"#ff4a18",glow:"#ff5432",ink:"#22060c",whipD:"#ffe8a2",whipL:"#e82848"}}},mt=["arcane","thunder","solar"],ut="arcane",Xt=new Set;function xt(){return be[ut]||be.arcane}function We(O){let e=be[O]?O:"arcane";ut=e;let a=be[e];for(let o of Xt)o(a,e);return a}var bt={solar:{top:"#fffef2",mid:"#ffcf33",bot:"#ff2b55",stroke:"#171122",shadow:"#e5134d"},cyan:{top:"#ffffff",mid:"#78f2ff",bot:"#1e78ff",stroke:"#0c1830",shadow:"#1b85f0"},thunder:{top:"#ffffff",mid:"#ffdf5c",bot:"#18c8ff",stroke:"#0d162c",shadow:"#e89614"},spectral:{top:"#f4fffb",mid:"#3cf0b4",bot:"#7b4dff",stroke:"#151930",shadow:"#7b4dff"},arcane:{top:"#ffffff",mid:"#f08cff",bot:"#7822e8",stroke:"#160a2a",shadow:"#c434ff"},impact:{top:"#ffffff",mid:"#ffe478",bot:"#ff1f4a",stroke:"#110c1c",shadow:"#110c1c"},overdrive:{top:"#ffffff",mid:"#fff08a",bot:"#ff2442",stroke:"#120b1c",shadow:"#ff9618"}},Kt=0;function gt(O,{x:e="50%",y:a="14%",palette:o="solar",size:i=30,tilt:n=-11,zIndex:r=20}={}){let f=bt[o]||bt.solar,l="sfx-g-"+ ++Kt,p=[...O],y=Math.max(130,p.length*i*1.12+56),k=i*2.2,s=document.createElement("div");s.className="sfx-pop",Object.assign(s.style,{position:"absolute",left:typeof e=="number"?e+"px":e,top:typeof a=="number"?a+"px":a,width:y+"px",height:k+"px",marginLeft:-y/2+"px",marginTop:-k/2+"px",pointerEvents:"none",zIndex:String(r),transformOrigin:"50% 60%"});let T=/[\u0600-\u06FF]/.test(O)?`<tspan font-size="${(i*1.1).toFixed(1)}">${O}</tspan>`:p.map((w,m)=>{let x="\u30A1\u30A3\u30A5\u30A7\u30A9\u30C3\u30E3\u30E5\u30E7\u30FB".includes(w),C=w==="!"||w==="\uFF01",u=(m%2===0?-2:2.2)+(x?3.2:0)-(C?2.5:0),h=x?i*.78:C?i*1.16:i*(1+(m===0?.14:0));return`<tspan dx="${(m===0?0:-i*.05).toFixed(1)}" dy="${u.toFixed(1)}" font-size="${h.toFixed(1)}">${w}</tspan>`}).join(""),b=y/2,c=k*.62,S=`font-family="Rakkas, 'Noto Sans CJK JP Black', 'Noto Sans CJK JP', 'Noto Sans JP', 'Hiragino Kaku Gothic StdN', ui-sans-serif, system-ui, sans-serif" font-weight="900" font-style="italic" text-anchor="middle"`;return s.innerHTML=`<svg width="${y}" height="${k}" viewBox="0 0 ${y} ${k}" overflow="visible" aria-hidden="true">
    <defs>
      <linearGradient id="${l}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${f.top}"/>
        <stop offset="50%" stop-color="${f.mid}"/>
        <stop offset="100%" stop-color="${f.bot}"/>
      </linearGradient>
    </defs>
    <g transform="translate(${b}, ${c}) skewX(-12) rotate(${n})">
      <text x="5" y="6" ${S} fill="${f.shadow}" stroke="${f.stroke}" stroke-width="${(i*.26).toFixed(1)}" stroke-linejoin="round" paint-order="stroke fill" opacity="0.94">${T}</text>
      <text x="0" y="0" ${S} fill="url(#${l})" stroke="${f.stroke}" stroke-width="${(i*.22).toFixed(1)}" stroke-linejoin="round" paint-order="stroke fill">${T}</text>
    </g>
  </svg>`,s}function vt(O,e,a={}){let{dur:o=780,scale:i=1}=a,n=gt(e,a);O.appendChild(n);let r=n.animate([{opacity:0,transform:`scale(${.35*i}, ${1.55*i}) translateY(10px)`},{opacity:1,transform:`scale(${1.18*i}, ${.88*i}) translateY(-4px)`,offset:.14},{opacity:1,transform:`scale(${.98*i}, ${1.03*i}) translate(-2px, -2px)`,offset:.28},{opacity:1,transform:`scale(${1.02*i}, ${.99*i}) translate(2px, -4px)`,offset:.48},{opacity:1,transform:`scale(${1*i}) translateY(-6px)`,offset:.72},{opacity:0,transform:`scale(${1.12*i}, ${.86*i}) translateY(-16px)`}],{duration:o,easing:"cubic-bezier(0.16, 1, 0.3, 1)",fill:"forwards"});return r.onfinish=()=>n.remove(),n}function wt(O,e,a={}){let{tremble:o=2.2,scale:i=1}=a,n=gt(e,{zIndex:14,...a});O.appendChild(n),n.animate([{opacity:0,transform:`scale(${.4*i}, ${1.5*i}) translateY(12px)`},{opacity:1,transform:`scale(${1.15*i}, ${.92*i}) translateY(-3px)`,offset:.55},{opacity:1,transform:`scale(${i}) translateY(0)`}],{duration:240,easing:"cubic-bezier(0.16, 1, 0.3, 1)",fill:"forwards"});let r=n.animate([{transform:`scale(${i}) translate(${-o}px, ${-o*.6}px)`},{transform:`scale(${i*1.04}) translate(${o}px, ${o*.5}px)`},{transform:`scale(${i*.99}) translate(${-o*.6}px, ${o*.7}px)`},{transform:`scale(${i*1.03}) translate(${o*.8}px, ${-o*.5}px)`}],{duration:190,iterations:1/0,delay:230,easing:"steps(2)"});return{el:n,remove(){r.cancel(),n.remove()}}}var Yt={lv1:"sounds/lv1-ignite.wav",lv2:"sounds/lv2-overclock.wav",lv3:"sounds/lv3-max.wav",lv3Alt:"sounds/lv3-max-alt.wav",aura:"sounds/aura-storm.wav",bolt1:"sounds/bolt-1.wav",bolt2:"sounds/bolt-2.wav",bolt3:"sounds/bolt-3.wav",flash:"sounds/flash-step.wav",beamDeadlock:"sounds/beam-deadlock.wav",beamSweep:"sounds/beam-sweep.wav",beamPush:"sounds/beam-push.wav",beamBreak:"sounds/beam-break.wav",beamBreakAlt:"sounds/beam-break-alt.wav",sealAwake:"sounds/seal-awake.wav",sealImplode:"sounds/seal-implode.wav",sealDetonate:"sounds/seal-detonate.wav",sealEmbers:"sounds/seal-embers.wav",toggleFlashStep:"sounds/toggle-flashstep.wav",toggleBoom:"sounds/toggle-boom.wav",toggleLock:"sounds/toggle-lock.wav",toggleOff:"sounds/toggle-off.wav",parryClang:"sounds/parry-clang.wav",parryCrush:"sounds/parry-crush.wav",parryChain:"sounds/parry-chain.wav",dropHover:"sounds/drop-hover.wav",dropImpact:"sounds/drop-impact.wav",dropVerify:"sounds/drop-verify.wav"},qe=class{constructor(){this.ctx=null,this.muted=!1,this.noiseBuf=null,this.onEvent=null,this.buffers=new Map,this._loading=!1,this._boltIdx=0}_emit(e,...a){this.onEvent&&this.onEvent(e,...a)}_loadSamples(e){if(!(this._loading||!e||typeof fetch!="function")){this._loading=!0;for(let[a,o]of Object.entries(Yt))fetch(new URL(o.replace(/^sounds\//,""),this.base||new URL("sounds/",document.baseURI))).then(i=>i.ok?i.arrayBuffer():null).then(i=>i?e.decodeAudioData(i):null).then(i=>{i&&this.buffers.set(a,i)}).catch(()=>{})}}_playSample(e,{vol:a=.72,rate:o=1}={}){let i=this.ensure();if(!i)return!1;let n=this.buffers.get(e);if(!n)return!1;let r=i.createBufferSource();r.buffer=n,r.playbackRate.value=o;let f=i.createGain();return f.gain.value=a,r.connect(f).connect(i.destination),r.start(i.currentTime),!0}ensure(){if(this.muted)return null;if(!this.ctx){let e=window.AudioContext||window.webkitAudioContext;if(!e)return null;this.ctx=new e,this._loadSamples(this.ctx)}if(this.ctx.state==="suspended"&&this.ctx.resume().catch(()=>{}),!this.noiseBuf&&this.ctx){let e=this.ctx.sampleRate,a=this.ctx.createBuffer(1,e*1.2,e),o=a.getChannelData(0);for(let i=0;i<o.length;i++)o[i]=Math.random()*2-1;this.noiseBuf=a}return this.ctx}unleash(){if(this._emit("unleash"),this._playSample("lv3Alt",{vol:.72,rate:1.04}))return;let e=this.ensure();if(!e)return;let a=e.currentTime,o=e.createOscillator(),i=e.createGain();o.type="sawtooth",o.frequency.setValueAtTime(175,a),o.frequency.exponentialRampToValueAtTime(34,a+.34),i.gain.setValueAtTime(.28,a),i.gain.exponentialRampToValueAtTime(.001,a+.38);let n=e.createBiquadFilter();n.type="lowpass",n.frequency.setValueAtTime(420,a),o.connect(n).connect(i).connect(e.destination),o.start(a),o.stop(a+.4);let r=e.createBufferSource();r.buffer=this.noiseBuf;let f=e.createBiquadFilter();f.type="bandpass",f.frequency.setValueAtTime(1800,a),f.frequency.exponentialRampToValueAtTime(280,a+.25);let l=e.createGain();l.gain.setValueAtTime(.24,a),l.gain.exponentialRampToValueAtTime(.001,a+.28),r.connect(f).connect(l).connect(e.destination),r.start(a),r.stop(a+.3)}crackle(e=1){this._emit("crackle",e);let a=["bolt1","bolt2","bolt3"],o=a[this._boltIdx++%a.length];if(this._playSample(o,{vol:.36,rate:.94+Math.random()*.14*e}))return;let i=this.ensure();if(!i)return;let n=i.currentTime,r=i.createBufferSource();r.buffer=this.noiseBuf;let f=i.createBiquadFilter();f.type="bandpass",f.frequency.setValueAtTime(2400*e,n),f.Q.value=3.2;let l=i.createGain();l.gain.setValueAtTime(.08,n),l.gain.exponentialRampToValueAtTime(.001,n+.065),r.connect(f).connect(l).connect(i.destination),r.start(n),r.stop(n+.07)}beamSweep(e=1){this._emit("beamSweep",e),!this._playSample("beamSweep",{vol:.44,rate:.92+e*.16})&&this.crackle(e)}beamPush(){this._emit("beamPush"),!this._playSample("beamPush",{vol:.78})&&this.levelUp(2)}beamBreak(){this._emit("beamBreak"),!this._playSample("beamBreak",{vol:.92})&&this.levelUp(3)}sealAwake(){this._emit("sealAwake"),!this._playSample("sealAwake",{vol:.72})&&this.levelUp(1)}sealImplode(){this._emit("sealImplode"),!this._playSample("sealImplode",{vol:.78})&&this.sealPulse(.75)}sealDetonate(){this._emit("sealDetonate"),!this._playSample("sealDetonate",{vol:.94})&&this.unleash()}toggleFlashStep(){this._emit("toggleFlashStep"),!this._playSample("toggleFlashStep",{vol:.78})&&this.flashStep(!0)}toggleBoom(){this._emit("toggleBoom"),!this._playSample("toggleBoom",{vol:.88})&&this.levelUp(2)}toggleOff(){this._emit("toggleOff"),!this._playSample("toggleOff",{vol:.72})&&this.flashStep(!1)}parryClang(){this._emit("parryClang"),!this._playSample("parryClang",{vol:.84})&&this.crackle(1.5)}parryCrush(){this._emit("parryCrush"),!this._playSample("parryCrush",{vol:.9})&&this.shatter()}parryChain(){this._emit("parryChain"),!this._playSample("parryChain",{vol:.94})&&this.levelUp(3)}dropHover(){this._emit("dropHover"),!this._playSample("dropHover",{vol:.78})&&this.sealImplode()}dropImpact(){this._emit("dropImpact"),!this._playSample("dropImpact",{vol:.95})&&this.unleash()}dropVerify(){this._emit("dropVerify"),!this._playSample("dropVerify",{vol:.86})&&this.parryClang()}levelUp(e){if(this._emit("levelUp",e),e===1&&this._playSample("lv1",{vol:.72})||e===2&&this._playSample("lv2",{vol:.8})||e===3&&this._playSample("lv3",{vol:.9}))return;let a=this.ensure();if(!a)return;let o=a.currentTime;(e===1?[523.25,659.25]:e===2?[659.25,880]:[587.33,880,1174.66,1760]).forEach((n,r)=>{let f=a.createOscillator(),l=a.createGain();f.type=e===3?"triangle":"sine",f.frequency.setValueAtTime(n,o+r*.035),e===3&&f.frequency.exponentialRampToValueAtTime(n*1.015,o+.45),l.gain.setValueAtTime(e===3?.12:.09,o+r*.035),l.gain.exponentialRampToValueAtTime(.001,o+(e===3?.55:.22)+r*.035),f.connect(l).connect(a.destination),f.start(o+r*.035),f.stop(o+.65)}),e===3&&this.unleash()}shatter(){let e=this.ensure();if(!e)return;let a=e.currentTime;[1920,2640,3380,4120].forEach((o,i)=>{let n=e.createOscillator(),r=e.createGain();n.type="sine",n.frequency.setValueAtTime(o,a+i*.018),n.frequency.exponentialRampToValueAtTime(o*.72,a+.18+i*.018),r.gain.setValueAtTime(.07,a+i*.018),r.gain.exponentialRampToValueAtTime(.001,a+.2+i*.018),n.connect(r).connect(e.destination),n.start(a+i*.018),n.stop(a+.24)}),this.slash(1.15)}puff(){let e=this.ensure();if(!e)return;let a=e.currentTime,o=e.createBufferSource();o.buffer=this.noiseBuf;let i=e.createBiquadFilter();i.type="lowpass",i.frequency.setValueAtTime(900,a),i.frequency.exponentialRampToValueAtTime(220,a+.22);let n=e.createGain();n.gain.setValueAtTime(.11,a),n.gain.exponentialRampToValueAtTime(.001,a+.24),o.connect(i).connect(n).connect(e.destination),o.start(a),o.stop(a+.25)}flashStep(e){if(this._emit("flashStep",e),this._playSample("flash",{vol:.72,rate:e?1.04:.92}))return;let a=this.ensure();if(!a)return;let o=a.currentTime,i=a.createOscillator(),n=a.createGain();i.type="sine",i.frequency.setValueAtTime(e?540:1280,o),i.frequency.exponentialRampToValueAtTime(e?1960:420,o+.085),n.gain.setValueAtTime(.13,o),n.gain.exponentialRampToValueAtTime(.001,o+.11),i.connect(n).connect(a.destination),i.start(o),i.stop(o+.12),this.crackle(1.4)}slash(e=1){let a=this.ensure();if(!a)return;let o=a.currentTime,i=a.createBufferSource();i.buffer=this.noiseBuf;let n=a.createBiquadFilter();n.type="bandpass",n.Q.value=2.4,n.frequency.setValueAtTime(3600*e,o),n.frequency.exponentialRampToValueAtTime(620*e,o+.14);let r=a.createGain();r.gain.setValueAtTime(.16,o),r.gain.exponentialRampToValueAtTime(.001,o+.16),i.connect(n).connect(r).connect(a.destination),i.start(o),i.stop(o+.18)}homing(){let e=this.ensure();if(!e)return;let a=e.currentTime,o=e.createOscillator(),i=e.createGain();o.type="triangle",o.frequency.setValueAtTime(920,a),o.frequency.exponentialRampToValueAtTime(1640,a+.24),i.gain.setValueAtTime(.08,a),i.gain.exponentialRampToValueAtTime(.001,a+.27),o.connect(i).connect(e.destination),o.start(a),o.stop(a+.28)}jab(){let e=this.ensure();if(!e)return;let a=e.currentTime,o=e.createOscillator(),i=e.createGain();o.type="triangle",o.frequency.setValueAtTime(480+Math.random()*240,a),o.frequency.exponentialRampToValueAtTime(160,a+.04),i.gain.setValueAtTime(.06,a),i.gain.exponentialRampToValueAtTime(.001,a+.045),o.connect(i).connect(e.destination),o.start(a),o.stop(a+.05)}sealPulse(e){let a=this.ensure();if(!a)return;let o=a.currentTime,i=a.createOscillator(),n=a.createGain();i.type="sine";let r=220+e*540;i.frequency.setValueAtTime(r,o),i.frequency.exponentialRampToValueAtTime(r*1.18,o+.09),n.gain.setValueAtTime(.06+e*.05,o),n.gain.exponentialRampToValueAtTime(.001,o+.11),i.connect(n).connect(a.destination),i.start(o),i.stop(o+.12)}cutIn(){let e=this.ensure();if(!e)return;let a=e.currentTime;[440,659.25,1108.73,1760].forEach((o,i)=>{let n=e.createOscillator(),r=e.createGain();n.type="sawtooth";let f=e.createBiquadFilter();f.type="lowpass",f.frequency.value=2600,n.frequency.setValueAtTime(o,a+i*.015),r.gain.setValueAtTime(.055,a+i*.015),r.gain.exponentialRampToValueAtTime(.001,a+.34),n.connect(f).connect(r).connect(e.destination),n.start(a+i*.015),n.stop(a+.36)})}elementShift(e="arcane"){this._emit("elementShift",e);let a=this.ensure();if(!a)return;let o=a.currentTime;if(e==="thunder"){let r=a.createOscillator(),f=a.createGain();r.type="sawtooth";let l=a.createBiquadFilter();l.type="bandpass",l.Q.value=3.2,l.frequency.setValueAtTime(2800,o),l.frequency.exponentialRampToValueAtTime(720,o+.14),r.frequency.setValueAtTime(2180,o),r.frequency.exponentialRampToValueAtTime(340,o+.09),r.frequency.exponentialRampToValueAtTime(1640,o+.22),f.gain.setValueAtTime(.14,o),f.gain.exponentialRampToValueAtTime(.001,o+.26),r.connect(l).connect(f).connect(a.destination),r.start(o),r.stop(o+.28),this.crackle(1.65),setTimeout(()=>this.crackle(1.25),70);return}if(e==="solar"){let r=a.createBufferSource();r.buffer=this.noiseBuf;let f=a.createBiquadFilter();f.type="bandpass",f.Q.value=1.6,f.frequency.setValueAtTime(340,o),f.frequency.exponentialRampToValueAtTime(2150,o+.14),f.frequency.exponentialRampToValueAtTime(520,o+.42);let l=a.createGain();l.gain.setValueAtTime(.001,o),l.gain.linearRampToValueAtTime(.22,o+.07),l.gain.exponentialRampToValueAtTime(.001,o+.44),r.connect(f).connect(l).connect(a.destination),r.start(o),r.stop(o+.46);let p=a.createOscillator(),y=a.createGain();p.type="sine",p.frequency.setValueAtTime(132,o),p.frequency.exponentialRampToValueAtTime(42,o+.3),y.gain.setValueAtTime(.26,o),y.gain.exponentialRampToValueAtTime(.001,o+.34),p.connect(y).connect(a.destination),p.start(o),p.stop(o+.36);return}[587.33,880,1318.51,1760].forEach((r,f)=>{let l=a.createOscillator(),p=a.createGain();l.type=f%2===0?"sine":"triangle",l.frequency.setValueAtTime(r*.996,o+f*.022),l.frequency.exponentialRampToValueAtTime(r*1.012,o+.36),p.gain.setValueAtTime(.001,o+f*.022),p.gain.linearRampToValueAtTime(.068-f*.01,o+f*.022+.035),p.gain.exponentialRampToValueAtTime(.001,o+.44),l.connect(p).connect(a.destination),l.start(o+f*.022),l.stop(o+.46)});let i=a.createOscillator(),n=a.createGain();i.type="sine",i.frequency.setValueAtTime(155,o),i.frequency.exponentialRampToValueAtTime(56,o+.32),n.gain.setValueAtTime(.18,o),n.gain.exponentialRampToValueAtTime(.001,o+.36),i.connect(n).connect(a.destination),i.start(o),i.stop(o+.38)}comboTick(e=1){let a=this.ensure();if(!a)return;let o=a.currentTime,i=[0,2,4,7,9,12,14,16,19,21,24],n=i[Math.min(i.length-1,Math.max(0,(e-1)%i.length))],r=e>11?1.25:1,f=440*Math.pow(2,n/12)*r,l=a.createOscillator(),p=a.createGain();if(l.type="triangle",l.frequency.setValueAtTime(f,o),l.frequency.exponentialRampToValueAtTime(f*1.12,o+.055),p.gain.setValueAtTime(.075,o),p.gain.exponentialRampToValueAtTime(.001,o+.085),l.connect(p).connect(a.destination),l.start(o),l.stop(o+.095),e>0&&e%5===0){let y=a.createOscillator(),k=a.createGain();y.type="sine",y.frequency.setValueAtTime(f*2,o),k.gain.setValueAtTime(.055,o),k.gain.exponentialRampToValueAtTime(.001,o+.16),y.connect(k).connect(a.destination),y.start(o),y.stop(o+.18)}}},me=new qe;var Xe=`/* Aura Clash UI: the stylesheet every control's shadow root adopts.
   Made once from the original showcase page. .ac-body stands in for the page's <body>, so
   ".ac-body.dark" is Midnight theme and ".ac-body[data-el=thunder]" is the Thunder element. */
:host { display: block; position: relative; }
:host([hidden]) { display: none; }
.ac-body {
  font: 15px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans JP", sans-serif;
  color: var(--ink);
  -webkit-font-smoothing: antialiased;
}
.ac-body *, .ac-body *::before, .ac-body *::after { box-sizing: border-box; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ac-body {
    --bg: #f6f1e7;
    --bg-grid: rgba(23, 18, 31, 0.035);
    --surface: #ffffff;
    --surface-sub: #efe8da;
    --ink: #17121f;
    --muted: #686074;
    --line: rgba(23, 18, 31, 0.14);
    --crimson: #e8194a;
    --gold: #ffbe2e;
    --gold-hi: #ffe98a;
    --cyan: #1fc8f0;
    --violet: #7b4dff;
    --emerald: #14d898;
    --pill-bg: #171c36;
    --shadow-ink: #17121f;
  }

  .ac-body.dark {
    --bg: #0b0d17;
    --bg-grid: rgba(145, 165, 255, 0.04);
    --surface: #15192b;
    --surface-sub: #101322;
    --ink: #f4f2fc;
    --muted: #9894b2;
    --line: rgba(255, 255, 255, 0.12);
    --pill-bg: #0d1020;
    --shadow-ink: #05060c;
  }

  * { box-sizing: border-box; }

  /* Header */

  /* Main showcase grid */

  .cell {
    position: relative;
    padding: 18px 0 16px;
    min-height: 340px;
    display: flex;
    flex-direction: column;
  }
  .cell.hot { z-index: 6; }
  .cell-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
  }
  .cell h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 800;
    color: var(--ink);
  }
  .cell .move-tag {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--muted);
    letter-spacing: 0.02em;
  }
  .stage {
    position: relative;
    flex: 1;
    display: grid;
    place-items: center;
    min-height: 245px;
  }
  .line {
    margin: 4px 0 0;
    min-height: 2.85em;
    line-height: 1.4;
    font-size: 13.5px;
    color: var(--muted);
    text-align: center;
  }

  /* =====================================================================
     01 \xB7 PRIMARY BUTTON (UNLEASH \u2014 FINISHING IMPACT FLASH)
     ===================================================================== */
  .unleash {
    position: relative;
    z-index: 3;
    font: inherit;
    font-size: 22px;
    font-weight: 900;
    font-style: italic;
    letter-spacing: 0.03em;
    color: #fff;
    background: linear-gradient(180deg, #ff335f 0%, #e5134d 58%, #bd0b3d 100%);
    border: 3px solid var(--shadow-ink);
    border-radius: 14px;
    padding: 14px 40px;
    box-shadow: 0 6px 0 var(--shadow-ink), inset 0 3px 0 rgba(255, 255, 255, 0.34), inset 0 -5px 0 rgba(0, 0, 0, 0.2);
    cursor: pointer;
    overflow: hidden;
    user-select: none;
    transition: transform 95ms cubic-bezier(.2, 1.6, .4, 1), box-shadow 95ms ease;
  }
  .unleash::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(112deg, transparent 20%, rgba(255,255,255,0.45) 48%, transparent 70%);
    transform: translateX(-130%);
    pointer-events: none;
  }
  .unleash.sheen::after {
    animation: btn-sheen 420ms ease-out forwards;
  }
  @keyframes btn-sheen {
    from { transform: translateX(-120%); }
    to   { transform: translateX(130%); }
  }
  .unleash.down {
    transform: translateY(5px) scale(1.06, 0.91);
    box-shadow: 0 1px 0 var(--shadow-ink), inset 0 -4px 0 rgba(0, 0, 0, 0.25);
  }
  .unleash.rebound {
    transform: translateY(-3px) scale(0.97, 1.05);
  }
  .unleash:focus-visible { outline: 3px solid var(--cyan); outline-offset: 5px; }

  /* =====================================================================
     02 \xB7 SLIDER (CONCEPT A \xB7 ESCALATING DUAL ENERGY BEAM CLASH)
     ===================================================================== */
  .clash-wrap {
    position: relative;
    width: min(440px, 88vw);
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .clash {
    position: relative;
    width: 100%;
    height: 196px;
    user-select: none;
  }
  .clash .rail {
    position: absolute;
    left: 16px;
    right: 16px;
    top: 98px;
    height: 28px;
    border: 3px solid var(--shadow-ink);
    border-radius: 999px;
    background: var(--pill-bg);
    box-shadow: 0 4.5px 0 var(--shadow-ink);
    z-index: 3;
    transition: box-shadow 160ms ease, border-color 160ms ease;
  }
  .ac-body.dark .clash .rail {
    border-color: rgba(255, 255, 255, 0.28);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.7);
  }
  .clash.ovp-cyan .rail {
    border-color: #78f2ff;
    box-shadow: 0 0 0 2.5px var(--shadow-ink), 0 4.5px 0 var(--shadow-ink), 0 0 26px rgba(40, 224, 255, 0.72);
    animation: clash-hum 0.10s steps(2) infinite;
  }
  .clash.ovp-red .rail {
    border-color: #ffe588;
    box-shadow: 0 0 0 2.5px var(--shadow-ink), 0 4.5px 0 var(--shadow-ink), 0 0 26px rgba(255, 148, 24, 0.75);
    animation: clash-hum 0.10s steps(2) infinite;
  }
  .clash.brk-cyan .rail {
    border-color: #ffffff;
    box-shadow: 0 0 0 3px var(--shadow-ink), 0 5px 0 var(--shadow-ink), 0 0 38px rgba(56, 228, 255, 0.96), 0 0 72px rgba(255, 200, 46, 0.65);
    animation: clash-hum-max 0.065s steps(2) infinite;
  }
  .clash.brk-red .rail {
    border-color: #ffffff;
    box-shadow: 0 0 0 3px var(--shadow-ink), 0 5px 0 var(--shadow-ink), 0 0 38px rgba(255, 190, 46, 0.96), 0 0 72px rgba(232, 25, 74, 0.75);
    animation: clash-hum-max 0.065s steps(2) infinite;
  }
  @keyframes clash-hum {
    0%   { transform: translate(-0.8px, -0.5px); }
    50%  { transform: translate(0.9px, 0.5px); }
    100% { transform: translate(-0.4px, 0.6px); }
  }
  @keyframes clash-hum-max {
    0%   { transform: translate(-1.9px, -1.1px) scale(1.005, 0.995); }
    50%  { transform: translate(1.9px, 1.1px) scale(0.995, 1.006); }
    100% { transform: translate(-1.0px, 1.2px) scale(1.004, 0.996); }
  }
  .clash .thumb {
    position: absolute;
    top: 89px;
    left: 50%;
    width: 15px;
    height: 46px;
    margin-left: -7.5px;
    border-radius: 8px;
    background: linear-gradient(180deg, #323c6e 0%, #171c36 55%, #0c1022 100%);
    border: 3px solid var(--shadow-ink);
    box-shadow: 0 3px 0 var(--shadow-ink), inset 0 2px 0 rgba(255, 255, 255, 0.28);
    z-index: 6;
    pointer-events: none;
    transition: opacity 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
  }
  .ac-body.dark .clash .thumb {
    border-color: rgba(255, 255, 255, 0.45);
    box-shadow: 0 0 12px rgba(56, 228, 255, 0.45);
  }
  .clash.brk-cyan .thumb,
  .clash.brk-red .thumb {
    opacity: 0;
  }
  .clash .val {
    position: absolute;
    z-index: 16;
    top: 28px;
    font-family: "Noto Sans CJK JP Black", "Noto Sans CJK JP", ui-sans-serif, system-ui, sans-serif;
    font-weight: 900;
    font-style: italic;
    font-size: 16px;
    letter-spacing: 0.02em;
    background: var(--surface);
    color: var(--ink);
    border: 2.5px solid var(--shadow-ink);
    border-radius: 9px;
    padding: 2px 10px;
    transform: translateX(-50%) skewX(-10deg);
    box-shadow: 3px 3px 0 var(--cyan);
    pointer-events: none;
    white-space: nowrap;
    transition: box-shadow 120ms ease, background-color 140ms ease, color 140ms ease, font-size 140ms ease;
  }
  .clash .val.red-lead { box-shadow: 3px 3px 0 var(--crimson); }
  .clash.brk-cyan .val,
  .clash.brk-red .val {
    font-size: 20px;
    background: #17121f;
    color: #fff6b8;
    border-color: #ffffff;
    box-shadow: 3px 3px 0 var(--crimson), 0 0 22px rgba(255, 200, 46, 0.9);
  }
  .clash.brk-cyan .val {
    box-shadow: 3px 3px 0 #24dcff, 0 0 24px rgba(56, 228, 255, 0.95);
  }
  .clash input[type="range"] {
    position: absolute;
    left: 6px;
    right: 6px;
    top: 72px;
    height: 78px;
    width: calc(100% - 12px);
    margin: 0;
    opacity: 0;
    cursor: ew-resize;
    touch-action: pan-y;
    z-index: 14;
  }
  .clash:focus-within .rail { outline: 3px solid var(--cyan); outline-offset: 5px; }
  .clash-chips {
    position: relative;
    display: flex;
    gap: 6px;
    margin-top: 2px;
    z-index: 12;
  }

  /* =====================================================================
     03 \xB7 LOADING BAR (SUPER METER \xB7 LV.0 \u2192 LV.3)
     ===================================================================== */
  .meter-wrap {
    position: relative;
    width: min(440px, 88vw);
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .meter {
    position: relative;
    width: 100%;
    height: 220px;
    cursor: pointer;
    user-select: none;
  }
  .meter:focus-visible { outline: 3px solid var(--cyan); outline-offset: 6px; border-radius: 12px; }
  .meter .lv {
    position: absolute;
    left: 6px;
    top: 74px;
    font-family: "Noto Sans CJK JP Black", "Noto Sans CJK JP", "Noto Sans JP", ui-sans-serif, system-ui, sans-serif;
    font-weight: 900;
    font-style: italic;
    font-size: 21px;
    letter-spacing: 0.03em;
    z-index: 11;
    transform-origin: left center;
    paint-order: stroke fill;
    -webkit-text-stroke: 4px var(--bg);
    transition: transform 140ms cubic-bezier(.2, 1.7, .4, 1), color 140ms;
  }
  .meter.l1 .lv {
    font-size: 22px;
    color: #fff2b2;
    -webkit-text-stroke: 4.5px #17121f;
    text-shadow: 2px 2px 0 #d95d00;
  }
  .meter.l2 .lv {
    font-size: 25px;
    color: #fff2a8;
    -webkit-text-stroke: 5px #17121f;
    text-shadow: 2.5px 2.5px 0 #e8194a, 0 0 16px rgba(255, 165, 24, 0.9);
    animation: lv2-pulse 0.32s ease-in-out infinite alternate;
  }
  @keyframes lv2-pulse {
    from { transform: scale(1.0) rotate(-2deg); }
    to   { transform: scale(1.07) rotate(-4.5deg); }
  }
  .meter.l3 .lv {
    font-size: 28px;
    color: #fff8cc;
    -webkit-text-stroke: 6px #17121f;
    text-shadow: 3px 3px 0 #e8194a, 0 0 24px rgba(255, 200, 60, 1), 0 0 44px rgba(56, 228, 255, 0.8);
    animation: lv3-pulse 0.19s ease-in-out infinite alternate;
  }
  @keyframes lv3-pulse {
    from { transform: scale(1.0) rotate(-3deg); }
    to   { transform: scale(1.13) rotate(-6deg); }
  }
  .meter .lv.pop { transform: scale(1.52) rotate(-8deg); }

  .meter .pill {
    position: absolute;
    left: 0;
    right: 0;
    top: 140px;
    height: 36px;
    border: 3px solid var(--shadow-ink);
    border-radius: 18px;
    background: var(--pill-bg);
    overflow: hidden;
    z-index: 3;
    box-shadow: 0 4.5px 0 var(--shadow-ink);
    transition: box-shadow 180ms ease, right 260ms cubic-bezier(.2, 1.2, .35, 1);
  }
  .meter.has-dragon .pill {
    right: 112px;
  }
  .chip.active {
    border-color: var(--crimson);
    color: var(--crimson);
    background: rgba(232, 25, 74, 0.08);
  }
  .ac-body.dark .chip.active {
    border-color: var(--gold);
    color: var(--gold);
    background: rgba(255, 190, 46, 0.12);
  }
  .ac-body.dark .meter .pill {
    border-color: rgba(255, 255, 255, 0.25);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.65);
  }
  .meter.l2 .pill {
    border-color: #ffe588;
    box-shadow:
      0 0 0 2.5px var(--shadow-ink),
      0 4.5px 0 var(--shadow-ink),
      0 0 24px rgba(255, 148, 24, 0.72),
      0 0 44px rgba(232, 25, 74, 0.38);
    animation: pill-hum-l2 0.11s steps(2) infinite;
  }
  @keyframes pill-hum-l2 {
    0%   { transform: translate(-0.9px, -0.5px); }
    50%  { transform: translate(0.9px, 0.5px); }
    100% { transform: translate(-0.4px, 0.6px); }
  }
  .meter.l3 .pill {
    border-color: #ffffff;
    box-shadow:
      0 0 0 3px var(--shadow-ink),
      0 5px 0 var(--shadow-ink),
      0 0 36px rgba(255, 200, 46, 0.98),
      0 0 68px rgba(232, 25, 74, 0.72),
      0 0 96px rgba(56, 228, 255, 0.45);
    animation: pill-hum 0.065s steps(2) infinite;
  }
  @keyframes pill-hum {
    0%   { transform: translate(-2.0px, -1.2px) scale(1.006, 0.994); }
    50%  { transform: translate(2.0px, 1.1px) scale(0.995, 1.008); }
    100% { transform: translate(-1.1px, 1.4px) scale(1.004, 0.996); }
  }

  .meter .fill {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 0%;
    border-right: 2.5px solid var(--shadow-ink);
    background:
      linear-gradient(108deg, transparent 0 38%, rgba(255, 255, 255, 0.65) 47%, rgba(255, 255, 255, 0) 56%) 0 0 / 160px 100% repeat-x,
      linear-gradient(180deg, #fff09e 0%, #ffc42c 44%, #f2880a 100%);
    box-shadow: inset 0 6px 0 rgba(255, 255, 230, 0.62), inset 0 -5px 0 rgba(205, 74, 0, 0.45);
    animation: meter-sheen 1.1s linear infinite;
  }
  @keyframes meter-sheen {
    from { background-position: 0 0, 0 0; }
    to   { background-position: 160px 0, 0 0; }
  }
  .meter.l2 .fill {
    background:
      linear-gradient(108deg, transparent 0 34%, rgba(255, 255, 255, 0.78) 46%, rgba(255, 255, 255, 0) 58%) 0 0 / 135px 100% repeat-x,
      linear-gradient(180deg, #fff7c2 0%, #ffd23a 42%, #ff7d14 100%);
  }
  .meter.l3 .fill {
    border-right: 0;
    background:
      linear-gradient(108deg, transparent 0 30%, rgba(255, 255, 255, 0.9) 45%, rgba(255, 255, 255, 0) 58%) 0 0 / 110px 100% repeat-x,
      linear-gradient(180deg, #ffffff 0%, #ffef8a 34%, #ffaa1e 76%, #ff4e26 100%);
    animation-duration: 0.65s;
  }
  .meter .seg {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2.5px;
    background: var(--shadow-ink);
    opacity: 0.6;
    z-index: 2;
  }
  .meter .num {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    font-size: 13px;
    font-weight: 900;
    font-style: italic;
    color: #eef0ff;
    mix-blend-mode: difference;
    z-index: 3;
    pointer-events: none;
  }
  .meter-chips {
    position: relative;
    display: flex;
    gap: 6px;
    margin-top: 2px;
    z-index: 12;
  }
  .chip {
    font: inherit;
    font-size: 11px;
    font-weight: 800;
    padding: 3px 9px;
    border-radius: 999px;
    border: 2px solid var(--line);
    background: var(--surface);
    color: var(--muted);
    cursor: pointer;
    transition: border-color 140ms, color 140ms, transform 90ms;
  }
  .chip:hover { border-color: var(--ink); color: var(--ink); transform: translateY(-1px); }

  /* =====================================================================
     04 \xB7 CHECKBOXES (CONCEPT F \xB7 PERFECT PARRY / GUARD CRUSH / 3x CHAIN)
     ===================================================================== */
  .parry-wrap {
    position: relative;
    width: min(372px, 86vw);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 34px 18px 18px;
  }
  .parry-list {
    position: relative;
    z-index: 4;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 11px;
  }
  .parry-row {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 16px 10px 12px;
    border-radius: 14px;
    background: linear-gradient(180deg, #1b243f 0%, #101628 100%);
    border: 2.5px solid #0b0e18;
    box-shadow: 0 4px 0 rgba(14, 10, 24, 0.85), inset 0 1px 0 rgba(160, 210, 255, 0.16);
    color: #eef5ff;
    cursor: pointer;
    user-select: none;
    transition: transform 130ms cubic-bezier(.2, 1.6, .4, 1), border-color 180ms, box-shadow 180ms;
  }
  .ac-body.dark .parry-row {
    background: linear-gradient(180deg, #19213c 0%, #0d1224 100%);
    border-color: rgba(118, 178, 255, 0.28);
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(180, 232, 255, 0.18);
  }
  .parry-row:hover {
    border-color: #38e4ff;
    box-shadow: 0 4px 0 rgba(14, 10, 24, 0.85), 0 0 16px rgba(56, 228, 255, 0.35);
  }
  .parry-row.checked {
    border-color: #38e4ff;
    box-shadow: 0 4px 0 rgba(14, 10, 24, 0.85), 0 0 18px rgba(56, 228, 255, 0.32), inset 0 0 18px rgba(56, 228, 255, 0.12);
  }
  .parry-row.crushed.checked {
    border-color: #ffcf38;
    box-shadow: 0 4px 0 rgba(14, 10, 24, 0.85), 0 0 20px rgba(255, 207, 56, 0.38), inset 0 0 18px rgba(255, 190, 46, 0.14);
  }
  .parry-row.chained {
    border-color: #ffe278;
    box-shadow: 0 4px 0 rgba(14, 10, 24, 0.85), 0 0 24px rgba(56, 228, 255, 0.45), 0 0 12px rgba(255, 207, 56, 0.42);
  }
  .parry-row input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .parry-row .box {
    position: relative;
    z-index: 4;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    border: 2.5px solid rgba(118, 220, 255, 0.62);
    background: #0b1020;
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.7);
    flex: none;
    transition: transform 130ms cubic-bezier(.2, 1.7, .4, 1), border-color 160ms, background-color 160ms, box-shadow 160ms;
  }
  .parry-row .box.on {
    background: #102438;
    border-color: #58ecff;
    box-shadow: 0 0 14px rgba(56, 228, 255, 0.65), inset 0 0 10px rgba(56, 228, 255, 0.25);
  }
  .parry-row.crushed .box.on {
    background: #221c14;
    border-color: #ffcf38;
    box-shadow: 0 0 16px rgba(255, 207, 56, 0.72), inset 0 0 10px rgba(255, 207, 56, 0.28);
  }
  .parry-row .box.punch { transform: scale(1.28) rotate(-5deg); }
  .parry-row input:focus-visible + .box { outline: 3px solid var(--cyan); outline-offset: 4px; }
  .parry-row .box svg {
    position: absolute;
    left: -7px;
    top: -12px;
    width: 44px;
    height: 44px;
    overflow: visible;
    pointer-events: none;
    filter: drop-shadow(0 0 6px rgba(56, 232, 255, 0.75));
  }
  .parry-row.crushed .box svg {
    left: -9px;
    top: -16px;
    width: 52px;
    height: 52px;
    filter: drop-shadow(0 0 8px rgba(255, 207, 56, 0.85)) drop-shadow(0 0 14px rgba(232, 25, 74, 0.55));
  }
  .parry-row .box path {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 76;
    stroke-dashoffset: 76;
  }
  .parry-row .box .ink  { stroke: #0d0a16; stroke-width: 9.2; }
  .parry-row .box .hot  { stroke: #24dcff; stroke-width: 5.8; }
  .parry-row .box .core { stroke: #f2ffff; stroke-width: 2.2; }
  .parry-row.crushed .box .hot  { stroke: #ffbe2e; stroke-width: 6.4; }
  .parry-row.crushed .box .core { stroke: #fffde6; stroke-width: 2.6; }
  .parry-row .word {
    position: relative;
    z-index: 3;
    font-size: 16.5px;
    font-weight: 800;
    letter-spacing: -0.005em;
    color: #f3f7ff;
    white-space: nowrap;
  }
  .parry-row.checked .word {
    color: #ffffff;
    text-shadow: 0 0 10px rgba(88, 236, 255, 0.35);
  }
  .parry-tag {
    margin-left: auto;
    font-size: 10px;
    font-weight: 900;
    letter-spacing: 0.11em;
    text-transform: uppercase;
    padding: 3px 8px;
    border-radius: 999px;
    opacity: 0;
    transform: scale(0.75) translateX(6px);
    transition: opacity 140ms ease, transform 180ms cubic-bezier(.2, 1.8, .4, 1);
    pointer-events: none;
    white-space: nowrap;
  }
  .parry-tag.show { opacity: 1; transform: scale(1) translateX(0); }
  .parry-tag.t-parry {
    background: linear-gradient(135deg, #18d4ff, #2660ff);
    color: #ffffff;
    border: 1.5px solid #0b0e18;
    box-shadow: 0 0 12px rgba(36, 220, 255, 0.65);
  }
  .parry-tag.t-crush {
    background: linear-gradient(135deg, #ffbe2e, #e8194a);
    color: #ffffff;
    border: 1.5px solid #0b0e18;
    box-shadow: 0 0 14px rgba(255, 160, 32, 0.7);
  }
  .parry-tag.t-chain {
    background: linear-gradient(135deg, #ffe268, #24dcff);
    color: #0b0e18;
    border: 1.5px solid #0b0e18;
    box-shadow: 0 0 16px rgba(255, 224, 104, 0.78);
  }
  .all-clear-pill {
    position: absolute;
    top: -6px;
    right: 12px;
    z-index: 14;
    padding: 5px 13px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    background: linear-gradient(135deg, #fff4a8 0%, #ffbe2e 48%, #24dcff 100%);
    color: #0d0c18;
    border: 2.5px solid #0e0b18;
    box-shadow: 0 4px 18px rgba(255, 196, 46, 0.62), 0 0 18px rgba(36, 220, 255, 0.55);
    opacity: 0;
    transform: scale(0.6) rotate(-4deg);
    pointer-events: none;
    transition: opacity 180ms ease, transform 240ms cubic-bezier(.2, 1.85, .4, 1);
  }
  .all-clear-pill.show { opacity: 1; transform: scale(1) rotate(-3deg); }
  .parry-chips {
    position: relative;
    z-index: 8;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    margin-top: 16px;
  }

  /* =====================================================================
     05 \xB7 TOGGLE SWITCH (CONCEPT E \xB7 FLASH-STEP & SONIC BOOM)
     ===================================================================== */
  .tp-wrap {
    position: relative;
    width: min(360px, 86vw);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 36px 24px 16px;
  }
  .tp-row {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 28px 54px;
  }
  .tp-cap {
    position: relative;
    z-index: 5;
    font-size: 12px;
    font-weight: 900;
    letter-spacing: 0.20em;
    text-transform: uppercase;
    color: var(--ink);
    opacity: 0.72;
    transition: color 180ms, opacity 180ms, text-shadow 180ms;
  }
  .ac-body.dark .tp-cap { color: #b8c6ea; }
  .tp-row.on .tp-cap {
    opacity: 0;
  }
  .tp-row.dashing .tp-cap {
    opacity: 0.85;
    transform: translateY(0);
    color: #1698d8;
  }
  .ac-body.dark .tp-row.dashing .tp-cap {
    color: #66f0ff;
    text-shadow: 0 0 12px rgba(56, 232, 255, 0.65);
  }
  .tp {
    position: relative;
    z-index: 4;
    width: 148px;
    height: 68px;
    border-radius: 999px;
    border: 2.5px solid #161d36;
    background: linear-gradient(180deg, #19213c 0%, #0d1224 100%);
    box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.72), inset 0 -1.5px 0 rgba(130, 185, 255, 0.16);
    cursor: pointer;
    padding: 0;
    transition: background 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
  }
  .ac-body.dark .tp {
    border-color: rgba(140, 198, 255, 0.34);
    box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.85), inset 0 -1px 0 rgba(160, 220, 255, 0.22);
  }
  .tp[aria-checked="true"]:not(.dashing) {
    background: linear-gradient(100deg, #0ea5e9 0%, #2a48d8 48%, #7b35ff 100%);
    border-color: #54ecff;
    box-shadow:
      0 0 24px rgba(36, 220, 255, 0.65),
      0 0 44px rgba(126, 58, 255, 0.45),
      inset 0 2px 10px rgba(205, 250, 255, 0.48);
  }
  .tp:focus-visible { outline: 3px solid var(--cyan); outline-offset: 6px; }
  .tp-on-txt {
    position: absolute;
    left: 22px;
    top: 50%;
    transform: translateY(-50%) scale(0.8);
    font-size: 20px;
    font-weight: 900;
    letter-spacing: 0.08em;
    color: #ffffff;
    text-shadow: 0 0 12px rgba(255, 255, 255, 0.85), 0 0 22px rgba(56, 232, 255, 0.9);
    opacity: 0;
    pointer-events: none;
    transition: opacity 140ms ease, transform 200ms cubic-bezier(.2, 1.7, .4, 1);
  }
  .tp[aria-checked="true"]:not(.dashing) .tp-on-txt { opacity: 1; transform: translateY(-50%) scale(1); }
  .tp .k,
  .tp .ghost {
    position: absolute;
    top: 6px;
    width: 51px;
    height: 51px;
    border-radius: 50%;
    pointer-events: none;
  }
  .tp .k {
    left: 7px;
    z-index: 4;
    border: 2.5px solid #16182c;
    background: radial-gradient(circle at 38% 34%, #ffffff 0%, #f0f9ff 62%, #bfeaff 100%);
    box-shadow: 0 0 14px rgba(200, 245, 255, 0.7);
  }
  .tp[aria-checked="true"] .k {
    left: 84px;
    border-color: #e8fcff;
    box-shadow: 0 0 22px #ffffff, 0 0 36px rgba(56, 232, 255, 0.98);
  }
  .tp .ghost {
    display: none;
    z-index: 2;
    background: rgba(56, 232, 255, 0.55);
    border: 2.5px solid rgba(56, 232, 255, 0.85);
  }
  .tp-chips {
    position: relative;
    z-index: 8;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    margin-top: 12px;
  }

  /* =====================================================================
     06 \xB7 TABS (TAG-IN ENERGY SLASH + STANCE KI AURA)
     ===================================================================== */
  .tabs-wrap {
    position: relative;
    padding: 46px 20px 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .tabs {
    position: relative;
    z-index: 3;
    display: flex;
    border-bottom: 3px solid var(--shadow-ink);
  }
  .ac-body.dark .tabs { border-bottom-color: rgba(255, 255, 255, 0.28); }
  .tabs button {
    position: relative;
    z-index: 2;
    font: inherit;
    font-weight: 900;
    font-size: 16px;
    padding: 10px 22px;
    min-width: 108px;
    background: var(--surface);
    color: var(--muted);
    border: 3px solid var(--shadow-ink);
    border-bottom: 0;
    margin-right: -3px;
    border-radius: 11px 11px 0 0;
    cursor: pointer;
    transition: transform 150ms cubic-bezier(.2, 1.6, .4, 1), background-color 140ms, color 140ms;
  }
  .ac-body.dark .tabs button { border-color: rgba(255, 255, 255, 0.25); }
  .tabs button[aria-selected="true"] {
    z-index: 4;
    color: var(--ink);
    background: #fff8df;
    transform: translateY(-5px);
    box-shadow: inset 0 -4px 0 var(--gold);
  }
  .ac-body.dark .tabs button[aria-selected="true"] {
    background: #222842;
    color: #fff;
  }
  .tabs button[data-stance="volt"][aria-selected="true"] {
    box-shadow: inset 0 -4px 0 var(--cyan);
  }
  .tabs button[data-stance="void"][aria-selected="true"] {
    box-shadow: inset 0 -4px 0 var(--violet);
  }
  .tabs button:focus-visible { outline: 3px solid var(--cyan); outline-offset: 2px; }
  .tabpanel {
    margin-top: 14px;
    font-weight: 800;
    font-size: 14.5px;
    text-align: center;
    min-height: 1.4em;
  }

  /* =====================================================================
     07 \xB7 TEXT INPUT (KI AURA POWER CHARGE + LEVITATING PEBBLES)
     ===================================================================== */
  .ki {
    position: relative;
    width: min(350px, 84vw);
    padding: 44px 18px 22px;
  }
  .ki input {
    position: relative;
    z-index: 4;
    width: 100%;
    font: inherit;
    font-size: 17px;
    font-weight: 700;
    padding: 13px 16px;
    border: 3px solid var(--shadow-ink);
    border-radius: 12px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 4.5px 0 var(--shadow-ink);
    caret-color: var(--crimson);
    transition: border-color 160ms, box-shadow 160ms;
  }
  .ac-body.dark .ki input { border-color: rgba(255, 255, 255, 0.28); }
  .ki input:focus {
    outline: none;
    border-color: #d97800;
    box-shadow: 0 4.5px 0 var(--shadow-ink), 0 0 18px rgba(255, 190, 46, 0.42);
  }
  .ac-body.dark .ki input:focus {
    border-color: var(--gold);
    box-shadow: 0 0 22px rgba(255, 190, 46, 0.55);
  }
  .ki input::placeholder { color: var(--muted); opacity: 0.72; }

  /* =====================================================================
     08 \xB7 RADIO GROUP (HOMING KI-BOLT LOCK-ON)
     ===================================================================== */
  .radio-wrap {
    position: relative;
    width: min(320px, 84vw);
    padding: 20px 10px 20px 88px;
  }
  .radio {
    position: relative;
    z-index: 3;
    border: 0;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 15px;
  }
  .radio label {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    font-size: 20px;
    font-weight: 900;
    cursor: pointer;
    user-select: none;
  }
  .radio input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .radio .dot {
    position: relative;
    z-index: 3;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 3px solid var(--shadow-ink);
    background: var(--surface);
    box-shadow: 2.5px 2.5px 0 var(--shadow-ink);
    flex: none;
    transition: transform 140ms cubic-bezier(.2, 1.7, .4, 1);
  }
  .ac-body.dark .radio .dot { border-color: rgba(255, 255, 255, 0.34); }
  .radio .dot::after {
    content: "";
    position: absolute;
    inset: 4.5px;
    border-radius: 50%;
    background: var(--crimson);
    transform: scale(0);
    transition: transform 180ms cubic-bezier(.2, 1.8, .4, 1);
  }
  .radio label[data-el="Volt"] .dot::after { background: #1e7eff; }
  .radio label[data-el="Gale"] .dot::after { background: #12c48c; }
  .radio label.lit .dot::after { transform: scale(1); }
  .radio label.hit .dot { transform: scale(1.24); }
  .radio input:focus-visible + .dot { outline: 3px solid var(--cyan); outline-offset: 4px; }

  /* =====================================================================
     09 \xB7 HOLD TO CONFIRM (CONCEPT B \xB7 SELF-CONTAINED SINGULARITY HOLD)
     ===================================================================== */
  .seal-wrap {
    position: relative;
    width: min(440px, 88vw);
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .seal {
    position: relative;
    width: 100%;
    height: 316px;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: none;
    user-select: none;
  }
  .seal-btn {
    position: relative;
    z-index: 5;
    width: 230px;
    height: 56px;
    border-radius: 999px;
    border: 3px solid var(--shadow-ink);
    background: linear-gradient(180deg, #2d3766 0%, #171c36 52%, #0c1022 100%);
    color: #ffffff;
    box-shadow:
      0 5px 0 var(--shadow-ink),
      inset 0 2px 0 rgba(210, 228, 255, 0.25),
      inset 0 -4px 8px rgba(0, 0, 0, 0.55);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: -16px;
    overflow: hidden;
    transition: transform 110ms ease, box-shadow 160ms ease, border-color 160ms ease;
    -webkit-tap-highlight-color: transparent;
  }
  .ac-body.dark .seal-btn {
    border-color: rgba(185, 200, 255, 0.42);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.78), inset 0 2px 0 rgba(210, 228, 255, 0.24);
  }
  .seal-btn:focus-visible { outline: 3px solid var(--cyan); outline-offset: 6px; }
  .seal-btn .seal-fill {
    position: absolute;
    inset: 0;
    width: 0%;
    background: linear-gradient(90deg, rgba(255, 190, 46, 0.24) 0%, rgba(168, 85, 247, 0.36) 58%, rgba(56, 228, 255, 0.56) 94%, rgba(255, 255, 255, 0.85) 100%);
    box-shadow: 0 0 14px rgba(100, 232, 255, 0.55);
    pointer-events: none;
    z-index: 0;
    transition: opacity 260ms ease;
  }
  .seal-btn.done .seal-fill { opacity: 0; }
  .seal-btn .en {
    position: relative;
    z-index: 2;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
    font-size: 16px;
    font-weight: 900;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    text-shadow: 0 2px 0 #090a16;
    white-space: nowrap;
  }
  .seal-btn.charging {
    border-color: #ffcf48;
    box-shadow: 0 3px 0 var(--shadow-ink), 0 0 22px rgba(255, 180, 46, 0.65);
  }
  .seal-btn.imploding {
    border-color: #78f2ff;
    box-shadow:
      0 0 0 2.5px var(--shadow-ink),
      0 3px 0 var(--shadow-ink),
      0 0 28px rgba(155, 86, 255, 0.85),
      0 0 48px rgba(56, 228, 255, 0.55);
  }
  .seal-btn.done {
    background: linear-gradient(180deg, #283058 0%, #151932 55%, #0c1022 100%);
    border-color: #58ecff;
    transform: translateY(-5px);
    box-shadow:
      0 5px 0 var(--shadow-ink),
      0 0 22px rgba(56, 228, 255, 0.45),
      inset 0 2px 0 rgba(160, 245, 255, 0.32);
  }
  .seal-btn.done .en {
    color: #d6fbff;
    text-shadow: 0 0 12px rgba(56, 228, 255, 0.65);
  }
  .seal-chips {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    margin-top: -10px;
    z-index: 12;
  }

  /* =====================================================================
     10 \xB7 NOTIFICATION (SUPER CUT-IN & KATANA BISECT DISMISS)
     ===================================================================== */
  .nm-outer {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: min(440px, 88vw);
  }
  .nm {
    position: relative;
    width: 100%;
    height: 268px;
    border: 3px solid var(--shadow-ink);
    border-radius: 18px;
    background: var(--surface-sub);
    overflow: hidden;
    box-shadow: inset 0 2px 10px rgba(0,0,0,0.06);
  }
  .ac-body.dark .nm {
    border-color: rgba(255, 255, 255, 0.22);
    background: #0f1221;
  }
  .nm .dim {
    position: absolute;
    inset: 0;
    background: #0c0f22;
    opacity: 0;
    pointer-events: none;
    z-index: 3;
  }
  /* Slanted Super Cut-In Strip (pure crisp CSS + SVG vector art) */
  .nm .cutin {
    position: absolute;
    left: -18%;
    right: -18%;
    top: 34%;
    height: 76px;
    background: linear-gradient(90deg, #0b0e20 0%, #1d1545 45%, #e8194a 85%, #ffbe2e 100%);
    border-top: 3px solid #fff;
    border-bottom: 3px solid #34d8ff;
    transform: rotate(-7deg) translateX(-115%);
    opacity: 0;
    z-index: 5;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    box-shadow: 0 0 28px rgba(232, 25, 74, 0.65);
  }
  .nm .cutin svg {
    width: 100%;
    height: 100%;
  }

  .nm .toast-slot {
    position: absolute;
    left: 18px;
    right: 18px;
    top: 66px;
    z-index: 7;
  }
  .nm .toast {
    position: relative;
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 13px 42px 13px 14px;
    background: linear-gradient(180deg, #1f2547 0%, #141831 100%);
    color: #fff;
    border: 3px solid #090b18;
    border-radius: 14px;
    box-shadow: 0 0 0 2px var(--crimson), 0 6px 0 #090b18;
    opacity: 0;
    pointer-events: none;
  }
  .nm .toast.up { pointer-events: auto; }
  .nm .toast .ico {
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: linear-gradient(180deg, #ff3860, #cf1042);
    border: 2.5px solid #090b18;
    display: grid;
    place-items: center;
    font-weight: 900;
    font-size: 18px;
    box-shadow: 0 0 12px rgba(232, 25, 74, 0.6);
  }
  .nm .toast b {
    display: block;
    font-size: 16px;
    font-style: italic;
    font-weight: 900;
    letter-spacing: 0.04em;
    transform: skewX(-8deg);
    text-shadow: 2px 2px 0 var(--crimson);
  }
  .nm .toast .msg {
    display: block;
    font-size: 13.5px;
    color: #d7dcf5;
  }
  .nm .toast .x {
    position: absolute;
    right: 8px;
    top: 8px;
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
    font-size: 19px;
    font-weight: 800;
    cursor: pointer;
    transition: background-color 120ms, transform 120ms;
  }
  .nm .toast .x:hover { background: var(--crimson); transform: scale(1.08); }
  .nm .toast .x:focus-visible { outline: 3px solid var(--cyan); outline-offset: 2px; }

  .nm .half {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 8;
  }
  .nm-send {
    margin-top: 14px;
    font: inherit;
    font-weight: 900;
    font-size: 14px;
    padding: 9px 18px;
    border: 3px solid var(--shadow-ink);
    border-radius: 11px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 3.5px 0 var(--shadow-ink);
    cursor: pointer;
    transition: transform 90ms, box-shadow 90ms;
  }
  .ac-body.dark .nm-send { border-color: rgba(255, 255, 255, 0.3); }
  .nm-send:hover { transform: translateY(-1px); box-shadow: 0 4.5px 0 var(--shadow-ink); }
  .nm-send:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--shadow-ink); }
  .nm-send:focus-visible { outline: 3px solid var(--cyan); outline-offset: 3px; }

  /* Solo inspection mode (?only=meter etc.) */

  /* Studio X-video showcase stage (?only=meter&x=1) \u2014 clean 16:9 hero framing */

  /* =====================================================================
     11 \xB7 METEOR FILE DROPZONE (CONCEPT G \xB7 INK FLAME HOVER, CEL SMOKE & PILLAR)
     ===================================================================== */
  .drop-wrap {
    position: relative;
    width: min(400px, 88vw);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 58px 20px 18px;
  }
  .drop-stage {
    position: relative;
    width: 260px;
    height: 172px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .drop-zone {
    position: relative;
    z-index: 4;
    width: 242px;
    height: 152px;
    border-radius: 18px;
    background: linear-gradient(155deg, #1b223d 0%, #0e1326 100%);
    border: 2.5px solid #12172c;
    box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(160, 198, 255, 0.14);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: #eef4ff;
    cursor: pointer;
    user-select: none;
    transition: transform 220ms cubic-bezier(.2, 1.45, .35, 1), border-color 180ms ease, box-shadow 180ms ease, opacity 160ms ease;
  }
  .ac-body.dark .drop-zone {
    border-color: rgba(145, 185, 255, 0.28);
    box-shadow: inset 0 2px 14px rgba(0, 0, 0, 0.84), inset 0 1px 0 rgba(180, 220, 255, 0.18);
  }
  .drop-zone::before {
    content: "";
    position: absolute;
    inset: 8px;
    border-radius: 12px;
    border: 1.8px dashed rgba(168, 134, 255, 0.45);
    pointer-events: none;
    transition: border-color 180ms ease;
  }
  .drop-zone:hover,
  .drop-zone.hover {
    border-color: #b458ff;
    box-shadow: 0 0 26px rgba(168, 72, 255, 0.52), inset 0 0 22px rgba(152, 58, 255, 0.24);
  }
  .drop-zone.hover {
    transform: rotate(-5deg) scale(1.02);
  }
  .drop-zone.locking {
    border-color: #e478ff;
    box-shadow: 0 0 38px rgba(196, 76, 255, 0.78), inset 0 0 32px rgba(176, 62, 255, 0.44);
    transform: scale(0.98);
  }
  .drop-zone.hover::before { border-color: rgba(212, 160, 255, 0.85); }
  .drop-zone.locking::before { border-color: rgba(255, 220, 255, 0.95); }
  .drop-zone.hidden {
    opacity: 0;
    transform: scale(0.76);
    pointer-events: none;
  }
  .drop-zone svg {
    width: 28px;
    height: 28px;
    stroke: #9b82ff;
    fill: none;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: stroke 180ms, transform 180ms, opacity 160ms ease;
  }
  .drop-zone.hover svg {
    stroke: #e4b4ff;
    transform: translateY(-2px);
  }
  .drop-zone .dz-lbl {
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 0.01em;
    color: rgba(238, 244, 255, 0.88);
    transition: opacity 160ms ease;
  }
  .drop-zone.hover .dz-lbl,
  .drop-zone.hover svg,
  .drop-zone.locking .dz-lbl,
  .drop-zone.locking svg {
    opacity: 0;
  }
  .drop-file {
    position: absolute;
    z-index: 12;
    top: 50%;
    left: 50%;
    width: 86px;
    height: 98px;
    margin-left: -43px;
    margin-top: -49px;
    border-radius: 6px 15px 6px 15px;
    background: linear-gradient(155deg, #273156 0%, #11172c 100%);
    border: 2.2px solid #b86eff;
    box-shadow: 0 0 18px rgba(164, 72, 255, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.22);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 8px 6px;
    color: #ffffff;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.01em;
    cursor: grab;
    user-select: none;
    touch-action: none;
    opacity: 1;
    transform: translate(var(--fx, -142px), var(--fy, -118px)) rotate(var(--frot, -7deg)) scale(var(--fsc, 1));
    transition: box-shadow 180ms ease, border-color 180ms ease, opacity 140ms ease;
  }
  .drop-file:hover {
    border-color: #df9eff;
    box-shadow: 0 0 26px rgba(196, 86, 255, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  }
  .drop-file.dragging {
    cursor: grabbing;
    border-color: #eebcff;
    box-shadow: 0 0 32px rgba(208, 92, 255, 0.88), inset 0 0 16px rgba(186, 72, 255, 0.35);
  }
  .drop-file.dissolving {
    pointer-events: none;
    border-color: #ffffff;
    background: linear-gradient(155deg, #d878ff 0%, #6c1eff 100%);
    box-shadow: 0 0 42px rgba(216, 98, 255, 0.96), inset 0 0 22px rgba(255, 255, 255, 0.85);
  }
  .drop-file.gone {
    opacity: 0;
    pointer-events: none;
  }
  .drop-file .df-ico {
    width: 22px;
    height: 22px;
    stroke: #d2a4ff;
    fill: none;
    stroke-width: 2;
    margin-bottom: 2px;
  }
  .drop-file .df-hint {
    font-size: 8.5px;
    font-weight: 900;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #c692ff;
    opacity: 0.9;
  }
  .drop-file.dragging .df-hint,
  .drop-file.dissolving .df-hint { opacity: 0; }
  .drop-file::after {
    content: "";
    position: absolute;
    left: 12px;
    right: 12px;
    top: 6px;
    height: 2.5px;
    border-radius: 99px;
    background: var(--el-grad);
    opacity: 0.85;
    box-shadow: 0 0 8px var(--el-glow);
    pointer-events: none;
  }
  .drop-cursor {
    position: absolute;
    z-index: 18;
    top: 50%;
    left: 50%;
    width: 26px;
    height: 26px;
    margin-left: -4px;
    margin-top: -4px;
    pointer-events: none;
    opacity: 0;
    transform: translate(var(--cx, -142px), var(--cy, -118px));
    transition: opacity 150ms ease;
    filter: drop-shadow(0 2px 6px rgba(10, 6, 22, 0.55));
  }
  .drop-cursor.show { opacity: 1; }
  .drop-verified {
    position: absolute;
    z-index: 10;
    display: inline-flex;
    align-items: center;
    gap: 11px;
    padding: 11px 22px 11px 13px;
    border-radius: 999px;
    background: linear-gradient(180deg, #1b1631 0%, #0d0a1a 100%);
    border: 2px solid #9d5cff;
    box-shadow: 0 0 24px rgba(164, 72, 255, 0.48), inset 0 1px 0 rgba(236, 206, 255, 0.24);
    color: #f8f4ff;
    font-size: 15.5px;
    font-weight: 800;
    letter-spacing: 0.01em;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    cursor: pointer;
    transform: scale(0.72);
    transition: opacity 220ms ease, transform 280ms cubic-bezier(.2, 1.7, .4, 1);
  }
  .drop-verified.show {
    opacity: 1;
    pointer-events: auto;
    transform: scale(1);
  }
  .drop-verified .dv-crest {
    width: 28px;
    height: 28px;
    flex-shrink: 0;
    display: block;
    filter: drop-shadow(0 0 8px rgba(196, 98, 255, 0.85));
  }
  .drop-verified .dv-meta {
    color: rgba(206, 184, 240, 0.78);
    font-weight: 700;
  }
  .drop-chips {
    position: relative;
    z-index: 8;
    margin-top: 26px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    margin-top: 16px;
  }

  /* =====================================================================
     12 \xB7 THUNDERCLAP COPY BAR (CONCEPT H \xB7 GROUND ARCS + LIGHTNING FLASH)
     ===================================================================== */
  .copy-wrap {
    position: relative;
    width: min(420px, 90vw);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 58px 14px 20px;
  }
  .copy-stage {
    position: relative;
    width: min(392px, 86vw);
    height: 62px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .copy-bar {
    position: relative;
    z-index: 5;
    width: 100%;
    height: 60px;
    padding: 0 9px 0 22px;
    border-radius: 15px;
    background: linear-gradient(155deg, #171f38 0%, #0d1224 100%);
    border: 2px solid #243054;
    box-shadow: inset 0 1px 0 rgba(168, 212, 255, 0.14), inset 0 -2px 8px rgba(0, 0, 0, 0.52);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    transition: transform 150ms cubic-bezier(.2, 1.5, .4, 1), border-color 180ms ease, box-shadow 180ms ease;
  }
  .ac-body.dark .copy-bar {
    background: linear-gradient(155deg, rgba(22, 30, 56, 0.92) 0%, rgba(12, 16, 32, 0.94) 100%);
    border-color: rgba(132, 178, 240, 0.28);
  }
  .copy-bar.stance {
    border-color: #2ceeff;
    transform: translateY(1.5px) scale(0.994);
    box-shadow: 0 0 24px rgba(36, 236, 255, 0.36), inset 0 0 18px rgba(36, 236, 255, 0.14);
  }
  .copy-bar.cleaving {
    border-color: #ffe26a;
    transform: scale(1.015);
    box-shadow: 0 0 34px rgba(255, 198, 42, 0.65), 0 0 20px rgba(36, 244, 255, 0.55);
  }
  .copy-bar.copied {
    border-color: rgba(96, 236, 224, 0.48);
    box-shadow: 0 0 18px rgba(72, 232, 218, 0.22), inset 0 1px 0 rgba(196, 255, 244, 0.16);
  }
  .copy-code {
    font-family: 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 14.5px;
    font-weight: 700;
    letter-spacing: 0.01em;
    color: #eef5ff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    user-select: all;
  }
  .copy-code .cc-cmd { color: #54e8d4; }
  .copy-code .cc-pkg { color: #f6fbff; }
  .copy-code .cc-arg { color: #b8c9ee; }
  .copy-btn {
    position: relative;
    flex-shrink: 0;
    min-width: 102px;
    height: 40px;
    padding: 0 16px;
    border-radius: 999px;
    border: 1.8px solid rgba(154, 188, 244, 0.34);
    background: linear-gradient(180deg, #253055 0%, #141b33 100%);
    color: #f4f8ff;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 900;
    letter-spacing: 0.10em;
    text-transform: uppercase;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    cursor: pointer;
    transition: transform 140ms cubic-bezier(.2, 1.6, .4, 1), background 180ms ease, border-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
  }
  .copy-btn:hover,
  .copy-bar.stance .copy-btn {
    border-color: #46f6ff;
    background: linear-gradient(180deg, #1b3656 0%, #10203a 100%);
    color: #ffffff;
    box-shadow: 0 0 18px rgba(56, 244, 255, 0.48), inset 0 0 12px rgba(64, 244, 255, 0.22);
  }
  .copy-btn.copied {
    border-color: #ffe28a;
    background: linear-gradient(180deg, #d8fff8 0%, #98f2e8 100%);
    color: #0b1929;
    box-shadow: 0 0 22px rgba(130, 255, 236, 0.65), 0 0 14px rgba(255, 214, 102, 0.55);
  }
  .ac-body.dark .copy-btn.copied {
    border-color: #ffe89a;
    background: linear-gradient(180deg, rgba(64, 148, 152, 0.82) 0%, rgba(34, 86, 98, 0.88) 100%);
    color: #ffffff;
    box-shadow: 0 0 24px rgba(84, 248, 236, 0.58), 0 0 14px rgba(255, 224, 128, 0.50), inset 0 0 12px rgba(176, 255, 246, 0.28);
  }
  .copy-btn .cb-chk {
    display: none;
    font-size: 14px;
    font-weight: 900;
  }
  .copy-btn.copied .cb-chk { display: inline; }
  .copy-cursor {
    position: absolute;
    z-index: 18;
    top: 50%;
    left: 50%;
    width: 24px;
    height: 24px;
    margin-left: -4px;
    margin-top: -4px;
    pointer-events: none;
    opacity: 0;
    transform: translate(var(--cx, 180px), var(--cy, 38px));
    transition: opacity 150ms ease;
    filter: drop-shadow(0 2px 6px rgba(10, 6, 22, 0.55));
  }
  .copy-cursor.show { opacity: 1; }
  .copy-chips {
    position: relative;
    z-index: 8;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    margin-top: 18px;
  }
  .ac-body.dark .x-top .x-theme {
    background: rgba(255, 255, 255, 0.05);
    border-color: rgba(255, 255, 255, 0.14);
    color: #b8b6d4;
  }
  .ac-body.dark .x-steps span.on[data-st="2"] {
    color: var(--el-sec);
  }
  .ac-body.dark .x-steps span.on[data-st="3"] {
    color: var(--el-pri);
  }

  /* =====================================================================
     UNIFIED DESIGN SYSTEM \xB7 OBSIDIAN GLASS + GLOBAL ELEMENT SWITCHER
    
     ===================================================================== */
  .ac-body,
  .ac-body[data-el="arcane"] {
    --el-pri: #a84dff;
    --el-sec: #f056ff;
    --el-deep: #4c129e;
    --el-hot: #fae8ff;
    --el-glow: rgba(176, 84, 255, 0.52);
    --el-glow-soft: rgba(168, 72, 255, 0.24);
    --el-grad: linear-gradient(100deg, #6e22e8 0%, #a83dff 52%, #e852ff 100%);
    --el-pill-bg: linear-gradient(180deg, #ecd2ff 0%, #c88eff 100%);
    --el-pill-fg: #18082e;
    --el-pill-bg-dark: linear-gradient(180deg, rgba(134, 62, 224, 0.85) 0%, rgba(74, 24, 148, 0.90) 100%);
    --el-tint: #d8a4ff;
    --shell-bg: linear-gradient(155deg, #1a203a 0%, #0d1122 100%);
    --shell-bg-dark: linear-gradient(155deg, rgba(22, 28, 52, 0.94) 0%, rgba(11, 14, 28, 0.96) 100%);
    --shell-border: rgba(154, 178, 236, 0.26);
    --shell-spec: inset 0 1px 0 rgba(226, 236, 255, 0.16), inset 0 -2px 10px rgba(0, 0, 0, 0.56);
  }
  .ac-body[data-el="thunder"] {
    --el-pri: #24f0ff;
    --el-sec: #ffca2c;
    --el-deep: #0e4c86;
    --el-hot: #fffee8;
    --el-glow: rgba(40, 240, 255, 0.48);
    --el-glow-soft: rgba(40, 236, 255, 0.22);
    --el-grad: linear-gradient(100deg, #0ea5e9 0%, #24e4ff 52%, #ffca2c 100%);
    --el-pill-bg: linear-gradient(180deg, #d8fff8 0%, #98f2e8 100%);
    --el-pill-fg: #0b1929;
    --el-pill-bg-dark: linear-gradient(180deg, rgba(58, 146, 154, 0.84) 0%, rgba(30, 82, 98, 0.90) 100%);
    --el-tint: #54f0e0;
  }
  .ac-body[data-el="solar"] {
    --el-pri: #ff3454;
    --el-sec: #ffbe2e;
    --el-deep: #7a0c26;
    --el-hot: #fff6dc;
    --el-glow: rgba(255, 62, 86, 0.50);
    --el-glow-soft: rgba(255, 118, 46, 0.24);
    --el-grad: linear-gradient(100deg, #cf1240 0%, #ff3856 50%, #ffbe2e 100%);
    --el-pill-bg: linear-gradient(180deg, #ffefc2 0%, #ffba66 100%);
    --el-pill-fg: #240810;
    --el-pill-bg-dark: linear-gradient(180deg, rgba(196, 42, 66, 0.86) 0%, rgba(114, 18, 38, 0.92) 100%);
    --el-tint: #ffae68;
  }

  /* Refined Header & Global Element Switcher Pill Rail */

  /* Unified stage jump chips (sleek, zero clunky offset shadows) */
  .chip {
    border: 1.5px solid var(--line);
    box-shadow: none;
    background: var(--surface);
    color: var(--muted);
    transition: border-color 140ms ease, color 140ms ease, box-shadow 140ms ease, transform 100ms ease;
  }
  .chip:hover {
    color: var(--ink);
    border-color: var(--el-pri);
    box-shadow: 0 0 12px var(--el-glow-soft);
    transform: translateY(-1px);
  }
  .chip:active { transform: translateY(0); }

  /* 01 \xB7 Primary Button -> Unified Obsidian Glass Pill with Luminous Element Rim */
  .unleash {
    background: var(--shell-bg);
    border: 2px solid var(--el-pri);
    border-radius: 999px;
    padding: 13px 40px;
    font-size: 18px;
    font-style: normal;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #ffffff;
    box-shadow: 0 0 24px var(--el-glow), var(--shell-spec);
    transition: transform 110ms cubic-bezier(.2, 1.6, .4, 1), box-shadow 160ms ease, border-color 160ms ease;
  }
  .unleash:hover {
    border-color: var(--el-sec);
    box-shadow: 0 0 32px var(--el-glow), inset 0 0 16px var(--el-glow-soft);
    transform: translateY(-1px);
  }
  .unleash.down {
    transform: translateY(2px) scale(0.97);
    box-shadow: 0 0 38px var(--el-glow), inset 0 0 22px var(--el-glow-soft);
  }

  /* 02 \xB7 Beam Clash Slider -> Unified Obsidian Glass Rail & Badge */
  .clash .rail {
    border: 2px solid var(--shell-border);
    background: var(--shell-bg);
    box-shadow: var(--shell-spec);
  }
  .clash .thumb {
    border: 2px solid var(--el-pri);
    box-shadow: 0 0 14px var(--el-glow), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  }
  .clash .val {
    background: var(--shell-bg);
    color: #ffffff;
    border: 1.8px solid var(--el-pri);
    border-radius: 999px;
    padding: 3px 12px;
    font-style: normal;
    font-size: 14px;
    transform: translateX(-50%);
    box-shadow: 0 0 16px var(--el-glow);
  }
  .clash .val.red-lead {
    border-color: var(--el-sec);
    box-shadow: 0 0 18px var(--el-glow);
  }

  /* 04 \xB7 Parry Checkboxes -> Element-Reactive Luminous Rim & Check */
  .parry-row {
    background: var(--shell-bg);
    border: 2px solid var(--shell-border);
    box-shadow: var(--shell-spec);
  }
  .parry-row.checked {
    border-color: var(--el-pri);
    box-shadow: 0 0 22px var(--el-glow-soft), var(--shell-spec);
  }
  .parry-row.crushed {
    border-color: var(--el-sec);
    box-shadow: 0 0 26px var(--el-glow), var(--shell-spec);
  }
  .parry-row .box .hot { stroke: var(--el-pri); }
  .parry-row.crushed .box .hot { stroke: var(--el-sec); }
  .parry-row .box svg { filter: drop-shadow(0 0 7px var(--el-glow)); }
  .parry-tag.t-parry { background: var(--el-grad); border-color: rgba(255, 255, 255, 0.22); box-shadow: 0 0 12px var(--el-glow); }
  .parry-tag.t-crush,
  .parry-tag.t-chain { background: var(--el-pill-bg); color: var(--el-pill-fg); border-color: rgba(255, 255, 255, 0.28); box-shadow: 0 0 14px var(--el-glow); }

  /* 05 \xB7 Flash-Step Toggle -> Element-Reactive Active Track & Thumb */
  .tp {
    border: 2px solid var(--shell-border);
    background: var(--shell-bg);
    box-shadow: var(--shell-spec);
  }
  .tp[aria-checked="true"]:not(.dashing) {
    background: var(--el-grad);
    border-color: var(--el-pri);
    box-shadow: 0 0 26px var(--el-glow), inset 0 1px 10px rgba(255, 255, 255, 0.35);
  }
  .tp[aria-checked="true"] .k {
    box-shadow: 0 0 18px #ffffff, 0 0 30px var(--el-glow);
  }

  /* 06 \xB7 Stance Tabs -> Unified Sleek Obsidian Segmented Rail */
  .tabs {
    border: 2px solid var(--shell-border);
    border-radius: 16px;
    padding: 5px;
    gap: 5px;
    background: var(--shell-bg);
    box-shadow: var(--shell-spec);
  }
  .tabs button {
    font-size: 13.5px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 9px 20px;
    min-width: 102px;
    background: transparent;
    color: rgba(214, 224, 248, 0.65);
    border: 1.5px solid transparent;
    margin-right: 0;
    border-radius: 11px;
    transition: transform 140ms ease, background 160ms ease, color 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
  }
  .tabs button:hover { color: #ffffff; }
  .tabs button[aria-selected="true"],
  .ac-body.dark .tabs button[aria-selected="true"],
  .tabs button[data-stance="volt"][aria-selected="true"],
  .tabs button[data-stance="void"][aria-selected="true"] {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.09);
    border-color: var(--el-pri);
    transform: translateY(0);
    box-shadow: 0 0 20px var(--el-glow), inset 0 0 12px var(--el-glow-soft);
  }

  /* 07 \xB7 Command Input -> Unified Obsidian Command Bar */
  .ki input {
    font-size: 15.5px;
    font-weight: 700;
    padding: 14px 18px;
    border: 2px solid var(--shell-border);
    border-radius: 15px;
    background: var(--shell-bg);
    color: #f4f7ff;
    box-shadow: var(--shell-spec);
    caret-color: var(--el-pri);
  }
  .ki input::placeholder { color: rgba(186, 198, 232, 0.56); opacity: 1; }
  .ki input:focus,
  .ac-body.dark .ki input:focus {
    outline: none;
    border-color: var(--el-pri);
    box-shadow: 0 0 24px var(--el-glow), inset 0 0 14px var(--el-glow-soft), var(--shell-spec);
  }

  /* 08 \xB7 Radio Group -> Unified Obsidian Lock-On Option Pills */
  .radio-wrap {
    width: min(350px, 88vw);
    padding: 16px 12px 16px 46px;
  }
  .radio { gap: 10px; }
  .radio label {
    padding: 10px 16px;
    border-radius: 14px;
    background: var(--shell-bg);
    border: 2px solid var(--shell-border);
    box-shadow: var(--shell-spec);
    color: rgba(232, 238, 255, 0.85);
    font-size: 15.5px;
    font-weight: 800;
    transition: border-color 160ms ease, box-shadow 160ms ease, color 160ms ease, transform 120ms ease;
  }
  .radio label.lit {
    border-color: var(--el-pri);
    color: #ffffff;
    box-shadow: 0 0 20px var(--el-glow-soft), var(--shell-spec);
  }
  .radio .dot {
    width: 24px;
    height: 24px;
    border: 2px solid rgba(186, 204, 245, 0.42);
    background: rgba(12, 16, 30, 0.85);
    box-shadow: none;
  }
  .radio label.lit .dot {
    border-color: var(--el-pri);
    box-shadow: 0 0 12px var(--el-glow);
  }
  .radio .dot::after,
  .radio label[data-el="Volt"] .dot::after,
  .radio label[data-el="Gale"] .dot::after {
    inset: 4px;
    background: var(--el-pri);
    box-shadow: 0 0 10px var(--el-glow);
  }

  /* 09 \xB7 Singularity Hold -> Unified Obsidian Pill (zero offset shadow, element rim!) */
  .seal-btn {
    border: 2px solid var(--shell-border);
    background: var(--shell-bg);
    box-shadow: var(--shell-spec);
  }
  .seal-btn .seal-fill {
    background: var(--el-grad);
    opacity: 0.42;
    box-shadow: 0 0 16px var(--el-glow);
  }
  .seal-btn.charging,
  .seal-btn.imploding,
  .seal-btn.done {
    border-color: var(--el-pri);
    box-shadow: 0 0 28px var(--el-glow), var(--shell-spec);
    transform: translateY(-2px);
  }
  .seal-btn.done .en {
    color: var(--el-hot);
    text-shadow: 0 0 12px var(--el-glow);
  }

  /* 10 \xB7 Cut-In Alert -> Unified Obsidian Glass Stage & Toast */
  .nm {
    border: 1.5px solid var(--line);
    border-radius: 18px;
    background: rgba(14, 18, 34, 0.04);
    box-shadow: none;
  }
  .ac-body.dark .nm {
    background: rgba(16, 20, 38, 0.42);
    border-color: rgba(255, 255, 255, 0.10);
  }
  .nm .cutin {
    background: var(--el-grad);
    border-top-color: #ffffff;
    border-bottom-color: var(--el-sec);
    box-shadow: 0 0 28px var(--el-glow);
  }
  .nm .toast {
    background: var(--shell-bg);
    border: 2px solid var(--el-pri);
    border-radius: 16px;
    box-shadow: 0 0 24px var(--el-glow), var(--shell-spec);
  }
  .nm .toast .ico {
    background: var(--el-grad);
    border: 1.5px solid rgba(255, 255, 255, 0.45);
    box-shadow: 0 0 14px var(--el-glow);
  }
  .nm .toast b {
    font-style: normal;
    transform: none;
    text-shadow: 0 0 12px var(--el-glow);
  }
  .nm .toast .x:hover { background: var(--el-pri); }
  .nm-send {
    border: 1.5px solid var(--shell-border);
    border-radius: 999px;
    background: var(--shell-bg);
    color: #f4f7ff;
    padding: 8px 18px;
    font-size: 12.5px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    box-shadow: var(--shell-spec);
  }
  .nm-send:hover {
    border-color: var(--el-pri);
    box-shadow: 0 0 16px var(--el-glow-soft), var(--shell-spec);
    transform: translateY(-1px);
  }

  /* 11 \xB7 Dropzone -> Dynamic Global Element Bindings */
  .drop-zone {
    background: var(--shell-bg);
    border-color: var(--shell-border);
    box-shadow: var(--shell-spec);
  }
  .drop-zone::before { border-color: var(--el-glow-soft); }
  .drop-zone svg { stroke: var(--el-tint); }
  .drop-zone:hover,
  .drop-zone.hover {
    border-color: var(--el-pri);
    box-shadow: 0 0 26px var(--el-glow), inset 0 0 20px var(--el-glow-soft);
  }
  .drop-zone.hover::before { border-color: var(--el-pri); }
  .drop-zone.locking {
    border-color: var(--el-sec);
    box-shadow: 0 0 38px var(--el-glow), inset 0 0 30px var(--el-glow-soft);
  }
  .drop-file {
    background: var(--shell-bg);
    border-color: var(--el-pri);
    box-shadow: 0 0 18px var(--el-glow-soft), var(--shell-spec);
  }
  .drop-file .df-ico { stroke: var(--el-tint); }
  .drop-file .df-hint { color: var(--el-tint); }
  .drop-file.dragging {
    border-color: var(--el-sec);
    box-shadow: 0 0 30px var(--el-glow), inset 0 0 14px var(--el-glow-soft);
  }
  .drop-file.dissolving {
    background: var(--el-grad);
    box-shadow: 0 0 42px var(--el-glow), inset 0 0 22px rgba(255, 255, 255, 0.85);
  }
  .drop-verified {
    background: var(--shell-bg);
    border-color: var(--el-pri);
    box-shadow: 0 0 24px var(--el-glow), var(--shell-spec);
  }
  .drop-verified .dv-crest {
    filter: drop-shadow(0 0 8px var(--el-glow));
  }

  /* 12 \xB7 Copy Bar -> Dynamic Global Element Bindings */
  .copy-bar {
    background: var(--shell-bg);
    border-color: var(--shell-border);
    box-shadow: var(--shell-spec);
  }
  .copy-code .cc-cmd { color: var(--el-tint); }
  .copy-bar.stance {
    border-color: var(--el-pri);
    box-shadow: 0 0 24px var(--el-glow), inset 0 0 16px var(--el-glow-soft);
  }
  .copy-bar.cleaving {
    border-color: var(--el-sec);
    box-shadow: 0 0 34px var(--el-glow);
  }
  .copy-bar.copied {
    border-color: var(--el-pri);
    box-shadow: 0 0 18px var(--el-glow-soft), var(--shell-spec);
  }
  .copy-btn:hover,
  .copy-bar.stance .copy-btn {
    border-color: var(--el-pri);
    box-shadow: 0 0 18px var(--el-glow), inset 0 0 12px var(--el-glow-soft);
  }
  .copy-btn.copied {
    border-color: var(--el-sec);
    background: var(--el-pill-bg);
    color: var(--el-pill-fg);
    box-shadow: 0 0 22px var(--el-glow);
  }
  .ac-body.dark .copy-btn.copied {
    border-color: var(--el-sec);
    background: var(--el-pill-bg-dark);
    color: #ffffff;
    box-shadow: 0 0 24px var(--el-glow), inset 0 0 12px var(--el-glow-soft);
  }

  /* =====================================================================
     UPGRADE 04 \xB7 UNIFIED WEBGL2 FIELD + REFRACTIVE SMOKED OBSIDIAN GLASS
     ===================================================================== */
  .ac-body.dark {
    --shell-bg: linear-gradient(155deg, rgba(20, 26, 52, 0.68) 0%, rgba(10, 13, 28, 0.78) 100%);
    --shell-border: rgba(186, 206, 255, 0.30);
    --shell-spec: inset 0 1px 0 rgba(242, 248, 255, 0.24), inset 0 -1px 0 rgba(255, 255, 255, 0.06), inset 0 -4px 14px rgba(0, 0, 0, 0.52);
  }
  .unleash,
  .clash .rail,
  .meter .pill,
  .parry-row,
  .tp,
  .tabs,
  .ki input,
  .radio label,
  .seal-btn,
  .nm .toast,
  .drop-zone,
  .drop-verified,
  .copy-bar {
    backdrop-filter: blur(14px) saturate(1.45);
    -webkit-backdrop-filter: blur(14px) saturate(1.45);
  }
  .ac-body.dark .meter .pill {
    background: var(--shell-bg);
    border-color: var(--shell-border);
    box-shadow: var(--shell-spec), 0 0 22px var(--el-glow-soft);
  }
  .meter .fill,
  .meter.l2 .fill,
  .meter.l3 .fill {
    background:
      linear-gradient(108deg, transparent 0 32%, rgba(255, 255, 255, 0.72) 46%, rgba(255, 255, 255, 0) 58%) 0 0 / 128px 100% repeat-x,
      var(--el-grad);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.36), 0 0 20px var(--el-glow);
  }
  .meter .lv {
    color: var(--el-hot);
    text-shadow: 0 2px 0 var(--shadow-ink), 0 0 18px var(--el-glow);
  }
  .meter .num {
    mix-blend-mode: normal;
    font-family: var(--font-anime);
    color: #ffffff;
    text-shadow: var(--ink-stroke-sm), 0 0 8px rgba(0, 0, 0, 0.65);
  }
  .tabs-wrap [role="tabpanel"] {
    position: relative;
    z-index: 4;
    margin-top: 26px;
  }

  /* =====================================================================
     ANIME-EXPRESSIVE KINETIC BLADE SHAPES & DISPLAY TYPOGRAPHY
     Angled fighting-game blade geometry
     + heavy italic outlined arcade lettering fused with Obsidian Glass!
     ===================================================================== */
  .ac-body {
    --font-anime: "Noto Sans CJK JP Black", "Noto Sans JP", "Arial Black", "Impact", ui-sans-serif, system-ui, sans-serif;
    --ink-stroke: -1.5px -1.5px 0 #090612, 1.5px -1.5px 0 #090612, -1.5px 1.5px 0 #090612, 2px 2.5px 0 #090612;
    --ink-stroke-sm: -1px -1px 0 #090612, 1px -1px 0 #090612, -1px 1px 0 #090612, 1.5px 1.8px 0 #090612;
  }

  /* 01 \xB7 UNLEASH \u2014 Sculpted Kinetic Katana-Bevel Super Trigger */
  .unleash {
    font-family: var(--font-anime);
    font-size: 22px;
    font-weight: 900;
    font-style: italic;
    letter-spacing: 0.09em;
    padding: 13px 46px 13px 40px;
    border-radius: 5px 22px 5px 22px;
    transform: skewX(-10deg);
    text-shadow: var(--ink-stroke), 0 0 14px var(--el-glow);
    box-shadow: 0 0 26px var(--el-glow), inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 -4px 14px rgba(0, 0, 0, 0.62);
  }
  .unleash::before {
    content: "";
    position: absolute;
    left: 7px;
    top: 7px;
    bottom: 7px;
    width: 4.5px;
    border-radius: 2px;
    background: var(--el-grad);
    box-shadow: 0 0 12px var(--el-glow), 0 0 4px #ffffff;
    pointer-events: none;
  }
  .unleash:hover {
    transform: skewX(-12deg) translateY(-2px) scale(1.03);
    border-color: var(--el-sec);
    box-shadow: 0 0 34px var(--el-glow), inset 0 0 18px var(--el-glow-soft);
  }
  .unleash.down {
    transform: skewX(-14deg) translateY(2px) scale(0.96, 0.92);
    box-shadow: 0 0 42px var(--el-glow), inset 0 0 24px var(--el-glow-soft);
  }
  .unleash.rebound {
    transform: skewX(-7deg) translateY(-4px) scale(1.04, 1.07);
  }

  /* 02 \xB7 Beam Clash Rail \u2014 Recessed Slim Track so Pointed Power Beams Never Show Cropped Bar Behind */
  .clash .rail {
    left: 38px;
    right: 38px;
    top: 107px;
    height: 10px;
    border: 1px solid rgba(154, 178, 236, 0.16);
    background: rgba(10, 14, 28, 0.34);
    box-shadow: none;
    opacity: 0.45;
    transition: opacity 180ms ease;
  }
  .clash.ovp-cyan .rail,
  .clash.ovp-red .rail,
  .clash.brk-cyan .rail,
  .clash.brk-red .rail {
    opacity: 0;
    border-color: transparent;
    box-shadow: none;
    animation: none;
  }

  /* 02 \xB7 Beam Clash Badge \u2014 Kinetic Chamfered Arcade Readout */
  .clash .val {
    font-family: var(--font-anime);
    font-size: 16px;
    font-weight: 900;
    font-style: italic;
    letter-spacing: 0.05em;
    padding: 4px 18px 4px 13px;
    border-radius: 4px 14px 4px 14px;
    border: 2px solid var(--el-pri);
    text-shadow: var(--ink-stroke-sm), 0 0 10px var(--el-glow);
    box-shadow: 0 0 18px var(--el-glow), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  }

  /* 04 \xB7 Checkboxes \u2014 Expressive Fighting-Game Combat Badges & Blade Rows */
  .parry-wrap {
    width: min(418px, 92vw);
    padding: 42px 18px 18px;
  }
  .parry-row {
    border-radius: 4px 16px 4px 16px;
    gap: 12px;
    padding: 10px 16px 10px 13px;
    overflow: hidden;
  }
  .parry-row::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 3.5px;
    background: var(--el-grad);
    opacity: 0;
    transition: opacity 160ms ease;
    pointer-events: none;
  }
  .parry-row.checked::before,
  .parry-row.crushed::before {
    opacity: 1;
    box-shadow: 0 0 10px var(--el-glow);
  }
  .parry-row .box {
    border-radius: 4px 9px 4px 9px;
    transform: skewX(-6deg);
  }
  .parry-row .box.punch {
    transform: skewX(-10deg) scale(1.28) rotate(-4deg);
  }
  .parry-row .word {
    font-weight: 850;
    letter-spacing: 0.01em;
    transition: transform 140ms ease, text-shadow 140ms ease;
  }
  .parry-row.checked .word {
    font-style: italic;
    text-shadow: 0 1px 0 #090612, 0 0 12px var(--el-glow-soft);
  }

  /* Expressive Skewed Katana-Slash Combat Callouts: PARRY! / GUARD CRUSH! / 3x CHAIN (balanced italic padding, zero clipping!) */
  .parry-tag {
    position: relative;
    flex: none;
    overflow: hidden;
    font-family: var(--font-anime);
    font-size: 11px;
    font-weight: 900;
    font-style: italic;
    letter-spacing: 0.07em;
    padding: 4px 16px 4px 13px;
    border-radius: 3px 11px 3px 11px;
    border: 2px solid #0b0816;
    transform: skewX(-12deg) scale(0.75) translateX(8px);
    text-shadow: var(--ink-stroke-sm);
    box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.45), 0 0 14px var(--el-glow);
  }
  .parry-tag::after {
    content: "";
    position: absolute;
    top: -4px;
    bottom: -4px;
    left: -35%;
    width: 34%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
    transform: skewX(-22deg);
    pointer-events: none;
  }
  .parry-tag.show {
    opacity: 1;
    transform: skewX(-12deg) scale(1) translateX(0);
  }
  .parry-tag.show::after {
    animation: tag-sheen 620ms ease-out 1;
  }
  @keyframes tag-sheen {
    from { left: -40%; }
    to   { left: 125%; }
  }
  .parry-tag.t-parry {
    background: var(--el-grad);
    color: #ffffff;
    border-color: rgba(255, 255, 255, 0.55);
    text-shadow: var(--ink-stroke-sm), 0 0 8px var(--el-glow);
  }
  .parry-tag.t-crush {
    background: linear-gradient(125deg, #ffe670 0%, #ff9818 52%, #e8194a 100%);
    color: #ffffff;
    border-color: #fff2b2;
    text-shadow: var(--ink-stroke-sm);
    box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.55), 0 0 16px rgba(255, 168, 34, 0.72);
  }
  .parry-tag.t-chain {
    background: linear-gradient(125deg, #ffffff 0%, var(--el-sec) 52%, var(--el-pri) 100%);
    color: #ffffff;
    border-color: #ffffff;
    text-shadow: var(--ink-stroke-sm), 0 0 10px var(--el-glow);
    box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), 0 0 18px var(--el-glow);
  }

  /* Expressive Fighting-Game KO Banner: ALL CLEAR \xB7 3\xD7 CHAIN (Zero header overlap!) */
  .all-clear-pill {
    top: 4px;
    right: 20px;
    padding: 5px 19px 5px 15px;
    border-radius: 3px 13px 3px 13px;
    font-family: var(--font-anime);
    font-size: 12.5px;
    font-weight: 900;
    font-style: italic;
    letter-spacing: 0.10em;
    color: #ffffff;
    background: linear-gradient(115deg, var(--el-deep) 0%, var(--el-pri) 46%, var(--el-sec) 100%);
    border: 2px solid #ffffff;
    text-shadow: var(--ink-stroke-sm), 0 0 10px var(--el-glow);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.50), 0 0 22px var(--el-glow), 0 0 8px rgba(255, 255, 255, 0.45);
    transform: skewX(-13deg) scale(0.65) rotate(-2deg);
  }
  .all-clear-pill::before {
    content: "\u25B8 ";
    color: var(--el-hot);
  }
  .all-clear-pill::after {
    content: " \u25C2";
    color: var(--el-hot);
  }
  .all-clear-pill.show {
    opacity: 1;
    transform: skewX(-13deg) scale(1) rotate(-2deg);
  }

  /* 06 \xB7 Stance Tabs \u2014 Chamfered Kinetic Stance Blade Rail */
  .tabs {
    border-radius: 6px 18px 6px 18px;
    transform: skewX(-5deg);
  }
  .tabs button {
    font-family: var(--font-anime);
    font-size: 13.5px;
    font-weight: 900;
    font-style: italic;
    letter-spacing: 0.08em;
    border-radius: 4px 12px 4px 12px;
  }
  .tabs button[aria-selected="true"],
  .ac-body.dark .tabs button[aria-selected="true"],
  .tabs button[data-stance="volt"][aria-selected="true"],
  .tabs button[data-stance="void"][aria-selected="true"] {
    text-shadow: var(--ink-stroke-sm), 0 0 12px var(--el-glow);
  }

  /* 08 \xB7 Lock-On Radio \u2014 Chamfered Kinetic Option Blades */
  .radio label {
    border-radius: 4px 16px 4px 16px;
    font-family: var(--font-anime);
    font-style: italic;
    font-weight: 900;
    letter-spacing: 0.04em;
  }
  .radio label.lit {
    transform: skewX(-4deg) translateX(3px);
    text-shadow: var(--ink-stroke-sm), 0 0 10px var(--el-glow);
  }

  /* 09 \xB7 Singularity Hold \u2014 Kinetic Katana Trigger */
  .seal-btn {
    border-radius: 6px 22px 6px 22px;
    transform: skewX(-7deg);
  }
  .seal-btn .en {
    font-family: var(--font-anime);
    font-style: italic;
    font-weight: 900;
    letter-spacing: 0.08em;
    text-shadow: var(--ink-stroke-sm), 0 0 10px var(--el-glow);
  }
  .seal-btn.charging,
  .seal-btn.imploding,
  .seal-btn.done {
    transform: skewX(-10deg) translateY(-2px);
  }

  /* 10 \xB7 Cut-In Trigger & 12 \xB7 Copy Button + Header CTA \u2014 Matching Blade Geometry & Optical Italic Spacing */
  .nm-send {
    font-family: var(--font-anime);
    font-style: italic;
    font-weight: 900;
    letter-spacing: 0.07em;
    padding-left: 16px;
    padding-right: 20px;
    border-radius: 4px 14px 4px 14px;
    transform: skewX(-9deg);
    text-shadow: var(--ink-stroke-sm);
  }
  .nm-send:hover {
    transform: skewX(-11deg) translateY(-1px);
  }
  .copy-btn {
    font-family: var(--font-anime);
    font-style: italic;
    font-weight: 900;
    letter-spacing: 0.09em;
    padding-left: 15px;
    padding-right: 19px;
    border-radius: 4px 12px 4px 12px;
    transform: skewX(-9deg);
    text-shadow: var(--ink-stroke-sm);
  }
  .copy-btn:hover {
    transform: skewX(-11deg) translateY(-1px);
  }
  .copy-btn.copied {
    color: #ffffff;
    background: var(--el-grad);
    border-color: #ffffff;
    text-shadow: var(--ink-stroke-sm), 0 0 10px var(--el-glow);
  }

  /* =====================================================================
     AAA WOW-FACTOR UPGRADE SUITE:
     1) Localized 125ms Chromatic Aberration Impact Recoil (.rgb-hit)
     2) Pointer-Tracked 3D Obsidian Glass Parallax & Live Specular Spotlight
     3) Control 06 Sliding Blade Indicator & flash-step Ghost Afterimages
     4) Control 07 Fighting-Game Typing Combo Counter (.ki-combo)
     5) Control 10 Glowing 14-deg Katana Bisect Seam (.bisect-seam)
     ===================================================================== */
  @keyframes sakuga-rgb-hit {
    0%   { filter: drop-shadow(-3.4px 0 0 rgba(255, 34, 96, 0.94)) drop-shadow(3.4px 0 0 rgba(46, 240, 255, 0.94)) brightness(1.20); }
    38%  { filter: drop-shadow(2.2px -1px 0 rgba(255, 34, 96, 0.75)) drop-shadow(-2.2px 1px 0 rgba(46, 240, 255, 0.75)) brightness(1.08); }
    72%  { filter: drop-shadow(-1.1px 0 0 rgba(255, 34, 96, 0.42)) drop-shadow(1.1px 0 0 rgba(46, 240, 255, 0.42)); }
    100% { filter: none; }
  }
  .rgb-hit {
    animation: sakuga-rgb-hit 130ms steps(3, end) 1;
  }
  .cell {
    transform-style: preserve-3d;
    transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
    transition: transform 240ms cubic-bezier(0.2, 0.85, 0.3, 1), border-color 180ms ease, box-shadow 220ms ease;
    will-change: transform;
  }
  .cell::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    z-index: 1;
    opacity: var(--glint, 0);
    background: radial-gradient(
      290px circle at var(--mx, 50%) var(--my, 50%),
      rgba(255, 255, 255, 0.14) 0%,
      var(--el-glow-soft) 28%,
      transparent 66%
    );
    transition: opacity 220ms ease;
  }
  .ac-body:not(.dark) .cell::after {
    background: radial-gradient(
      270px circle at var(--mx, 50%) var(--my, 50%),
      rgba(255, 255, 255, 0.52) 0%,
      var(--el-glow-soft) 26%,
      transparent 64%
    );
  }
  .cell > * {
    position: relative;
    z-index: 2;
  }

  /* 06 \xB7 Stance Tabs \u2014 Sliding Glowing Blade Slider & Chromatic Afterimages */
  .tabs {
    position: relative;
    overflow: visible;
  }
  .tabs .tab-slider {
    position: absolute;
    top: 4px;
    bottom: 4px;
    left: 4px;
    width: 96px;
    z-index: 1;
    border-radius: 4px 12px 4px 12px;
    background: var(--el-grad);
    border: 1.5px solid rgba(255, 255, 255, 0.72);
    box-shadow: 0 0 22px var(--el-glow), inset 0 1.5px 0 rgba(255, 255, 255, 0.55);
    pointer-events: none;
    transition:
      left 240ms cubic-bezier(0.18, 1.48, 0.34, 1),
      width 240ms cubic-bezier(0.18, 1.48, 0.34, 1),
      box-shadow 180ms ease;
  }
  .tabs .tab-ghost {
    position: absolute;
    top: 4px;
    bottom: 4px;
    z-index: 0;
    border-radius: 4px 12px 4px 12px;
    pointer-events: none;
    mix-blend-mode: screen;
  }
  .tabs button {
    position: relative;
    z-index: 3;
    background: transparent !important;
    border-color: transparent !important;
    box-shadow: none !important;
  }
  .tabs button[aria-selected="true"],
  .ac-body.dark .tabs button[aria-selected="true"],
  .tabs button[data-stance="volt"][aria-selected="true"],
  .tabs button[data-stance="void"][aria-selected="true"] {
    background: transparent !important;
    color: #ffffff !important;
    transform: translateY(-1px);
    box-shadow: none !important;
    text-shadow: var(--ink-stroke-sm), 0 0 14px var(--el-glow);
  }

  /* 07 \xB7 Command Input \u2014 Slanted Arcade Fighting-Game Typing Combo Counter */
  .ki-combo {
    position: absolute;
    top: -4px;
    right: 16px;
    z-index: 10;
    display: flex;
    align-items: baseline;
    gap: 5px;
    padding: 4px 17px 4px 12px;
    border-radius: 3px 12px 3px 12px;
    background: linear-gradient(125deg, rgba(16, 14, 34, 0.90) 0%, var(--el-deep) 65%, var(--el-pri) 100%);
    border: 2px solid rgba(255, 255, 255, 0.72);
    box-shadow: 0 0 20px var(--el-glow), inset 0 1px 0 rgba(255, 255, 255, 0.45);
    transform: skewX(-13deg) scale(0.55) translateY(8px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 150ms ease, transform 180ms cubic-bezier(0.2, 1.85, 0.35, 1), box-shadow 180ms ease;
  }
  .ki-combo.show {
    opacity: 1;
    transform: skewX(-13deg) scale(1) translateY(0);
  }
  .ki-combo.pop {
    transform: skewX(-16deg) scale(1.22, 0.90) translateY(-3px);
    box-shadow: 0 0 32px var(--el-glow), 0 0 12px #ffffff;
  }
  .ki-combo.finisher {
    background: linear-gradient(120deg, #ffffff 0%, var(--el-hot) 28%, var(--el-sec) 72%, var(--el-pri) 100%);
    border-color: #ffffff;
    box-shadow: 0 0 36px var(--el-glow), 0 0 18px #ffffff;
  }
  .ki-combo .kc-lbl {
    font-family: var(--font-anime);
    font-style: italic;
    font-size: 10px;
    font-weight: 900;
    letter-spacing: 0.12em;
    color: var(--el-hot);
    text-shadow: var(--ink-stroke-sm);
  }
  .ki-combo .kc-num {
    font-family: var(--font-anime);
    font-style: italic;
    font-size: 24px;
    line-height: 1;
    font-weight: 900;
    color: #ffffff;
    text-shadow: var(--ink-stroke), 0 0 14px var(--el-glow);
  }
  .ki-combo .kc-hits {
    font-family: var(--font-anime);
    font-style: italic;
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 0.08em;
    color: #ffffff;
    text-shadow: var(--ink-stroke-sm);
  }

  /* 10 \xB7 Cut-In Alert \u2014 Molten 14-deg Diagonal Katana Bisect Seam Flash */
  .nm .bisect-seam {
    position: absolute;
    left: -14%;
    right: -14%;
    top: 50%;
    height: 5px;
    z-index: 12;
    pointer-events: none;
    border-radius: 999px;
    background: linear-gradient(90deg, transparent 0%, var(--el-pri) 12%, #ffffff 48%, var(--el-sec) 86%, transparent 100%);
    box-shadow: 0 0 16px #ffffff, 0 0 30px var(--el-glow), 0 0 48px var(--el-pri);
    transform: translateY(-50%) rotate(-10.5deg) scaleX(0);
    opacity: 0;
  }
  .nm .toast.half {
    box-shadow: 0 0 22px var(--el-glow), inset 0 1px 0 rgba(255, 255, 255, 0.36);
  }

/* \u2500\u2500 drop-in overrides: a control is just its stage, no gallery card \u2500\u2500 */
.ac-body .cell { padding: 0; min-height: 0; transform: none; will-change: auto; }
.ac-body .cell::after { display: none; }
.ac-body .cell-head { display: none; }
.ac-body .line { display: none; }
:host([status]) .ac-body .line { display: block; }

/* demo-only parts: the gallery's preset buttons, and the dropzone's pretend file */
:host(:not([demo])) .ac-body :is(.meter-chips, .clash-chips, .seal-chips, .tp-chips, .parry-chips, .drop-chips, .copy-chips) { display: none !important; }
:host(:not([demo])) .ac-body .drop-file { visibility: hidden; pointer-events: none; }
:host(:not([demo])) .ac-body .nm-send { display: none; }
`;var jt="../sounds/";function Zt(){let O=document.documentElement,e={dark:O.dataset.auraTheme==="dark",stepped:O.dataset.auraMotion==="twos",el:be[O.dataset.auraElement]?O.dataset.auraElement:"arcane"},a=new Set,o=new Set,i=null;me.base=new URL(jt,import.meta.url),We(e.el),document.head.append(Object.assign(document.createElement("style"),{textContent:":where(html, body){overflow-x:clip}"}));let n=null,r=c=>{c.adoptedStyleSheets!==void 0&&typeof CSSStyleSheet=="function"&&"replaceSync"in CSSStyleSheet.prototype?(n||(n=new CSSStyleSheet,n.replaceSync(Xe)),c.adoptedStyleSheets=[n]):c.prepend(Object.assign(document.createElement("style"),{textContent:Xe}))},f=c=>c==="thunder"?1:c==="solar"?2:0,l=()=>{for(let c of o)c({...e})};function p(c){e.dark=c==="dark"||c===!0;for(let S of a)S._applyTheme();i?.setTheme(e.dark),l()}function y(c){e.stepped=c==="twos"||c===!0;for(let S of a)S._applyMotion();i&&(i.stepped=e.stepped),l()}function k(c,{wave:S=!1}={}){let w=be[e.el],m=We(c);e.el=m.id;for(let x of a)x._applyElement(m);return i?.setElement(m,{wave:S&&w.id!==m.id}),w.id!==m.id&&me.elementShift?.(m.id),l(),m.id}let s=".unleash, .meter .pill, .tp, .tabs, .ki input, .seal-btn, .toast, .drop-zone, .drop-verified, .copy-bar";function T(){i&&i.trackPills([...a].flatMap(c=>[...c.shadowRoot.querySelectorAll(s)]))}function b(c=!0){return c&&!i?(i=new Fe,i.setSolo(!1),i.setTheme(e.dark),i.stepped=e.stepped,i.setElement(be[e.el]),T()):!c&&i&&(i.cv?.remove(),i.ok=!1,i=null),!!i}return addEventListener("resize",()=>{for(let c of a)c._layout();i&&(i.rectsDirty=!0)}),{version:"1.0.0",ELEMENTS:be,ELEMENT_KEYS:mt,state:e,sound:me,instances:a,adopt:r,elStyleIdx:f,trackPills:T,setTheme:p,setMotion:y,setElement:k,get theme(){return e.dark?"dark":"paper"},get motion(){return e.stepped?"twos":"smooth"},get element(){return e.el},get muted(){return me.muted},set muted(c){me.muted=!!c,l()},field:b,get fieldOn(){return!!i},get glass(){return i},sounds(c){me.base=new URL(c,document.baseURI),me._loading=!1,me.buffers?.clear?.(),me.ctx&&me._loadSamples(me.ctx)},on(c){return o.add(c),()=>o.delete(c)},AuraLayer:ze,registerAura:ft,VfxCanvas:Oe,spawnSfx:vt,mountLiveSfx:wt,getElement:xt}}var te=window.AuraClash||=Zt();function Jt(O){return new Proxy(document,{get(e,a){if(a==="getElementById")return i=>O.getElementById(i);if(a==="querySelector")return i=>O.querySelector(i);if(a==="querySelectorAll")return i=>O.querySelectorAll(i);let o=Reflect.get(e,a);return typeof o=="function"?o.bind(e):o}})}var _e=class extends HTMLElement{connectedCallback(){if(this._built){te.instances.add(this),te.trackPills();return}this._built=!0;let e=this.constructor,a=this.attachShadow({mode:"open"});te.adopt(a);let o=this._body=document.createElement("div");o.className="ac-body",o.innerHTML=`<section class="cell" data-k="${e.key}">${e.markup}</section><p class="sr" aria-live="polite"></p>`,a.append(o),this._cell=o.firstElementChild,this._live=o.lastElementChild,this._auras=[],this._fxs=[],this._layouts=[],te.instances.add(this),this._applyTheme(),this._applyMotion(),o.dataset.el=te.state.el;let i={},n=this,r={root:a,body:o,cell:this._cell,host:this,document:Jt(a),soloKey:this.hasAttribute("featured")?e.key:null,state:te.state,ELEMENTS:te.ELEMENTS,getElement:te.getElement,elStyleIdx:te.elStyleIdx,sound:te.sound,spawnSfx:te.spawnSfx,mountLiveSfx:te.mountLiveSfx,layoutCallbacks:this._layouts,api:new Proxy(i,{set(l,p,y){l[p]=y;for(let[k,s]of Object.entries(Object.getOwnPropertyDescriptors(y)))k in e.prototype&&!(k in HTMLElement.prototype)||k in HTMLElement.prototype&&k!=="focus"&&k!=="blur"||Object.defineProperty(n,k,{...s,configurable:!0});return!0}}),makeAura:(l,p)=>{let y=te.registerAura(new te.AuraLayer(l,p));return y.dark=te.state.dark,y.stepped=te.state.stepped,y._followEl=p?.followElement!==!1,y._followEl&&te.ELEMENTS[te.state.el]&&y.setPalette(te.ELEMENTS[te.state.el].aura),p?.mode==="brushRibbon"&&(y.p2=te.elStyleIdx(te.state.el)),this._auras.push(y),y},makeFx:(l,p)=>{let y=new te.VfxCanvas(l,p);return y.dark=te.state.dark,y.stepped=te.state.stepped,this._fxs.push(y),y},shake(l,p=6,y=260){l?.animate([{transform:`translate(${p}px, ${-p*.7}px)`},{transform:`translate(${-p*.9}px, ${p*.6}px)`},{transform:`translate(${p*.65}px, ${p*.4}px)`},{transform:`translate(${-p*.4}px, ${-p*.3}px)`},{transform:"translate(0, 0)"}],{duration:y,easing:"linear"})},flashHot:(l,p=900)=>{l?.classList.add("hot"),this.classList.add("aura-hot"),this.style.zIndex="6",clearTimeout(this._hotTimer),this._hotTimer=setTimeout(()=>{l?.classList.remove("hot"),this.classList.remove("aura-hot"),this.style.zIndex=""},p)},rgbRecoil(l){l&&(l.classList.remove("rgb-hit"),l.offsetWidth,l.classList.add("rgb-hit"),clearTimeout(l._rgbTimer),l._rgbTimer=setTimeout(()=>l.classList.remove("rgb-hit"),155))},emit:(l,p)=>this.dispatchEvent(new CustomEvent(l,{detail:p,bubbles:!0,composed:!0})),announce:l=>{this._live.textContent="",requestAnimationFrame(()=>{this._live.textContent=l})}};this._ctx=r;let f=this._cell.querySelector(".line");f&&new MutationObserver(()=>this.dispatchEvent(new CustomEvent("aura-status",{detail:f.textContent,bubbles:!0,composed:!0}))).observe(f,{childList:!0,characterData:!0,subtree:!0}),this.setup(r),this.bridge?.(r),new ResizeObserver(()=>this._layout()).observe(this),te.trackPills()}disconnectedCallback(){te.instances.delete(this),te.trackPills()}_layout(){cancelAnimationFrame(this._lr),this._lr=requestAnimationFrame(()=>{for(let e of this._layouts)e();te.glass&&(te.glass.rectsDirty=!0)})}_applyTheme(){this._body?.classList.toggle("dark",te.state.dark);for(let e of this._auras||[])e.dark=te.state.dark;for(let e of this._fxs||[])e.dark=te.state.dark}_applyMotion(){for(let e of this._auras||[])e.stepped=te.state.stepped;for(let e of this._fxs||[])e.stepped=te.state.stepped}_applyElement(e){if(!this._body)return;this._body.dataset.el=e.id;for(let o of this._auras)o._followEl!==!1&&o.setPalette(e.aura),o.mode===8&&(o.p2=te.elStyleIdx(e.id));let a=["dv-cr-0","dv-cr-1","dv-cr-2"].map(o=>this.shadowRoot.getElementById(o));[e.hex.crest0,e.hex.crest1,e.hex.crest2].forEach((o,i)=>a[i]?.setAttribute("stop-color",o)),this.onElement?.(e)}};function yt(O,e){return customElements.get(O)||customElements.define(O,e),e}var Qt=`
<div class="stage" id="s-seal">
  <div class="seal-wrap">
    <div class="seal">
      <button class="seal-btn" type="button" aria-label="Hold to confirm singularity seal">
        <span class="seal-fill"></span>
        <span class="en">HOLD TO CONFIRM</span>
      </button>
    </div>
    <div class="seal-chips" aria-label="Jump to singularity hold stage">
      <button class="chip" type="button" data-sl="demo">Demo Hold</button>
      <button class="chip" type="button" data-sl="awake">01 Awake</button>
      <button class="chip" type="button" data-sl="implode">02 Implode</button>
      <button class="chip" type="button" data-sl="detonate">03 Detonate</button>
      <button class="chip" type="button" data-sl="reset">Reset</button>
    </div>
  </div>
</div>
<p class="line" id="l-seal">Press and hold to awaken the seal, implode gravity, and detonate.</p>
`,Ke=class extends _e{static key="seal";static markup=Qt;setup(e){let{document:a,soloKey:o,state:i,ELEMENTS:n,getElement:r,elStyleIdx:f,sound:l,spawnSfx:p,mountLiveSfx:y,layoutCallbacks:k,api:s,makeAura:T,makeFx:b,shake:c,flashHot:S,rgbRecoil:w,announce:m}=e;(()=>{let x=a.getElementById("s-seal"),C=x.closest(".cell"),u=x.querySelector(".seal"),h=u.querySelector(".seal-btn"),_=h.querySelector(".seal-fill"),B=h.querySelector(".en"),A=a.getElementById("l-seal"),g=T(u,{mode:"sealVortex",palette:"arcane",speed:1.25,z:3}),M=b(u,{z:2,bleed:120}),X=b(u,{z:7,bleed:140}),H="rest",z=0,J=0,se=0,ie=0,pe=!1,le=!1,we=0,Re=0,Ae=0,Me=0,Ye=0,xe=!1,Ce=null,$e=230,kt=56,ext=-1,ge=()=>[u.clientWidth/2,u.clientHeight/2-8];function Te(t,d){Ce&&(Ce.remove(),Ce=null),t&&(Ce=y(u,t,d))}function ye(t){if(Re=t,o==="seal"){let d=a.getElementById("x-steps");d&&d.querySelectorAll("span[data-st]").forEach(D=>{D.classList.toggle("on",Number(D.dataset.st)===t)})}}let Tt=[{a:-2.92,len:54,w:4.4,kinks:[.08,-.1]},{a:-2.42,len:42,w:3.6,kinks:[-.09,.08]},{a:-1.8,len:32,w:3,kinks:[.07,-.06]},{a:-1.32,len:32,w:3,kinks:[-.07,.06]},{a:-.72,len:44,w:3.6,kinks:[.09,-.08]},{a:-.22,len:56,w:4.4,kinks:[-.08,.1]},{a:.26,len:54,w:4.4,kinks:[.09,-.1]},{a:.84,len:48,w:4,kinks:[-.08,.09]},{a:1.56,len:42,w:3.8,kinks:[.07,-.08]},{a:2.28,len:48,w:4,kinks:[.08,-.09]},{a:2.86,len:54,w:4.4,kinks:[-.09,.1]}],St=[...Array(28)].map((t,d)=>({ang:d/28*Math.PI*2+(Math.random()-.5)*.25,rad:.35+Math.random()*.65,vAng:(1.5+Math.random()*1.4)*(d%2===0?1:-1),vIn:.42+Math.random()*.45,sz:3.4+Math.random()*5.2,rot:Math.random()*6.28,rv:(Math.random()-.5)*8,alpha:0})),Ee=[];function Rt(t,d){Ee.length=0;for(let D=0;D<14;D++){let I=D/14*Math.PI*2+(Math.random()-.5)*.35,j=68+Math.random()*68;Ee.push({cx:t,cy:d,a:I,dist:j,sz:5.5+Math.random()*6.5,rot0:Math.random()*6.28,rv:(Math.random()-.5)*7.5,t0:performance.now(),dur:760+Math.random()*280,isBlue:D%2===0})}}let Pe=[];function At(t,d){Pe.push({cx:t-74,cy:d+8,tilt:-.62,rx:22,ry:58,t0:performance.now(),dur:760},{cx:t+76,cy:d-10,tilt:.62,rx:24,ry:64,t0:performance.now(),dur:820},{cx:t,cy:d,tilt:0,rx:110,ry:42,t0:performance.now(),dur:640})}function je(){let[t,d]=ge(),D=320;g.place(t-D/2,d-D/2,D,D,{cx:D/2,cy:D/2,hw:68,hh:68,r:68})}k.push(je),je();function Mt(t,d,D,I,j,P){if(I<=.01)return;let G=j*.001,F=74,oe=57;t.save(),t.translate(d,D),t.globalAlpha=I;let U=t.createRadialGradient(0,0,oe*.65,0,0,F+24);U.addColorStop(0,"rgba(255, 224, 96, 0.16)"),U.addColorStop(.65,P?"rgba(255, 190, 46, 0.42)":"rgba(255, 196, 54, 0.34)"),U.addColorStop(1,"rgba(255, 170, 20, 0)"),t.fillStyle=U,t.beginPath(),t.arc(0,0,F+24,0,Math.PI*2),t.fill(),t.rotate(G*.55),t.fillStyle="rgba(255, 232, 130, 0.24)",t.beginPath(),t.arc(0,0,F,0,Math.PI*2),t.arc(0,0,oe,0,Math.PI*2,!0),t.fill(),t.strokeStyle=P?"#ffe680":"#f29f05",t.lineWidth=2.6,t.beginPath(),t.arc(0,0,F,0,Math.PI*2),t.stroke(),t.lineWidth=2,t.beginPath(),t.arc(0,0,oe,0,Math.PI*2),t.stroke();let L=24;t.strokeStyle=P?"#fff8cc":"#d67e00",t.lineWidth=1.6;for(let K=0;K<L;K++){let W=K/L*Math.PI*2,q=(oe+F)*.5;t.save(),t.rotate(W),t.beginPath(),K%3===0?(t.moveTo(oe+3,0),t.lineTo(F-3,0),t.moveTo(q,-4.5),t.lineTo(q+4,0),t.lineTo(q,4.5)):K%3===1?(t.moveTo(oe+4,-3.5),t.lineTo(F-4,3.5),t.moveTo(q-2,3.5),t.lineTo(q+3,-3.5)):t.arc(q,0,3.2,0,Math.PI*2),t.stroke(),t.restore()}t.restore()}function Et(t,d,D,I,j,P){if(I<=.01)return;let G=D+78,F=86,oe=28,U=j*.001,L=.78+.22*Math.sin(j*.014);t.save(),t.globalAlpha=I;for(let q of Tt){let ee=d+Math.cos(q.a)*(F*.88),ne=G+Math.sin(q.a)*(oe*.88),$=[[ee,ne]],v=q.a;for(let R=0;R<q.kinks.length;R++){v+=q.kinks[R];let V=q.len*(R+1)/q.kinks.length;$.push([ee+Math.cos(v)*V,ne+Math.sin(v)*V*.45])}let E=[],Y=[];for(let R=0;R<$.length;R++){let V=R/($.length-1),N=q.w*Math.pow(1-V,1.35)*.5,ae=$[R],re=$[Math.min($.length-1,R+1)],Q=$[Math.max(0,R-1)],fe=re[0]-Q[0],de=re[1]-Q[1],he=Math.hypot(fe,de)||1,ue=-de/he,ve=fe/he;E.push([ae[0]+ue*N,ae[1]+ve*N]),Y.push([ae[0]-ue*N,ae[1]-ve*N])}t.fillStyle=P?"#1a1228":"#2a1d35",t.beginPath(),t.moveTo(E[0][0],E[0][1]);for(let R=1;R<E.length;R++)t.lineTo(E[R][0],E[R][1]);for(let R=Y.length-1;R>=0;R--)t.lineTo(Y[R][0],Y[R][1]);t.closePath(),t.fill(),t.strokeStyle="#ffcf38",t.lineWidth=1.6,t.globalAlpha=I*L,t.beginPath(),t.moveTo($[0][0],$[0][1]);for(let R=1;R<$.length;R++)t.lineTo($[R][0],$[R][1]);t.stroke(),t.globalAlpha=I}t.translate(d,G),t.scale(1,oe/F);let K=t.createRadialGradient(0,0,8,0,0,F+18);K.addColorStop(0,"rgba(182, 92, 255, 0.72)"),K.addColorStop(.72,"rgba(138, 48, 232, 0.55)"),K.addColorStop(.92,"rgba(120, 42, 224, 0.16)"),K.addColorStop(1,"rgba(120, 42, 224, 0)"),t.fillStyle=K,t.beginPath(),t.arc(0,0,F+18,0,Math.PI*2),t.fill(),t.rotate(U*1.15),t.strokeStyle="#ffe878",t.lineWidth=3.2,t.beginPath(),t.arc(0,0,F*.94,0,Math.PI*2),t.stroke(),t.lineWidth=2,t.beginPath(),t.arc(0,0,F*.74,0,Math.PI*2),t.stroke();let W=q=>{t.beginPath();for(let ee=0;ee<3;ee++){let ne=q+ee/3*Math.PI*2,$=Math.cos(ne)*F*.72,v=Math.sin(ne)*F*.72;ee===0?t.moveTo($,v):t.lineTo($,v)}t.closePath(),t.stroke()};t.strokeStyle="#fff3a8",t.lineWidth=2.2,W(0),W(Math.PI/3),t.beginPath(),t.arc(0,0,F*.34,0,Math.PI*2),t.stroke(),t.restore()}let Ze=[...Array(36)].map((t,d)=>{let D=d/36*Math.PI*2,j=1+(Math.sin(d*3.7+.4)*.09+Math.cos(d*7.3)*.06)+(d%3===0?.05:-.03);return{a:D,jag:j}}),Ct=[{a:-2.85,w:28,h:11,tilt:-.22,dist:.96},{a:-2.25,w:32,h:12,tilt:-.14,dist:.94},{a:-1.6,w:26,h:10,tilt:.04,dist:.93},{a:-.95,w:34,h:12,tilt:.16,dist:.95},{a:-.32,w:30,h:11,tilt:.24,dist:.97},{a:.3,w:32,h:13,tilt:.2,dist:.98},{a:.9,w:36,h:14,tilt:.12,dist:.96},{a:1.52,w:34,h:13,tilt:-.02,dist:.95},{a:2.14,w:36,h:14,tilt:-.12,dist:.96},{a:2.76,w:30,h:12,tilt:-.22,dist:.97}],Je=[{a:-2.95,len:76,w:5.4,kinks:[.12,-.16,.1],fork:{at:1,da:-.45,len:34}},{a:-2.42,len:62,w:4.6,kinks:[-.11,.14,-.08],fork:{at:1,da:.42,len:28}},{a:-1.92,len:48,w:3.8,kinks:[.09,-.11]},{a:-1.24,len:48,w:3.8,kinks:[-.09,.11]},{a:-.68,len:66,w:4.8,kinks:[.12,-.14,.09],fork:{at:1,da:-.44,len:30}},{a:-.18,len:82,w:5.6,kinks:[-.1,.16,-.11],fork:{at:1,da:.38,len:36}},{a:.24,len:78,w:5.4,kinks:[.11,-.15,.09],fork:{at:1,da:-.42,len:34}},{a:.74,len:68,w:5,kinks:[-.12,.13,-.09],fork:{at:1,da:.46,len:32}},{a:1.26,len:56,w:4.4,kinks:[.1,-.12,.08]},{a:1.86,len:58,w:4.4,kinks:[-.1,.12,-.08],fork:{at:1,da:-.4,len:26}},{a:2.38,len:68,w:5,kinks:[.11,-.13,.1],fork:{at:1,da:.44,len:32}},{a:2.88,len:78,w:5.4,kinks:[-.12,.15,-.09],fork:{at:1,da:-.38,len:34}}],Pt=[{a:-2.92,d:1.24,sz:7.5,rot:.4},{a:-2.48,d:1.19,sz:6,rot:-.6},{a:-1.96,d:1.18,sz:5.5,rot:.9},{a:-1.16,d:1.18,sz:6.2,rot:-.3},{a:-.58,d:1.22,sz:7.2,rot:.5},{a:-.14,d:1.29,sz:8.2,rot:-.8},{a:.22,d:1.27,sz:7.4,rot:.3},{a:.64,d:1.22,sz:6.5,rot:1.1},{a:1.14,d:1.19,sz:5.8,rot:-.5},{a:1.68,d:1.21,sz:6.8,rot:.7},{a:2.22,d:1.23,sz:7.6,rot:-.4},{a:2.72,d:1.28,sz:7.8,rot:.8},{a:3.04,d:1.34,sz:5.6,rot:-.9},{a:-.02,d:1.36,sz:5.2,rot:.2}],Lt=[...Array(14)].map((t,d)=>({a0:d/14*Math.PI*2+d%2*.14,phase:d*.19%1,spd:.68+d%4*.16,span:.58+d%3*.24,rxMul:1.02+d%3*.18,ryMul:.94+d%4*.14,w:4.2+d%3*1.6,dir:d%5===0?-1:1,tilt:(d%3-1)*.11,kind:d%4})),Bt=[...Array(22)].map((t,d)=>({x:(Math.random()-.5)*210,y:Math.random(),vy:.26+Math.random()*.44,sway:6+Math.random()*14,phase:Math.random()*6.28,sz:1.8+Math.random()*2.6,cyan:d%3===0,diamond:d%4===0})),Dt=[...Array(6)].map((t,d)=>({ox:-82+d*33+(d%2*6-3),oy:d%2===0?-6:12,phase:d*.17,spd:.28+d%3*.07,amp:10+d%2*6,h:58+d%3*16,w:5.5+d%2*2}));function It(t,d,D,I,j,P){if(I<=.01)return;let G=D+88,F=122,oe=43,U=.7+.3*Math.sin(j*.006);t.save(),t.globalAlpha=I,t.save(),t.translate(d,G),t.scale(1,oe/F);let L=t.createRadialGradient(0,0,F*.42,0,0,F*1.78);L.addColorStop(0,P?"rgba(4, 6, 16, 0.96)":"rgba(26, 18, 30, 0.82)"),L.addColorStop(.5,P?"rgba(56, 30, 110, 0.38)":"rgba(46, 30, 38, 0.34)"),L.addColorStop(.76,P?"rgba(20, 110, 185, 0.16)":"rgba(180, 72, 22, 0.10)"),L.addColorStop(1,"rgba(0, 0, 0, 0)"),t.fillStyle=L,t.beginPath(),t.arc(0,0,F*1.78,0,Math.PI*2),t.fill(),t.restore();let K=(v,E,Y)=>{let R=[],V=[];for(let N=0;N<v.length;N++){let ae=N/(v.length-1),re=E*Math.pow(1-ae,1.32)*.5,Q=v[N],fe=v[Math.min(v.length-1,N+1)],de=v[Math.max(0,N-1)],he=fe[0]-de[0],ue=fe[1]-de[1],ve=Math.hypot(he,ue)||1,rt=-ue/ve,st=he/ve;R.push([Q[0]+rt*re,Q[1]+st*re]),V.push([Q[0]-rt*re,Q[1]-st*re])}t.fillStyle=P?"#0b0e1c":"#1b1420",t.beginPath(),t.moveTo(R[0][0],R[0][1]);for(let N=1;N<R.length;N++)t.lineTo(R[N][0],R[N][1]);for(let N=V.length-1;N>=0;N--)t.lineTo(V[N][0],V[N][1]);t.closePath(),t.fill(),t.strokeStyle=Y,t.lineWidth=Math.max(1.1,E*.3),t.globalAlpha=I*(.58+.42*U),t.beginPath(),t.moveTo(v[0][0],v[0][1]);for(let N=1;N<v.length-1;N++)t.lineTo(v[N][0],v[N][1]);t.stroke(),t.globalAlpha=I};for(let v=0;v<Je.length;v++){let E=Je[v],Y=d+Math.cos(E.a)*(F*.86),R=G+Math.sin(E.a)*(oe*.86),V=[[Y,R]],N=E.a;for(let re=0;re<E.kinks.length;re++){N+=E.kinks[re];let Q=E.len*1.08*(re+1)/E.kinks.length;V.push([Y+Math.cos(N)*Q,R+Math.sin(N)*Q*.42])}let ae=v%3===0?P?"#58ecff":"#18a8e8":P?"#ffcb38":"#ff7a18";if(K(V,E.w*1.06,ae),E.fork&&V[E.fork.at]){let re=V[E.fork.at],Q=E.a+E.fork.da,fe=[re[0]+Math.cos(Q)*E.fork.len*.56,re[1]+Math.sin(Q)*E.fork.len*.26],de=[fe[0]+Math.cos(Q+.14)*E.fork.len*.56,fe[1]+Math.sin(Q+.14)*E.fork.len*.24];K([re,fe,de],E.w*.66,ae)}}let W=(v,E,Y=0)=>{t.beginPath();for(let R=0;R<Ze.length;R++){let V=Ze[R],N=d+Math.cos(V.a)*F*v*V.jag,ae=G+Y+Math.sin(V.a)*oe*E*V.jag;R===0?t.moveTo(N,ae):t.lineTo(N,ae)}t.closePath()};W(1.07,1.09,2),t.fillStyle=P?"#242b48":"#4a4052",t.strokeStyle=P?"#080a14":"#17121f",t.lineWidth=2.8,t.fill(),t.stroke(),W(.91,.89,1);let q=t.createRadialGradient(d,G-4,8,d,G+4,F*.96);q.addColorStop(0,P?"#1f1d48":"#2f2034"),q.addColorStop(.54,P?"#0d1024":"#1a1220"),q.addColorStop(1,P?"#05060e":"#0c0912"),t.fillStyle=q,t.fill(),t.strokeStyle=P?"rgba(92, 234, 255, 0.72)":"#17121f",t.lineWidth=2.5,t.stroke(),t.save(),W(.91,.89,1),t.clip(),W(.91,.89,7),t.strokeStyle=P?"rgba(120, 232, 255, 0.30)":"rgba(255, 224, 168, 0.28)",t.lineWidth=5,t.stroke(),t.save(),P&&(t.globalCompositeOperation="lighter");for(let v=0;v<8;v++){let E=v/8*Math.PI*2+.25,Y=d+Math.cos(E)*F*.26,R=G+Math.sin(E)*oe*.26,V=d+Math.cos(E+.1)*F*.58,N=G+Math.sin(E+.1)*oe*.58,ae=d+Math.cos(E-.08)*F*.9,re=G+Math.sin(E-.08)*oe*.9;t.globalAlpha=I*(.34+.28*U),t.strokeStyle=v%2===0?P?"#48e6ff":"#ff9f2e":P?"#b86cff":"#e83858",t.lineWidth=1.9,t.beginPath(),t.moveTo(Y,R),t.lineTo(V,N),t.lineTo(ae,re),t.stroke()}t.restore(),t.save(),t.translate(d,G+2),t.scale(1,oe/F),t.globalAlpha=I*(.38+.26*U),t.strokeStyle=P?"#48e6ff":"#ff9f2e",t.lineWidth=2.4,t.setLineDash([28,10,16,8]),t.beginPath(),t.arc(0,0,F*.78,0,Math.PI*2),t.stroke(),t.setLineDash([18,12]),t.strokeStyle=P?"#b86cff":"#e83858",t.lineWidth=1.8,t.beginPath(),t.arc(0,0,F*.58,0,Math.PI*2),t.stroke(),t.setLineDash([]),t.globalAlpha=I*(.28+.18*U),t.strokeStyle=P?"#ffd86b":"#ffbe2e",t.lineWidth=1.8;for(let v of[0,Math.PI/3]){t.beginPath();for(let E=0;E<3;E++){let Y=v+E/3*Math.PI*2,R=Math.cos(Y)*F*.72,V=Math.sin(Y)*F*.72;E===0?t.moveTo(R,V):t.lineTo(R,V)}t.closePath(),t.stroke()}t.restore(),t.restore();for(let v of Ct){let E=d+Math.cos(v.a)*F*v.dist,Y=G+Math.sin(v.a)*oe*v.dist,R=Math.sin(v.a)<0,V=v.w*1.08,N=v.h*1.12;t.save(),t.translate(E,Y),t.rotate(v.tilt),t.fillStyle=P?"#06070f":"#16111c",t.beginPath(),t.moveTo(-V*.52,4),t.lineTo(-V*.34,-N*.72),t.lineTo(V*.22,-N*.92),t.lineTo(V*.54,3),t.closePath(),t.fill(),t.fillStyle=P?R?"#2c365c":"#3d4a7a":R?"#574c62":"#70637d",t.strokeStyle=P?"#0b0e1c":"#17121f",t.lineWidth=2.1,t.beginPath(),t.moveTo(-V*.48,1),t.lineTo(-V*.3,-N*.85),t.lineTo(V*.24,-N*.98),t.lineTo(V*.48,0),t.lineTo(V*.1,3),t.closePath(),t.fill(),t.stroke(),t.strokeStyle=P?"rgba(120, 232, 255, 0.72)":"rgba(255, 240, 200, 0.60)",t.lineWidth=1.4,t.beginPath(),t.moveTo(-V*.28,-N*.78),t.lineTo(V*.22,-N*.9),t.stroke(),t.restore()}for(let v of Pt){let E=d+Math.cos(v.a)*F*v.d,Y=G+Math.sin(v.a)*oe*v.d,R=v.sz;t.save(),t.translate(E,Y),t.rotate(v.rot),t.fillStyle=P?"#343f6b":"#5e526b",t.strokeStyle=P?"#080a14":"#17121f",t.lineWidth=1.6,t.beginPath(),t.moveTo(-R,R*.28),t.lineTo(-R*.2,-R*.72),t.lineTo(R*.88,-R*.18),t.lineTo(R*.42,R*.56),t.closePath(),t.fill(),t.stroke(),t.restore()}t.save(),t.translate(d,G+2),t.font='italic 900 21px "Noto Sans CJK JP Black", ui-sans-serif, system-ui, sans-serif',t.textAlign="center",t.textBaseline="middle",t.shadowColor=P?"rgba(56, 228, 255, 0.95)":"rgba(255, 168, 36, 0.88)",t.shadowBlur=P?18:11,t.lineWidth=4.8,t.strokeStyle="#0d0914",t.strokeText("\u064A\u0644\u0627 \u0628\u064A\u0646\u0627",0,0);let ee=t.createLinearGradient(0,-10,0,10);ee.addColorStop(0,"#ffffff"),ee.addColorStop(.55,P?"#b8f6ff":"#fff3b8"),ee.addColorStop(1,P?"#48d4ff":"#ffb838"),t.fillStyle=ee,t.fillText("\u064A\u0644\u0627 \u0628\u064A\u0646\u0627",0,0),t.shadowBlur=9,t.strokeStyle=P?"#58ecff":"#ffbe2e",t.lineWidth=2.1,t.beginPath(),t.moveTo(-50,14),t.lineTo(50,14),t.stroke(),t.fillStyle="#ffffff";for(let v of[-54,54])t.beginPath(),t.moveTo(v,11),t.lineTo(v+3,14),t.lineTo(v,17),t.lineTo(v-3,14),t.closePath(),t.fill();t.restore();let ne=.016,$=j*.001;for(let v of Dt){let E=($*v.spd+v.phase)%1,Y=Math.sin(E*Math.PI)*.56*I;if(Y<.03)continue;let R=d+v.ox,V=G+v.oy-E*v.h,N=10,ae=[],re=[];for(let Q=0;Q<=N;Q++){let fe=Q/N,de=R+Math.sin(fe*4.4+E*5.2+v.phase)*v.amp*(.45+fe*.65),he=V+18-fe*38,ue=v.w*Math.sin(fe*Math.PI)*(1-E*.45)*.5;ae.push([de-ue,he]),re.push([de+ue,he])}t.save(),t.globalAlpha=Y,t.fillStyle=P?"rgba(136, 218, 255, 0.55)":"rgba(54, 44, 68, 0.46)",t.beginPath(),t.moveTo(ae[0][0],ae[0][1]);for(let Q=1;Q<ae.length;Q++)t.lineTo(ae[Q][0],ae[Q][1]);for(let Q=re.length-1;Q>=0;Q--)t.lineTo(re[Q][0],re[Q][1]);t.closePath(),t.fill(),t.restore()}for(let v of Bt){v.y=(v.y+v.vy*ne)%1;let E=Math.sin(v.y*Math.PI)*I;if(E<.03)continue;let Y=d+v.x*(1-v.y*.25)+Math.sin($*4+v.phase)*v.sway,R=G+8-v.y*102,V=v.sz*(1-v.y*.42);t.save(),P&&(t.globalCompositeOperation="lighter"),t.globalAlpha=E*.94,t.fillStyle=v.cyan?"#58ecff":"#ffcf38",t.beginPath(),v.diamond?(t.moveTo(Y,R-V*1.4),t.lineTo(Y+V,R),t.lineTo(Y,R+V*1.4),t.lineTo(Y-V,R),t.closePath()):t.arc(Y,R,V,0,Math.PI*2),t.fill(),t.restore()}t.restore()}function Le(t,d,D,I,j,P,G,F=!0){if(d.length<3)return;let oe=U=>{let L=[],K=[];for(let W=0;W<d.length;W++){let q=W/(d.length-1),ee=Math.pow(Math.sin(q*Math.PI),.72)*(.55+.55*Math.sin(q*Math.PI*.75)),ne=D*U*ee*.5,$=d[Math.max(0,W-1)],v=d[Math.min(d.length-1,W+1)],E=v[0]-$[0],Y=v[1]-$[1],R=Math.hypot(E,Y)||1,V=-Y/R,N=E/R;L.push([d[W][0]+V*ne,d[W][1]+N*ne]),K.push([d[W][0]-V*ne,d[W][1]-N*ne])}t.beginPath(),t.moveTo(L[0][0],L[0][1]);for(let W=1;W<L.length;W++)t.lineTo(L[W][0],L[W][1]);for(let W=K.length-1;W>=0;W--)t.lineTo(K[W][0],K[W][1]);t.closePath()};G?(oe(2.15),t.globalAlpha=P*.24,t.fillStyle=I,t.fill()):F&&(oe(1.24),t.globalAlpha=P*.84,t.fillStyle="#181124",t.fill()),oe(1),t.globalAlpha=P*.94,t.fillStyle=I,t.fill(),j&&(oe(.36),t.globalAlpha=P*.98,t.fillStyle=j,t.fill())}function Qe(t,d,D,I,j,P,G,F){if(I<=.02)return;let oe=P*.001,U=1-j*.34,L=(172-I*16)*U,K=(84-I*8)*U,W=[{off:0,col:"#18d4ff",core:"#f0ffff",w:12.8,dir:1,tilt:-.07,span:4,r0:1.24,r1:.74,ink:!0},{off:Math.PI,col:"#e8194a",core:"#ffefa8",w:11.6,dir:1,tilt:.08,span:3.8,r0:1.2,r1:.76,ink:!0},{off:1.45,col:"#8b4dff",core:"#e6d8ff",w:9.4,dir:1,tilt:-.15,span:3.4,r0:1.16,r1:.78,ink:!0},{off:2.3,col:"#48ecff",core:"#ffffff",w:5.8,dir:-1,tilt:.12,span:3,r0:1.12,r1:.76,ink:!1},{off:4.9,col:"#ffcf38",core:"#ffffff",w:4.8,dir:1,tilt:-.1,span:2.7,r0:1.06,r1:.74,ink:!1}];t.save(),G&&(t.globalCompositeOperation="lighter");for(let q of W){let ne=Math.cos(q.tilt),$=Math.sin(q.tilt),v=[],E=()=>{v.length>=3&&Le(t,v,q.w,q.col,q.core,I,G,q.ink),v=[]};for(let Y=0;Y<=42;Y++){let R=Y/42,V=q.r0+(q.r1-q.r0)*Math.pow(R,.88),N=q.off+(R*q.span+oe*(2.6+I*2.1))*q.dir,ae=Math.sin(N);if(F==="front"?ae>=-.04:ae<=.04){let Q=Math.cos(N)*L*V,fe=Math.sin(N)*K*V,de=d+Q*ne-fe*$,he=D+Q*$+fe*ne;v.push([de,he])}else E()}E()}t.restore()}function zt(t,d,D,I,j,P){if(I<=.01)return;t.save(),t.translate(d,D),P&&(t.globalCompositeOperation="lighter"),t.globalAlpha=I;let G=(oe,U,L,K,W)=>{t.save(),t.rotate(oe),t.globalAlpha=I*W,t.fillStyle=K,t.beginPath(),t.moveTo(0,-U),t.lineTo(L,0),t.lineTo(0,U),t.lineTo(-L,0),t.closePath(),t.fill(),t.restore()},F=1+.06*Math.sin(j*.025);G(0,102*F,22,"#ffcf38",.86),G(Math.PI/2,118*F,18,"#ffcf38",.8),G(.72,78*F,13,"#ffe478",.72),G(-.72,78*F,13,"#ffe478",.72),G(0,84*F,10,"#ffffff",.96),G(Math.PI/2,96*F,8,"#ffffff",.94),t.restore()}function et(t,d,D,I,j,P,G,F){if(I<=.04)return;let oe=P*.001,U=1-j*.3,L=D+78;t.save(),G&&(t.globalCompositeOperation="lighter");for(let K=0;K<3;K++){let W=oe*2.7+K*(Math.PI*2/3),q=K===0?"#a855f7":K===1?"#18d4ff":"#ff3868",ee=K===2?"#ffeaa8":"#f2ffff",ne=20,$=[],v=()=>{$.length>=3&&Le(t,$,6.6,q,ee,I*.88,G,!1),$=[]};for(let E=0;E<=ne;E++){let Y=E/ne,R=W+Y*2.15,V=(86+Y*78)*U,N=(24+Y*18)*U,ae=L*(1-Y)+(D+26)*Y+Math.sin(R)*N*(1-Y*.35),re=d+Math.cos(R)*V,Q=Math.sin(R)>=0&&ae>D+20;(F==="front"?Q:!Q)?$.push([re,ae]):v()}v()}t.restore()}function tt(t,d,D,I,j,P,G,F){if(I<=.04)return;let oe=P*.001,U=1-j*.3;t.save(),G&&(t.globalCompositeOperation="lighter");for(let L of Lt){let K=(L.phase+oe*L.spd*(.9+I*.65))%1,W=Math.sin(K*Math.PI)*I;if(W<.05)continue;let q=1.28-K*.4,ee=158*L.rxMul*q*U,ne=76*L.ryMul*q*U,$=L.a0+(oe*2.9+K*2)*L.dir,v=Math.cos(L.tilt),E=Math.sin(L.tilt),Y=$+L.span*.5*L.dir,R=Math.sin(Y)>=.08;if(F==="front"!==R)continue;let V=[],N=14;for(let Q=0;Q<=N;Q++){let fe=Q/N,de=$+fe*L.span*L.dir,he=1-fe*.14,ue=Math.cos(de)*ee*he,ve=Math.sin(de)*ne*he;V.push([d+ue*v-ve*E,D+ue*E+ve*v])}let ae="#18d4ff",re="#efffff";L.kind===1?(ae=G?"#d8f8ff":"#181124",re=G?"#ffffff":null):L.kind===2?(ae=G?"#ff3a6e":"#e8194a",re="#ffefa8"):L.kind===3&&(ae=G?"#ffcf38":"#7b3fe4",re="#ffffff"),Le(t,V,L.w,ae,re,W*.92,G,!1)}t.restore()}M.addPersistent((t,d,D)=>{let[I,j]=ge(),P=H==="charge"?Math.min(1,z/.14)*Math.max(0,1-Math.max(0,z-.34)/.2):0,G=H==="charge"?Math.min(1,Math.max(0,(z-.32)/.2)):H==="blast"?Math.max(0,1-J*3.5):0,F=H==="charge"?Math.min(1,Math.max(0,(z-.88)/.12)):0;Mt(t,I,j,P,d,D),Et(t,I,j,G,d,D),It(t,I,j,se,d,D),et(t,I,j,G,F,d,D,"back"),tt(t,I,j,G,F,d,D,"back"),Qe(t,I,j,G,F,d,D,"back"),zt(t,I,j,ie,d,D)}),X.addPersistent((t,d,D)=>{let[I,j]=ge(),P=H==="charge"?Math.min(1,Math.max(0,(z-.32)/.2)):H==="blast"?Math.max(0,1-J*3.5):0,G=H==="charge"?Math.min(1,Math.max(0,(z-.88)/.12)):0;if(et(t,I,j,P,G,d,D,"front"),tt(t,I,j,P,G,d,D,"front"),P>.04){let U=d*.001,L=1-G*.3;t.save(),D&&(t.globalCompositeOperation="lighter");let K=6;for(let W=0;W<K;W++){let q=(U*3.8+W*.61)%1,ee=Math.sin(q*Math.PI)*P;if(ee<.08)continue;let ne=W%2===0?-1:1,$=W%3-1,v=I+ne*($===0?$e*.51:$e*.34+W%3*14)*L,E=j+$*(kt*.56)*L,Y=Math.atan2(E-j,v-I)+Math.sin(U*14+W)*.24,R=(24+26*(1-q))*(.75+.5*P),V=v+Math.cos(Y)*R,N=E+Math.sin(Y)*R*.72,ae=(v+V)*.5+Math.cos(Y+1.57)*7*ne,re=(E+N)*.5+Math.sin(Y+1.57)*7*ne;Le(t,[[V,N],[ae,re],[v,E]],4.4,W%2===0?"#38ecff":"#ffcf38","#ffffff",ee*.95,D,!1)}t.restore()}Qe(t,I,j,P,G,d,D,"front");let F=.016,oe=H==="charge"?P:0;for(let U of St){if(U.alpha+=(oe-U.alpha)*.14,U.alpha<.02)continue;U.ang+=U.vAng*(1+P*1.4)*F,U.rad-=U.vIn*(.65+P*.85)*F,U.rad<.06&&(U.rad=.82+Math.random()*.24,U.ang=Math.random()*Math.PI*2),U.rot+=U.rv*F;let L=1-G*.34,K=I+Math.cos(U.ang)*(58+U.rad*102)*L,W=j+Math.sin(U.ang)*(32+U.rad*56)*L+6,q=Math.sin(Math.min(1,U.rad)*Math.PI)*U.alpha,ee=U.sz*(.7+.4*U.rad);t.save(),t.translate(K,W),t.rotate(U.rot),t.globalAlpha=q*.94,t.fillStyle=D?"#3e385c":"#2a2438",t.strokeStyle=D?"#66e4ff":"#17121f",t.lineWidth=1.4,t.beginPath(),t.moveTo(-ee,ee*.32),t.lineTo(-ee*.25,-ee*.85),t.lineTo(ee*.9,-ee*.2),t.lineTo(ee*.45,ee*.78),t.closePath(),t.fill(),t.stroke(),t.restore()}for(let U=Pe.length-1;U>=0;U--){let L=Pe[U],K=(d-L.t0)/L.dur;if(K>=1){Pe.splice(U,1);continue}let W=1-Math.pow(1-K,2.6),q=(1-Math.pow(K,1.5))*.95,ee=L.rx*(.52+W*.95),ne=L.ry*(.52+W*.95);t.save(),t.translate(L.cx,L.cy),t.rotate(L.tilt),D&&(t.globalCompositeOperation="lighter"),t.globalAlpha=q,t.strokeStyle="#38e4ff",t.lineWidth=9*(1-K*.55),t.beginPath(),t.ellipse(0,0,ee,ne,0,0,Math.PI*2),t.stroke(),t.strokeStyle="#ffcf38",t.lineWidth=4.6*(1-K*.5),t.beginPath(),t.ellipse(0,0,ee,ne,0,0,Math.PI*2),t.stroke(),t.strokeStyle="#ffffff",t.lineWidth=1.8,t.beginPath(),t.ellipse(0,0,ee,ne,0,0,Math.PI*2),t.stroke(),t.restore()}for(let U=Ee.length-1;U>=0;U--){let L=Ee[U],K=(d-L.t0)/L.dur;if(K>=1){Ee.splice(U,1);continue}let W=1-Math.pow(1-K,3),q=L.cx+Math.cos(L.a)*L.dist*W,ee=L.cy+Math.sin(L.a)*L.dist*.72*W-Math.sin(K*Math.PI)*16,ne=1-Math.pow(K,2.2),$=L.sz*(1-K*.25);t.save(),t.translate(q,ee),t.rotate(L.rot0+L.rv*K),t.globalAlpha=ne,t.fillStyle=L.isBlue?"#6ab8ff":"#322b48",t.strokeStyle=D?"#d8fbff":"#17121f",t.lineWidth=1.6,t.fillRect(-$/2,-$/2,$,$),t.strokeRect(-$/2,-$/2,$,$),t.fillStyle=L.isBlue?"#d4f3ff":"#ffcf38",t.fillRect(-$/2+1,-$/2+1,$*.45,$*.35),t.restore()}});function Ue(){e.emit("aura-confirm"),H="blast",pe=!1,le=!1,J=0,ie=1,h.classList.remove("charging","imploding"),h.style.transform="",_&&(_.style.width="100%"),S(C,1400),Te(null),ye(3);let[t,d]=ge(),D=r();l.sealDetonate(),c(u,13,380),w(h),X.impactFrame(t,d,{rMax:162,spikes:32,dur:520,colors:[D.hex.pri,D.hex.sec,D.hex.light,"#ffffff"]}),At(t,d),Rt(t,d),X.sparks(t,d,{n:38,speed:300,dur:640,colors:D.hex.sparks,debris:!0,size:4.8});for(let I=0;I<6;I++){let j=I/6*Math.PI*2+.35,P=105+Math.random()*35,G=I%2===0;X.bolt(t,d,t+Math.cos(j)*P,d+Math.sin(j)*P*.72,{dur:300,width:2.5,midColor:G?"#ffe878":"#78f2ff",outerColor:G?"#e8194a":"#1854ff",outerColorDark:G?"#ff9824":"#38c0ff"})}X.smoke(t,d+72,{n:10,dur:980,r:20,spread:64,rise:44,tint:"cool",delay:110}),p(u,"\u0646\u0632\u0644\u0646\u0627!!",{x:t,y:d-98,palette:"impact",size:35,tilt:-9,dur:1100}),h.classList.add("done"),B.textContent=e.host.getAttribute("label")||"",A.textContent="DOMAIN DETONATED! Scorched crater stamped CONFIRMED. Click to re-arm.",m("Singularity seal confirmed and detonated")}function ke(){H="rest",z=0,J=0,se=0,ie=0,pe=!1,le=!1,we=0,xe=!1,Te(null),ye(0),h.classList.remove("charging","imploding","done"),h.style.transform="",_&&(_.style.width="0%"),B.textContent=e.host.getAttribute("label")||"",g.p1=0,g.level=0,g.snap(0),A.textContent="Press and hold to awaken the seal, implode gravity, and detonate."}function Be(t=!1){if(H==="done"){ke();return}if(H==="blast")return;pe=!0,H="charge",xe=!1,h.classList.add("charging"),g.on=!0,ye(1),S(C,2800);let[d,D]=ge();t||(l.sealAwake(),p(u,"\u064A\u0644\u0627!",{x:d+98,y:D-66,palette:"solar",size:25,tilt:-10,dur:1050})),A.textContent="01 AWAKENING \u2014 Golden arcane seal & flames ignited\u2026 keep holding!"}function ot(){ke(),le=!0,we=.25}function De(){if(pe&&(pe=!1,le=!1,h.classList.remove("charging","imploding"),h.style.transform="",Te(null),H==="charge"&&z<1)){let[t,d]=ge();X.sparks(t,d,{n:10,speed:120,dur:380,colors:["#a855f7","#38e4ff"],gravity:70,size:2.8}),A.textContent="Released early \u2014 singularity seal draining back to standby."}}h.addEventListener("pointerdown",t=>{t.button===0&&(le=!1,h.setPointerCapture?.(t.pointerId),Be())}),h.addEventListener("pointerup",De),h.addEventListener("pointercancel",De),h.addEventListener("keydown",t=>{(t.key===" "||t.key==="Enter")&&!t.repeat&&(t.preventDefault(),le=!1,Be())}),h.addEventListener("keyup",t=>{(t.key===" "||t.key==="Enter")&&De()}),x.querySelectorAll(".seal-chips .chip[data-sl]").forEach(t=>{t.addEventListener("click",()=>{let d=t.dataset.sl;d==="demo"?ot():d==="reset"?ke():d==="awake"?(ke(),s.seal.setProgress(.24)):d==="implode"?(ke(),s.seal.setProgress(.76)):d==="detonate"&&(ke(),s.seal.setProgress(.98),Ue())})});let at=performance.now();(function t(d){requestAnimationFrame(t);let D=Math.min(.05,(d-at)/1e3);if(at=d,le&&H==="rest"&&(we-=D,we<=0&&Be(!1)),H==="charge")if(pe){z=Math.min(1,ext>=0?Math.min(ext,z+D/.9):z+D/3.15),g.level=z,g.p1=0,g.on=!0,_&&(_.style.width=(z*100).toFixed(1)+"%");let[I,j]=ge();z>=.38&&Re<2&&(ye(2),h.classList.add("imploding"),l.sealImplode(),c(u,6,220),Te("\u0628\u064A\u062D\u0645\u0651\u0644!!",{x:I,y:j-96,palette:"arcane",size:28,tilt:-8,tremble:2.3}),A.textContent="02 GRAVITY IMPLOSION \u2014 Local floor fracturing, debris pulling inward!"),z>=.68&&!xe&&(xe=!0,p(u,"\u0642\u0631\u0651\u0628\u0646\u0627!",{x:I-126,y:j+44,palette:"solar",size:22,tilt:9,dur:720}));let P=z<.38?z*2.2:(z-.3)*5.2;if(h.style.transform=`translate(${(Math.random()-.5)*P}px, ${(Math.random()-.5)*P}px) scale(${1-z*.035})`,d-Ae>Math.max(130,320-z*180)&&(Ae=d,z<.38&&l.sealPulse(z)),z>.42&&d-Me>Math.max(125,310-z*170)){Me=d;let G=Math.random()*Math.PI*2,F=108+Math.random()*26;X.bolt(I+Math.cos(G)*F,j+Math.sin(G)*F*.58,I+(Math.random()-.5)*90,j+(Math.random()-.5)*18,{dur:175,width:1.7+z*.9,jag:.27,midColor:"#78f2ff",outerColor:"#5b2ae6",outerColorDark:"#38c0ff"})}z>=1&&Ue()}else z=Math.max(0,z-D*1.45),g.level=z,_&&(_.style.width=(z*100).toFixed(1)+"%"),z<=.005&&(H="rest",z=0,g.on=!1,ye(0));else H==="blast"?(J+=D/.72,se=Math.min(1,J*2),ie=Math.max(0,1-Math.pow(J,1.35)),g.p1=Math.min(1,J),g.snap(1),J>=1&&(H="done",z=0,ie=0,g.p1=0,g.snap(0))):H==="done"&&(se=1)})(performance.now()),s.seal={get state(){return H},get progress(){return z},demo:ot,hold:Be,release:De,setProgress(t){le=!1,H="charge",pe=!0,z=t,g.level=t,g.snap(1),_&&(_.style.width=(t*100).toFixed(1)+"%"),h.classList.add("charging");let[d,D]=ge();t>=.38?(ye(2),h.classList.add("imploding"),Te("\u0628\u064A\u062D\u0645\u0651\u0644!!",{x:d,y:D-96,palette:"arcane",size:28,tilt:-8,tremble:2.3})):(ye(1),Te(null))},detonate:Ue,reset(){ke();ext=-1},drive(t){if(H==="rest"||H==="done"){ke();Be(!1)}ext=Math.max(0,Math.min(1,+t||0))}}})()}bridge({root:e}){let a=this.getAttribute("label");a&&(e.querySelector(".seal-btn .en").textContent=a,e.querySelector(".seal-btn").setAttribute("aria-label",a))}};yt("aura-hold",Ke);export{Ke as AuraHold};
