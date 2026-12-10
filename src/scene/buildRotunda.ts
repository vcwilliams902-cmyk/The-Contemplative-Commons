import * as THREE from 'three';
import { ARCH, INSPECTABLES } from '../data/blueprintData';
import type { MaterialLibrary } from './materials';

export interface ColliderCircle {
  x: number;
  z: number;
  r: number;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RotundaBuildResult {
  group: THREE.Group;
  interactables: THREE.Object3D[];
  studyLights: THREE.PointLight[];
  colliderCircles: ColliderCircle[];
  colliderBoxes: ColliderBox[];
  updatePendulum: (elapsedSeconds: number, timeOfDayHours: number) => {
    precessionDeg: number;
    swingPhase: number;
  };
  updateHotspotBeacons: (elapsedSeconds: number, hoveredId: string | null) => void;
  dispose: () => void;
}

/** Deterministic pseudo-random generator for stable book & prop layouts */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildQuakerBench(mats: MaterialLibrary): THREE.Group {
  const bench = new THREE.Group();
  const width = 2.4;

  // Contoured oak seat planks (2 parallel boards with subtle gap)
  const plankGeo = new THREE.BoxGeometry(width, 0.055, 0.2);
  const frontPlank = new THREE.Mesh(plankGeo, mats.oak);
  frontPlank.position.set(0, 0.45, 0.11);
  frontPlank.castShadow = true;
  frontPlank.receiveShadow = true;
  bench.add(frontPlank);

  const backPlank = new THREE.Mesh(plankGeo, mats.oak);
  backPlank.position.set(0, 0.45, -0.11);
  backPlank.castShadow = true;
  backPlank.receiveShadow = true;
  bench.add(backPlank);

  // Subtle wool seat pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.04, 0.36), mats.woolOatmeal);
  pad.position.set(0, 0.495, 0);
  pad.receiveShadow = true;
  bench.add(pad);

  // Splayed oak legs & stretcher
  const legGeo = new THREE.BoxGeometry(0.06, 0.45, 0.06);
  const legOffsets: [number, number][] = [
    [-width * 0.42, 0.16],
    [width * 0.42, 0.16],
    [-width * 0.42, -0.16],
    [width * 0.42, -0.16],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, mats.cedar);
    leg.position.set(lx, 0.225, lz);
    leg.castShadow = true;
    bench.add(leg);
  });

  const stretcher = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.045, 0.045), mats.cedar);
  stretcher.position.set(0, 0.16, 0);
  bench.add(stretcher);

  // Clean Quaker slatted backrest (slight recline)
  const postGeo = new THREE.BoxGeometry(0.05, 0.48, 0.05);
  [-width * 0.42, 0, width * 0.42].forEach((px) => {
    const post = new THREE.Mesh(postGeo, mats.oak);
    post.position.set(px, 0.67, -0.2);
    post.rotation.x = -0.12;
    post.castShadow = true;
    bench.add(post);
  });

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.09, 0.04), mats.oak);
  topRail.position.set(0, 0.88, -0.23);
  topRail.rotation.x = -0.12;
  topRail.castShadow = true;
  bench.add(topRail);

  const midRail = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.055, 0.03), mats.oak);
  midRail.position.set(0, 0.68, -0.205);
  midRail.rotation.x = -0.12;
  bench.add(midRail);

  return bench;
}

function buildFloorCushion(
  mats: MaterialLibrary,
  woolMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  // Square zabuton base mat
  const matMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 0.76), mats.woolOatmeal);
  matMesh.position.y = 0.028;
  matMesh.receiveShadow = true;
  matMesh.castShadow = true;
  g.add(matMesh);

  // Round tufted zafu meditation cushion
  const zafu = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 18), woolMat);
  zafu.position.y = 0.12;
  zafu.castShadow = true;
  zafu.receiveShadow = true;
  g.add(zafu);

  // Subtle top wool button tuft
  const tuft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10), mats.oak);
  tuft.position.y = 0.195;
  g.add(tuft);

  return g;
}

function buildStudyChair(mats: MaterialLibrary, cushionMat: THREE.MeshStandardMaterial): THREE.Group {
  const chair = new THREE.Group();

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.44), mats.oak);
  seat.position.y = 0.45;
  seat.castShadow = true;
  seat.receiveShadow = true;
  chair.add(seat);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.38), cushionMat);
  pad.position.y = 0.48;
  chair.add(pad);

  const legGeo = new THREE.CylinderGeometry(0.018, 0.015, 0.45, 8);
  const legPos: [number, number][] = [
    [-0.19, -0.18],
    [0.19, -0.18],
    [-0.19, 0.18],
    [0.19, 0.18],
  ];
  legPos.forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, mats.cedar);
    leg.position.set(x, 0.225, z);
    chair.add(leg);
  });

  // Back posts + curved backrest rail
  const backPostGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.42, 8);
  [-0.19, 0.19].forEach((x) => {
    const p = new THREE.Mesh(backPostGeo, mats.cedar);
    p.position.set(x, 0.65, -0.19);
    p.rotation.x = -0.08;
    chair.add(p);
  });

  const backSlat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.03), mats.oak);
  backSlat.position.set(0, 0.78, -0.21);
  backSlat.rotation.x = -0.08;
  chair.add(backSlat);

  return chair;
}

function buildTaskLamp(mats: MaterialLibrary): THREE.Group {
  const lamp = new THREE.Group();

  // Weighted brass base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.028, 18), mats.brushedBrass);
  base.position.y = 0.014;
  lamp.add(base);

  // Brass stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.44, 10), mats.brushedBrass);
  stem.position.y = 0.23;
  lamp.add(stem);

  // Finial cap
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), mats.brushedBrass);
  finial.position.y = 0.49;
  lamp.add(finial);

  // Warm tapered linen shade
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.19, 0.19, 20, 1, true),
    mats.lampShade,
  );
  shade.position.y = 0.39;
  lamp.add(shade);

  return lamp;
}

function buildStudyTableAssembly(
  mats: MaterialLibrary,
  rng: () => number,
): THREE.Group {
  const g = new THREE.Group();
  const tableLen = 3.5;
  const tableW = 1.18;
  const tableH = 0.75;

  // Warm solid cedar tabletop
  const top = new THREE.Mesh(new THREE.BoxGeometry(tableLen, 0.065, tableW), mats.cedar);
  top.position.y = tableH;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Subtle brass & charcoal recessed power outlet strip along center spine
  const powerHousing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.016, 0.09), mats.darkStone);
  powerHousing.position.set(0, tableH + 0.036, 0);
  g.add(powerHousing);

  const outletBrass = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.018, 0.04), mats.brushedBrass);
  outletBrass.position.set(0, tableH + 0.037, 0);
  g.add(outletBrass);

  // Oak trestle legs & lower stretcher
  const legGeo = new THREE.BoxGeometry(0.085, tableH - 0.03, 0.085);
  const legCoords: [number, number][] = [
    [-tableLen * 0.41, -tableW * 0.38],
    [-tableLen * 0.41, tableW * 0.38],
    [tableLen * 0.41, -tableW * 0.38],
    [tableLen * 0.41, tableW * 0.38],
  ];
  legCoords.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, mats.oak);
    leg.position.set(lx, (tableH - 0.03) / 2, lz);
    leg.castShadow = true;
    g.add(leg);
  });

  // Cross-braces & longitudinal stretcher
  [-tableLen * 0.41, tableLen * 0.41].forEach((lx) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, tableW * 0.76), mats.oak);
    cross.position.set(lx, 0.24, 0);
    g.add(cross);
  });
  const longStretcher = new THREE.Mesh(new THREE.BoxGeometry(tableLen * 0.82, 0.065, 0.065), mats.oak);
  longStretcher.position.set(0, 0.24, 0);
  g.add(longStretcher);

  // Two warm brass & linen task lamps on tabletop
  [-1.08, 1.08].forEach((lx) => {
    const lamp = buildTaskLamp(mats);
    lamp.position.set(lx, tableH + 0.032, 0);
    g.add(lamp);
  });

  // Lived-in contemplative study props (open notebooks & ceramic mugs)
  const journal1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.23), mats.ceramicCream);
  journal1.position.set(-0.55, tableH + 0.04, 0.32);
  journal1.rotation.y = (rng() - 0.5) * 0.35;
  g.add(journal1);

  const journal2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.18), mats.woolMoss);
  journal2.position.set(0.58, tableH + 0.046, -0.28);
  journal2.rotation.y = (rng() - 0.5) * 0.4;
  g.add(journal2);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 12), mats.ceramicTerracotta);
  mug.position.set(-0.22, tableH + 0.077, 0.34);
  g.add(mug);

  // Four ergonomic wooden study chairs (2 on inner arc, 2 on outer arc)
  const woolPalette = [mats.woolOatmeal, mats.woolMoss, mats.woolOchre, mats.woolSlate];
  const chairSpecs: [number, number, number][] = [
    [-0.85, 0.78, Math.PI],
    [0.85, 0.78, Math.PI],
    [-0.85, -0.78, 0],
    [0.85, -0.78, 0],
  ];
  chairSpecs.forEach(([cx, cz, rotY], idx) => {
    const chair = buildStudyChair(mats, woolPalette[idx % woolPalette.length]);
    chair.position.set(cx, 0, cz);
    chair.rotation.y = rotY + (rng() - 0.5) * 0.14;
    g.add(chair);
  });

  return g;
}

function buildReadingArmchair(
  mats: MaterialLibrary,
  woolMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  // Low oak frame
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.72), woolMat);
  seatBase.position.set(0, 0.4, 0);
  seatBase.castShadow = true;
  g.add(seatBase);

  const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.52, 0.14), woolMat);
  backCushion.position.set(0, 0.68, -0.28);
  backCushion.rotation.x = -0.18;
  backCushion.castShadow = true;
  g.add(backCushion);

  // Oak arm rails & legs
  [-0.4, 0.4].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.72), mats.oak);
    arm.position.set(ax, 0.6, -0.02);
    g.add(arm);

    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.6, 0.055), mats.oak);
    legF.position.set(ax, 0.3, 0.28);
    g.add(legF);

    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.6, 0.055), mats.oak);
    legB.position.set(ax, 0.3, -0.3);
    g.add(legB);
  });

  return g;
}

export function buildRotunda(mats: MaterialLibrary): RotundaBuildResult {
  const group = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const studyLights: THREE.PointLight[] = [];
  const colliderCircles: ColliderCircle[] = [];
  const colliderBoxes: ColliderBox[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const rng = mulberry32(20260409);

  // ---------------------------------------------------------------------------
  // 1. HONED TRAVERTINE FLOOR & CONCENTRIC INLAYS
  // ---------------------------------------------------------------------------
  const floorGeo = trackGeo(new THREE.CircleGeometry(ARCH.rotundaRadius + 0.6, 72));
  const floorMesh = new THREE.Mesh(floorGeo, mats.stoneFloor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Woven wool concentric gathering rug (offset +0.015 to avoid Z-fighting)
  const rugGeo = trackGeo(new THREE.RingGeometry(ARCH.pendulumPitRadius + 0.15, 7.05, 64));
  const rugMesh = new THREE.Mesh(rugGeo, mats.woolOatmeal);
  rugMesh.rotation.x = -Math.PI / 2;
  rugMesh.position.y = 0.015;
  rugMesh.receiveShadow = true;
  group.add(rugMesh);

  // Subtle brass floor demarcation rings between concentric zones
  [7.12, 12.45].forEach((radius) => {
    const brassRingGeo = trackGeo(new THREE.RingGeometry(radius - 0.035, radius + 0.035, 72));
    const brassRing = new THREE.Mesh(brassRingGeo, mats.brushedBrass);
    brassRing.rotation.x = -Math.PI / 2;
    brassRing.position.y = 0.018;
    group.add(brassRing);
  });

  // ---------------------------------------------------------------------------
  // 2. OUTER RAMMED-EARTH PERIMETER WALLS (with Hearth & Entry Openings)
  // ---------------------------------------------------------------------------
  // Coordinate angles around Y: atan2(z, x)
  // East Hearth opening: angle near 0 (from -0.17 to +0.17 rad => ~±2.7m)
  // South Entry Vestibule opening: angle near +PI/2 (from +1.41 to +1.73 rad => ~±2.5m)
  const wallR = ARCH.rotundaRadius;
  const wallH = ARCH.wallHeight;
  const wallThickness = 0.65;

  const wallArcs: [number, number][] = [
    [0.165, Math.PI / 2 - 0.155], // Southeast arc
    [Math.PI / 2 + 0.155, Math.PI * 2 - 0.165], // Southwest -> West -> North -> Northeast arc
  ];

  wallArcs.forEach(([startAngle, endAngle]) => {
    const span = endAngle - startAngle;
    const segments = Math.max(8, Math.round((span / (Math.PI * 2)) * 64));
    // Build curved wall via ExtrudeGeometry or inner/outer CylinderGeometry openEnded segments
    // Three.js CylinderGeometry thetaStart is measured from +Z toward +X (x = r*sin(t), z = r*cos(t)).
    // To align cleanly with atan2(z, x), let's construct solid arc wall panels per segment!
    const dTheta = span / segments;
    for (let i = 0; i < segments; i++) {
      const a0 = startAngle + i * dTheta;
      const aMid = a0 + dTheta * 0.5;
      const chordLen = 2 * (wallR + wallThickness * 0.5) * Math.sin(dTheta * 0.5) + 0.08;

      const panelGeo = trackGeo(new THREE.BoxGeometry(wallThickness, wallH, chordLen));
      const panel = new THREE.Mesh(panelGeo, mats.rammedEarth);
      panel.position.set(
        Math.cos(aMid) * (wallR + wallThickness * 0.35),
        wallH / 2,
        Math.sin(aMid) * (wallR + wallThickness * 0.35),
      );
      panel.rotation.y = -aMid;
      panel.receiveShadow = true;
      group.add(panel);
    }
  });

  // Lintel wall above the East Hearth archway (y = 4.3m to 7.6m)
  const hearthLintelGeo = trackGeo(new THREE.BoxGeometry(1.1, wallH - 4.3, 5.6));
  const hearthLintel = new THREE.Mesh(hearthLintelGeo, mats.rammedEarth);
  hearthLintel.position.set(wallR - 0.15, 4.3 + (wallH - 4.3) / 2, 0);
  group.add(hearthLintel);

  // Heavy unfinished cedar portal frame & acoustic soffit into the Adjacent Hearth
  const portalBeamGeo = trackGeo(new THREE.BoxGeometry(1.35, 0.32, 5.4));
  const portalBeam = new THREE.Mesh(portalBeamGeo, mats.cedar);
  portalBeam.position.set(wallR - 0.15, 4.22, 0);
  group.add(portalBeam);

  [-2.58, 2.58].forEach((pz) => {
    const jamb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 4.35, 0.32)), mats.cedar);
    jamb.position.set(wallR - 0.15, 2.175, pz);
    jamb.castShadow = true;
    group.add(jamb);
  });

  // South Entry Vestibule (recessed double timber doors + transom + acoustic baffle frame)
  const entryLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, wallH - 3.6, 1.0)), mats.rammedEarth);
  entryLintel.position.set(0, 3.6 + (wallH - 3.6) / 2, wallR + 0.25);
  group.add(entryLintel);

  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, wallR + 0.35);
  // Two solid cedar doors with vertical brass pulls
  [-1.08, 1.08].forEach((dx) => {
    const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 3.4, 0.14)), mats.cedar);
    leaf.position.set(dx, 1.7, 0);
    leaf.receiveShadow = true;
    doorGroup.add(leaf);

    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 10)), mats.brushedBrass);
    handle.position.set(dx > 0 ? dx - 0.82 : dx + 0.82, 1.35, -0.11);
    doorGroup.add(handle);
  });
  // Door jambs & transom
  [-2.25, 2.25].forEach((jx) => {
    const jamb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.65, 0.65)), mats.darkWalnut);
    jamb.position.set(jx, 1.825, -0.15);
    doorGroup.add(jamb);
  });
  const transom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.78, 0.22, 0.65)), mats.darkWalnut);
  transom.position.set(0, 3.55, -0.15);
  doorGroup.add(transom);
  group.add(doorGroup);

  // Horizontal structural oak cornice ring at wall top (y = 7.45m)
  const corniceGeo = trackGeo(new THREE.TorusGeometry(wallR - 0.06, 0.24, 12, 64));
  const cornice = new THREE.Mesh(corniceGeo, mats.cedar);
  cornice.rotation.x = Math.PI / 2;
  cornice.position.y = wallH - 0.1;
  group.add(cornice);

  // Acoustic slatted timber drum band (upper perimeter resonance diffuser)
  const slatCount = 120;
  const slatGeo = trackGeo(new THREE.BoxGeometry(0.07, 1.05, 0.12));
  const slatInst = new THREE.InstancedMesh(slatGeo, mats.cedar, slatCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    const angle = (i / slatCount) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * (wallR - 0.18), wallH - 0.72, Math.sin(angle) * (wallR - 0.18));
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slatInst.setMatrixAt(i, dummy.matrix);
  }
  slatInst.instanceMatrix.needsUpdate = true;
  slatInst.computeBoundingSphere();
  group.add(slatInst);

  // ---------------------------------------------------------------------------
  // 3. CURVED ACOUSTIC LIME-PLASTER DOME, CEDAR RIBS & CIRCULAR OCULUS
  // ---------------------------------------------------------------------------
  const domePoints: THREE.Vector2[] = [];
  const domeSteps = 22;
  for (let i = 0; i <= domeSteps; i++) {
    const t = i / domeSteps;
    // Smooth architectural catenary-ellipsoid sweep from wall top (r=16, y=7.55) to oculus lip (r=3.3, y=14.1)
    const theta = t * (Math.PI * 0.45);
    const r = THREE.MathUtils.lerp(wallR + 0.1, ARCH.oculusRadius, Math.pow(t, 0.92));
    const y = wallH - 0.05 + Math.sin(theta * 1.12) * (ARCH.domeApexY - wallH + 0.15);
    domePoints.push(new THREE.Vector2(r, y));
  }
  // Vertical oculus light-well drum collar rising slightly into the sky
  const oculusRimY = domePoints[domePoints.length - 1].y;
  domePoints.push(new THREE.Vector2(ARCH.oculusRadius, oculusRimY + 0.85));

  const domeGeo = trackGeo(new THREE.LatheGeometry(domePoints, 64));
  const domeMesh = new THREE.Mesh(domeGeo, mats.limePlaster);
  domeMesh.receiveShadow = true;
  group.add(domeMesh);

  // 24 Curved Structural Cedar Ribs ascending from cornice to oculus compression ring
  const ribCurvePts: THREE.Vector3[] = domePoints
    .slice(0, domePoints.length - 1)
    .map((p) => new THREE.Vector3(p.x - 0.14, p.y - 0.06, 0));
  const ribCurve = new THREE.CatmullRomCurve3(ribCurvePts);
  const ribGeo = trackGeo(new THREE.TubeGeometry(ribCurve, 24, 0.11, 8, false));

  for (let i = 0; i < 24; i++) {
    const rib = new THREE.Mesh(ribGeo, mats.cedar);
    rib.rotation.y = (i / 24) * Math.PI * 2;
    group.add(rib);
  }

  // Oculus Timber Compression Ring & Brushed Brass Observatory Collar
  const oculusTimberRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(ARCH.oculusRadius, 0.24, 14, 56)),
    mats.cedar,
  );
  oculusTimberRing.rotation.x = Math.PI / 2;
  oculusTimberRing.position.y = oculusRimY - 0.08;
  group.add(oculusTimberRing);

  const oculusBrassRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(ARCH.oculusRadius - 0.18, 0.055, 10, 56)),
    mats.brushedBrass,
  );
  oculusBrassRing.rotation.x = Math.PI / 2;
  oculusBrassRing.position.y = oculusRimY - 0.18;
  group.add(oculusBrassRing);

  // 4 slender brushed-brass spider tension struts converging at the oculus apex for the pendulum gimbal
  const apexY = oculusRimY + 0.12;
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.025, 0.025, ARCH.oculusRadius * 2, 8)),
      mats.brushedBrass,
    );
    strut.position.y = apexY;
    strut.rotation.z = Math.PI / 2;
    strut.rotation.y = angle;
    group.add(strut);
  }

  const gimbalHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.3, 20)),
    mats.brushedBrass,
  );
  gimbalHub.position.y = apexY - 0.05;
  group.add(gimbalHub);

  // ---------------------------------------------------------------------------
  // 4. CENTERPIECE: FOUCAULT PENDULUM & ENGRAVED BRASS COMPASS INLAY
  // ---------------------------------------------------------------------------
  const pitR = ARCH.pendulumPitRadius;

  // Engraved brass compass medallion resting cleanly inside the stone curb
  const compassDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(pitR - 0.18, 64)),
    mats.compassBrassFloor,
  );
  compassDisc.rotation.x = -Math.PI / 2;
  compassDisc.position.y = 0.03;
  compassDisc.receiveShadow = true;
  group.add(compassDisc);

  // Low circular travertine & walnut seating curb around the pendulum pit
  const curbWall = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(pitR + 0.18, pitR + 0.22, 0.34, 48, 1, true)),
    mats.darkStone,
  );
  curbWall.position.y = 0.17;
  group.add(curbWall);

  const curbInnerMat = trackMat(mats.darkStone.clone());
  curbInnerMat.side = THREE.BackSide;
  const curbInnerWall = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(pitR - 0.18, pitR - 0.18, 0.34, 48, 1, true)),
    curbInnerMat,
  );
  curbInnerWall.position.y = 0.17;
  group.add(curbInnerWall);

  const curbCap = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(pitR, 0.19, 12, 56)),
    mats.oak,
  );
  curbCap.rotation.x = Math.PI / 2;
  curbCap.scale.set(1, 1, 0.32);
  curbCap.position.y = 0.34;
  curbCap.receiveShadow = true;
  curbCap.castShadow = true;
  group.add(curbCap);

  // Subtle brass bevel rim around the compass pit edge
  const pitBrassTrim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(pitR - 0.18, 0.022, 8, 56)),
    mats.brushedBrass,
  );
  pitBrassTrim.rotation.x = Math.PI / 2;
  pitBrassTrim.position.y = 0.35;
  group.add(pitBrassTrim);

  // 24 vertical Foucault hour knock-down pegs lining the compass perimeter
  const pegGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.16, 8));
  const pegInst = new THREE.InstancedMesh(pegGeo, mats.brushedBrass, 24);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (pitR - 0.36), 0.11, Math.sin(a) * (pitR - 0.36));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pegInst.setMatrixAt(i, dummy.matrix);
  }
  pegInst.instanceMatrix.needsUpdate = true;
  pegInst.computeBoundingSphere();
  group.add(pegInst);

  // Collision circle for the pendulum stone curb so visitors walk smoothly around it
  colliderCircles.push({ x: 0, z: 0, r: pitR + 0.45 });

  // Animated Pendulum Rig (Precession group -> Swing pivot -> Cable + Composite Brass Bob)
  const pendulumPrecessionGroup = new THREE.Group();
  pendulumPrecessionGroup.position.set(0, apexY - 0.15, 0);
  group.add(pendulumPrecessionGroup);

  const pendulumSwingPivot = new THREE.Group();
  pendulumPrecessionGroup.add(pendulumSwingPivot);

  const cableLength = apexY - 0.15 - 0.62;
  const cableMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.008, 0.008, cableLength, 8)),
    mats.steelCable,
  );
  cableMesh.position.y = -cableLength / 2;
  pendulumSwingPivot.add(cableMesh);

  // Composite multi-part Foucault Brass Bob
  const bobGroup = new THREE.Group();
  bobGroup.position.y = -cableLength;
  pendulumSwingPivot.add(bobGroup);

  const bobCollar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.04, 0.09, 0.16, 18)),
    mats.brushedBrass,
  );
  bobCollar.position.y = 0.24;
  bobGroup.add(bobCollar);

  const bobSphere = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.25, 28, 22)),
    mats.brushedBrass,
  );
  bobSphere.castShadow = true;
  bobGroup.add(bobSphere);

  const bobBand = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.255, 0.022, 10, 32)),
    mats.darkStone,
  );
  bobBand.rotation.x = Math.PI / 2;
  bobGroup.add(bobBand);

  const bobPointer = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.045, 0.28, 16)),
    mats.brushedBrass,
  );
  bobPointer.rotation.x = Math.PI;
  bobPointer.position.y = -0.34;
  bobGroup.add(bobPointer);

  // ---------------------------------------------------------------------------
  // 5. INNER GATHERING RING (Egalitarian Floor Cushions & Quaker Benches)
  // ---------------------------------------------------------------------------
  const woolChoices = [mats.woolMoss, mats.woolOchre, mats.woolSlate, mats.woolOatmeal];
  const cushionCount = 12;
  for (let i = 0; i < cushionCount; i++) {
    const angle = (i / cushionCount) * Math.PI * 2 + Math.PI / 12;
    const cushion = buildFloorCushion(mats, woolChoices[i % woolChoices.length]);
    cushion.position.set(
      Math.cos(angle) * ARCH.gatheringInnerRadius,
      0.015,
      Math.sin(angle) * ARCH.gatheringInnerRadius,
    );
    cushion.rotation.y = -angle - Math.PI / 2;
    group.add(cushion);
  }

  // 8 Curved-arrangement Quaker oak benches (leaving clear cardinal walkways at N, S, E, W)
  const benchAngles = [
    0.38,
    1.18,
    Math.PI / 2 + 0.38,
    Math.PI - 0.38,
    Math.PI + 0.38,
    (3 * Math.PI) / 2 - 0.38,
    (3 * Math.PI) / 2 + 0.38,
    Math.PI * 2 - 0.38,
  ];
  benchAngles.forEach((angle) => {
    const bench = buildQuakerBench(mats);
    const bx = Math.cos(angle) * ARCH.gatheringOuterRadius;
    const bz = Math.sin(angle) * ARCH.gatheringOuterRadius;
    bench.position.set(bx, 0.015, bz);
    // Face directly inward toward the Foucault pendulum
    bench.lookAt(0, 0.015, 0);
    group.add(bench);
    colliderCircles.push({ x: bx, z: bz, r: 0.75 });
  });

  // ---------------------------------------------------------------------------
  // 6. MIDDLE RING: THE STUDY COMMONS (6 Long Cedar Tables + Task Lamps)
  // ---------------------------------------------------------------------------
  // Six well-spaced tables around r = 9.8m keeping East (0) and South (PI/2) aisles generous
  const studyTableAngles = [0.62, 2.08, 2.95, 3.85, 4.92, 5.68];
  studyTableAngles.forEach((angle) => {
    const table = buildStudyTableAssembly(mats, rng);
    const tx = Math.cos(angle) * ARCH.studyRingRadius;
    const tz = Math.sin(angle) * ARCH.studyRingRadius;
    table.position.set(tx, 0, tz);
    // Tangent to the concentric circle (facing inward)
    table.lookAt(0, 0, 0);
    group.add(table);

    // Register soft collision circles along each table's length
    const tangentX = -Math.sin(angle);
    const tangentZ = Math.cos(angle);
    [-1.1, 0, 1.1].forEach((offset) => {
      colliderCircles.push({
        x: tx + tangentX * offset,
        z: tz + tangentZ * offset,
        r: 0.92,
      });
    });

    // Warm task lamp illumination pool centered over each table (intensified dynamically at dusk/night)
    const lampLight = new THREE.PointLight(0xffc985, 0.6, 8.5, 1.7);
    lampLight.position.set(tx, 1.55, tz);
    group.add(lampLight);
    studyLights.push(lampLight);
  });

  // ---------------------------------------------------------------------------
  // 7. OUTER PERIMETER: THE LIVING LIBRARY (Floor-to-Ceiling Shelving & Books)
  // ---------------------------------------------------------------------------
  const bayCount = 24;
  const shelfR = ARCH.rotundaRadius - 0.55;
  const shelfHeight = 6.2;
  const shelfTiers = 7;

  // Pre-collect book transforms so all ~1,400 books render in ONE InstancedMesh draw call
  const bookTransforms: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
  const bookPalette = [
    new THREE.Color('#7a4332'), // Terracotta linen
    new THREE.Color('#46584b'), // Sage cloth
    new THREE.Color('#39475c'), // Deep slate blue
    new THREE.Color('#9c7b4b'), // Warm ochre
    new THREE.Color('#c9bda8'), // Cream parchment
    new THREE.Color('#5c4638'), // Umber leather
    new THREE.Color('#6b3f47'), // Muted burgundy
    new THREE.Color('#4e5457'), // Charcoal cloth
    new THREE.Color('#8c7a65'), // Stone taupe
  ];

  const uprightGeo = trackGeo(new THREE.BoxGeometry(0.46, shelfHeight, 0.065));
  const shelfBoardGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.045, 3.65));

  for (let i = 0; i < bayCount; i++) {
    const angle = (i / bayCount) * Math.PI * 2;
    // Skip bays overlapping the East Hearth portal (near 0 / 2PI) or South Entry doors (near PI/2)
    const distEast = Math.min(Math.abs(angle), Math.abs(angle - Math.PI * 2));
    const distSouth = Math.abs(angle - Math.PI / 2);
    if (distEast < 0.25 || distSouth < 0.25) {
      continue;
    }

    const bayGroup = new THREE.Group();
    bayGroup.position.set(Math.cos(angle) * shelfR, 0, Math.sin(angle) * shelfR);
    bayGroup.rotation.y = -angle;
    group.add(bayGroup);

    // Side vertical oak dividers
    [-1.82, 1.82].forEach((sz) => {
      const upright = new THREE.Mesh(uprightGeo, mats.oak);
      upright.position.set(0, shelfHeight / 2, sz);
      bayGroup.add(upright);
    });

    // Horizontal shelf boards + rolling brass ladder rail at y = 3.2m
    for (let t = 0; t <= shelfTiers; t++) {
      const sy = 0.22 + t * 0.84;
      const board = new THREE.Mesh(shelfBoardGeo, mats.oak);
      board.position.set(0, sy, 0);
      bayGroup.add(board);

      // Populate books on tiers 0..6 (leaving breathing gaps for ceramics and horizontal stacks)
      if (t < shelfTiers) {
        let cursorZ = -1.68;
        while (cursorZ < 1.56) {
          if (rng() < 0.14) {
            cursorZ += 0.14 + rng() * 0.2;
            continue;
          }
          const thick = 0.028 + rng() * 0.042;
          const height = 0.22 + rng() * 0.16;
          const depth = 0.19 + rng() * 0.08;

          const localPos = new THREE.Vector3(
            -0.02 + (rng() - 0.5) * 0.04,
            sy + 0.024 + height / 2,
            cursorZ + thick / 2,
          );
          const worldMat = new THREE.Matrix4();
          bayGroup.updateMatrixWorld(true);

          dummy.position.copy(localPos);
          dummy.rotation.set((rng() - 0.5) * 0.07, 0, 0);
          dummy.scale.set(depth, height, thick);
          dummy.updateMatrix();
          worldMat.multiplyMatrices(bayGroup.matrixWorld, dummy.matrix);

          const col = bookPalette[Math.floor(rng() * bookPalette.length)]
            .clone()
            .offsetHSL((rng() - 0.5) * 0.03, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.07);

          bookTransforms.push({ matrix: worldMat, color: col });
          cursorZ += thick + 0.008;
        }
      }
    }

    // Brass rolling library rail
    const rail = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 3.68, 8)),
      mats.brushedBrass,
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.set(-0.28, 3.35, 0);
    bayGroup.add(rail);
  }

  // Create single InstancedMesh for all Living Library books
  const bookGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const bookMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const bookInst = new THREE.InstancedMesh(bookGeo, bookMat, bookTransforms.length);
  bookTransforms.forEach((b, idx) => {
    bookInst.setMatrixAt(idx, b.matrix);
    bookInst.setColorAt(idx, b.color);
  });
  bookInst.instanceMatrix.needsUpdate = true;
  if (bookInst.instanceColor) bookInst.instanceColor.needsUpdate = true;
  bookInst.computeBoundingSphere();
  group.add(bookInst);

  // Two leaning oak rolling library ladders at NW and NE
  [-2.35, -0.78].forEach((angle) => {
    const ladder = new THREE.Group();
    const railH = 3.5;
    [-0.22, 0.22].forEach((lx) => {
      const stile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, railH, 0.06)), mats.darkWalnut);
      stile.position.set(lx, railH / 2, 0);
      ladder.add(stile);
    });
    for (let r = 0; r < 9; r++) {
      const rung = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8)), mats.oak);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.35 + r * 0.34, 0);
      ladder.add(rung);
    }
    ladder.position.set(Math.cos(angle) * (shelfR - 0.58), 0, Math.sin(angle) * (shelfR - 0.58));
    ladder.lookAt(0, 0, 0);
    ladder.rotation.x = -0.16;
    group.add(ladder);
  });

  // Quiet Reading Alcove armchairs & side tables in front of the 6 Living Library bays
  const alcoveItems = INSPECTABLES.filter((item) => item.kind === 'library');
  alcoveItems.forEach((item, idx) => {
    const angle = Math.atan2(item.position[2], item.position[0]);
    const chairR = ARCH.libraryInnerRadius - 0.25;
    const armchair = buildReadingArmchair(mats, woolChoices[(idx + 1) % woolChoices.length]);
    const cx = Math.cos(angle) * chairR;
    const cz = Math.sin(angle) * chairR;
    armchair.position.set(cx, 0, cz);
    armchair.lookAt(0, 0, 0);
    armchair.rotation.y += 0.28;
    group.add(armchair);
    colliderCircles.push({ x: cx, z: cz, r: 0.65 });

    // Small round cedar side table beside armchair
    const sideAngle = angle + 0.085;
    const sideTable = new THREE.Group();
    const sTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.035, 18)), mats.cedar);
    sTop.position.y = 0.52;
    sideTable.add(sTop);
    const sLeg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.045, 0.5, 10)), mats.oak);
    sLeg.position.y = 0.25;
    sideTable.add(sLeg);
    const sBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 14)), mats.oak);
    sBase.position.y = 0.015;
    sideTable.add(sBase);
    sideTable.position.set(Math.cos(sideAngle) * chairR, 0, Math.sin(sideAngle) * chairR);
    group.add(sideTable);
  });

  // ---------------------------------------------------------------------------
  // 8. INTERACTIVE RAYCAST PROXIES & SUBTLE BRASS ARCHITECTURAL BEACONS
  // ---------------------------------------------------------------------------
  interface BeaconRef {
    id: string;
    ring: THREE.Mesh;
    core: THREE.Mesh;
    baseY: number;
  }
  const beacons: BeaconRef[] = [];

  const beaconRingGeo = trackGeo(new THREE.RingGeometry(0.14, 0.18, 24));
  const beaconCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.065, 0));

  INSPECTABLES.forEach((item) => {
    // Dedicated invisible hit volume on layer 1 for effortless clicking
    const proxySize: [number, number, number] =
      item.kind === 'library' ? [2.8, 3.0, 2.8] : [2.6, 2.2, 2.6];
    const proxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const proxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(...proxySize)), proxyMat);
    proxy.position.set(...item.position);
    proxy.layers.enable(1);
    proxy.userData = { inspectId: item.id, title: item.title, kicker: item.kicker };
    group.add(proxy);
    interactables.push(proxy);

    // Subtle floating brushed-brass geometric marker indicating an inspectable station
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd8b56c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const coreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6c884,
        emissive: 0xc99c4a,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.85,
      }),
    );

    const ring = new THREE.Mesh(beaconRingGeo, ringMat);
    const core = new THREE.Mesh(beaconCoreGeo, coreMat);
    const markerY = item.kind === 'library' ? 2.15 : item.id === 'arch-pendulum' ? 1.95 : 1.65;
    // Offset slightly inward for library shelves so markers float cleanly in front of books
    let mx = item.position[0];
    let mz = item.position[2];
    if (item.kind === 'library') {
      const dist = Math.hypot(mx, mz);
      const scale = (dist - 0.9) / dist;
      mx *= scale;
      mz *= scale;
    }

    ring.position.set(mx, markerY, mz);
    ring.lookAt(0, markerY, 0);
    core.position.set(mx, markerY, mz);
    group.add(ring);
    group.add(core);
    beacons.push({ id: item.id, ring, core, baseY: markerY });
  });

  // Pendulum physics update: T = 2*PI*sqrt(L/g) ≈ 7.1s, gentle precession visibly coupled to time
  const omega = Math.sqrt(9.81 / cableLength);
  const maxSwingAngle = 0.145; // ~1.95m swing radius inside the 2.35m pit

  const updatePendulum = (elapsedSeconds: number, timeOfDayHours: number) => {
    const swingAngle = Math.sin(elapsedSeconds * omega) * maxSwingAngle;
    // Precession rotates slowly in real time + advances with the interactive solar clock (~10.6°/hour at 45°N)
    const precessionRad =
      -((timeOfDayHours * 10.6 * Math.PI) / 180) - elapsedSeconds * 0.008;
    pendulumPrecessionGroup.rotation.y = precessionRad;
    pendulumSwingPivot.rotation.z = swingAngle;

    const deg = (((-precessionRad * 180) / Math.PI) % 360 + 360) % 360;
    return {
      precessionDeg: deg,
      swingPhase: Math.cos(elapsedSeconds * omega),
    };
  };

  const updateHotspotBeacons = (elapsedSeconds: number, hoveredId: string | null) => {
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      const isHovered = b.id === hoveredId;
      const bob = Math.sin(elapsedSeconds * 1.4 + i * 0.9) * 0.045;
      b.core.position.y = b.baseY + bob;
      b.ring.position.y = b.baseY + bob;
      b.core.rotation.y = elapsedSeconds * (isHovered ? 1.8 : 0.45) + i;
      const targetScale = isHovered ? 1.38 : 1.0;
      b.ring.scale.setScalar(targetScale);
      b.core.scale.setScalar(targetScale);
      const rMat = b.ring.material as THREE.MeshBasicMaterial;
      rMat.opacity = isHovered ? 0.98 : 0.58;
    }
  };

  return {
    group,
    interactables,
    studyLights,
    colliderCircles,
    colliderBoxes,
    updatePendulum,
    updateHotspotBeacons,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
