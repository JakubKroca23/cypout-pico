import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SSRPass } from 'three/addons/postprocessing/SSRPass.js';
import type { QualityLevel } from './types';

/**
 * Match post stack. WebGL has no hardware ray tracing, so high quality uses
 * screen-space ray-marched reflections plus ground-truth ambient occlusion.
 */
export class MatchPostFx {
  private composer: EffectComposer | null = null;
  private quality: QualityLevel | null = null;
  private width = 1;
  private height = 1;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
  ) {}

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.composer?.setSize(this.width, this.height);
  }

  setQuality(quality: QualityLevel, enabled: boolean): void {
    if (!enabled || quality === 'low') {
      this.disposeComposer();
      this.quality = quality;
      return;
    }
    if (this.composer && this.quality === quality) return;
    this.disposeComposer();
    this.quality = quality;
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(this.width, this.height);

    const ssr = new SSRPass({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      width: this.width,
      height: this.height,
      selects: null,
      groundReflector: null,
    });
    ssr.opacity = quality === 'high' ? 0.26 : 0.16;
    ssr.maxDistance = quality === 'high' ? 32 : 22;
    ssr.thickness = 0.02;
    ssr.resolutionScale = quality === 'high' ? 0.55 : 0.4;
    composer.addPass(ssr);

    if (quality === 'high') {
      const gtao = new GTAOPass(this.scene, this.camera, this.width, this.height);
      gtao.output = GTAOPass.OUTPUT.Default;
      gtao.blendIntensity = 0.72;
      composer.addPass(gtao);
    }

    const bloom = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), quality === 'high' ? 0.028 : 0.018, 0.18, 0.98);
    composer.addPass(bloom);
    composer.addPass(new SMAAPass());
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  render(): boolean {
    if (!this.composer) return false;
    this.composer.render();
    return true;
  }

  dispose(): void {
    this.disposeComposer();
  }

  private disposeComposer(): void {
    if (!this.composer) return;
    for (const pass of this.composer.passes) {
      const maybe = pass as { dispose?: () => void };
      maybe.dispose?.();
    }
    this.composer.dispose();
    this.composer = null;
  }
}
