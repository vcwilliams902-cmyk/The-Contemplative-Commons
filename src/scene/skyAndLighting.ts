import * as THREE from 'three';
import { ARCH } from '../data/blueprintData';
import type { MaterialLibrary } from './materials';

export interface SkyLightingRig {
  update: (timeOfDayHours: number, elapsedSeconds: number) => void;
  dispose: () => void;
}

const SKY_VERTEX_SHADER = `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAGMENT_SHADER = `
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uStarIntensity;
uniform float uSunDiscIntensity;
uniform float uTime;

varying vec3 vWorldPos;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec3 dir = normalize(vWorldPos);
  float h = clamp(dir.y, 0.0, 1.0);

  // Smooth atmospheric gradient from horizon to oculus zenith
  vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.58));

  // Subtle soft cirrus cloud wisps
  float cloudAngle = atan(dir.z, dir.x);
  float cloudWave =
    sin(dir.x * 5.0 + uTime * 0.015) * cos(dir.z * 4.2 - uTime * 0.01) +
    0.5 * sin(cloudAngle * 3.0 + h * 9.0 + uTime * 0.02);
  float cloudMask = smoothstep(0.35, 0.95, cloudWave) * smoothstep(0.1, 0.5, h) * (1.0 - uStarIntensity * 0.85);
  sky = mix(sky, mix(uHorizonColor, vec3(1.0, 0.97, 0.92), 0.65), cloudMask * 0.16);

  // Solar halo & disc visible through oculus and clerestory glass
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  float sunGlow = pow(sunDot, 12.0) * 0.35 + pow(sunDot, 140.0) * 0.85;
  sky += uSunColor * sunGlow * uSunDiscIntensity;

  // Crisp procedural starfield emerging overhead at twilight & night
  if (uStarIntensity > 0.01 && dir.y > 0.04) {
    vec3 starGrid = floor(dir * 260.0);
    float rnd = hash31(starGrid);
    if (rnd > 0.9945) {
      float twinkle = 0.7 + 0.3 * sin(uTime * (1.5 + fract(rnd * 91.7) * 3.0) + rnd * 60.0);
      float brightness = smoothstep(0.9945, 0.9998, rnd) * twinkle * uStarIntensity * smoothstep(0.04, 0.25, dir.y);
      vec3 starTint = mix(vec3(0.82, 0.89, 1.0), vec3(1.0, 0.92, 0.78), fract(rnd * 37.0));
      sky += starTint * brightness * 1.35;
    }
  }

  gl_FragColor = vec4(sky, 1.0);
}
`;

const SHAFT_VERTEX_SHADER = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const SHAFT_FRAGMENT_SHADER = `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  // Soft vertical falloff from oculus lip down to the pendulum floor
  float vertical = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
  // Edge softness so the sunbeam feels atmospheric rather than geometric
  float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.5);
  float alpha = vertical * fresnel * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
}
`;

interface SkyKeyframe {
  hour: number;
  zenith: THREE.Color;
  horizon: THREE.Color;
  sunColor: THREE.Color;
  fog: THREE.Color;
}

const KEYFRAMES: SkyKeyframe[] = [
  {
    hour: 0,
    zenith: new THREE.Color('#090d1a'),
    horizon: new THREE.Color('#141c2e'),
    sunColor: new THREE.Color('#8ea8d6'),
    fog: new THREE.Color('#131824'),
  },
  {
    hour: 5.5,
    zenith: new THREE.Color('#1f2c4d'),
    horizon: new THREE.Color('#c78161'),
    sunColor: new THREE.Color('#ffaf74'),
    fog: new THREE.Color('#3b373c'),
  },
  {
    hour: 8.5,
    zenith: new THREE.Color('#4a7eb5'),
    horizon: new THREE.Color('#e6d5bc'),
    sunColor: new THREE.Color('#ffebd0'),
    fog: new THREE.Color('#cfc6b8'),
  },
  {
    hour: 12.5,
    zenith: new THREE.Color('#3d74b0'),
    horizon: new THREE.Color('#dce5ee'),
    sunColor: new THREE.Color('#fff6e8'),
    fog: new THREE.Color('#d8d3c9'),
  },
  {
    hour: 17.5,
    zenith: new THREE.Color('#3c5582'),
    horizon: new THREE.Color('#e29a62'),
    sunColor: new THREE.Color('#ffb56e'),
    fog: new THREE.Color('#b8987a'),
  },
  {
    hour: 20.0,
    zenith: new THREE.Color('#11182c'),
    horizon: new THREE.Color('#3d3547'),
    sunColor: new THREE.Color('#8fa9d8'),
    fog: new THREE.Color('#1e1e29'),
  },
  {
    hour: 24.0,
    zenith: new THREE.Color('#090d1a'),
    horizon: new THREE.Color('#141c2e'),
    sunColor: new THREE.Color('#8ea8d6'),
    fog: new THREE.Color('#131824'),
  },
];

export function createSkyAndLighting(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  studyLights: THREE.PointLight[],
  pendantLights: THREE.PointLight[],
  isSoftwareGl: boolean,
): SkyLightingRig {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // 1. Procedural Sky Dome (visible directly through Oculus and Hearth clerestories)
  const skyGeo = new THREE.SphereGeometry(92, 32, 24);
  disposableGeos.push(skyGeo);

  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color('#3d74b0') },
      uHorizonColor: { value: new THREE.Color('#dce5ee') },
      uSunDir: { value: new THREE.Vector3(0.3, 0.85, 0.3).normalize() },
      uSunColor: { value: new THREE.Color('#fff4e0') },
      uStarIntensity: { value: 0.0 },
      uSunDiscIntensity: { value: 1.0 },
      uTime: { value: 0 },
    },
  });
  disposableMats.push(skyMat);

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Subtle atmospheric fog matching outdoor horizon outside the Hearth windows
  const fog = new THREE.FogExp2(0xd8d3c9, 0.0085);
  scene.fog = fog;

  // 2. Primary Solar / Lunar Directional Key Light
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sunLight.position.set(12, 26, 8);
  sunLight.target.position.set(0, 0, 0);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 32;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 3. Cool Sky / Warm Timber-Stone Bounce HemisphereLight (never flat white AmbientLight)
  const hemiLight = new THREE.HemisphereLight(0xb9d4f2, 0x8a6d52, 0.95);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  // 4. Soft Indirect Oculus Skylight Fill inside the rotunda dome
  const oculusFill = new THREE.PointLight(0xfff2e0, 1.8, 28, 1.35);
  oculusFill.position.set(0, 11.4, 0);
  scene.add(oculusFill);

  // 5. Soft Sunlit Clerestory Fill inside the Adjacent Hearth
  const hearthSunFill = new THREE.PointLight(0xfff0d9, 1.3, 20, 1.4);
  hearthSunFill.position.set(23.5, 4.3, 0);
  scene.add(hearthSunFill);

  // 6. Volumetric Oculus Sunbeam Shaft (angles gently with the solar arc)
  const shaftGeo = new THREE.CylinderGeometry(
    ARCH.oculusRadius * 0.92,
    ARCH.oculusRadius * 1.48,
    13.8,
    36,
    1,
    true,
  );
  disposableGeos.push(shaftGeo);

  const shaftMat = new THREE.ShaderMaterial({
    vertexShader: SHAFT_VERTEX_SHADER,
    fragmentShader: SHAFT_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#ffe9c4') },
      uOpacity: { value: 0.14 },
    },
  });
  disposableMats.push(shaftMat);

  const sunShaft = new THREE.Mesh(shaftGeo, shaftMat);
  sunShaft.position.set(0, 7.1, 0);
  sunShaft.renderOrder = 3;
  scene.add(sunShaft);

  // 7. Gentle Sunlit Dust Motes drifting lazily in the Oculus Light Column
  const moteCount = 110;
  const motePositions = new Float32Array(moteCount * 3);
  const moteBase = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = Math.sqrt((i + 0.5) / moteCount) * 3.4;
    const x = Math.cos(angle) * radius;
    const y = 0.8 + ((i * 37) % 100) * 0.12;
    const z = Math.sin(angle) * radius;
    motePositions[i * 3] = x;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = z;
    moteBase[i * 3] = x;
    moteBase[i * 3 + 1] = y;
    moteBase[i * 3 + 2] = z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  disposableGeos.push(moteGeo);

  const moteMat = new THREE.PointsMaterial({
    color: 0xffe8c2,
    size: 0.055,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposableMats.push(moteMat);

  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // Reusable scratch objects (zero GC in animation loop)
  const _zenith = new THREE.Color();
  const _horizon = new THREE.Color();
  const _sunCol = new THREE.Color();
  const _fogCol = new THREE.Color();
  const _sunDir = new THREE.Vector3();

  const update = (timeOfDayHours: number, elapsedSeconds: number) => {
    const h = ((timeOfDayHours % 24) + 24) % 24;

    // Interpolate sky keyframes
    let k0 = KEYFRAMES[0];
    let k1 = KEYFRAMES[1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
        k0 = KEYFRAMES[i];
        k1 = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.hour - k0.hour);
    const t = THREE.MathUtils.smoothstep((h - k0.hour) / span, 0, 1);

    _zenith.copy(k0.zenith).lerp(k1.zenith, t);
    _horizon.copy(k0.horizon).lerp(k1.horizon, t);
    _sunCol.copy(k0.sunColor).lerp(k1.sunColor, t);
    _fogCol.copy(k0.fog).lerp(k1.fog, t);

    // Solar arc: rises East (+X) around 06:00, peaks high South (+Z) around 12:30, sets West (-X) around 19:00
    const sunProgress = (h - 6.0) / 13.0; // 0 at dawn, 0.5 at solar noon, 1 at dusk
    const elevation = Math.sin(THREE.MathUtils.clamp(sunProgress, 0, 1) * Math.PI) * 1.18 + 0.05;
    const azimuth = (sunProgress - 0.5) * Math.PI * 1.15;

    const isDay = h > 5.4 && h < 19.4;
    const daylightFactor = THREE.MathUtils.smoothstep(Math.sin(THREE.MathUtils.clamp(sunProgress, 0, 1) * Math.PI), 0.0, 0.35);
    const goldenHourFactor =
      Math.exp(-Math.pow((h - 6.8) / 1.4, 2)) + Math.exp(-Math.pow((h - 17.6) / 1.4, 2));
    const nightFactor = 1.0 - THREE.MathUtils.clamp(daylightFactor * 1.35, 0, 1);

    if (isDay) {
      _sunDir.set(
        -Math.sin(azimuth) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(azimuth) * Math.cos(elevation) * 0.65,
      ).normalize();
    } else {
      // Soft high moonlight descending through the oculus at night
      _sunDir.set(-0.22, 0.92, -0.3).normalize();
    }

    // Update sky dome shader uniforms
    skyMat.uniforms.uZenithColor.value.copy(_zenith);
    skyMat.uniforms.uHorizonColor.value.copy(_horizon);
    skyMat.uniforms.uSunDir.value.copy(_sunDir);
    skyMat.uniforms.uSunColor.value.copy(_sunCol);
    skyMat.uniforms.uStarIntensity.value = nightFactor;
    skyMat.uniforms.uSunDiscIntensity.value = isDay ? 1.0 : 0.35;
    skyMat.uniforms.uTime.value = elapsedSeconds;

    fog.color.copy(_fogCol);

    // Update directional light position & intensity
    sunLight.position.copy(_sunDir).multiplyScalar(32);
    sunLight.color.copy(_sunCol);
    sunLight.intensity = isDay ? 0.55 + daylightFactor * 2.15 : 0.38;

    // Warm/cool hemisphere fill calibrated so interior timber & shelves remain legible even at night
    hemiLight.color.copy(_zenith).lerp(new THREE.Color('#c8dcf2'), 0.35);
    hemiLight.groundColor.set(nightFactor > 0.5 ? '#4c3a2b' : '#8d7055');
    hemiLight.intensity = 0.42 + daylightFactor * 0.72;

    // Oculus interior bounce light
    oculusFill.color.copy(_sunCol).lerp(new THREE.Color('#fff5e4'), 0.35);
    oculusFill.intensity = 0.55 + daylightFactor * 1.65;

    // Hearth clerestory daylight fill
    hearthSunFill.color.copy(_sunCol);
    hearthSunFill.intensity = 0.25 + daylightFactor * 1.35;

    // Angle & tint the volumetric oculus sunbeam shaft
    const shaftTiltX = THREE.MathUtils.clamp(-_sunDir.z * 0.45, -0.35, 0.35);
    const shaftTiltZ = THREE.MathUtils.clamp(_sunDir.x * 0.45, -0.35, 0.35);
    sunShaft.rotation.set(shaftTiltX, 0, shaftTiltZ);
    sunShaft.position.set(-_sunDir.x * 2.6, 7.0, -_sunDir.z * 2.6);
    shaftMat.uniforms.uColor.value.copy(_sunCol);
    shaftMat.uniforms.uOpacity.value = isDay
      ? 0.07 + daylightFactor * 0.08 + goldenHourFactor * 0.07
      : 0.045;

    // Warm Study Commons task lamps & Hearth pendants brighten automatically at dusk/night
    const lampWarmth = 0.32 + nightFactor * 1.45 + goldenHourFactor * 0.55;
    for (let i = 0; i < studyLights.length; i++) {
      studyLights[i].intensity = lampWarmth * 1.15;
    }
    for (let i = 0; i < pendantLights.length; i++) {
      pendantLights[i].intensity = 0.55 + nightFactor * 1.25 + goldenHourFactor * 0.45;
    }
    mats.lampShade.emissiveIntensity = 0.22 + nightFactor * 0.95 + goldenHourFactor * 0.4;
    mats.pendantShade.emissiveIntensity = 0.28 + nightFactor * 0.9 + goldenHourFactor * 0.35;

    // Drift dust motes softly through the oculus column
    const posAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < moteCount; i++) {
      const idx = i * 3;
      arr[idx] = moteBase[idx] + Math.sin(elapsedSeconds * 0.28 + i) * 0.22;
      arr[idx + 1] = moteBase[idx + 1] + Math.cos(elapsedSeconds * 0.22 + i * 1.3) * 0.16;
      arr[idx + 2] = moteBase[idx + 2] + Math.sin(elapsedSeconds * 0.25 + i * 0.7) * 0.22;
    }
    posAttr.needsUpdate = true;
    moteMat.opacity = isDay ? 0.18 + daylightFactor * 0.22 + goldenHourFactor * 0.15 : 0.09;
  };

  return {
    update,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
