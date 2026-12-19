import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  DIFFICULTIES,
  SURFACES,
  THEMES,
  TOTAL_LAPS,
} from '../data/gameCatalog';
import type {
  CollisionSeverity,
  ControlInputState,
  DriverProfile,
  GamePhase,
  MinimapDot,
  RaceConfig,
  RaceHudSnapshot,
  RaceResultRacer,
  SurfaceType,
} from '../types/game';
import { buildKart, type BuiltKart } from './kartBuilder';
import { buildTrack, type BuiltTrack } from './trackBuilder';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: RaceHudSnapshot) => void;
  onCountdownTick: (value: number) => void;
  onRaceStart: () => void;
  onLapComplete: (lap: number) => void;
  onCollision: (severity: CollisionSeverity) => void;
  onSurfaceChange: (surface: SurfaceType) => void;
  onNitroTrigger: () => void;
  onEngineRpm: (speedRatio: number, nitroActive: boolean) => void;
  onRaceFinished: (standings: RaceResultRacer[], playerFinishTimeMs: number) => void;
}

interface KartEntity {
  driver: DriverProfile;
  mesh: BuiltKart;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  lateralVel: number;
  steerVisual: number;
  wheelSpin: number;
  sampleIndex: number;
  t: number;
  prevT: number;
  lap: number; // 0 = before start line on grid, 1..3 = active laps, 4 = finished
  checkpointMask: number; // bitmask 1 (0.25), 2 (0.5), 4 (0.75)
  finished: boolean;
  finishTimeMs: number | null;
  surface: SurfaceType;
  // Collision states
  collisionState: CollisionSeverity;
  collisionTimer: number;
  spinAngle: number;
  wobblePhase: number;
  collisionCooldown: number;
  // Nitro
  nitroUsed: boolean;
  nitroTimer: number;
  // AI params
  aiLaneOffset: number;
  aiSpeedSkill: number;
  aiLaneTimer: number;
}

interface ParticleItem {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

// Pre-allocated math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class RaceEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private envTexture: THREE.Texture | null = null;

  private track: BuiltTrack | null = null;
  private karts: KartEntity[] = [];
  private config: RaceConfig = { difficulty: 'normal', theme: 'beach' };
  private drivers: DriverProfile[] = [];

  private phase: GamePhase = 'setup';
  private countdownTimer = 3.0;
  private lastCountdownInt = 4;
  private elapsedMs = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private collisionBannerSeverity: CollisionSeverity = 'none';
  private collisionBannerTimer = 0;
  private lastPlayerSurface: SurfaceType = 'road';

  private input: ControlInputState = {
    forward: false,
    backward: false,
    steerLeft: false,
    steerRight: false,
    gyroEnabled: false,
    gyroSteer: 0,
    nitroRequested: false,
  };
  private gyroRawAngle = 0;

  // Particle pool (InstancedMesh)
  private particleCount = 180;
  private particles: ParticleItem[] = [];
  private particleMesh: THREE.InstancedMesh;

  private frameId = 0;
  private lastTime = 0;
  private lastHudPush = 0;
  private setupOrbitAngle = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight)
    );
    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy() || 1
    );

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      1400
    );

    // Mandatory studio/outdoor environment reflection via PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // Warm key sun + cool hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x4ade80, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
    this.sunLight.position.set(80, 140, 60);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const d = 85;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Pooled particle InstancedMesh
    const pGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color('#FFFFFF'),
      });
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.set('#FFFFFF'));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Handle resize & WebGL context loss
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );

    this.lastTime = performance.now();
    this.tick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleContextRestored = () => {
    this.handleResize();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public loadRaceSetup(config: RaceConfig, drivers: DriverProfile[]) {
    this.config = config;
    this.drivers = drivers;

    // Clean old track & karts
    if (this.track) {
      this.track.dispose();
      this.track = null;
    }
    for (const k of this.karts) {
      this.scene.remove(k.mesh.root);
      k.mesh.dispose();
    }
    this.karts = [];

    // Update theme lighting
    const themeCfg = THEMES[config.theme];
    this.hemiLight.color.set(themeCfg.hemiSky);
    this.hemiLight.groundColor.set(themeCfg.hemiGround);
    this.sunLight.color.set(themeCfg.sunColor);
    this.sunLight.intensity = themeCfg.sunIntensity;

    // Build track
    this.track = buildTrack(
      this.scene,
      config.difficulty,
      config.theme,
      this.maxAnisotropy
    );

    // Spawn 10 karts on staggered starting grid right behind start line (t = 0.968..0.992)
    const diffCfg = DIFFICULTIES[config.difficulty];
    const roadHw = diffCfg.roadHalfWidth;
    const total = drivers.length;

    for (let i = 0; i < total; i++) {
      const drv = drivers[i];
      const kartMesh = buildKart(drv, this.maxAnisotropy);
      this.scene.add(kartMesh.root);

      // Player starts in row 5 (back-ish or middle grid slot 8) for exciting overtaking!
      // Actually place AI #1..#9 ahead/beside and player at slot 8 (index 7)
      const gridSlot = drv.isPlayer ? 7 : i < 7 ? i : i + 1;
      const row = Math.floor(gridSlot / 2); // 0..4 (0 = front-most)
      const col = gridSlot % 2 === 0 ? -1 : 1;

      const tStart = (0.991 - row * 0.0065 + 1) % 1;
      const sampleIdx = Math.floor(tStart * this.track.samples.length);
      const s = this.track.samples[sampleIdx];
      const lateral = col * Math.min(3.4, roadHw * 0.36);

      const pos = s.pos.clone().addScaledVector(s.right, lateral);
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);

      kartMesh.root.position.copy(pos);
      kartMesh.root.rotation.y = yaw;

      // Spread AI skill factors cleanly
      const skillSpan = diffCfg.aiMaxSpeedFactor - diffCfg.aiMinSpeedFactor;
      const aiFactor =
        diffCfg.aiMinSpeedFactor +
        ((total - 1 - gridSlot) / Math.max(1, total - 1)) * skillSpan;

      this.karts.push({
        driver: drv,
        mesh: kartMesh,
        pos,
        yaw,
        speed: 0,
        lateralVel: 0,
        steerVisual: 0,
        wheelSpin: 0,
        sampleIndex: sampleIdx,
        t: tStart,
        prevT: tStart,
        lap: 0,
        checkpointMask: 0,
        finished: false,
        finishTimeMs: null,
        surface: 'road',
        collisionState: 'none',
        collisionTimer: 0,
        spinAngle: 0,
        wobblePhase: 0,
        collisionCooldown: 0,
        nitroUsed: false,
        nitroTimer: 0,
        aiLaneOffset: lateral * 0.7,
        aiSpeedSkill: aiFactor,
        aiLaneTimer: 1 + Math.random() * 2,
      });
    }

    // Clear particles
    for (const p of this.particles) p.active = false;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.pushHudSnapshot();
  }

  public startCountdown() {
    this.phase = 'countdown';
    this.countdownTimer = 3.0;
    this.lastCountdownInt = 4;
    this.elapsedMs = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.collisionBannerSeverity = 'none';
    this.collisionBannerTimer = 0;
    this.lastPlayerSurface = 'road';
    this.pushHudSnapshot();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase === 'paused' || phase === 'setup' || phase === 'abandoned') {
      this.callbacks.onEngineRpm(0, false);
    }
    this.pushHudSnapshot();
  }

  public updateInput(next: Partial<ControlInputState>, rawAngle?: number) {
    Object.assign(this.input, next);
    if (rawAngle !== undefined) {
      this.gyroRawAngle = rawAngle;
    }
  }

  public triggerNitro() {
    const player = this.karts.find((k) => k.driver.isPlayer);
    if (!player || this.phase !== 'racing' || player.nitroUsed) return;
    player.nitroUsed = true;
    player.nitroTimer = 3.4;
    this.callbacks.onNitroTrigger();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
  }

  private spawnParticles(
    origin: THREE.Vector3,
    count: number,
    colorHex: string,
    speed: number,
    upward: number,
    size: number,
    life: number
  ) {
    let spawned = 0;
    for (let i = 0; i < this.particleCount && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(origin);
        p.pos.x += (Math.random() - 0.5) * 0.8;
        p.pos.z += (Math.random() - 0.5) * 0.8;
        p.vel.set(
          (Math.random() - 0.5) * speed,
          upward * (0.6 + Math.random() * 0.7),
          (Math.random() - 0.5) * speed
        );
        p.life = life * (0.7 + Math.random() * 0.5);
        p.maxLife = p.life;
        p.size = size * (0.7 + Math.random() * 0.6);
        p.color.set(colorHex);
        spawned++;
      }
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt, now);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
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

  private stepSimulation(dt: number, nowMs: number) {
    if (!this.track || this.karts.length === 0) return;

    const player = this.karts.find((k) => k.driver.isPlayer) || this.karts[0];

    if (this.phase === 'setup') {
      // Cinematic slow orbit around player kart on the grid
      this.setupOrbitAngle += dt * 0.35;
      const radius = 10.5;
      _camTargetPos.set(
        player.pos.x + Math.sin(this.setupOrbitAngle) * radius,
        player.pos.y + 4.2,
        player.pos.z + Math.cos(this.setupOrbitAngle) * radius
      );
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.5 * dt));
      _camLookAt.set(player.pos.x, player.pos.y + 1.0, player.pos.z);
      this.camera.lookAt(_camLookAt);
      this.updateSunFollow(player.pos);
      return;
    }

    if (this.phase === 'paused' || this.phase === 'abandoned') {
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const ceilVal = Math.max(0, Math.ceil(this.countdownTimer));
      if (ceilVal < this.lastCountdownInt && ceilVal >= 1) {
        this.lastCountdownInt = ceilVal;
        this.callbacks.onCountdownTick(ceilVal);
        this.pushHudSnapshot();
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.callbacks.onCountdownTick(0);
        this.callbacks.onRaceStart();
        this.pushHudSnapshot();
      }
      // Sweep camera smoothly behind player kart
      this.updateChaseCamera(player, dt, true);
      this.updateSunFollow(player.pos);
      return;
    }

    // Active racing or finished (finished AI/player cruises gently)
    if (this.phase === 'racing') {
      this.elapsedMs += dt * 1000;
    }

    // Hitstop freeze for heavy collision juice
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateChaseCamera(player, dt, false);
      return;
    }

    if (this.collisionBannerTimer > 0) {
      this.collisionBannerTimer = Math.max(0, this.collisionBannerTimer - dt);
      if (this.collisionBannerTimer === 0) {
        this.collisionBannerSeverity = 'none';
      }
    }

    // Check nitro trigger from input flag
    if (this.input.nitroRequested) {
      this.input.nitroRequested = false;
      this.triggerNitro();
    }

    const diffCfg = DIFFICULTIES[this.config.difficulty];
    const maxRoadSpeed = diffCfg.playerMaxSpeed;

    // Step each kart
    for (const k of this.karts) {
      if (k.collisionCooldown > 0) k.collisionCooldown -= dt;
      if (k.nitroTimer > 0) k.nitroTimer = Math.max(0, k.nitroTimer - dt);

      const q = this.track.queryTrack(k.pos.x, k.pos.z, k.sampleIndex);
      k.sampleIndex = q.sampleIndex;
      k.prevT = k.t;
      k.t = q.t;
      k.surface = q.surface;

      // Lap & checkpoint tracking
      this.updateLapProgress(k);

      // Compute steering & throttle
      let throttle = 0;
      let steerInput = 0;

      if (k.driver.isPlayer && this.phase === 'racing') {
        if (this.input.forward) throttle += 1;
        if (this.input.backward) throttle -= 0.75;

        // Combine touch/keyboard buttons + gyroscope
        let btnSteer = 0;
        if (this.input.steerLeft) btnSteer -= 1;
        if (this.input.steerRight) btnSteer += 1;

        if (btnSteer !== 0) {
          steerInput = btnSteer;
        } else if (this.input.gyroEnabled) {
          steerInput = THREE.MathUtils.clamp(this.input.gyroSteer, -1, 1);
        }

        // Notify UI/audio if surface changed
        if (k.surface !== this.lastPlayerSurface) {
          this.lastPlayerSurface = k.surface;
          if (k.surface !== 'road') {
            this.callbacks.onSurfaceChange(k.surface);
          }
        }
      } else {
        // AI driver or post-finish auto-cruise
        const aiControl = this.computeAiControl(k, q, diffCfg.roadHalfWidth, dt);
        throttle = aiControl.throttle;
        steerInput = aiControl.steer;
      }

      // Collision state modifiers
      if (k.collisionTimer > 0) {
        k.collisionTimer -= dt;
        if (k.collisionState === 'wobble') {
          k.wobblePhase += dt * 26;
          steerInput += Math.sin(k.wobblePhase) * 0.25;
        } else if (k.collisionState === 'spin') {
          k.spinAngle += dt * Math.PI * 3.4;
          throttle *= 0.25;
          steerInput *= 0.2;
        } else if (k.collisionState === 'offtrack') {
          throttle *= 0.45;
        }
        if (k.collisionTimer <= 0) {
          k.collisionState = 'none';
          k.spinAngle = 0;
        }
      }

      // Surface drag & grip
      const surfCfg = SURFACES[k.surface];
      const nitroBonus = k.nitroTimer > 0 ? 1.38 : 1.0;
      const skillMult = k.driver.isPlayer ? 1.0 : k.aiSpeedSkill;
      const targetTopSpeed = maxRoadSpeed * surfCfg.speedMultiplier * nitroBonus * skillMult;

      // Longitudinal acceleration / braking
      if (throttle > 0) {
        const accel = (k.nitroTimer > 0 ? 64 : 40) * throttle;
        k.speed += accel * dt;
      } else if (throttle < 0) {
        // Brake or reverse
        const decel = k.speed > 2 ? 62 : 26;
        k.speed += decel * throttle * dt;
      } else {
        // Natural rolling resistance
        k.speed *= Math.exp(-1.2 * dt);
      }

      // Clamp speed smoothly toward surface top speed
      if (k.speed > targetTopSpeed) {
        k.speed = THREE.MathUtils.damp(k.speed, targetTopSpeed, 3.6, dt);
      }
      k.speed = Math.max(-20, k.speed);

      // Steering yaw
      const speedFactor = THREE.MathUtils.clamp(Math.abs(k.speed) / 14, 0.25, 1.0);
      const reverseDir = k.speed < -0.5 ? -1 : 1;
      const turnRate = 1.95 * surfCfg.gripMultiplier * speedFactor;
      k.yaw -= steerInput * turnRate * reverseDir * dt;
      k.steerVisual = THREE.MathUtils.damp(k.steerVisual, -steerInput * 0.42, 12, dt);

      // Move forward + lateral impulse (used for off-track knockback)
      const fwdX = Math.sin(k.yaw);
      const fwdZ = Math.cos(k.yaw);
      k.pos.x += fwdX * k.speed * dt + q.right.x * k.lateralVel * dt;
      k.pos.z += fwdZ * k.speed * dt + q.right.z * k.lateralVel * dt;
      k.lateralVel *= Math.exp(-5.5 * dt);

      // Soft outer boundary clamp so cars stay in the playable corridor & off-track zones
      const maxCorridor = diffCfg.roadHalfWidth + diffCfg.shoulderWidth - 0.8;
      const newQ = this.track.queryTrack(k.pos.x, k.pos.z, k.sampleIndex);
      if (Math.abs(newQ.lateralOffset) > maxCorridor) {
        const excess = Math.abs(newQ.lateralOffset) - maxCorridor;
        const sign = Math.sign(newQ.lateralOffset);
        k.pos.x -= newQ.right.x * sign * excess;
        k.pos.z -= newQ.right.z * sign * excess;
        k.speed *= 0.85;
      }

      // Ground height + surface bumpiness
      const bump =
        surfCfg.bumpiness > 0 && Math.abs(k.speed) > 4
          ? Math.sin(nowMs * 0.04 + k.driver.carNumber) * 0.09 * surfCfg.bumpiness
          : 0;
      k.pos.y = THREE.MathUtils.damp(k.pos.y, newQ.groundY + bump, 18, dt);

      // Visual mesh transform
      k.mesh.root.position.copy(k.pos);
      k.mesh.root.rotation.y = k.yaw + k.spinAngle;

      // Body roll from steering + wobble collision
      const targetRoll =
        steerInput * 0.08 * speedFactor +
        (k.collisionState === 'wobble' ? Math.sin(k.wobblePhase) * 0.24 : 0);
      k.mesh.bodyGroup.rotation.z = THREE.MathUtils.damp(
        k.mesh.bodyGroup.rotation.z,
        targetRoll,
        14,
        dt
      );
      k.mesh.bodyGroup.rotation.x = THREE.MathUtils.damp(
        k.mesh.bodyGroup.rotation.x,
        k.nitroTimer > 0 ? -0.05 : 0,
        10,
        dt
      );

      // Front steering pivots, driver lean/head turn & spinning wheels
      k.mesh.frontLeftPivot.rotation.y = k.steerVisual;
      k.mesh.frontRightPivot.rotation.y = k.steerVisual;
      k.mesh.driverBody.rotation.z = THREE.MathUtils.damp(
        k.mesh.driverBody.rotation.z,
        steerInput * 0.22,
        12,
        dt
      );
      k.mesh.driverHead.rotation.y = THREE.MathUtils.damp(
        k.mesh.driverHead.rotation.y,
        -steerInput * 0.35,
        12,
        dt
      );
      k.wheelSpin += k.speed * dt * 1.9;
      for (const w of k.mesh.wheels) {
        w.rotation.x = k.wheelSpin;
      }

      // Nitro flames
      const nitroOn = k.nitroTimer > 0;
      k.mesh.flameLeft.visible = nitroOn;
      k.mesh.flameRight.visible = nitroOn;
      if (nitroOn) {
        const flicker = 0.85 + Math.random() * 0.45;
        k.mesh.flameLeft.scale.set(1, flicker, 1);
        k.mesh.flameRight.scale.set(1, flicker, 1);
      }

      // Off-track surface spray particles
      if (k.surface !== 'road' && Math.abs(k.speed) > 10 && Math.random() < 0.45) {
        _v1.set(
          k.pos.x - fwdX * 1.2,
          k.pos.y + 0.25,
          k.pos.z - fwdZ * 1.2
        );
        this.spawnParticles(
          _v1,
          2,
          surfCfg.particleColor,
          5.5,
          4.2,
          0.95,
          0.42
        );
      }
    }

    // 10-kart pairwise collisions (3-tier severity)
    this.resolveKartCollisions();

    // Update particle pool
    this.updateParticles(dt);

    // Engine audio RPM feedback
    if (this.phase === 'racing') {
      this.callbacks.onEngineRpm(
        THREE.MathUtils.clamp(Math.abs(player.speed) / maxRoadSpeed, 0, 1.35),
        player.nitroTimer > 0
      );
    }

    // Camera follow
    this.updateChaseCamera(player, dt, false);
    this.updateSunFollow(player.pos);

    // Push HUD snapshot at ~18Hz
    if (nowMs - this.lastHudPush > 55) {
      this.lastHudPush = nowMs;
      this.pushHudSnapshot();
    }
  }

  private updateLapProgress(k: KartEntity) {
    if (k.finished) return;

    // Crossed start/finish forward from grid (lap 0 -> 1)
    if (k.lap === 0 && k.prevT > 0.85 && k.t < 0.15) {
      k.lap = 1;
      k.checkpointMask = 0;
      return;
    }

    if (k.lap >= 1) {
      if (k.t > 0.2 && k.t < 0.35) k.checkpointMask |= 1;
      if (k.t > 0.45 && k.t < 0.6) k.checkpointMask |= 2;
      if (k.t > 0.7 && k.t < 0.85) k.checkpointMask |= 4;

      if (k.prevT > 0.85 && k.t < 0.15 && k.checkpointMask === 7) {
        if (k.lap < TOTAL_LAPS) {
          k.lap += 1;
          k.checkpointMask = 0;
          if (k.driver.isPlayer) {
            this.callbacks.onLapComplete(k.lap);
          }
        } else {
          // Completed Lap 3!
          k.finished = true;
          k.finishTimeMs = this.elapsedMs;
          k.lap = TOTAL_LAPS;
          if (k.driver.isPlayer) {
            this.finishRaceForPlayer(k.finishTimeMs);
          }
        }
      }
    }
  }

  private finishRaceForPlayer(playerFinishTimeMs: number) {
    this.phase = 'finished';
    this.callbacks.onEngineRpm(0, false);

    // Estimate finish times for AI racers that haven't crossed yet based on remaining distance
    const standings = this.computeStandings();
    for (const r of standings) {
      if (r.finishTimeMs === null) {
        const kart = this.karts.find((k) => k.driver.id === r.id);
        if (kart) {
          const remainingLaps = Math.max(0.01, TOTAL_LAPS - this.getKartProgress(kart));
          const estExtraMs = remainingLaps * 24000;
          r.finishTimeMs = Math.round(playerFinishTimeMs + estExtraMs);
        }
      }
    }

    this.pushHudSnapshot();
    this.callbacks.onRaceFinished(standings, playerFinishTimeMs);
  }

  private computeAiControl(
    k: KartEntity,
    q: ReturnType<BuiltTrack['queryTrack']>,
    roadHalfWidth: number,
    dt: number
  ): { throttle: number; steer: number } {
    k.aiLaneTimer -= dt;
    if (k.aiLaneTimer <= 0) {
      k.aiLaneTimer = 1.6 + Math.random() * 2.4;
      k.aiLaneOffset = (Math.random() - 0.5) * roadHalfWidth * 1.1;
    }

    // Look ahead along track spline
    const lookSamples = 14;
    const totalS = this.track!.samples.length;
    const targetSample = this.track!.samples[(q.sampleIndex + lookSamples) % totalS];

    // Rubber-banding subtly keeps race exciting around player
    const player = this.karts.find((x) => x.driver.isPlayer);
    let throttle = k.finished ? 0.45 : 1.0;
    if (player && !k.finished && this.phase === 'racing') {
      const diff = this.getKartProgress(k) - this.getKartProgress(player);
      if (diff > 0.28) throttle = 0.86;
      else if (diff < -0.25) throttle = 1.08;
    }

    // Random AI single nitro use in final lap
    if (!k.nitroUsed && k.lap === TOTAL_LAPS && k.t > 0.45 && Math.random() < 0.01) {
      k.nitroUsed = true;
      k.nitroTimer = 3.0;
    }

    _v1
      .copy(targetSample.pos)
      .addScaledVector(targetSample.right, k.aiLaneOffset);
    const dx = _v1.x - k.pos.x;
    const dz = _v1.z - k.pos.z;
    const desiredYaw = Math.atan2(dx, dz);

    let angleDiff = desiredYaw - k.yaw;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    // Note: in our yaw convention, positive steerInput turns right (-yaw)
    const steer = THREE.MathUtils.clamp(-angleDiff * 1.9, -1, 1);
    return { throttle, steer };
  }

  private resolveKartCollisions() {
    const minDist = 2.45;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < this.karts.length; i++) {
      const a = this.karts[i];
      for (let j = i + 1; j < this.karts.length; j++) {
        const b = this.karts[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const distSq = dx * dx + dz * dz;
        if (distSq <= 0.0001 || distSq >= minDistSq) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.52;

        // Separate karts cleanly
        a.pos.x -= nx * overlap;
        a.pos.z -= nz * overlap;
        b.pos.x += nx * overlap;
        b.pos.z += nz * overlap;

        if (a.collisionCooldown > 0 && b.collisionCooldown > 0) continue;
        a.collisionCooldown = 0.45;
        b.collisionCooldown = 0.45;

        // Relative velocity magnitude determines 3-tier collision severity
        const vax = Math.sin(a.yaw) * a.speed;
        const vaz = Math.cos(a.yaw) * a.speed;
        const vbx = Math.sin(b.yaw) * b.speed;
        const vbz = Math.cos(b.yaw) * b.speed;
        const relVx = vax - vbx;
        const relVz = vaz - vbz;
        const impactMag = Math.abs(relVx * nx + relVz * nz) + (a.nitroTimer > 0 || b.nitroTimer > 0 ? 14 : 0);

        let severity: CollisionSeverity = 'wobble';
        if (impactMag >= 27) {
          severity = 'offtrack';
        } else if (impactMag >= 14) {
          severity = 'spin';
        }

        const applyToKart = (target: KartEntity, other: KartEntity, pushSign: number) => {
          const q = this.track!.queryTrack(target.pos.x, target.pos.z, target.sampleIndex);
          const sideSign = (nx * q.right.x + nz * q.right.z) * pushSign >= 0 ? 1 : -1;

          if (severity === 'wobble') {
            target.collisionState = 'wobble';
            target.collisionTimer = 0.65;
            target.lateralVel += sideSign * 7;
            target.speed *= 0.9;
          } else if (severity === 'spin') {
            target.collisionState = 'spin';
            target.collisionTimer = 0.9;
            target.lateralVel += sideSign * 13;
            target.speed *= 0.62;
          } else {
            // Heavy collision: push off the asphalt track into off-track terrain!
            target.collisionState = 'offtrack';
            target.collisionTimer = 1.05;
            const outDir = target.pos.x - q.closestPoint.x;
            const outDot =
              outDir * q.right.x + (target.pos.z - q.closestPoint.z) * q.right.z;
            const toEdgeSign = outDot >= 0 ? 1 : -1;
            target.lateralVel = toEdgeSign * 29;
            target.speed *= 0.55;
          }

          if (target.driver.isPlayer) {
            this.collisionBannerSeverity = severity;
            this.collisionBannerTimer = 1.8;
            this.callbacks.onCollision(severity);
            if (severity === 'offtrack') {
              this.hitstopTimer = 0.045;
              this.shakeIntensity = 0.72;
            } else if (severity === 'spin') {
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
            } else {
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
            }
          }

          // Spark burst at midpoint
          if (target === a || other === b) {
            _v2.set(
              (a.pos.x + b.pos.x) * 0.5,
              Math.max(a.pos.y, b.pos.y) + 0.7,
              (a.pos.z + b.pos.z) * 0.5
            );
            this.spawnParticles(
              _v2,
              severity === 'offtrack' ? 14 : 7,
              severity === 'offtrack' ? '#F97316' : '#FACC15',
              11,
              6.5,
              0.75,
              0.45
            );
          }
        };

        // Lighter or victim kart gets fuller hit; both react realistically
        applyToKart(a, b, -1);
        applyToKart(b, a, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.vel.y -= 16 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const scale = p.size * (p.life / p.maxLife);
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }

    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateChaseCamera(player: KartEntity, dt: number, isCountdown: boolean) {
    const fwdX = Math.sin(player.yaw);
    const fwdZ = Math.cos(player.yaw);

    const distBack = isCountdown ? 7.8 : player.nitroTimer > 0 ? 8.6 : 7.1;
    const height = isCountdown ? 3.8 : 3.45;

    _camTargetPos.set(
      player.pos.x - fwdX * distBack,
      player.pos.y + height,
      player.pos.z - fwdZ * distBack
    );

    const lerpRate = isCountdown ? 4.2 : 9.5;
    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      _camTargetPos.x,
      lerpRate,
      dt
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      _camTargetPos.y,
      lerpRate,
      dt
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _camTargetPos.z,
      lerpRate,
      dt
    );

    // Decaying camera shake
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.7;
      this.shakeIntensity *= Math.exp(-8.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    _camLookAt.set(
      player.pos.x + fwdX * 7.5,
      player.pos.y + 1.3,
      player.pos.z + fwdZ * 7.5
    );
    this.camera.lookAt(_camLookAt);

    // Dynamic FOV widening with speed / nitro
    const targetFov =
      player.nitroTimer > 0
        ? 78
        : 62 + THREE.MathUtils.clamp(player.speed / 80, 0, 1) * 7;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateSunFollow(targetPos: THREE.Vector3) {
    this.sunLight.position.set(
      targetPos.x + 55,
      targetPos.y + 95,
      targetPos.z + 45
    );
    this.sunLight.target.position.copy(targetPos);
    this.sunLight.target.updateMatrixWorld();
  }

  private getKartProgress(k: KartEntity): number {
    if (k.finished && k.finishTimeMs !== null) {
      return TOTAL_LAPS + 1000000 / Math.max(1, k.finishTimeMs);
    }
    if (k.lap === 0) {
      return k.t > 0.5 ? k.t - 1.0 : k.t;
    }
    const effectiveT = k.checkpointMask === 0 && k.t > 0.85 ? k.t - 1.0 : k.t;
    return (k.lap - 1) + effectiveT;
  }

  private computeStandings(): RaceResultRacer[] {
    const sorted = [...this.karts].sort(
      (a, b) => this.getKartProgress(b) - this.getKartProgress(a)
    );
    return sorted.map((k, idx) => ({
      id: k.driver.id,
      name: k.driver.name,
      gender: k.driver.gender,
      style: k.driver.style,
      isPlayer: k.driver.isPlayer,
      rank: idx + 1,
      finishTimeMs: k.finishTimeMs,
      carNumber: k.driver.carNumber,
      primaryColor: k.driver.primaryColor,
    }));
  }

  private pushHudSnapshot() {
    if (!this.track || this.karts.length === 0) return;

    const player = this.karts.find((k) => k.driver.isPlayer) || this.karts[0];
    const standings = this.computeStandings();
    const playerRank =
      standings.find((s) => s.isPlayer)?.rank ?? 1;

    const { minX, maxX, minZ, maxZ } = this.track.bounds;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const maxSpan = Math.max(spanX, spanZ);

    const minimapDots: MinimapDot[] = this.karts.map((k) => ({
      id: k.driver.id,
      x: 0.1 + ((k.pos.x - minX) / maxSpan) * 0.8 + ((maxSpan - spanX) / (2 * maxSpan)) * 0.8,
      y: 0.1 + ((k.pos.z - minZ) / maxSpan) * 0.8 + ((maxSpan - spanZ) / (2 * maxSpan)) * 0.8,
      color: k.driver.primaryColor,
      isPlayer: k.driver.isPlayer,
    }));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      rank: playerRank,
      totalRacers: this.karts.length,
      lap: Math.min(TOTAL_LAPS, Math.max(1, player.lap)),
      totalLaps: TOTAL_LAPS,
      speedKmh: Math.round(Math.abs(player.speed) * 2.15),
      elapsedMs: this.elapsedMs,
      nitroUsed: player.nitroUsed,
      nitroActive: player.nitroTimer > 0,
      nitroRemainingRatio: Math.max(0, player.nitroTimer / 3.4),
      surface: player.surface,
      collisionSeverity: this.collisionBannerSeverity,
      collisionBannerTimer: this.collisionBannerTimer,
      minimapDots,
      minimapPath: this.track.minimapPath,
      standings,
      gyroRawAngle: this.gyroRawAngle,
      gyroEffectiveSteer: this.input.gyroSteer,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );

    if (this.track) this.track.dispose();
    for (const k of this.karts) k.mesh.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    if (this.envTexture) this.envTexture.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
