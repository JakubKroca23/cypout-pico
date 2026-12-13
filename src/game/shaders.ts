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
    uNearRadius: { value: 6.8 },
    uDarknessStrength: { value: 0.0 },
    uUavActive: { value: 0.0 },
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
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float rainRippleLayer(vec2 uv, float t) {
          vec2 cell = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float h = hash21(cell);
          float phase = fract(t * 0.68 + h);
          vec2 offset = vec2(hash21(cell + 17.3) - 0.5, hash21(cell + 91.7) - 0.5) * 0.45;
          float d = length(f - offset);
          float radius = phase * 0.36;
          float ring = smoothstep(0.018, 0.0, abs(d - radius)) * pow(1.0 - phase, 1.5);
          return ring;
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Compute player close awareness radius + directional flashlight cone mask
        vec2 toFrag = vWorldPos.xz - uPlayerPos;
        float fragDist = length(toFrag);
        vec2 fragDir = fragDist > 0.001 ? toFrag / fragDist : uAimDir;
        float aimDot = dot(fragDir, normalize(uAimDir));

        float nearVis = 1.0 - smoothstep(uNearRadius * 0.55, uNearRadius * 1.15, fragDist);
        float coneAngMask = smoothstep(uConeCos - 0.085, uConeCos + 0.045, aimDot);
        float coneRangeMask = 1.0 - smoothstep(uConeRange * 0.62, uConeRange * 1.04, fragDist);
        float coneVis = coneAngMask * coneRangeMask;
        float visFactor = clamp(max(max(nearVis, coneVis), uUavActive * 0.62), 0.0, 1.0);
        float lightMask = mix(1.0, mix(0.11, 1.0, visFactor), uDarknessStrength);

        // Darken unlit asphalt outside flashlight & personal radius
        diffuseColor.rgb *= lightMask;

        // Puddle wet factor derived from low roughnessFactor
        float wetness = smoothstep(0.48, 0.14, roughnessFactor);
        float r1 = rainRippleLayer(vWorldPos.xz * 0.58, uTime);
        float r2 = rainRippleLayer(vWorldPos.xz * 0.92 + vec2(4.7, 9.2), uTime * 1.15 + 0.35);
        float ripple = (r1 + r2) * wetness;
        totalEmissiveRadiance += vec3(0.45, 0.68, 0.88) * ripple * (0.08 + 0.24 * lightMask);

        // Warm flashlight sheen & cool personal radius reflection on wet puddles
        totalEmissiveRadiance += vec3(0.04, 0.07, 0.11) * wetness * 0.55 * lightMask;
        totalEmissiveRadiance += vec3(0.24, 0.22, 0.16) * coneVis * (0.14 + wetness * 0.45) * uDarknessStrength;
        totalEmissiveRadiance += vec3(0.06, 0.11, 0.16) * nearVis * (0.18 + wetness * 0.35) * uDarknessStrength;

        // Fiery red-orange electrical storm reflection on wet asphalt (visible even through darkness!)
        float stormDist = length(vWorldPos.xz - uStormCenter);
        float edgeDelta = stormDist - uStormRadius;
        float stormEdgeGlow = exp(-abs(edgeDelta) * 0.34);
        float outsideGlow = smoothstep(-0.3, 2.2, edgeDelta) * 0.38;
        float pulse = 0.85 + 0.15 * sin(uTime * 5.0 + vWorldPos.x * 0.4);
        vec3 stormCol = mix(vec3(1.0, 0.2, 0.1), vec3(1.0, 0.62, 0.3), stormEdgeGlow);
        totalEmissiveRadiance += stormCol * (stormEdgeGlow * (0.52 + wetness * 0.85) + outsideGlow) * pulse;`,
      );
  };
  material.customProgramCacheKey = () => 'wet_asphalt_pbr_fow_v2';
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
        for (int i = 0; i < 4; i++) {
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
 * Volumetric raycast-clipped flashlight cone shader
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
      uColorNear: { value: new THREE.Color('#fff4d4') },
      uColorFar: { value: new THREE.Color('#67e8f9') },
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
      uniform vec3 uColorNear;
      uniform vec3 uColorFar;
      varying vec2 vLocalPos;

      void main() {
        float d = length(vLocalPos);
        float t = clamp(d / max(1.0, uRange), 0.0, 1.0);
        float radial = pow(1.0 - t, 1.35);
        float dust = 0.92 + 0.08 * sin(vLocalPos.x * 1.7 + uTime * 2.2) * cos(vLocalPos.y * 1.7 - uTime * 1.6);
        vec3 col = mix(uColorNear, uColorFar, smoothstep(0.08, 0.78, t));
        float alpha = radial * 0.46 * dust;
        gl_FragColor = vec4(col, alpha);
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
