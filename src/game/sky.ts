import * as THREE from 'three';

/** Camera-locked gradient sky used in day matches and the lobby flyover. */
export class SkyDome {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x6f8fa8) },
        uHorizon: { value: new THREE.Color(0xc5d4e0) },
        uBottom: { value: new THREE.Color(0x8ea0ae) },
        uSunDir: { value: new THREE.Vector3(0.35, 0.72, 0.28).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1d2) },
        uNight: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNight;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uBottom, uHorizon, smoothstep(0.28, 0.52, h));
          col = mix(col, uTop, smoothstep(0.52, 0.92, h));
          float sun = pow(max(dot(normalize(vDir), normalize(uSunDir)), 0.0), 180.0);
          float glow = pow(max(dot(normalize(vDir), normalize(uSunDir)), 0.0), 8.0);
          col += uSunColor * (sun * 0.35 + glow * 0.04) * (1.0 - uNight);
          float stars = step(0.992, fract(sin(dot(floor(vDir.xz * 80.0 + vDir.y * 40.0), vec2(12.9898, 78.233))) * 43758.5453));
          col += vec3(stars) * uNight * smoothstep(0.05, 0.35, vDir.y);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.mesh.name = 'skyDome';
  }

  follow(camera: THREE.Camera): void {
    this.mesh.position.copy(camera.position);
  }

  setMood(day: boolean, lobby: boolean): void {
    if (day) {
      this.mat.uniforms.uTop.value.setHex(lobby ? 0x66737c : 0x748088);
      this.mat.uniforms.uHorizon.value.setHex(0xb7c0c6);
      this.mat.uniforms.uBottom.value.setHex(0x7d878e);
      this.mat.uniforms.uNight.value = 0;
      this.mesh.visible = true;
    } else if (lobby) {
      this.mat.uniforms.uTop.value.setHex(0x142030);
      this.mat.uniforms.uHorizon.value.setHex(0x24384c);
      this.mat.uniforms.uBottom.value.setHex(0x0b121a);
      this.mat.uniforms.uNight.value = 0.55;
      this.mesh.visible = true;
    } else {
      this.mat.uniforms.uTop.value.setHex(0x020509);
      this.mat.uniforms.uHorizon.value.setHex(0x071018);
      this.mat.uniforms.uBottom.value.setHex(0x020509);
      this.mat.uniforms.uNight.value = 1;
      this.mesh.visible = true;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
