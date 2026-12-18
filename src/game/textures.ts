import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  containerMaps: THREE.CanvasTexture[];
  containerBump: THREE.CanvasTexture;
  containerRoughness: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteDamagedMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  crateBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  scorchTexture: THREE.CanvasTexture;
  bloodTexture: THREE.CanvasTexture;
  rubbleTexture: THREE.CanvasTexture;
  footprintTexture: THREE.CanvasTexture;
  flashlightLensMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const allTextures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    allTextures.push(t);
    return t;
  };

  // =========================================================================
  // 1. WET CRACKED INDUSTRIAL ASPHALT (ALBEDO + ROUGHNESS PUDDLE MASK + BUMP)
  // =========================================================================
  const S = 512;
  const [aCol, cA] = makeCanvas(S, S);
  const [aRgh, cR] = makeCanvas(S, S);
  const [aBmp, cB] = makeCanvas(S, S);

  cA.fillStyle = '#252c35';
  cA.fillRect(0, 0, S, S);
  cR.fillStyle = '#dcdcdc'; // High roughness (~0.86) on damp concrete
  cR.fillRect(0, 0, S, S);
  cB.fillStyle = '#808080';
  cB.fillRect(0, 0, S, S);

  // Micro-asphalt aggregate grain
  for (let i = 0; i < 6200; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const sz = 1 + Math.random() * 2.2;
    const shade = 26 + Math.floor(Math.random() * 28);
    cA.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    cA.fillRect(x, y, sz, sz);

    const bShade = 104 + Math.floor(Math.random() * 48);
    cB.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
    cB.fillRect(x, y, sz, sz);
  }

  // Concrete slab expansion joints
  cA.strokeStyle = 'rgba(10, 14, 20, 0.72)';
  cA.lineWidth = 2.5;
  cA.strokeRect(1, 1, S - 2, S - 2);
  cA.beginPath();
  cA.moveTo(S / 2, 0);
  cA.lineTo(S / 2, S);
  cA.moveTo(0, S / 2);
  cA.lineTo(S, S / 2);
  cA.stroke();

  cB.strokeStyle = '#282828';
  cB.lineWidth = 3;
  cB.strokeRect(1, 1, S - 2, S - 2);
  cB.beginPath();
  cB.moveTo(S / 2, 0);
  cB.lineTo(S / 2, S);
  cB.moveTo(0, S / 2);
  cB.lineTo(S, S / 2);
  cB.stroke();

  // Faded yellow yard lane markings
  cA.fillStyle = 'rgba(196, 152, 48, 0.24)';
  cA.fillRect(20, 16, 86, 8);
  cA.fillRect(130, 16, 56, 8);

  // Recessed storm drain grate
  cA.fillStyle = '#0f151d';
  cA.fillRect(236, 236, 40, 40);
  cA.strokeStyle = '#3c4957';
  cA.lineWidth = 2;
  cA.strokeRect(236, 236, 40, 40);
  for (let gx = 242; gx < 274; gx += 6) {
    cA.fillStyle = '#2b3644';
    cA.fillRect(gx, 240, 2.5, 32);
    cB.fillStyle = '#202020';
    cB.fillRect(gx, 240, 2.5, 32);
  }

  // Surface stress cracks
  for (let c = 0; c < 14; c++) {
    let cx = Math.random() * S;
    let cy = Math.random() * S;
    cA.strokeStyle = 'rgba(8, 11, 16, 0.72)';
    cA.lineWidth = 1.4;
    cB.strokeStyle = '#242424';
    cB.lineWidth = 2;
    cA.beginPath();
    cB.beginPath();
    cA.moveTo(cx, cy);
    cB.moveTo(cx, cy);
    for (let k = 0; k < 6; k++) {
      cx += (Math.random() - 0.5) * 44;
      cy += (Math.random() - 0.5) * 44;
      cA.lineTo(cx, cy);
      cB.lineTo(cx, cy);
    }
    cA.stroke();
    cB.stroke();
  }

  // Organic multi-lobe glossy rain puddles (feathered dark wet albedo + mirror-low roughness + calm bump)
  const puddleClusters = [
    [
      { x: 126, y: 132, r: 68 },
      { x: 168, y: 146, r: 48 },
      { x: 96, y: 158, r: 42 },
    ],
    [
      { x: 374, y: 344, r: 74 },
      { x: 418, y: 324, r: 52 },
      { x: 336, y: 368, r: 44 },
    ],
    [
      { x: 390, y: 112, r: 48 },
      { x: 424, y: 128, r: 34 },
    ],
    [
      { x: 118, y: 392, r: 52 },
      { x: 156, y: 406, r: 38 },
    ],
  ];
  for (const cluster of puddleClusters) {
    for (const lobe of cluster) {
      const ag = cA.createRadialGradient(lobe.x, lobe.y, lobe.r * 0.12, lobe.x, lobe.y, lobe.r);
      ag.addColorStop(0, 'rgba(9, 14, 21, 0.72)');
      ag.addColorStop(0.55, 'rgba(13, 20, 30, 0.45)');
      ag.addColorStop(0.85, 'rgba(18, 26, 36, 0.16)');
      ag.addColorStop(1, 'rgba(22, 30, 40, 0)');
      cA.fillStyle = ag;
      cA.beginPath();
      cA.arc(lobe.x, lobe.y, lobe.r, 0, Math.PI * 2);
      cA.fill();

      // Low roughness inside wet patch (dark pixels = glossy reflection)
      const rg = cR.createRadialGradient(lobe.x, lobe.y, lobe.r * 0.14, lobe.x, lobe.y, lobe.r);
      rg.addColorStop(0, 'rgba(24, 24, 24, 0.96)');
      rg.addColorStop(0.6, 'rgba(46, 46, 46, 0.72)');
      rg.addColorStop(1, 'rgba(220, 220, 220, 0)');
      cR.fillStyle = rg;
      cR.beginPath();
      cR.arc(lobe.x, lobe.y, lobe.r, 0, Math.PI * 2);
      cR.fill();

      // Smooth water surface in bumpMap
      const bg = cB.createRadialGradient(lobe.x, lobe.y, lobe.r * 0.15, lobe.x, lobe.y, lobe.r);
      bg.addColorStop(0, 'rgba(128, 128, 128, 0.92)');
      bg.addColorStop(0.7, 'rgba(128, 128, 128, 0.55)');
      bg.addColorStop(1, 'rgba(128, 128, 128, 0)');
      cB.fillStyle = bg;
      cB.beginPath();
      cB.arc(lobe.x, lobe.y, lobe.r, 0, Math.PI * 2);
      cB.fill();
    }
  }

  const asphaltMap = track(configureTexture(aCol, true, aniso, 12, 12));
  const asphaltRoughness = track(configureTexture(aRgh, false, aniso, 12, 12));
  const asphaltBump = track(configureTexture(aBmp, false, aniso, 12, 12));

  // =========================================================================
  // 2. CORRUGATED SHIPPING CONTAINERS (RUST-RED, NAVY-BLUE, OLIVE-SLATE)
  // =========================================================================
  const containerDefs = [
    { base: '#7f3628', dark: '#481b12', hi: '#a34d3c', code: 'NVLU 209330' },
    { base: '#25425e', dark: '#132436', hi: '#3a6288', code: 'MSCU 841209' },
    { base: '#3d4a40', dark: '#212a24', hi: '#56675a', code: 'TACU 441902' },
  ];

  const containerMaps = containerDefs.map((def) => {
    const [cv, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = def.base;
    ctx.fillRect(0, 0, 512, 256);

    // Corrugated steel ribs
    for (let x = 16; x < 496; x += 20) {
      ctx.fillStyle = def.dark;
      ctx.fillRect(x, 12, 7, 232);
      ctx.fillStyle = def.hi;
      ctx.fillRect(x + 7, 12, 5, 232);
    }

    // Perimeter structural frame
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 498, 242);

    // Rust & rain weathering streaks
    for (let i = 0; i < 240; i++) {
      const rx = Math.random() * 512;
      const ry = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.4 ? 'rgba(92, 38, 16, 0.28)' : 'rgba(14, 18, 24, 0.25)';
      ctx.fillRect(rx, ry, 4 + Math.random() * 14, 6 + Math.random() * 26);
    }

    // Shipping stencil typography
    ctx.fillStyle = 'rgba(232, 240, 248, 0.62)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(def.code, 34, 48);
    ctx.font = 'bold 13px monospace';
    ctx.fillText('22G1  MAX GROSS 30,480 KG', 34, 70);

    return track(configureTexture(cv, true, aniso, 1, 1));
  });

  const [cBmpCanvas, cBmpCtx] = makeCanvas(512, 256);
  cBmpCtx.fillStyle = '#808080';
  cBmpCtx.fillRect(0, 0, 512, 256);
  for (let x = 16; x < 496; x += 20) {
    cBmpCtx.fillStyle = '#2c2c2c';
    cBmpCtx.fillRect(x, 12, 7, 232);
    cBmpCtx.fillStyle = '#e6e6e6';
    cBmpCtx.fillRect(x + 7, 12, 7, 232);
  }
  const containerBump = track(configureTexture(cBmpCanvas, false, aniso, 1, 1));

  const [cRghCanvas, cRghCtx] = makeCanvas(512, 256);
  cRghCtx.fillStyle = '#8a8a8a';
  cRghCtx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 160; i++) {
    cRghCtx.fillStyle = Math.random() > 0.5 ? '#353535' : '#c8c8c8';
    cRghCtx.fillRect(Math.random() * 512, Math.random() * 256, 8 + Math.random() * 22, 10 + Math.random() * 35);
  }
  const containerRoughness = track(configureTexture(cRghCanvas, false, aniso, 1, 1));

  // =========================================================================
  // 3. CONCRETE JERSEY BARRIER (INTACT & CRACKED DAMAGED VARIANT)
  // =========================================================================
  const makeConcrete = (damaged: boolean) => {
    const [cv, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#737c86';
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 900; i++) {
      const v = 90 + Math.floor(Math.random() * 55);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 128, 2 + Math.random() * 5, 2 + Math.random() * 4);
    }
    // Rain drip stains along top edge
    const drip = ctx.createLinearGradient(0, 0, 0, 42);
    drip.addColorStop(0, 'rgba(20, 26, 34, 0.55)');
    drip.addColorStop(1, 'rgba(20, 26, 34, 0)');
    ctx.fillStyle = drip;
    ctx.fillRect(0, 0, 256, 42);

    if (damaged) {
      ctx.strokeStyle = '#181c20';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(45, 0);
      ctx.lineTo(72, 54);
      ctx.lineTo(58, 128);
      ctx.moveTo(72, 54);
      ctx.lineTo(128, 72);
      ctx.moveTo(175, 0);
      ctx.lineTo(155, 62);
      ctx.lineTo(192, 128);
      ctx.stroke();
      ctx.fillStyle = 'rgba(24, 24, 24, 0.55)';
      ctx.fillRect(64, 48, 18, 16);
    }
    return track(configureTexture(cv, true, aniso, 1, 1));
  };

  const concreteMap = makeConcrete(false);
  const concreteDamagedMap = makeConcrete(true);

  const [conBmpCv, conBmpCtx] = makeCanvas(256, 128);
  conBmpCtx.fillStyle = '#808080';
  conBmpCtx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1400; i++) {
    const v = 92 + Math.floor(Math.random() * 72);
    conBmpCtx.fillStyle = `rgb(${v},${v},${v})`;
    conBmpCtx.fillRect(Math.random() * 256, Math.random() * 128, 3, 3);
  }
  const concreteBump = track(configureTexture(conBmpCv, false, aniso, 1, 1));

  // =========================================================================
  // 4. MILITARY WOODEN SUPPLY CRATE
  // =========================================================================
  const [crCv, crCtx] = makeCanvas(256, 256);
  const [crBmpCv, crBmpCtx] = makeCanvas(256, 256);
  crCtx.fillStyle = '#6b5a42';
  crCtx.fillRect(0, 0, 256, 256);
  crBmpCtx.fillStyle = '#808080';
  crBmpCtx.fillRect(0, 0, 256, 256);

  // Horizontal planks
  for (let y = 0; y < 256; y += 32) {
    crCtx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    crCtx.fillRect(0, y, 256, 30);
    crCtx.fillStyle = '#2c2317';
    crCtx.fillRect(0, y + 30, 256, 2);
    crBmpCtx.fillStyle = '#282828';
    crBmpCtx.fillRect(0, y + 29, 256, 3);
  }
  // Outer frame + diagonal brace
  crCtx.strokeStyle = '#3a2f20';
  crCtx.lineWidth = 22;
  crCtx.strokeRect(11, 11, 234, 234);
  crCtx.lineWidth = 14;
  crCtx.beginPath();
  crCtx.moveTo(16, 16);
  crCtx.lineTo(240, 240);
  crCtx.stroke();

  crBmpCtx.strokeStyle = '#d8d8d8';
  crBmpCtx.lineWidth = 20;
  crBmpCtx.strokeRect(11, 11, 234, 234);

  const crateMap = track(configureTexture(crCv, true, aniso, 1, 1));
  const crateBump = track(configureTexture(crBmpCv, false, aniso, 1, 1));

  // =========================================================================
  // 5. SOFT RADIAL CONTACT SHADOW & GROUND DECAL TEXTURES
  // =========================================================================
  const [shCv, shCtx] = makeCanvas(128, 128);
  const shG = shCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
  shG.addColorStop(0, 'rgba(0,0,0,0.85)');
  shG.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  shG.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shG;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(configureTexture(shCv, true, 1, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  const [scCv, scCtx] = makeCanvas(128, 128);
  const scG = scCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  scG.addColorStop(0, 'rgba(8, 8, 10, 0.94)');
  scG.addColorStop(0.48, 'rgba(24, 18, 14, 0.68)');
  scG.addColorStop(0.75, 'rgba(62, 32, 16, 0.25)');
  scG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  scCtx.fillStyle = scG;
  scCtx.fillRect(0, 0, 128, 128);
  const scorchTexture = track(configureTexture(scCv, true, 1, 1, 1));
  scorchTexture.wrapS = THREE.ClampToEdgeWrapping;
  scorchTexture.wrapT = THREE.ClampToEdgeWrapping;

  const [blCv, blCtx] = makeCanvas(128, 128);
  const bloodPool = blCtx.createRadialGradient(55, 55, 3, 64, 64, 49);
  bloodPool.addColorStop(0, 'rgba(98, 16, 23, 0.94)');
  bloodPool.addColorStop(0.7, 'rgba(64, 5, 12, 0.88)');
  bloodPool.addColorStop(1, 'rgba(49, 3, 9, 0.34)');
  blCtx.fillStyle = bloodPool;
  blCtx.beginPath();
  for (let i = 0; i <= 88; i++) {
    const a = i / 88 * Math.PI * 2;
    const r = 30 + Math.sin(a * 5 + 2) * 5 + Math.cos(a * 11) * 3 + Math.sin(a * 23) * 2;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r * 0.78;
    if (i === 0) blCtx.moveTo(x, y);
    else blCtx.lineTo(x, y);
  }
  blCtx.closePath();
  blCtx.fill();
  for (let i = 0; i < 55; i++) {
    const a = i * 2.39996;
    const r = 24 + (i * 13 % 34);
    const size = 0.7 + (i * 11 % 19) * 0.18;
    blCtx.fillStyle = i % 4 === 0 ? '#731520' : 'rgba(74, 7, 14, 0.75)';
    blCtx.beginPath();
    blCtx.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, size * 1.65, size, a, 0, Math.PI * 2);
    blCtx.fill();
  }
  const bloodTexture = track(configureTexture(blCv, true, 1, 1, 1));
  bloodTexture.wrapS = THREE.ClampToEdgeWrapping;
  bloodTexture.wrapT = THREE.ClampToEdgeWrapping;

  const [rbCv, rbCtx] = makeCanvas(128, 128);
  const rbG = rbCtx.createRadialGradient(64, 64, 10, 64, 64, 58);
  rbG.addColorStop(0, 'rgba(42, 46, 52, 0.82)');
  rbG.addColorStop(0.7, 'rgba(56, 62, 68, 0.42)');
  rbG.addColorStop(1, 'rgba(30, 34, 38, 0)');
  rbCtx.fillStyle = rbG;
  rbCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 36; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * 44;
    rbCtx.fillStyle = Math.random() > 0.4 ? '#6e7680' : '#3a4048';
    rbCtx.fillRect(64 + Math.cos(ang) * rad, 64 + Math.sin(ang) * rad, 4 + Math.random() * 7, 3 + Math.random() * 6);
  }
  const rubbleTexture = track(configureTexture(rbCv, true, 1, 1, 1));
  rubbleTexture.wrapS = THREE.ClampToEdgeWrapping;
  rubbleTexture.wrapT = THREE.ClampToEdgeWrapping;

  // Directional glowing tactical bootprint for out-of-sight enemy track clues (pointing along +X in UV)
  const [fpCv, fpCtx] = makeCanvas(128, 128);
  fpCtx.clearRect(0, 0, 128, 128);
  // Subtle crimson outer tracking glow
  const fpGlow = fpCtx.createRadialGradient(64, 64, 8, 64, 64, 56);
  fpGlow.addColorStop(0, 'rgba(255, 78, 54, 0.55)');
  fpGlow.addColorStop(0.55, 'rgba(239, 44, 44, 0.22)');
  fpGlow.addColorStop(1, 'rgba(239, 44, 44, 0)');
  fpCtx.fillStyle = fpGlow;
  fpCtx.fillRect(0, 0, 128, 128);

  // Boot heel (rear, -X)
  fpCtx.fillStyle = 'rgba(255, 118, 72, 0.96)';
  fpCtx.beginPath();
  fpCtx.roundRect(18, 43, 30, 42, 10);
  fpCtx.fill();

  // Boot forefoot sole (front, +X, tapered toward toe)
  fpCtx.beginPath();
  fpCtx.moveTo(56, 39);
  fpCtx.quadraticCurveTo(96, 35, 112, 54);
  fpCtx.quadraticCurveTo(116, 64, 112, 74);
  fpCtx.quadraticCurveTo(96, 93, 56, 89);
  fpCtx.quadraticCurveTo(51, 64, 56, 39);
  fpCtx.closePath();
  fpCtx.fill();

  // Tread grooves for crisp boot silhouette
  fpCtx.globalCompositeOperation = 'destination-out';
  fpCtx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  fpCtx.fillRect(28, 46, 5, 36);
  fpCtx.fillRect(68, 42, 5, 44);
  fpCtx.fillRect(84, 43, 5, 42);
  fpCtx.globalCompositeOperation = 'source-over';

  const footprintTexture = track(configureTexture(fpCv, true, 1, 1, 1));
  footprintTexture.wrapS = THREE.ClampToEdgeWrapping;
  footprintTexture.wrapT = THREE.ClampToEdgeWrapping;

  // Optical tactical LED flashlight lens projection (bright warm hotspot + wide cool spill + vignette)
  const [lensCv, lensCtx] = makeCanvas(256, 256);
  lensCtx.fillStyle = '#000000';
  lensCtx.fillRect(0, 0, 256, 256);
  const lensGrad = lensCtx.createRadialGradient(128, 128, 6, 128, 128, 126);
  lensGrad.addColorStop(0.0, 'rgba(255, 252, 242, 1.0)');
  lensGrad.addColorStop(0.24, 'rgba(255, 246, 228, 0.92)');
  lensGrad.addColorStop(0.46, 'rgba(232, 240, 255, 0.62)');
  lensGrad.addColorStop(0.72, 'rgba(186, 212, 248, 0.28)');
  lensGrad.addColorStop(0.92, 'rgba(148, 184, 232, 0.06)');
  lensGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  lensCtx.fillStyle = lensGrad;
  lensCtx.fillRect(0, 0, 256, 256);
  const flashlightLensMap = track(configureTexture(lensCv, true, 1, 1, 1));
  flashlightLensMap.wrapS = THREE.ClampToEdgeWrapping;
  flashlightLensMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphaltMap,
    asphaltRoughness,
    asphaltBump,
    containerMaps,
    containerBump,
    containerRoughness,
    concreteMap,
    concreteDamagedMap,
    concreteBump,
    crateMap,
    crateBump,
    contactShadow,
    scorchTexture,
    bloodTexture,
    rubbleTexture,
    footprintTexture,
    flashlightLensMap,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
