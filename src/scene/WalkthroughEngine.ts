import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ARCH,
  TOUR_STOPS,
  getZoneAt,
  type ZoneId,
} from '../data/blueprintData';
import { createMaterialLibrary } from './materials';
import { buildRotunda } from './buildRotunda';
import { buildHearth } from './buildHearth';
import { createSkyAndLighting } from './skyAndLighting';
import { AcousticEngine } from '../audio/acousticEngine';

export interface EngineCallbacks {
  onZoneChange: (zone: ZoneId) => void;
  onHoverChange: (hovered: { id: string; title: string; kicker: string } | null) => void;
  onSelectInspectable: (id: string) => void;
  onPointerLockChange: (locked: boolean) => void;
  onPrecessionUpdate: (deg: number) => void;
  onContextLost: (lost: boolean) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class WalkthroughEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Player spatial state (first-person yaw/pitch Euler 'YXZ')
  private playerPos = new THREE.Vector3(...TOUR_STOPS[0].position);
  private yaw = 0;
  private pitch = 0.08;
  private velocity = new THREE.Vector3();
  private walkBobPhase = 0;
  private keys = new Set<string>();
  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isPointerLocked = false;

  // Guided camera glide state
  private glideActive = false;
  private glideTargetPos = new THREE.Vector3();
  private glideTargetYaw = 0;
  private glideTargetPitch = 0;

  // Time & telemetry
  private timeOfDay = 10.5;
  private currentZone: ZoneId = 'threshold';
  private lastPrecessionEmit = 0;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private lastRaycastTime = 0;
  private hoveredId: string | null = null;
  private interactables: THREE.Object3D[] = [];

  // Collision primitives
  private colliderCircles: { x: number; z: number; r: number }[] = [];
  private colliderBoxes: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];

  // Subsystems
  private acousticEngine = new AcousticEngine();
  private cleanupFns: (() => void)[] = [];
  private updatePendulumFn: (elapsed: number, tod: number) => { precessionDeg: number; swingPhase: number };
  private updateHotspotsFn: (elapsed: number, hoveredId: string | null) => void;
  private updateSkyFn: (tod: number, elapsed: number) => void;

  // Pre-allocated scratch math helpers (zero GC inside animation loop)
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _move = new THREE.Vector3();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _lookDir = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    // Initialize WebGLRenderer with ACES Filmic tone mapping & software-GL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.cursor = 'grab';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();

    // Mandatory studio environment map for brushed brass & optical glass reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();
    this.cleanupFns.push(() => envRT.dispose());

    // First-person architectural perspective camera (58° vertical FOV feels grounded and distortion-free)
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 140);
    this.camera.rotation.order = 'YXZ';

    // Set initial camera orientation facing the Foucault pendulum & oculus from Entry Threshold
    this.setImmediateViewpoint(TOUR_STOPS[0].position, TOUR_STOPS[0].lookAt);

    // Build tactile materials & architectural structures
    const materials = createMaterialLibrary(this.renderer, this.isSoftwareGl);
    this.cleanupFns.push(() => materials.dispose());

    const rotunda = buildRotunda(materials);
    this.scene.add(rotunda.group);
    this.interactables = rotunda.interactables;
    this.colliderCircles.push(...rotunda.colliderCircles);
    this.colliderBoxes.push(...rotunda.colliderBoxes);
    this.updatePendulumFn = rotunda.updatePendulum;
    this.updateHotspotsFn = rotunda.updateHotspotBeacons;
    this.cleanupFns.push(() => rotunda.dispose());

    const hearth = buildHearth(materials);
    this.scene.add(hearth.group);
    this.colliderBoxes.push(...hearth.colliderBoxes);
    this.cleanupFns.push(() => hearth.dispose());

    const skyRig = createSkyAndLighting(
      this.scene,
      materials,
      rotunda.studyLights,
      hearth.pendantLights,
      this.isSoftwareGl,
    );
    this.updateSkyFn = skyRig.update;
    this.cleanupFns.push(() => skyRig.dispose());

    // Layer 1 raycast filter so hover/clicks check only lightweight proxy volumes
    this.raycaster.layers.set(1);
    this.raycaster.far = 26;

    // Pre-warm shaders on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private computeYawPitch(from: THREE.Vector3, to: THREE.Vector3): { yaw: number; pitch: number } {
    this._lookDir.subVectors(to, from).normalize();
    const yaw = Math.atan2(-this._lookDir.x, -this._lookDir.z);
    const pitch = Math.asin(THREE.MathUtils.clamp(this._lookDir.y, -0.95, 0.95));
    return { yaw, pitch };
  }

  private setImmediateViewpoint(pos: [number, number, number], lookAt: [number, number, number]): void {
    this.playerPos.set(pos[0], pos[1], pos[2]);
    const target = new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2]);
    const { yaw, pitch } = this.computeYawPitch(this.playerPos, target);
    this.yaw = yaw;
    this.pitch = pitch;
    this.camera.position.copy(this.playerPos);
    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);
  }

  public setTimeOfDay(hours: number): void {
    this.timeOfDay = hours;
  }

  public goToTourStop(stopId: ZoneId): void {
    const stop = TOUR_STOPS.find((s) => s.id === stopId);
    if (!stop) return;
    this.glideTargetPos.set(...stop.position);
    const targetLook = new THREE.Vector3(...stop.lookAt);
    const { yaw, pitch } = this.computeYawPitch(this.glideTargetPos, targetLook);
    this.glideTargetYaw = yaw;
    this.glideTargetPitch = pitch;
    this.glideActive = true;
    this.velocity.set(0, 0, 0);
  }

  public requestPointerLock(): void {
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    } else if (canvas.requestPointerLock) {
      try {
        canvas.requestPointerLock();
      } catch {
        // Fallback smoothly to drag-to-look if browser blocks pointer lock
      }
    }
  }

  public setAudioEnabled(enabled: boolean): void {
    this.acousticEngine.setEnabled(enabled);
    if (enabled) {
      this.acousticEngine.updatePosition(this.playerPos.x, this.playerPos.z);
    }
  }

  public triggerChime(): void {
    this.acousticEngine.triggerChime(this.playerPos.x, this.playerPos.z);
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.keys.add(e.code);
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        this.glideActive = false;
      }
      if (e.code === 'KeyE' && this.hoveredId) {
        this.callbacks.onSelectInspectable(this.hoveredId);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (this.isPointerLocked) {
        // Center-reticle click in Pointer Lock mode
        this.performRaycast(0, 0, true);
        return;
      }
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      canvas.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.isPointerLocked) {
        this.glideActive = false;
        this.yaw -= e.movementX * 0.0022;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022, -1.25, 1.38);
        return;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        if (Math.hypot(dx, dy) > 3) {
          this.dragMoved = true;
          this.glideActive = false;
        }
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        // Intuitive drag-to-look sensitivity
        this.yaw += dx * 0.0036;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0032, -1.25, 1.38);
      } else {
        // Throttled hover raycast
        const now = performance.now();
        if (now - this.lastRaycastTime > 65) {
          this.lastRaycastTime = now;
          const rect = canvas.getBoundingClientRect();
          const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          this.performRaycast(ndcX, ndcY, false);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      canvas.style.cursor = this.hoveredId ? 'pointer' : 'grab';

      if (!this.dragMoved) {
        const rect = canvas.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.performRaycast(ndcX, ndcY, true);
      }
    };

    const onPointerLockChange = () => {
      this.isPointerLocked = document.pointerLockElement === canvas;
      this.callbacks.onPointerLockChange(this.isPointerLocked);
      if (!this.isPointerLocked) {
        canvas.style.cursor = 'grab';
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    const onContextRestored = () => {
      this.callbacks.onContextLost(false);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    this.cleanupFns.push(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    });
  }

  private performRaycast(ndcX: number, ndcY: number, isClick: boolean): void {
    this.pointerNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);

    if (hits.length > 0) {
      const data = hits[0].object.userData as {
        inspectId?: string;
        title?: string;
        kicker?: string;
      };
      if (data.inspectId) {
        if (this.hoveredId !== data.inspectId) {
          this.hoveredId = data.inspectId;
          this.callbacks.onHoverChange({
            id: data.inspectId,
            title: data.title ?? '',
            kicker: data.kicker ?? '',
          });
        }
        if (!this.isDragging && !this.isPointerLocked) {
          this.renderer.domElement.style.cursor = 'pointer';
        }
        if (isClick) {
          this.callbacks.onSelectInspectable(data.inspectId);
        }
        return;
      }
    }

    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.callbacks.onHoverChange(null);
      if (!this.isDragging && !this.isPointerLocked) {
        this.renderer.domElement.style.cursor = 'grab';
      }
    }
  }

  /**
   * Resolves player collision seamlessly across the circular rotunda,
   * East archway corridor, Adjacent Hearth wing, pendulum curb, and furniture.
   */
  private resolveCollisions(pos: THREE.Vector3): void {
    const playerRadius = 0.42;
    const maxRotundaR = ARCH.rotundaRadius - 1.15; // Clear of bookshelves

    const inArchwayZ = Math.abs(pos.z) < ARCH.archwayHalfWidthZ - playerRadius;
    const inHearthX = pos.x > ARCH.hearthStartX - 0.5;

    if (inHearthX) {
      // Constrain cleanly inside the Adjacent Hearth rectangular room
      pos.x = THREE.MathUtils.clamp(pos.x, ARCH.hearthStartX - 0.8, ARCH.hearthEndX - 0.85);
      pos.z = THREE.MathUtils.clamp(
        pos.z,
        -(ARCH.hearthHalfWidthZ - 0.75),
        ARCH.hearthHalfWidthZ - 0.75,
      );
      // If trying to step back west into rotunda outside archway opening, hold at west bulkhead
      if (pos.x < ARCH.hearthStartX + 0.65 && !inArchwayZ) {
        pos.x = ARCH.hearthStartX + 0.65;
      }
    } else {
      // Inside circular rotunda
      const dist = Math.hypot(pos.x, pos.z);
      if (dist > maxRotundaR) {
        // Allow walking smoothly east through the Hearth archway
        if (pos.x > 0 && inArchwayZ) {
          // Pass-through corridor into Hearth
        } else {
          const scale = maxRotundaR / dist;
          pos.x *= scale;
          pos.z *= scale;
        }
      }
    }

    // Push gently out of circular furniture & pendulum curb colliders
    for (let i = 0; i < this.colliderCircles.length; i++) {
      const c = this.colliderCircles[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.r + playerRadius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = (minD - d) / d;
        pos.x += dx * push;
        pos.z += dz * push;
      }
    }

    // Push gently out of Hearth table & kitchen counter boxes
    for (let i = 0; i < this.colliderBoxes.length; i++) {
      const b = this.colliderBoxes[i];
      const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < playerRadius * playerRadius) {
        if (dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          pos.x += (dx / d) * (playerRadius - d);
          pos.z += (dz / d) * (playerRadius - d);
        } else {
          // Inside box edge fallback: push along nearest side
          const penL = Math.abs(pos.x - b.minX);
          const penR = Math.abs(b.maxX - pos.x);
          const penT = Math.abs(pos.z - b.minZ);
          const penB = Math.abs(b.maxZ - pos.z);
          const m = Math.min(penL, penR, penT, penB);
          if (m === penL) pos.x = b.minX - playerRadius;
          else if (m === penR) pos.x = b.maxX + playerRadius;
          else if (m === penT) pos.z = b.minZ - playerRadius;
          else pos.z = b.maxZ + playerRadius;
        }
      }
    }
  }

  private shortestAngleDiff(current: number, target: number): number {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  private updateNavigation(dt: number): void {
    if (this.glideActive) {
      const lambda = 4.2;
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, this.glideTargetPos.x, lambda, dt);
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, this.glideTargetPos.y, lambda, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, this.glideTargetPos.z, lambda, dt);

      const yawDiff = this.shortestAngleDiff(this.yaw, this.glideTargetYaw);
      this.yaw += yawDiff * (1 - Math.exp(-lambda * dt));
      this.pitch = THREE.MathUtils.damp(this.pitch, this.glideTargetPitch, lambda, dt);

      if (
        this.playerPos.distanceTo(this.glideTargetPos) < 0.04 &&
        Math.abs(yawDiff) < 0.01 &&
        Math.abs(this.pitch - this.glideTargetPitch) < 0.01
      ) {
        this.glideActive = false;
      }
    } else {
      const forwardInput =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const strafeInput =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

      // Compute ground-plane forward/right vectors from yaw
      this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this._move.set(0, 0, 0);
      if (forwardInput !== 0) this._move.addScaledVector(this._forward, forwardInput);
      if (strafeInput !== 0) this._move.addScaledVector(this._right, strafeInput);
      if (this._move.lengthSq() > 0) this._move.normalize();

      const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 4.8 : 3.0;
      const targetVx = this._move.x * speed;
      const targetVz = this._move.z * speed;

      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, 9.0, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, 9.0, dt);

      this.playerPos.x += this.velocity.x * dt;
      this.playerPos.z += this.velocity.z * dt;
      this.playerPos.y = ARCH.eyeHeight;

      this.resolveCollisions(this.playerPos);

      // Subtle, meditative walking eye-bob
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed > 0.15) {
        this.walkBobPhase += dt * horizSpeed * 2.3;
      }
    }

    const bobOffset = this.glideActive ? 0 : Math.sin(this.walkBobPhase) * 0.024 * Math.min(1, Math.hypot(this.velocity.x, this.velocity.z));
    this.camera.position.set(this.playerPos.x, this.playerPos.y + bobOffset, this.playerPos.z);
    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);

    // Center-reticle hover check when in Pointer Lock mode
    if (this.isPointerLocked) {
      const now = performance.now();
      if (now - this.lastRaycastTime > 80) {
        this.lastRaycastTime = now;
        this.performRaycast(0, 0, false);
      }
    }

    // Track active concentric architectural zone & update spatial acoustics
    const nextZone = getZoneAt(this.playerPos.x, this.playerPos.z);
    if (nextZone !== this.currentZone) {
      this.currentZone = nextZone;
      this.callbacks.onZoneChange(nextZone);
    }
    this.acousticEngine.updatePosition(this.playerPos.x, this.playerPos.z);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.getElapsedTime();

      this.updateNavigation(dt);
      const { precessionDeg } = this.updatePendulumFn(elapsed, this.timeOfDay);
      this.updateHotspotsFn(elapsed, this.hoveredId);
      this.updateSkyFn(this.timeOfDay, elapsed);

      // Update UI precession telemetry gently (~4 Hz) so React stays lightweight
      if (elapsed - this.lastPrecessionEmit > 0.25) {
        this.lastPrecessionEmit = elapsed;
        this.callbacks.onPrecessionUpdate(precessionDeg);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    tick();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.acousticEngine.dispose();
    this.cleanupFns.forEach((fn) => fn());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
