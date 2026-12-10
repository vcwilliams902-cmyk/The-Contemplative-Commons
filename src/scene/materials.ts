import * as THREE from 'three';

export interface MaterialLibrary {
  cedar: THREE.MeshStandardMaterial;
  oak: THREE.MeshStandardMaterial;
  darkWalnut: THREE.MeshStandardMaterial;
  rammedEarth: THREE.MeshStandardMaterial;
  stoneFloor: THREE.MeshStandardMaterial;
  darkStone: THREE.MeshStandardMaterial;
  limePlaster: THREE.MeshStandardMaterial;
  compassBrassFloor: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshPhysicalMaterial;
  steelCable: THREE.MeshStandardMaterial;
  woolOatmeal: THREE.MeshStandardMaterial;
  woolMoss: THREE.MeshStandardMaterial;
  woolOchre: THREE.MeshStandardMaterial;
  woolSlate: THREE.MeshStandardMaterial;
  ceramicCream: THREE.MeshStandardMaterial;
  ceramicTerracotta: THREE.MeshStandardMaterial;
  lampShade: THREE.MeshStandardMaterial;
  pendantShade: THREE.MeshStandardMaterial;
  hearthCounterStone: THREE.MeshStandardMaterial;
  foliageLeaf: THREE.MeshStandardMaterial;
  glassClear: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createWoodTexture(
  anisotropy: number,
  baseHex: string,
  grainHex: string,
  highlightHex: string,
  repeatX = 2,
  repeatY = 2,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Fine organic timber fibers
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 8 + Math.cos(y * 0.017) * 5;
    ctx.strokeStyle = y % 6 === 0 ? highlightHex : grainHex;
    ctx.globalAlpha = 0.08 + ((y * 17) % 13) * 0.012;
    ctx.lineWidth = 1 + ((y * 7) % 3) * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + wave, 340, y - wave * 0.8, 512, y);
    ctx.stroke();
  }

  // Subtle plank seams
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = '#3a2717';
  ctx.lineWidth = 1.5;
  for (let p = 1; p < 4; p++) {
    const py = p * 128;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(512, py);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return finalizeColorTexture(canvas, anisotropy, repeatX, repeatY);
}

function createRammedEarthTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const strataColors = [
    '#9f8266',
    '#ae9074',
    '#8f7257',
    '#b89c7f',
    '#9a7c60',
    '#a6896d',
    '#876b52',
    '#b59a7d',
  ];
  let y = 0;
  let i = 0;
  while (y < 512) {
    const h = 14 + ((i * 19) % 24);
    ctx.fillStyle = strataColors[i % strataColors.length];
    ctx.fillRect(0, y, 512, h + 2);

    // Wavy compacted lift boundary
    ctx.strokeStyle = 'rgba(62, 45, 30, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      const dy = Math.sin(x * 0.025 + i * 1.3) * 3.5;
      ctx.lineTo(x, y + dy);
    }
    ctx.stroke();

    y += h;
    i++;
  }

  // Fine mineral sand speckle
  for (let s = 0; s < 3500; s++) {
    const sx = (s * 97) % 512;
    const sy = (s * 173) % 512;
    ctx.fillStyle = s % 2 === 0 ? 'rgba(245,235,220,0.08)' : 'rgba(55,40,28,0.1)';
    ctx.fillRect(sx, sy, 2, 2);
  }

  return finalizeColorTexture(canvas, anisotropy, 6, 1.5);
}

function createTravertineTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d7cec0';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle honed mineral veining
  for (let i = 0; i < 60; i++) {
    const y = (i * 23) % 512;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,250,242,0.22)' : 'rgba(155,142,126,0.16)';
    ctx.lineWidth = 2 + (i % 6);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(160, y + ((i % 7) - 3) * 6, 360, y - ((i % 5) - 2) * 5, 512, y);
    ctx.stroke();
  }

  // Subtle honed limestone tile joints
  ctx.strokeStyle = 'rgba(120, 108, 95, 0.2)';
  ctx.lineWidth = 1.5;
  for (let g = 0; g <= 512; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, anisotropy, 7, 7);
}

function createLimePlasterTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#e7e0d4';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = (i * 83) % 512;
    const y = (i * 139) % 512;
    const r = 18 + (i % 34);
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const bright = i % 2 === 0;
    grad.addColorStop(0, bright ? 'rgba(255,252,245,0.08)' : 'rgba(182,169,152,0.07)');
    grad.addColorStop(1, 'rgba(231,224,212,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy, 4, 2);
}

function createWoolTexture(
  anisotropy: number,
  baseHex: string,
  threadLight: string,
  threadDark: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const checker = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = checker ? threadLight : threadDark;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(x, y, 3, 2);
      ctx.fillRect(x + 1, y + 2, 2, 2);
    }
  }
  ctx.globalAlpha = 1;
  return finalizeColorTexture(canvas, anisotropy, 4, 4);
}

/**
 * High-resolution engraved observatory compass rose & vernier inlay
 * resting directly beneath the Foucault pendulum.
 */
function createCompassFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const [canvas, ctx] = makeCanvas(size, size);

  // Dark honed basalt-slate pit surface
  const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, size * 0.5);
  bg.addColorStop(0, '#2c2926');
  bg.addColorStop(0.65, '#35312c');
  bg.addColorStop(1, '#262320');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const brass = '#cca760';
  const brassSoft = 'rgba(204, 167, 96, 0.52)';
  const brassFaint = 'rgba(204, 167, 96, 0.24)';

  // Concentric brass inlay rings
  const ringRadii = [476, 456, 412, 310, 196, 92];
  ringRadii.forEach((r, idx) => {
    ctx.strokeStyle = idx < 2 ? brass : brassSoft;
    ctx.lineWidth = idx === 0 ? 5 : idx === 1 ? 2.5 : 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 72 degree tick marks (every 5 degrees) + major 15-degree solar hour spokes
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const isMajor = deg % 15 === 0;
    const rOuter = 454;
    const rInner = isCardinal ? 110 : isMajor ? 414 : 436;

    ctx.strokeStyle = isCardinal ? brass : isMajor ? brassSoft : brassFaint;
    ctx.lineWidth = isCardinal ? 3.5 : isMajor ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
    ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    ctx.stroke();
  }

  // Delicate 8-point compass star in center
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? 190 : 128;
    const halfW = i % 2 === 0 ? 16 : 11;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = i % 2 === 0 ? brass : brassSoft;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(halfW, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(138, 108, 56, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(-halfW, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Center brass boss
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  // Cardinal labels (North = -Z top, East = +X right, South = +Z bottom, West = -X left)
  ctx.fillStyle = brass;
  ctx.font = '600 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - 356);
  ctx.fillText('S', cx, cy + 356);
  ctx.fillText('E', cx + 356, cy);
  ctx.fillText('W', cx - 356, cy);

  // Subtle engraved arc text
  ctx.fillStyle = brassSoft;
  ctx.font = '500 18px monospace';
  ctx.fillText('FOUCAULT PENDULUM · EARTH ROTATION', cx, cy + 245);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): MaterialLibrary {
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), isSoftwareGl ? 2 : 8);
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const cedarTex = trackTex(createWoodTexture(anisotropy, '#b8875b', '#875c38', '#d5a87b', 2, 2));
  const oakTex = trackTex(createWoodTexture(anisotropy, '#cfa981', '#a37d57', '#e5c7a3', 2, 2));
  const walnutTex = trackTex(createWoodTexture(anisotropy, '#6a4b35', '#4a3222', '#826047', 2, 2));
  const rammedTex = trackTex(createRammedEarthTexture(anisotropy));
  const stoneTex = trackTex(createTravertineTexture(anisotropy));
  const plasterTex = trackTex(createLimePlasterTexture(anisotropy));
  const compassTex = trackTex(createCompassFloorTexture(anisotropy));
  const woolOatTex = trackTex(createWoolTexture(anisotropy, '#c8beb0', '#e3dbd0', '#9f9484'));
  const woolMossTex = trackTex(createWoolTexture(anisotropy, '#64705e', '#818f7b', '#495344'));
  const woolOchreTex = trackTex(createWoolTexture(anisotropy, '#b2854d', '#cf9f63', '#8c6536'));
  const woolSlateTex = trackTex(createWoolTexture(anisotropy, '#595d61', '#73787d', '#414447'));

  const cedar = trackMat(
    new THREE.MeshStandardMaterial({
      map: cedarTex,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );

  const oak = trackMat(
    new THREE.MeshStandardMaterial({
      map: oakTex,
      roughness: 0.66,
      metalness: 0.02,
    }),
  );

  const darkWalnut = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutTex,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );

  const rammedEarth = trackMat(
    new THREE.MeshStandardMaterial({
      map: rammedTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const stoneFloor = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );

  const darkStone = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b4640,
      roughness: 0.52,
      metalness: 0.06,
    }),
  );

  const limePlaster = trackMat(
    new THREE.MeshStandardMaterial({
      map: plasterTex,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const compassBrassFloor = trackMat(
    new THREE.MeshStandardMaterial({
      map: compassTex,
      roughness: 0.42,
      metalness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const brushedBrass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd0ac61,
      metalness: 0.92,
      roughness: 0.22,
      anisotropy: 0.7,
      clearcoat: 0.15,
      clearcoatRoughness: 0.3,
    }),
  );

  const steelCable = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa0a6,
      metalness: 0.88,
      roughness: 0.28,
    }),
  );

  const woolOatmeal = trackMat(
    new THREE.MeshStandardMaterial({
      map: woolOatTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const woolMoss = trackMat(
    new THREE.MeshStandardMaterial({
      map: woolMossTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const woolOchre = trackMat(
    new THREE.MeshStandardMaterial({
      map: woolOchreTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const woolSlate = trackMat(
    new THREE.MeshStandardMaterial({
      map: woolSlateTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const ceramicCream = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe9e1d4,
      roughness: 0.34,
      metalness: 0.04,
    }),
  );

  const ceramicTerracotta = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa66346,
      roughness: 0.74,
      metalness: 0.02,
    }),
  );

  const lampShade = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ead8,
      emissive: 0xffb868,
      emissiveIntensity: 0.45,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const pendantShade = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0e4cf,
      emissive: 0xffbe72,
      emissiveIntensity: 0.55,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const hearthCounterStone = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0c6b8,
      roughness: 0.38,
      metalness: 0.06,
    }),
  );

  const foliageLeaf = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4f6847,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const glassClear = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6eff5,
      roughness: 0.08,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 0.9,
      ior: 1.48,
      depthWrite: false,
    }),
  );

  return {
    cedar,
    oak,
    darkWalnut,
    rammedEarth,
    stoneFloor,
    darkStone,
    limePlaster,
    compassBrassFloor,
    brushedBrass,
    steelCable,
    woolOatmeal,
    woolMoss,
    woolOchre,
    woolSlate,
    ceramicCream,
    ceramicTerracotta,
    lampShade,
    pendantShade,
    hearthCounterStone,
    foliageLeaf,
    glassClear,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
