import * as THREE from 'three';

export interface WetGroundUniforms {
  uTime: { value: number };
  uStormCenter: { value: THREE.Vector2 };
  uStormRadius: { value: number };
  uPlayerPos: { value: THREE.Vector2 };
  uAimDir: { value: THREE.Vector2 };
  uConeCos: { value: number };
  uConeRange: { value: number };
  uNearRadius: { value: number };
  uDarknessStrength: { value: number };
  uUavActive: { value: number };
  /** World-space camera position for wet-asphalt Fresnel reflections. */
  uCameraPos: { value: THREE.Vector3 };
  /** 1 = default wet look; >1 boosts puddle shimmer (Svinov station). */
  uWetBoost: { value: number };
}

/**
 * Extends a PBR MeshStandardMaterial via onBeforeCompile to render:
 * 1) Tactical night fog-of-war darkness (only lit within close awareness radius & flashlight beam)
 * 2) Animated concentric raindrop ripples shimmering inside glossy wet puddles
 * 3) Fiery glowing crimson storm ground reflection near & outside the storm perimeter
 */
export function applyWetAsphaltShader(material: THREE.MeshStandardMaterial): WetGroundUniforms {
  const uniforms: WetGroundUniforms = {
    uTime: { value: 0 },
    uStormCenter: { value: new THREE.Vector2(0, 0) },
    uStormRadius: { value: 55 },
    uPlayerPos: { value: new THREE.Vector2(0, 0) },
    uAimDir: { value: new THREE.Vector2(1, 0) },
    uConeCos: { value: 0.85 },
    uConeRange: { value: 26 },
    uNearRadius: { value: 6.35 },
    uDarknessStrength: { value: 0.0 },
    uUavActive: { value: 0.0 },
    uCameraPos: { value: new THREE.Vector3(0, 20, 20) },
    uWetBoost: { value: 1.0 },
  };

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uStormCenter = uniforms.uStormCenter;
    shader.uniforms.uStormRadius = uniforms.uStormRadius;
    shader.uniforms.uPlayerPos = uniforms.uPlayerPos;
    shader.uniforms.uAimDir = uniforms.uAimDir;
    shader.uniforms.uConeCos = uniforms.uConeCos;
    shader.uniforms.uConeRange = uniforms.uConeRange;
    shader.uniforms.uNearRadius = uniforms.uNearRadius;
    shader.uniforms.uDarknessStrength = uniforms.uDarknessStrength;
    shader.uniforms.uUavActive = uniforms.uUavActive;
    shader.uniforms.uCameraPos = uniforms.uCameraPos;
    shader.uniforms.uWetBoost = uniforms.uWetBoost;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec2 uStormCenter;
        uniform float uStormRadius;
        uniform vec2 uPlayerPos;
        uniform vec2 uAimDir;
        uniform float uConeCos;
        uniform float uConeRange;
        uniform float uNearRadius;
        uniform float uDarknessStrength;
        uniform float uUavActive;
        uniform vec3 uCameraPos;
        uniform float uWetBoost;
        varying vec3 vWorldPos;

        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Compute silky Gaussian personal aura + dazzling multi-zone tactical flashlight beam
        vec2 toFrag = vWorldPos.xz - uPlayerPos;
        float fragDist = length(toFrag);
        vec2 aimNorm = normalize(uAimDir);
        vec2 fragDir = fragDist > 0.001 ? toFrag / fragDist : aimNorm;
        float aimDot = dot(fragDir, aimNorm);

        // Smooth organic personal aura (matches gameplay near-radius; soft edge, no hard ring)
        float nearCore = exp(-pow(fragDist / max(0.5, uNearRadius * 0.58), 1.9));
        float nearHalo = exp(-pow(fragDist / max(0.5, uNearRadius * 1.18), 2.35)) * 0.42;
        float nearVis = clamp(nearCore + nearHalo, 0.0, 1.0);

        // Flashlight: soft peripheral spill + hard main beam + central hotspot
        float distNorm = fragDist / max(1.0, uConeRange);
        float coneDistFade = exp(-pow(distNorm * 1.05, 2.15)) * (1.0 - smoothstep(0.82, 1.12, distNorm));
        // Peripheral spill sits outside the hard cone cos so flanks get a faint read
        float coneSpillAng = smoothstep(uConeCos - 0.20, uConeCos - 0.02, aimDot);
        float coneMainAng = smoothstep(uConeCos - 0.035, uConeCos + 0.09, aimDot);
        float coneHotAng = smoothstep(uConeCos + 0.03, min(0.9985, uConeCos + 0.20), aimDot);

        float periDistCap = 1.0 - smoothstep(0.52, 0.78, distNorm);
        float coneSpill = coneSpillAng * coneDistFade * periDistCap * 0.48;
        float coneMain = coneMainAng * coneDistFade;
        float invSq = 1.0 / (0.22 + distNorm * distNorm * 4.2);
        float coneHotspot = coneHotAng * coneDistFade * clamp(invSq * 0.58, 0.0, 1.7);
        float coneVis = clamp(max(coneSpill, coneMain), 0.0, 1.0);

        // Smooth blend of near aura & flashlight beam into deep tactical night
        float visFactor = clamp(1.0 - (1.0 - nearVis) * (1.0 - coneVis), 0.0, 1.0);
        float lightMask = mix(1.0, mix(0.010, 1.0, smoothstep(0.0, 0.92, visFactor)), uDarknessStrength);

        // True tactical night darkness outside player aura & flashlight beam
        diffuseColor.rgb *= lightMask;

        // Wet puddle specular & asphalt micro-grain glint (uWetBoost for station maps)
        float wetBoost = max(0.5, uWetBoost);
        float wetness = smoothstep(0.54, 0.10, roughnessFactor) * wetBoost;
        float microGrain = fract(sin(dot(floor(vWorldPos.xz * 7.5), vec2(12.9898, 78.233))) * 43758.5453);
        float shimmer = 0.72 + 0.28 * sin(uTime * 3.8 + vWorldPos.x * 2.1 + vWorldPos.z * 1.7);
        float puddleMask = smoothstep(0.55, 0.15, fract(vWorldPos.x * 0.11 + vWorldPos.z * 0.09 + sin(vWorldPos.x * 0.4) * 0.08));
        float glint = smoothstep(0.84, 0.99, microGrain) * (0.35 + wetness * 0.75) * shimmer;
        float mirrorSheen = puddleMask * wetness * (0.08 + 0.14 * shimmer) * visFactor;

        // Realistic wet-asphalt Fresnel sheen + rain-drop ripple reflections.
        vec3 viewDir = normalize(uCameraPos - vWorldPos);
        float grazing = pow(1.0 - clamp(abs(viewDir.y), 0.0, 1.0), 3.0);
        float fresnelSheen = grazing * wetness * (0.22 + 0.78 * puddleMask);
        float beamAng = atan(fragDir.y * aimNorm.x - fragDir.x * aimNorm.y, aimDot);
        vec2 rainCell = floor(vWorldPos.xz * 7.0);
        vec2 rainLocal = fract(vWorldPos.xz * 7.0) - 0.5;
        float cellSeed = fract(sin(dot(rainCell, vec2(12.9898, 78.233))) * 43758.5453);
        float ringWave = sin(length(rainLocal) * 36.0 - uTime * 7.2 + cellSeed * 6.2831) * 0.5 + 0.5;
        float dropGate = smoothstep(0.70, 0.94, cellSeed);
        float rippleRefl =
          ringWave *
          smoothstep(0.34, 0.06, length(rainLocal)) *
          dropGate *
          puddleMask *
          wetness *
          visFactor;
        // Long anisotropic specular streak that follows the flashlight beam on wet ground.
        float streakMask = pow(max(0.0, 1.0 - abs(beamAng) * 2.2), 18.0);
        float beamRefl = streakMask * smoothstep(0.25, 0.9, wetness) * coneMain * (0.45 + grazing * 0.8);

        // Dazzling warm-white incandescent LED hotspot + cool optical spill + soft personal light pool
        vec3 hotCol = vec3(1.0, 0.94, 0.80);
        vec3 beamCol = vec3(0.45, 0.68, 0.92);
        vec3 nearCol = vec3(0.20, 0.30, 0.42);
        float beamRay = 0.78 + 0.22 * sin(beamAng * 34.0 + uTime * 1.5) * cos(beamAng * 13.0 - uTime * 0.9);
        float beamWave = 0.86 + 0.14 * sin(fragDist * 1.9 - uTime * 3.1);
        float hotBoost = 1.0 + 0.06 * sin(uTime * 13.0);
        totalEmissiveRadiance += vec3(0.03, 0.055, 0.09) * wetness * 0.45 * visFactor * uDarknessStrength;
        totalEmissiveRadiance += vec3(0.55, 0.72, 0.85) * mirrorSheen * (0.55 + 0.45 * uDarknessStrength);
        totalEmissiveRadiance += vec3(0.48, 0.66, 0.88) * fresnelSheen * (0.22 + coneVis * 0.55) * uDarknessStrength;
        totalEmissiveRadiance += vec3(0.60, 0.78, 1.0) * rippleRefl * (0.18 + coneVis * 0.55);
        totalEmissiveRadiance += vec3(0.72, 0.86, 1.0) * beamRefl * uDarknessStrength;
        totalEmissiveRadiance += hotCol * coneHotspot * (0.72 + wetness * 1.55 + glint * 0.95) * beamWave * hotBoost * uDarknessStrength;
        totalEmissiveRadiance += beamCol * coneMain * (0.34 + wetness * 0.85 + glint * 0.55) * beamRay * uDarknessStrength;
        totalEmissiveRadiance += vec3(0.55, 0.72, 0.95) * coneSpill * (0.12 + wetness * 0.36) * uDarknessStrength;
        totalEmissiveRadiance += nearCol * nearVis * (0.22 + wetness * 0.40 + glint * 0.16) * uDarknessStrength;

        // Fiery red-orange electrical storm reflection on wet asphalt (visible even through darkness!)
        float stormDist = length(vWorldPos.xz - uStormCenter);
        float edgeDelta = stormDist - uStormRadius;
        float stormEdgeGlow = exp(-abs(edgeDelta) * 0.34);
        float outsideGlow = smoothstep(-0.3, 2.2, edgeDelta) * 0.38;
        float pulse = 0.85 + 0.15 * sin(uTime * 5.0 + vWorldPos.x * 0.4);
        vec3 stormCol = mix(vec3(1.0, 0.18, 0.08), vec3(1.0, 0.62, 0.28), stormEdgeGlow);
        totalEmissiveRadiance += stormCol * (stormEdgeGlow * (0.55 + wetness * 0.95) + outsideGlow) * pulse;`,
      );
  };
  material.customProgramCacheKey = () => 'wet_asphalt_pbr_fow_v8_reflections';
  return uniforms;
}

/**
 * Towering electrical red-orange storm wall shader matching the reference concept
 */
export function createStormWallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float angleCoord = vUv.x * 36.0;
        float n1 = fbm(vec2(angleCoord + uTime * 0.45, vUv.y * 3.8 - uTime * 1.2));
        float n2 = fbm(vec2(angleCoord * 1.9 - uTime * 0.7, vUv.y * 6.0 + uTime * 0.8));
        float arc = pow(1.0 - abs(n1 - n2) * 3.2, 6.0);
        arc = clamp(arc, 0.0, 1.0);

        float baseHot = pow(1.0 - vUv.y, 2.2);
        float topFade = smoothstep(1.0, 0.25, vUv.y);
        float intensity = (baseHot * 0.62 + arc * 1.15) * topFade;

        vec3 col = mix(vec3(0.95, 0.14, 0.08), vec3(1.0, 0.78, 0.42), clamp(arc + baseHot * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 0.92));
      }
    `,
  });
}

/**
 * Subtle firing-direction cone drawn on the ground instead of a crosshair.
 * Soft cyan fan that heats up to orange when a target sits in the firing range.
 */
export function createAimConeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#67e8f9') },
      uHot: { value: 0 },
      uOpacity: { value: 0.17 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uHot;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // vUv.x = radial 0..1, vUv.y = angular 0..1 across the firing cone.
        float radialFade = smoothstep(0.0, 0.10, vUv.x) * pow(1.0 - vUv.x, 1.22);
        float edgeFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float rim = smoothstep(0.38, 0.48, abs(vUv.y - 0.5)) * edgeFade * 0.85;

        float scan = 0.78 + 0.22 * sin(vUv.x * 24.0 - uTime * 5.2 + vUv.y * 4.0);
        float stripe = 0.72 + 0.28 * pow(max(0.0, sin(vUv.y * 78.0 + uTime * 1.8)), 8.0);
        float dust = 0.86 + 0.14 * sin(vUv.x * 9.0 + uTime * 2.4) * cos(vUv.y * 17.0 - uTime * 1.6);

        float base = (radialFade * edgeFade * 0.52 + rim * radialFade * 0.72) * scan * stripe * dust;
        vec3 col = mix(uColor, vec3(1.0, 0.55, 0.18), uHot * 0.9);
        float alpha = base * uOpacity * (0.85 + uHot * 1.0);
        gl_FragColor = vec4(col * (1.0 + uHot * 0.55), alpha);
      }
    `,
  });
}

/**
 * Volumetric raycast-clipped dazzling tactical flashlight cone shader
 * Features incandescent LED hotspot, soft optical spill, chromatic rim & drifting rain/mist shafts
 */
export function createFlashlightConeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uRange: { value: 26 },
      uAimDir: { value: new THREE.Vector2(1, 0) },
      uHalfCone: { value: 0.42 },
      uColorHot: { value: new THREE.Color('#fffdf2') },
      uColorNear: { value: new THREE.Color('#ffefc4') },
      uColorFar: { value: new THREE.Color('#7dd3fc') },
      uIntensity: { value: 1.4 },
    },
    vertexShader: `
      varying vec2 vLocalPos;
      void main() {
        vLocalPos = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRange;
      uniform vec2 uAimDir;
      uniform float uHalfCone;
      uniform vec3 uColorHot;
      uniform vec3 uColorNear;
      uniform vec3 uColorFar;
      uniform float uIntensity;
      varying vec2 vLocalPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float d = length(vLocalPos);
        float t = clamp(d / max(1.0, uRange), 0.0, 1.0);
        vec2 dir = d > 0.001 ? vLocalPos / d : normalize(uAimDir);
        float cosAng = clamp(dot(dir, normalize(uAimDir)), -1.0, 1.0);
        float ang = acos(cosAng);
        float angNorm = clamp(ang / max(0.08, uHalfCone), 0.0, 1.25);

        // Soft feathered beam profile: blinding narrow hotspot + smooth wide spill
        float hotspot = exp(-angNorm * angNorm * 5.2);
        float spill = smoothstep(1.04, 0.16, angNorm);
        float edgeFeather = smoothstep(1.02, 0.72, angNorm);

        // Physically-motivated inverse-square-like falloff + smooth far fade
        float invSq = 1.0 / (0.28 + t * t * 3.6);
        float farFade = pow(1.0 - t, 1.55);
        float radial = clamp(invSq * 0.42, 0.0, 1.35) * farFade;

        // Dazzling bright emitter lens glare right in front of the weapon
        float lensGlare = exp(-d * 1.15) * smoothstep(1.05, 0.0, angNorm) * 0.85;

        // Volumetric drifting mist, twin god-ray shafts and suspended dust motes
        float shaftWave = 0.84 + 0.16 * sin(ang * 26.0 + uTime * 1.4) * cos(ang * 11.0 - uTime * 0.9);
        float fineShaft = 0.80 + 0.20 * sin(ang * 48.0 - uTime * 2.3) * cos(ang * 17.0 + uTime * 1.1);
        float mist = 0.76 + 0.30 * noise(vLocalPos * 0.48 + vec2(uTime * 0.65, -uTime * 0.95));
        float fineMist = 0.82 + 0.24 * noise(vLocalPos * 1.15 + vec2(-uTime * 1.1, uTime * 0.8));
        float swirl = 0.86 + 0.18 * noise(vLocalPos * 0.24 + vec2(uTime * 0.35, -uTime * 0.5));
        float rainSpark = smoothstep(0.76, 0.98, noise(vLocalPos * 2.6 + vec2(uTime * 2.2, uTime * 4.4))) * 0.24 * (1.0 - t);
        float motes = smoothstep(0.86, 0.99, noise(vLocalPos * 3.8 + vec2(uTime * 1.7, -uTime * 2.9))) * 0.38 * (1.0 - t);

        // Optical LED color gradient: blinding white core -> warm beam -> subtle cool cyan edge
        vec3 baseCol = mix(uColorNear, uColorFar, smoothstep(0.18, 0.86, t) * 0.7 + smoothstep(0.45, 0.98, angNorm) * 0.35);
        vec3 col = mix(baseCol, uColorHot, clamp(hotspot * 0.78 + lensGlare * 0.9, 0.0, 1.0));
        // Chromatic fringe leaning violet/cyan on the outer rim (real lens aberration feel).
        vec3 fringeCol = mix(vec3(0.24, 0.66, 1.0), vec3(1.0, 0.36, 0.78), 0.35 + 0.25 * sin(uTime * 1.7));
        col = mix(col, fringeCol, smoothstep(0.74, 1.06, angNorm) * 0.36);

        float bodyAlpha =
          (hotspot * 0.70 + spill * 0.34) *
          radial *
          edgeFeather *
          shaftWave *
          fineShaft *
          mist *
          fineMist *
          swirl;
        float alpha = clamp(
          (bodyAlpha + lensGlare * 0.74 + rainSpark * spill + motes * spill) * uIntensity,
          0.0,
          0.98
        );
        gl_FragColor = vec4(col * (1.15 + hotspot * 0.8 + lensGlare * 0.95), alpha);
      }
    `,
  });
}

/**
 * Concentric glowing sonar ripple shader (squad white/cyan & hostile crimson)
 */
export function createSonarRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#9ce8ff') },
      uProgress: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uProgress;
      varying vec2 vUv;

      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 1.0) discard;
        float outerRing = smoothstep(0.08, 0.0, abs(r - 0.90));
        float innerRing = smoothstep(0.07, 0.0, abs(r - 0.62)) * 0.55;
        float coreRing = smoothstep(0.06, 0.0, abs(r - 0.36)) * 0.28;
        float fade = pow(1.0 - uProgress, 1.15);
        float alpha = (outerRing + innerRing + coreRing) * fade * 0.92;
        gl_FragColor = vec4(uColor * (1.1 + outerRing * 0.4), alpha);
      }
    `,
  });
}

/**
 * Glowing holographic ground beacon under loot items
 */
export function createHoloBeaconMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uHighlight: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uHighlight;
      varying vec2 vUv;

      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 1.0) discard;
        float pulse = 0.78 + 0.22 * sin(uTime * 4.5);
        float ring = smoothstep(0.09, 0.0, abs(r - 0.78));
        float glow = pow(1.0 - r, 2.1) * 0.55;
        float boost = 1.0 + uHighlight * 0.85;
        float alpha = (ring * 0.85 + glow) * pulse * boost;
        vec3 col = mix(uColor, vec3(1.0), uHighlight * 0.35 + ring * 0.25);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}
