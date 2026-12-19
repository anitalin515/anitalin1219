import * as THREE from 'three';
import { DIFFICULTIES, THEMES } from '../data/gameCatalog';
import type { Difficulty, SurfaceType, ThemeId } from '../types/game';
import {
  createCheckeredTexture,
  createGroundTexture,
  createRoadTexture,
  createSkyGradientTexture,
  createSurfacePatchTexture,
} from './proceduralTextures';

export interface TrackSample {
  t: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  slope: number; // dy / ds
}

export interface OfftrackZone {
  tStart: number;
  tEnd: number;
  side: -1 | 1; // -1 left, +1 right
  innerOffset: number; // distance from road edge
  outerOffset: number;
  surface: Exclude<SurfaceType, 'road' | 'grass'>;
}

export interface TrackQueryResult {
  sampleIndex: number;
  t: number;
  closestPoint: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  lateralOffset: number;
  groundY: number;
  surface: SurfaceType;
}

export interface BuiltTrack {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  roadHalfWidth: number;
  shoulderWidth: number;
  offtrackZones: OfftrackZone[];
  minimapPath: Array<{ x: number; y: number }>;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  queryTrack: (x: number, z: number, hintIndex?: number) => TrackQueryResult;
  dispose: () => void;
}

function getWaypointsForDifficulty(difficulty: Difficulty, hillScale: number): THREE.Vector3[] {
  if (difficulty === 'easy') {
    // Wide, sweeping rounded circuit with gentle elevation
    return [
      new THREE.Vector3(0, 0.4, 220),
      new THREE.Vector3(145, 2.5 * hillScale + 0.4, 215),
      new THREE.Vector3(245, 5.5 * hillScale + 0.4, 120),
      new THREE.Vector3(240, 3.5 * hillScale + 0.4, -35),
      new THREE.Vector3(175, 0.8, -175),
      new THREE.Vector3(35, 0.4, -225),
      new THREE.Vector3(-125, 4 * hillScale + 0.4, -205),
      new THREE.Vector3(-230, 6 * hillScale + 0.4, -100),
      new THREE.Vector3(-235, 2.5 * hillScale + 0.4, 60),
      new THREE.Vector3(-155, 0.4, 195),
    ];
  }

  if (difficulty === 'normal') {
    // Technical S-bends + fast back straight
    return [
      new THREE.Vector3(0, 0.4, 235),
      new THREE.Vector3(150, 3 * hillScale + 0.4, 225),
      new THREE.Vector3(255, 8 * hillScale + 0.4, 125),
      new THREE.Vector3(205, 5 * hillScale + 0.4, 5),
      new THREE.Vector3(250, 1.5 * hillScale + 0.4, -135),
      new THREE.Vector3(135, 4 * hillScale + 0.4, -245),
      new THREE.Vector3(-15, 7 * hillScale + 0.4, -185),
      new THREE.Vector3(-140, 2.5 * hillScale + 0.4, -245),
      new THREE.Vector3(-255, 5 * hillScale + 0.4, -135),
      new THREE.Vector3(-190, 9 * hillScale + 0.4, 15),
      new THREE.Vector3(-240, 4 * hillScale + 0.4, 150),
      new THREE.Vector3(-130, 0.4, 230),
    ];
  }

  // Hard: tight hairpins, chicanes, dramatic slopes (non-intersecting)
  return [
    new THREE.Vector3(0, 0.4, 250),
    new THREE.Vector3(140, 4 * hillScale + 0.4, 245),
    new THREE.Vector3(270, 12 * hillScale + 0.4, 175),
    new THREE.Vector3(175, 8 * hillScale + 0.4, 65),
    new THREE.Vector3(275, 2.5 * hillScale + 0.4, -35),
    new THREE.Vector3(245, 10 * hillScale + 0.4, -195),
    new THREE.Vector3(95, 14 * hillScale + 0.4, -260),
    new THREE.Vector3(15, 4 * hillScale + 0.4, -140),
    new THREE.Vector3(-90, 2.5 * hillScale + 0.4, -255),
    new THREE.Vector3(-255, 11 * hillScale + 0.4, -205),
    new THREE.Vector3(-275, 13 * hillScale + 0.4, -35),
    new THREE.Vector3(-155, 5 * hillScale + 0.4, 45),
    new THREE.Vector3(-265, 8 * hillScale + 0.4, 165),
    new THREE.Vector3(-140, 1.5 * hillScale + 0.4, 248),
  ];
}

function generateOfftrackZones(): OfftrackZone[] {
  // Guarantee all 4 special off-track terrain types + natural grass & slopes appear visibly around the circuit
  const zones: OfftrackZone[] = [
    { tStart: 0.06, tEnd: 0.12, side: 1, innerOffset: 0.4, outerOffset: 9.5, surface: 'gravel' },
    { tStart: 0.14, tEnd: 0.2, side: -1, innerOffset: 0.4, outerOffset: 8.5, surface: 'puddle' },
    { tStart: 0.22, tEnd: 0.29, side: 1, innerOffset: 1.5, outerOffset: 11, surface: 'slope' },
    { tStart: 0.31, tEnd: 0.37, side: -1, innerOffset: 0.4, outerOffset: 9.2, surface: 'mud' },
    { tStart: 0.41, tEnd: 0.47, side: 1, innerOffset: 0.4, outerOffset: 9.0, surface: 'puddle' },
    { tStart: 0.5, tEnd: 0.57, side: -1, innerOffset: 0.4, outerOffset: 10.0, surface: 'gravel' },
    { tStart: 0.6, tEnd: 0.67, side: 1, innerOffset: 0.4, outerOffset: 9.2, surface: 'mud' },
    { tStart: 0.7, tEnd: 0.77, side: -1, innerOffset: 1.5, outerOffset: 11.0, surface: 'slope' },
    { tStart: 0.8, tEnd: 0.86, side: 1, innerOffset: 0.4, outerOffset: 9.0, surface: 'gravel' },
    { tStart: 0.88, tEnd: 0.94, side: -1, innerOffset: 0.4, outerOffset: 8.8, surface: 'puddle' },
  ];
  return zones;
}

function buildRibbonGeometry(
  samples: TrackSample[],
  offsetLeft: number,
  offsetRight: number,
  yOffsetLeft: number,
  yOffsetRight: number,
  uRepeat: number,
  vPerUnit: number
): THREE.BufferGeometry {
  const count = samples.length;
  const positions = new Float32Array((count + 1) * 2 * 3);
  const uvs = new Float32Array((count + 1) * 2 * 2);
  const indices: number[] = [];

  let accumDist = 0;
  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    if (i > 0) {
      const prev = samples[(i - 1) % count];
      accumDist += s.pos.distanceTo(prev.pos);
    }

    const pL = s.pos
      .clone()
      .addScaledVector(s.right, offsetLeft)
      .add(new THREE.Vector3(0, yOffsetLeft, 0));
    const pR = s.pos
      .clone()
      .addScaledVector(s.right, offsetRight)
      .add(new THREE.Vector3(0, yOffsetRight, 0));

    const vi = i * 2;
    positions[vi * 3] = pL.x;
    positions[vi * 3 + 1] = pL.y;
    positions[vi * 3 + 2] = pL.z;

    positions[(vi + 1) * 3] = pR.x;
    positions[(vi + 1) * 3 + 1] = pR.y;
    positions[(vi + 1) * 3 + 2] = pR.z;

    const vCoord = accumDist * vPerUnit;
    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = vCoord;
    uvs[(vi + 1) * 2] = uRepeat;
    uvs[(vi + 1) * 2 + 1] = vCoord;

    if (i < count) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      // Winding order so surface normals point UP (+Y)
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildTrack(
  scene: THREE.Scene,
  difficulty: Difficulty,
  themeId: ThemeId,
  anisotropy: number
): BuiltTrack {
  const diffCfg = DIFFICULTIES[difficulty];
  const themeCfg = THEMES[themeId];
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const trackDisposables = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Sky & Fog setup
  const skyTex = trackDisposables(
    createSkyGradientTexture(themeCfg.skyTop, themeCfg.skyBottom)
  );
  scene.background = skyTex;
  scene.fog = new THREE.FogExp2(themeCfg.fogColor, themeCfg.fogDensity);

  // Curve & 600 uniform samples
  const waypoints = getWaypointsForDifficulty(difficulty, diffCfg.hillScale);
  const curve = new THREE.CatmullRomCurve3(waypoints, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const sampleCount = 600;
  const samples: TrackSample[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const flatTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatTan, up).normalize();
    const slope = tangent.y;

    samples.push({ t, pos, tangent, right, slope });
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x);
    minZ = Math.min(minZ, pos.z);
    maxZ = Math.max(maxZ, pos.z);
  }

  // Minimap path normalized to [0.08, 0.92]
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const maxSpan = Math.max(spanX, spanZ);
  const minimapPath: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < sampleCount; i += 6) {
    const p = samples[i].pos;
    minimapPath.push({
      x: 0.1 + ((p.x - minX) / maxSpan) * 0.8 + ((maxSpan - spanX) / (2 * maxSpan)) * 0.8,
      y: 0.1 + ((p.z - minZ) / maxSpan) * 0.8 + ((maxSpan - spanZ) / (2 * maxSpan)) * 0.8,
    });
  }

  // Ground plane far horizon
  const groundTex = trackDisposables(
    createGroundTexture(themeCfg.groundBase, Boolean(themeCfg.isNightOrTech), anisotropy)
  );
  const groundGeo = trackDisposables(new THREE.PlaneGeometry(1800, 1800));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = trackDisposables(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: themeCfg.isNightOrTech ? 0.55 : 0.92,
      metalness: themeCfg.isNightOrTech ? 0.25 : 0.0,
    })
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.5;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Beach ocean or lakeside water plane
  if (themeId === 'beach' || themeId === 'lakeside') {
    const waterGeo = trackDisposables(new THREE.PlaneGeometry(1800, 1800));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = trackDisposables(
      new THREE.MeshStandardMaterial({
        color: themeId === 'beach' ? '#0284C7' : '#0E7490',
        roughness: 0.18,
        metalness: 0.25,
        transparent: true,
        opacity: 0.82,
      })
    );
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(themeId === 'beach' ? 350 : 0, -0.7, 0);
    group.add(waterMesh);
  }

  // Road mesh (raised slightly so it always stands cleanly above shoulder & ground)
  const roadTex = trackDisposables(
    createRoadTexture(
      themeCfg.roadTint,
      themeCfg.curbA,
      themeCfg.curbB,
      Boolean(themeCfg.isNightOrTech),
      anisotropy
    )
  );
  const hw = diffCfg.roadHalfWidth;
  const roadGeo = trackDisposables(
    buildRibbonGeometry(samples, -hw, hw, 0.12, 0.12, 1, 0.055)
  );
  const roadMat = trackDisposables(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.68,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Left & Right sloped grass/shoulder embankments extending smoothly to ground
  const sw = diffCfg.shoulderWidth;
  const leftShoulderGeo = trackDisposables(
    buildRibbonGeometry(samples, -(hw + sw), -hw, -0.45, 0.06, 1, 0.04)
  );
  const rightShoulderGeo = trackDisposables(
    buildRibbonGeometry(samples, hw, hw + sw, 0.06, -0.45, 1, 0.04)
  );
  const shoulderMat = trackDisposables(
    new THREE.MeshStandardMaterial({
      color: themeId === 'beach' ? '#FDE68A' : themeId === 'tech' ? '#1E293B' : '#5EA847',
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const leftShoulder = new THREE.Mesh(leftShoulderGeo, shoulderMat);
  const rightShoulder = new THREE.Mesh(rightShoulderGeo, shoulderMat);
  leftShoulder.receiveShadow = true;
  rightShoulder.receiveShadow = true;
  group.add(leftShoulder, rightShoulder);

  // Crisp 3D roadside delineator posts along both edges so road boundary pops in 3D
  const postStep = 6;
  const postPairs = Math.floor(sampleCount / postStep);
  const postGeo = trackDisposables(new THREE.CylinderGeometry(0.18, 0.22, 1.35, 8));
  postGeo.translate(0, 0.675, 0);
  const postMat = trackDisposables(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.35,
      emissive: themeCfg.isNightOrTech ? themeCfg.curbA : '#000000',
      emissiveIntensity: themeCfg.isNightOrTech ? 0.5 : 0,
    })
  );
  const posts = new THREE.InstancedMesh(postGeo, postMat, postPairs * 2);
  const postDummy = new THREE.Object3D();
  const postColor = new THREE.Color();
  for (let p = 0; p < postPairs; p++) {
    const s = samples[p * postStep];
    const colHex = p % 2 === 0 ? themeCfg.curbA : themeCfg.curbB;
    postColor.set(colHex);

    // Left post
    postDummy.position.copy(s.pos).addScaledVector(s.right, -(hw + 0.6));
    postDummy.position.y += 0.05;
    postDummy.updateMatrix();
    posts.setMatrixAt(p * 2, postDummy.matrix);
    posts.setColorAt(p * 2, postColor);

    // Right post
    postDummy.position.copy(s.pos).addScaledVector(s.right, hw + 0.6);
    postDummy.position.y += 0.05;
    postDummy.updateMatrix();
    posts.setMatrixAt(p * 2 + 1, postDummy.matrix);
    posts.setColorAt(p * 2 + 1, postColor);
  }
  posts.instanceMatrix.needsUpdate = true;
  if (posts.instanceColor) posts.instanceColor.needsUpdate = true;
  posts.computeBoundingSphere();
  group.add(posts);

  // Off-track hazard patches (gravel, puddle, mud, slope) rendered visibly along shoulders
  const offtrackZones = generateOfftrackZones();
  const patchTextures = {
    gravel: trackDisposables(createSurfacePatchTexture('gravel', anisotropy)),
    puddle: trackDisposables(createSurfacePatchTexture('puddle', anisotropy)),
    mud: trackDisposables(createSurfacePatchTexture('mud', anisotropy)),
    slope: trackDisposables(createSurfacePatchTexture('slope', anisotropy)),
  };

  for (const zone of offtrackZones) {
    const startIdx = Math.floor(zone.tStart * sampleCount);
    const endIdx = Math.floor(zone.tEnd * sampleCount);
    const subSamples: TrackSample[] = [];
    for (let i = startIdx; i <= endIdx; i++) {
      subSamples.push(samples[i % sampleCount]);
    }
    if (subSamples.length < 2) continue;

    const offA =
      zone.side === 1 ? hw + zone.innerOffset : -(hw + zone.outerOffset);
    const offB =
      zone.side === 1 ? hw + zone.outerOffset : -(hw + zone.innerOffset);
    const yA = zone.surface === 'slope' && zone.side === -1 ? 1.8 : 0.08;
    const yB = zone.surface === 'slope' && zone.side === 1 ? 1.8 : 0.08;

    const patchGeo = trackDisposables(
      buildRibbonGeometry(subSamples, offA, offB, yA, yB, 1, 0.06)
    );
    const patchMat = trackDisposables(
      new THREE.MeshStandardMaterial({
        map: patchTextures[zone.surface],
        roughness: zone.surface === 'puddle' ? 0.08 : zone.surface === 'mud' ? 0.35 : 0.92,
        metalness: zone.surface === 'puddle' ? 0.35 : 0.04,
        transparent: zone.surface === 'puddle' || zone.surface === 'mud',
        depthWrite: zone.surface !== 'puddle',
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const patchMesh = new THREE.Mesh(patchGeo, patchMat);
    patchMesh.receiveShadow = true;
    group.add(patchMesh);
  }

  // Start / Finish Gantry Arch at sample 0
  const startSample = samples[0];
  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startSample.pos);
  const startYaw = Math.atan2(startSample.tangent.x, startSample.tangent.z);
  gantryGroup.rotation.y = startYaw;

  const pillarGeo = trackDisposables(new THREE.CylinderGeometry(0.6, 0.75, 10, 12));
  const pillarMat = trackDisposables(
    new THREE.MeshStandardMaterial({
      color: themeCfg.curbA,
      roughness: 0.35,
      metalness: 0.4,
    })
  );
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-(hw + 1.2), 5, 0);
  leftPillar.castShadow = true;
  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(hw + 1.2, 5, 0);
  rightPillar.castShadow = true;

  const bannerTex = trackDisposables(createCheckeredTexture(anisotropy));
  const bannerGeo = trackDisposables(new THREE.BoxGeometry(hw * 2 + 3.2, 2.4, 0.8));
  const bannerMat = trackDisposables(
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.45 })
  );
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 9.6, 0);
  banner.castShadow = true;

  // Checkered start line strip on asphalt
  const finishStripGeo = trackDisposables(new THREE.PlaneGeometry(hw * 2 - 1.2, 3.2));
  finishStripGeo.rotateX(-Math.PI / 2);
  const finishStrip = new THREE.Mesh(
    finishStripGeo,
    trackDisposables(
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.65,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    )
  );
  finishStrip.position.set(0, 0.09, 0);
  gantryGroup.add(leftPillar, rightPillar, banner, finishStrip);
  group.add(gantryGroup);

  // Scenery Props via InstancedMesh (grounded, varied scale, color variation)
  addThemeScenery(group, samples, hw + sw + 3, themeId, trackDisposables);

  scene.add(group);

  const queryTrack = (x: number, z: number, hintIndex?: number): TrackQueryResult => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < sampleCount) {
      for (let d = -26; d <= 26; d++) {
        const idx = (hintIndex + d + sampleCount) % sampleCount;
        const p = samples[idx].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = idx;
        }
      }
    }

    // Global fallback if far from hint
    if (bestDistSq > 55 * 55) {
      bestDistSq = Infinity;
      for (let i = 0; i < sampleCount; i++) {
        const p = samples[i].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = i;
        }
      }
    }

    const s = samples[bestIdx];
    const relX = x - s.pos.x;
    const relZ = z - s.pos.z;
    const lateralOffset = relX * s.right.x + relZ * s.right.z;
    const absLat = Math.abs(lateralOffset);

    let surface: SurfaceType = 'road';
    let groundY = s.pos.y;

    if (absLat > hw) {
      const distBeyondRoad = absLat - hw;
      const side: -1 | 1 = lateralOffset >= 0 ? 1 : -1;
      surface = 'grass';

      // Check special off-track zones
      for (const zItem of offtrackZones) {
        if (
          zItem.side === side &&
          s.t >= zItem.tStart &&
          s.t <= zItem.tEnd &&
          distBeyondRoad >= zItem.innerOffset &&
          distBeyondRoad <= zItem.outerOffset
        ) {
          surface = zItem.surface;
          break;
        }
      }

      // Outer slope elevation beyond shoulder or on slope zones
      if (surface === 'slope') {
        groundY += Math.min(2.0, distBeyondRoad * 0.22);
      } else if (distBeyondRoad > 2.5) {
        groundY = THREE.MathUtils.lerp(s.pos.y, Math.max(-0.2, s.pos.y - 0.3), Math.min(1, (distBeyondRoad - 2.5) / 8));
      }
    }

    return {
      sampleIndex: bestIdx,
      t: s.t,
      closestPoint: s.pos,
      tangent: s.tangent,
      right: s.right,
      lateralOffset,
      groundY,
      surface,
    };
  };

  return {
    group,
    curve,
    samples,
    totalLength,
    roadHalfWidth: hw,
    shoulderWidth: sw,
    offtrackZones,
    minimapPath,
    bounds: { minX, maxX, minZ, maxZ },
    queryTrack,
    dispose: () => {
      scene.remove(group);
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}

function addThemeScenery(
  group: THREE.Group,
  samples: TrackSample[],
  clearDist: number,
  themeId: ThemeId,
  trackDisposables: <T extends { dispose: () => void }>(item: T) => T
) {
  const themeCfg = THEMES[themeId];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Compute safe placements along track sides without ever intersecting road
  const placements: Array<{ pos: THREE.Vector3; yaw: number; scale: number; side: number; idx: number }> = [];
  for (let i = 0; i < samples.length; i += 9) {
    const s = samples[i];
    const side = i % 18 === 0 ? 1 : -1;
    const dist = clearDist + 5 + (i % 5) * 4.5;
    const p = s.pos.clone().addScaledVector(s.right, side * dist);
    // Keep away from any other track segment
    let tooClose = false;
    for (let j = 0; j < samples.length; j += 12) {
      const other = samples[j].pos;
      const dx = p.x - other.x;
      const dz = p.z - other.z;
      if (dx * dx + dz * dz < (clearDist + 1.5) * (clearDist + 1.5)) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      placements.push({
        pos: p,
        yaw: Math.atan2(s.tangent.x, s.tangent.z),
        scale: 0.85 + ((i * 17) % 30) / 100,
        side,
        idx: i,
      });
    }
  }

  // Primary vertical scenery (trees, pylons, buildings, rocks)
  const count = placements.length;
  if (count > 0) {
    if (themeId === 'tech') {
      // Glowing cyber pylons + outer circuit rings
      const pylonGeo = trackDisposables(new THREE.BoxGeometry(1.6, 14, 1.6));
      pylonGeo.translate(0, 7, 0);
      const pylonMat = trackDisposables(
        new THREE.MeshStandardMaterial({
          color: '#1E293B',
          roughness: 0.25,
          metalness: 0.85,
          emissive: themeCfg.accentPropColor,
          emissiveIntensity: 0.55,
        })
      );
      const pylons = new THREE.InstancedMesh(pylonGeo, pylonMat, count);
      for (let i = 0; i < count; i++) {
        const pl = placements[i];
        dummy.position.set(pl.pos.x, Math.max(-0.35, pl.pos.y - 0.3), pl.pos.z);
        dummy.rotation.set(0, pl.yaw, 0);
        dummy.scale.set(pl.scale, pl.scale * (0.9 + (i % 3) * 0.25), pl.scale);
        dummy.updateMatrix();
        pylons.setMatrixAt(i, dummy.matrix);
        color.set(i % 2 === 0 ? themeCfg.accentPropColor : themeCfg.secondaryPropColor);
        pylons.setColorAt(i, color);
      }
      pylons.instanceMatrix.needsUpdate = true;
      if (pylons.instanceColor) pylons.instanceColor.needsUpdate = true;
      pylons.computeBoundingSphere();
      group.add(pylons);
    } else if (themeId === 'town' || themeId === 'national') {
      // Colorful anime buildings / ceremonial stands
      const bodyGeo = trackDisposables(new THREE.BoxGeometry(7.5, 9, 7.5));
      bodyGeo.translate(0, 4.5, 0);
      const bodyMat = trackDisposables(
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 })
      );
      const roofGeo = trackDisposables(new THREE.ConeGeometry(6.2, 4.2, 4));
      roofGeo.rotateY(Math.PI / 4);
      roofGeo.translate(0, 11, 0);
      const roofMat = trackDisposables(
        new THREE.MeshStandardMaterial({ color: themeCfg.accentPropColor, roughness: 0.6 })
      );
      const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
      const roofs = new THREE.InstancedMesh(roofGeo, roofMat, count);
      const wallPalette =
        themeId === 'town'
          ? ['#FEF3C7', '#E0F2FE', '#FCE7F3', '#DCFCE7', '#EDE9FE']
          : ['#F8FAFC', '#FEE2E2', '#DBEAFE'];
      const roofPalette =
        themeId === 'town'
          ? ['#F97316', '#EC4899', '#3B82F6', '#10B981']
          : ['#DC2626', '#2563EB', '#FACC15'];

      for (let i = 0; i < count; i++) {
        const pl = placements[i];
        dummy.position.set(pl.pos.x, Math.max(-0.35, pl.pos.y - 0.3), pl.pos.z);
        dummy.rotation.set(0, pl.yaw, 0);
        dummy.scale.setScalar(pl.scale);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        roofs.setMatrixAt(i, dummy.matrix);
        bodies.setColorAt(i, color.set(wallPalette[i % wallPalette.length]));
        roofs.setColorAt(i, color.set(roofPalette[i % roofPalette.length]));
      }
      bodies.instanceMatrix.needsUpdate = true;
      roofs.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
      bodies.computeBoundingSphere();
      roofs.computeBoundingSphere();
      group.add(bodies, roofs);
    } else if (themeId === 'mountain') {
      // Rocky peaks + alpine pine trees
      const rockGeo = trackDisposables(new THREE.ConeGeometry(14, 34, 6));
      rockGeo.translate(0, 17, 0);
      const rockMat = trackDisposables(
        new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.92, flatShading: true })
      );
      const pineGeo = trackDisposables(new THREE.ConeGeometry(3.2, 11, 7));
      pineGeo.translate(0, 5.5, 0);
      const pineMat = trackDisposables(
        new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 })
      );
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, Math.ceil(count / 2));
      const pines = new THREE.InstancedMesh(pineGeo, pineMat, count);
      let rIdx = 0;
      for (let i = 0; i < count; i++) {
        const pl = placements[i];
        dummy.position.set(pl.pos.x, Math.max(-0.35, pl.pos.y - 0.3), pl.pos.z);
        dummy.rotation.set(0, pl.yaw + i, 0);
        dummy.scale.setScalar(pl.scale);
        dummy.updateMatrix();
        pines.setMatrixAt(i, dummy.matrix);
        pines.setColorAt(i, color.set(i % 2 === 0 ? '#15803D' : '#166534'));

        if (i % 2 === 0 && rIdx < rocks.count) {
          dummy.position.set(
            pl.pos.x * 1.16,
            -0.5,
            pl.pos.z * 1.16
          );
          dummy.scale.set(1.1, 0.9 + (i % 4) * 0.3, 1.1);
          dummy.updateMatrix();
          rocks.setMatrixAt(rIdx++, dummy.matrix);
        }
      }
      pines.instanceMatrix.needsUpdate = true;
      rocks.instanceMatrix.needsUpdate = true;
      if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
      pines.computeBoundingSphere();
      rocks.computeBoundingSphere();
      group.add(pines, rocks);
    } else if (themeId === 'sky') {
      // Floating cumulus clouds & colorful hot-air balloons
      const cloudGeo = trackDisposables(new THREE.SphereGeometry(6.5, 14, 12));
      const cloudMat = trackDisposables(
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9 })
      );
      const balloonGeo = trackDisposables(new THREE.SphereGeometry(4.2, 16, 14));
      const balloonMat = trackDisposables(
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.45 })
      );
      const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, count);
      const balloons = new THREE.InstancedMesh(balloonGeo, balloonMat, Math.ceil(count / 3));
      const balloonColors = ['#EF4444', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'];
      let bIdx = 0;
      for (let i = 0; i < count; i++) {
        const pl = placements[i];
        dummy.position.set(pl.pos.x, pl.pos.y + 8 + (i % 4) * 4, pl.pos.z);
        dummy.rotation.set(0, pl.yaw, 0);
        dummy.scale.set(1.4 * pl.scale, 0.7 * pl.scale, 1.1 * pl.scale);
        dummy.updateMatrix();
        clouds.setMatrixAt(i, dummy.matrix);

        if (i % 3 === 0 && bIdx < balloons.count) {
          dummy.position.set(pl.pos.x * 1.08, pl.pos.y + 22 + (i % 3) * 6, pl.pos.z * 1.08);
          dummy.scale.set(1, 1.25, 1);
          dummy.updateMatrix();
          balloons.setMatrixAt(bIdx, dummy.matrix);
          balloons.setColorAt(bIdx, color.set(balloonColors[bIdx % balloonColors.length]));
          bIdx++;
        }
      }
      clouds.instanceMatrix.needsUpdate = true;
      balloons.instanceMatrix.needsUpdate = true;
      if (balloons.instanceColor) balloons.instanceColor.needsUpdate = true;
      clouds.computeBoundingSphere();
      balloons.computeBoundingSphere();
      group.add(clouds, balloons);
    } else {
      // Beach palms, relaxing windmills/trees, lakeside willows
      const trunkGeo = trackDisposables(new THREE.CylinderGeometry(0.45, 0.75, 8.5, 8));
      trunkGeo.translate(0, 4.25, 0);
      const trunkMat = trackDisposables(
        new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.9 })
      );
      const canopyGeo =
        themeId === 'beach'
          ? trackDisposables(new THREE.ConeGeometry(4.2, 2.4, 7))
          : trackDisposables(new THREE.DodecahedronGeometry(3.8, 1));
      canopyGeo.translate(0, 8.8, 0);
      const canopyMat = trackDisposables(
        new THREE.MeshStandardMaterial({
          color: themeCfg.accentPropColor,
          roughness: 0.78,
        })
      );

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
      const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
      const leafColors =
        themeId === 'beach'
          ? ['#16A34A', '#22C55E', '#15803D']
          : themeId === 'relaxing'
          ? ['#65A30D', '#84CC16', '#F472B6', '#FACC15']
          : ['#0D9488', '#10B981', '#F59E0B'];

      for (let i = 0; i < count; i++) {
        const pl = placements[i];
        dummy.position.set(pl.pos.x, Math.max(-0.35, pl.pos.y - 0.3), pl.pos.z);
        dummy.rotation.set(themeId === 'beach' ? 0.14 : 0, pl.yaw + i, 0);
        dummy.scale.setScalar(pl.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        canopies.setMatrixAt(i, dummy.matrix);
        canopies.setColorAt(i, color.set(leafColors[i % leafColors.length]));
      }
      trunks.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere();
      canopies.computeBoundingSphere();
      group.add(trunks, canopies);
    }
  }

  // Trackside arches at 33% and 66% for spatial rhythm & speed sensation
  for (const frac of [0.33, 0.66]) {
    const idx = Math.floor(frac * samples.length);
    const s = samples[idx];
    const archGroup = new THREE.Group();
    archGroup.position.copy(s.pos);
    archGroup.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

    const archGeo = trackDisposables(new THREE.TorusGeometry(clearDist - 12, 0.55, 8, 24, Math.PI));
    const archMat = trackDisposables(
      new THREE.MeshStandardMaterial({
        color: themeCfg.secondaryPropColor,
        roughness: 0.35,
        metalness: 0.4,
        emissive: themeCfg.isNightOrTech ? themeCfg.accentPropColor : '#000000',
        emissiveIntensity: themeCfg.isNightOrTech ? 0.6 : 0,
      })
    );
    const arch = new THREE.Mesh(archGeo, archMat);
    archGroup.add(arch);
    group.add(archGroup);
  }
}
