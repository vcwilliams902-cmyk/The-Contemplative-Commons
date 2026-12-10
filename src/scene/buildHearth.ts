import * as THREE from 'three';
import { ARCH } from '../data/blueprintData';
import type { MaterialLibrary } from './materials';
import type { ColliderBox } from './buildRotunda';

export interface HearthBuildResult {
  group: THREE.Group;
  pendantLights: THREE.PointLight[];
  colliderBoxes: ColliderBox[];
  dispose: () => void;
}

function buildDiningChair(mats: MaterialLibrary): THREE.Group {
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.44), mats.oak);
  seat.position.y = 0.45;
  seat.castShadow = true;
  chair.add(seat);

  const legGeo = new THREE.CylinderGeometry(0.018, 0.015, 0.45, 8);
  [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ].forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, mats.cedar);
    leg.position.set(x, 0.225, z);
    chair.add(leg);
  });

  [-0.18, 0.18].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.44, 8), mats.cedar);
    post.position.set(x, 0.66, -0.19);
    chair.add(post);
  });

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.03), mats.oak);
  back.position.set(0, 0.79, -0.2);
  chair.add(back);

  return chair;
}

function buildPottedPlant(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.18, 0.42, 16),
    mats.ceramicTerracotta,
  );
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14), mats.darkWalnut);
  soil.position.y = 0.4;
  g.add(soil);

  // Multi-stem indoor olive / ficus branches with layered foliage clusters
  const stemSpecs: [number, number, number, number][] = [
    [0, 0, 0.95, 0.06],
    [-0.06, 0.04, 0.78, -0.22],
    [0.07, -0.05, 0.84, 0.24],
  ];
  stemSpecs.forEach(([sx, sz, h, tilt], idx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, h, 7), mats.darkWalnut);
    stem.position.set(sx, 0.4 + h / 2, sz);
    stem.rotation.z = tilt;
    g.add(stem);

    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + idx * 0.03, 1), mats.foliageLeaf);
    canopy.position.set(sx - tilt * 0.35, 0.4 + h, sz);
    canopy.scale.set(1.1, 0.85, 1.0);
    g.add(canopy);
  });

  return g;
}

export function buildHearth(mats: MaterialLibrary): HearthBuildResult {
  const group = new THREE.Group();
  const pendantLights: THREE.PointLight[] = [];
  const colliderBoxes: ColliderBox[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  const xStart = ARCH.hearthStartX + 0.85;
  const xEnd = ARCH.hearthEndX;
  const lenX = xEnd - xStart;
  const midX = (xStart + xEnd) / 2;
  const halfZ = ARCH.hearthHalfWidthZ;
  const fullZ = halfZ * 2;
  const ceilY = ARCH.hearthCeilingY;

  // ---------------------------------------------------------------------------
  // 1. FLOOR, CEILING & TIMBER BEAMS
  // ---------------------------------------------------------------------------
  // Oak floor extends slightly west into the archway threshold to bridge cleanly with stone floor
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(lenX + 1.1, fullZ + 0.4)), mats.oak);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(midX - 0.35, 0.012, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // Ceiling starts cleanly flush behind the East archway lintel wall (x = 15.85)
  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(lenX + 0.2, fullZ + 0.4)), mats.limePlaster);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(midX, ceilY, 0);
  group.add(ceiling);

  // Exposed cedar ceiling rafters running north-south
  for (let bx = xStart + 0.9; bx < xEnd - 0.5; bx += 1.85) {
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.28, fullZ)), mats.cedar);
    beam.position.set(bx, ceilY - 0.14, 0);
    group.add(beam);
  }

  // ---------------------------------------------------------------------------
  // 2. RAMMED-EARTH PERIMETER WALLS WITH SUNLIT CLERESTORY & GARDEN WINDOWS
  // ---------------------------------------------------------------------------
  // North & South walls: solid rammed earth up to y = 3.4m, sunlit clerestory glazing from 3.4m..4.95m
  [-halfZ, halfZ].forEach((wz) => {
    const lowerWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(lenX + 0.4, 3.4, 0.42)), mats.rammedEarth);
    lowerWall.position.set(midX, 1.7, wz);
    lowerWall.receiveShadow = true;
    group.add(lowerWall);

    const upperHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lenX + 0.4, ceilY - 4.95, 0.42)),
      mats.rammedEarth,
    );
    upperHeader.position.set(midX, 4.95 + (ceilY - 4.95) / 2, wz);
    group.add(upperHeader);

    // Clerestory cedar mullions & clear glass pane
    const glassPane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(lenX, 1.55, 0.04)), mats.glassClear);
    glassPane.position.set(midX, 4.18, wz);
    group.add(glassPane);

    for (let mx = xStart + 0.4; mx <= xEnd; mx += 2.2) {
      const mullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.6, 0.24)), mats.cedar);
      mullion.position.set(mx, 4.18, wz);
      group.add(mullion);
    }

    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(lenX + 0.2, 0.1, 0.48)), mats.cedar);
    sill.position.set(midX, 3.42, wz);
    group.add(sill);
  });

  // East Endwall (x = xEnd): large sunlit garden-facing window bays framed in rammed earth & cedar
  const eastWainscot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 1.05, fullZ + 0.4)), mats.rammedEarth);
  eastWainscot.position.set(xEnd, 0.525, 0);
  group.add(eastWainscot);

  const eastHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, ceilY - 4.65, fullZ + 0.4)),
    mats.rammedEarth,
  );
  eastHeader.position.set(xEnd, 4.65 + (ceilY - 4.65) / 2, 0);
  group.add(eastHeader);

  [-halfZ + 0.65, halfZ - 0.65].forEach((pz) => {
    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, ceilY, 1.3)), mats.rammedEarth);
    pier.position.set(xEnd, ceilY / 2, pz);
    group.add(pier);
  });

  // Tall cedar-mullioned East glass facade
  const eastGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 3.6, fullZ - 2.6)), mats.glassClear);
  eastGlass.position.set(xEnd, 2.85, 0);
  group.add(eastGlass);

  [-2.6, 0, 2.6].forEach((mz) => {
    const mullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 3.65, 0.12)), mats.cedar);
    mullion.position.set(xEnd, 2.85, mz);
    group.add(mullion);
  });
  const eastTransom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.12, fullZ - 2.4)), mats.cedar);
  eastTransom.position.set(xEnd, 3.45, 0);
  group.add(eastTransom);

  // West Bulkhead flanks sealing the Hearth wing cleanly to the Rotunda exterior on either side of the archway
  [-3.95, 3.95].forEach((fz) => {
    const flank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, ceilY, 3.1)), mats.rammedEarth);
    flank.position.set(xStart + 0.4, ceilY / 2, fz);
    group.add(flank);
  });

  // ---------------------------------------------------------------------------
  // 3. LONG COMMUNAL OAK TABLE & SHARED TEA SERVICE
  // ---------------------------------------------------------------------------
  const tableX = 22.3;
  const tableLen = 5.6;
  const tableW = 1.38;
  const tableH = 0.76;

  const commTable = new THREE.Group();
  commTable.position.set(tableX, 0, 0.1);
  group.add(commTable);

  const tabletop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tableLen, 0.075, tableW)), mats.cedar);
  tabletop.position.y = tableH;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  commTable.add(tabletop);

  // Woven oatmeal linen table runner
  const runner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tableLen - 0.5, 0.012, 0.42)), mats.woolOatmeal);
  runner.position.y = tableH + 0.044;
  commTable.add(runner);

  // Heavy oak trestle legs
  [-tableLen * 0.38, 0, tableLen * 0.38].forEach((lx) => {
    [-tableW * 0.36, tableW * 0.36].forEach((lz) => {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, tableH - 0.04, 0.1)), mats.oak);
      leg.position.set(lx, (tableH - 0.04) / 2, lz);
      leg.castShadow = true;
      commTable.add(leg);
    });
  });

  // Tea service tray, stoneware teapot, ceramic cups & bowls on the communal table
  const tray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.025, 0.42)), mats.darkWalnut);
  tray.position.set(-0.6, tableH + 0.055, 0);
  commTable.add(tray);

  const teapot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 16, 14)), mats.ceramicTerracotta);
  teapot.scale.set(1, 0.85, 1);
  teapot.position.set(-0.72, tableH + 0.15, 0);
  commTable.add(teapot);

  const teapotLid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 12)), mats.darkWalnut);
  teapotLid.position.set(-0.72, tableH + 0.24, 0);
  commTable.add(teapotLid);

  // Ceramic teacups & fruit bowl
  const cupOffsets: [number, number][] = [
    [-0.45, -0.09],
    [-0.42, 0.08],
    [0.85, 0.22],
    [1.45, -0.25],
    [-1.75, 0.18],
  ];
  cupOffsets.forEach(([cx, cz]) => {
    const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.032, 0.075, 12)), mats.ceramicCream);
    cup.position.set(cx, tableH + 0.085, cz);
    commTable.add(cup);
  });

  const fruitBowl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.19, 0.11, 0.09, 18)),
    mats.ceramicCream,
  );
  fruitBowl.position.set(0.45, tableH + 0.09, 0);
  commTable.add(fruitBowl);

  // 8 Wooden chairs along the sides + 2 at the table ends
  [-2.0, -0.7, 0.7, 2.0].forEach((cx) => {
    const cNorth = buildDiningChair(mats);
    cNorth.position.set(cx, 0, -0.88);
    commTable.add(cNorth);

    const cSouth = buildDiningChair(mats);
    cSouth.position.set(cx, 0, 0.88);
    cSouth.rotation.y = Math.PI;
    commTable.add(cSouth);
  });

  // Collision box around the communal table & chairs
  colliderBoxes.push({
    minX: tableX - tableLen / 2 - 0.55,
    maxX: tableX + tableLen / 2 + 0.55,
    minZ: 0.1 - tableW / 2 - 0.65,
    maxZ: 0.1 + tableW / 2 + 0.65,
  });

  // Three warm woven-linen pendant lanterns suspended above the communal table
  [-1.75, 0, 1.75].forEach((px) => {
    const cordH = ceilY - 2.38;
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, cordH, 6)), mats.darkStone);
    cord.position.set(tableX + px, 2.38 + cordH / 2, 0.1);
    group.add(cord);

    const domeShade = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.13, 0.34, 0.28, 20, 1, true)),
      mats.pendantShade,
    );
    domeShade.position.set(tableX + px, 2.28, 0.1);
    group.add(domeShade);

    const brassCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.13, 0.07, 14)), mats.brushedBrass);
    brassCap.position.set(tableX + px, 2.45, 0.1);
    group.add(brassCap);

    const pLight = new THREE.PointLight(0xffcb88, 1.1, 10, 1.6);
    pLight.position.set(tableX + px, 2.08, 0.1);
    group.add(pLight);
    pendantLights.push(pLight);
  });

  // ---------------------------------------------------------------------------
  // 4. SUNLIT KITCHEN TEA COUNTER & MUTUAL AID PANTRY (North & South Walls)
  // ---------------------------------------------------------------------------
  const counterLen = 8.4;
  const counterX = 22.3;
  const counterZ = -halfZ + 0.68;

  const cabinetry = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(counterLen, 0.88, 0.78)), mats.oak);
  cabinetry.position.set(counterX, 0.44, counterZ);
  cabinetry.receiveShadow = true;
  group.add(cabinetry);

  const countertop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(counterLen + 0.06, 0.055, 0.84)),
    mats.hearthCounterStone,
  );
  countertop.position.set(counterX, 0.908, counterZ);
  countertop.receiveShadow = true;
  group.add(countertop);

  // Brass cabinet drawer pulls
  for (let dx = counterX - 3.4; dx <= counterX + 3.4; dx += 1.13) {
    const pull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.018, 0.03)), mats.brushedBrass);
    pull.position.set(dx, 0.74, counterZ + 0.41);
    group.add(pull);
  }

  // Inset ceramic sink + arched brass faucet
  const sinkBasin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.02, 0.48)), mats.darkStone);
  sinkBasin.position.set(counterX - 1.5, 0.935, counterZ);
  group.add(sinkBasin);

  const faucetPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.02, 0.34, 10)), mats.brushedBrass);
  faucetPost.position.set(counterX - 1.5, 1.1, counterZ - 0.28);
  group.add(faucetPost);

  const faucetSpout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 10)), mats.brushedBrass);
  faucetSpout.rotation.x = Math.PI / 2;
  faucetSpout.position.set(counterX - 1.5, 1.26, counterZ - 0.18);
  group.add(faucetSpout);

  // Cast-iron tea kettle & wooden cutting board on counter
  const kettle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 16, 14)), mats.darkStone);
  kettle.scale.set(1, 0.78, 1);
  kettle.position.set(counterX + 1.2, 1.03, counterZ);
  group.add(kettle);

  const kettleHandle = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.11, 0.012, 8, 16, Math.PI)),
    mats.brushedBrass,
  );
  kettleHandle.position.set(counterX + 1.2, 1.12, counterZ);
  group.add(kettleHandle);

  // Two open cedar wall shelves above the kitchen counter holding tea canisters & ceramic mugs
  [1.75, 2.38].forEach((sy) => {
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.045, 0.32)), mats.cedar);
    shelf.position.set(counterX, sy, -halfZ + 0.36);
    group.add(shelf);
  });

  // Ceramic canisters and glass jars along the kitchen shelves
  for (let j = 0; j < 11; j++) {
    const jx = counterX - 3.1 + j * 0.62;
    const jarMat = j % 3 === 0 ? mats.ceramicCream : j % 3 === 1 ? mats.ceramicTerracotta : mats.woolMoss;
    const jar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.16 + (j % 3) * 0.04, 12)),
      jarMat,
    );
    jar.position.set(jx, 1.86 + (j % 2) * 0.63, -halfZ + 0.36);
    group.add(jar);
  }

  colliderBoxes.push({
    minX: counterX - counterLen / 2 - 0.3,
    maxX: counterX + counterLen / 2 + 0.3,
    minZ: -halfZ,
    maxZ: counterZ + 0.75,
  });

  // South Wall Mutual Aid Pantry Credenza & Potted Olive Trees
  const pantryX = 22.3;
  const pantryZ = halfZ - 0.52;
  const pantryFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 1.65, 0.56)), mats.oak);
  pantryFrame.position.set(pantryX, 0.825, pantryZ);
  group.add(pantryFrame);

  // Woven mutual-aid provision baskets atop the pantry credenza
  [-1.7, -0.55, 0.6, 1.75].forEach((bx, idx) => {
    const basket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.75, 0.28, 0.42)),
      idx % 2 === 0 ? mats.woolOchre : mats.woolOatmeal,
    );
    basket.position.set(pantryX + bx, 1.79, pantryZ);
    group.add(basket);
  });

  colliderBoxes.push({
    minX: pantryX - 2.8,
    maxX: pantryX + 2.8,
    minZ: pantryZ - 0.65,
    maxZ: halfZ,
  });

  // Lush potted greenery framing the sunlit East garden windows
  [
    [xEnd - 0.9, -3.5],
    [xEnd - 0.9, 3.5],
    [xStart + 1.5, -4.1],
    [xStart + 1.5, 4.1],
  ].forEach(([px, pz]) => {
    const plant = buildPottedPlant(mats);
    plant.position.set(px, 0.012, pz);
    group.add(plant);
  });

  return {
    group,
    pendantLights,
    colliderBoxes,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
    },
  };
}
