import * as THREE from 'three';
import type { DriverProfile } from '../types/game';
import {
  createContactShadowTexture,
  createNumberDecalTexture,
} from './proceduralTextures';

export interface BuiltKart {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  driverBody: THREE.Group;
  driverHead: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheels: THREE.Mesh[];
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  dispose: () => void;
}

export function buildKart(
  driver: DriverProfile,
  anisotropy: number
): BuiltKart {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials with clearcoat car paint & varied roughness/metalness
  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: driver.primaryColor,
      roughness: 0.22,
      metalness: 0.25,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    })
  );

  const secondaryMat = track(
    new THREE.MeshStandardMaterial({
      color: driver.secondaryColor,
      roughness: 0.35,
      metalness: 0.15,
    })
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: driver.accentColor,
      roughness: 0.28,
      metalness: 0.35,
      emissive: driver.accentColor,
      emissiveIntensity: 0.12,
    })
  );

  const darkFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.65,
      metalness: 0.45,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      roughness: 0.16,
      metalness: 0.92,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: '#0F172A',
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  // 1. Contact shadow grounded at y=0.03
  const shadowTex = track(createContactShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(3.2, 4.2));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // 2. Lower chassis floor pan
  const floorGeo = track(new THREE.BoxGeometry(1.48, 0.2, 2.7));
  const floor = new THREE.Mesh(floorGeo, darkFrameMat);
  floor.position.set(0, 0.36, 0);
  floor.castShadow = true;
  bodyGroup.add(floor);

  // 3. Sculpted extruded front nose & body shell
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.55, -1.25);
  hullShape.lineTo(0.55, -1.25);
  hullShape.lineTo(0.68, 0.45);
  hullShape.lineTo(0.36, 1.38);
  hullShape.lineTo(-0.36, 1.38);
  hullShape.lineTo(-0.68, 0.45);
  hullShape.closePath();

  const hullGeo = track(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.08,
      bevelSegments: 2,
    })
  );
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, paintMat);
  hull.position.set(0, 0.78, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  bodyGroup.add(hull);

  // 4. Side pods (left & right)
  const podGeo = track(new THREE.BoxGeometry(0.32, 0.28, 1.35));
  const leftPod = new THREE.Mesh(podGeo, secondaryMat);
  leftPod.position.set(-0.78, 0.48, -0.05);
  leftPod.castShadow = true;
  const rightPod = new THREE.Mesh(podGeo, secondaryMat);
  rightPod.position.set(0.78, 0.48, -0.05);
  rightPod.castShadow = true;
  bodyGroup.add(leftPod, rightPod);

  // 5. Front wing + Racing Number Decal
  const frontWingGeo = track(new THREE.BoxGeometry(1.72, 0.1, 0.42));
  const frontWing = new THREE.Mesh(frontWingGeo, accentMat);
  frontWing.position.set(0, 0.34, 1.36);
  frontWing.castShadow = true;
  bodyGroup.add(frontWing);

  const decalTex = track(
    createNumberDecalTexture(
      driver.carNumber,
      driver.primaryColor,
      driver.accentColor,
      anisotropy
    )
  );
  const decalGeo = track(new THREE.PlaneGeometry(0.52, 0.52));
  decalGeo.rotateX(-Math.PI / 2 + 0.18);
  const decalMat = track(
    new THREE.MeshStandardMaterial({
      map: decalTex,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const decalMesh = new THREE.Mesh(decalGeo, decalMat);
  decalMesh.position.set(0, 0.89, 0.86);
  bodyGroup.add(decalMesh);

  // 6. Sleek lower rear spoiler wing (does not block driver view from behind)
  const strutGeo = track(new THREE.BoxGeometry(0.1, 0.34, 0.22));
  const strutL = new THREE.Mesh(strutGeo, darkFrameMat);
  strutL.position.set(-0.48, 0.84, -1.14);
  const strutR = new THREE.Mesh(strutGeo, darkFrameMat);
  strutR.position.set(0.48, 0.84, -1.14);

  const spoilerGeo = track(new THREE.BoxGeometry(1.66, 0.08, 0.36));
  const spoiler = new THREE.Mesh(spoilerGeo, accentMat);
  spoiler.position.set(0, 1.0, -1.2);
  spoiler.rotation.x = 0.14;
  spoiler.castShadow = true;
  bodyGroup.add(strutL, strutR, spoiler);

  const exhaustGeo = track(new THREE.CylinderGeometry(0.1, 0.12, 0.46, 12));
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustL = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaustL.position.set(-0.34, 0.58, -1.38);
  const exhaustR = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaustR.position.set(0.34, 0.58, -1.38);
  bodyGroup.add(exhaustL, exhaustR);

  const flameGeo = track(new THREE.ConeGeometry(0.14, 0.95, 10));
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.9,
    })
  );
  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(-0.34, 0.58, -1.92);
  flameLeft.visible = false;
  const flameRight = new THREE.Mesh(flameGeo, flameMat);
  flameRight.position.set(0.34, 0.58, -1.92);
  flameRight.visible = false;
  bodyGroup.add(flameLeft, flameRight);

  // 7. Headlights
  const lampGeo = track(new THREE.SphereGeometry(0.11, 10, 10));
  const lampMat = track(
    new THREE.MeshBasicMaterial({ color: '#FEF08A' })
  );
  const lampL = new THREE.Mesh(lampGeo, lampMat);
  lampL.position.set(-0.46, 0.62, 1.32);
  const lampR = new THREE.Mesh(lampGeo, lampMat);
  lampR.position.set(0.46, 0.62, 1.32);
  bodyGroup.add(lampL, lampR);

  // 8. 4 Wheels (front pair inside steering pivots)
  const tireGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.32, 18));
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 12));
  hubGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Mesh[] = [];
  const createWheel = () => {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const hub = new THREE.Mesh(hubGeo, accentMat);
    tire.add(hub);
    tire.castShadow = true;
    wheels.push(tire);
    return tire;
  };

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-0.88, 0.36, 0.88);
  frontLeftPivot.add(createWheel());

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(0.88, 0.36, 0.88);
  frontRightPivot.add(createWheel());

  const rearLeft = createWheel();
  rearLeft.position.set(-0.92, 0.36, -0.88);
  rearLeft.scale.set(1.12, 1.12, 1.12);

  const rearRight = createWheel();
  rearRight.position.set(0.92, 0.36, -0.88);
  rearRight.scale.set(1.12, 1.12, 1.12);

  root.add(frontLeftPivot, frontRightPivot, rearLeft, rearRight);

  // 9. Prominent Open-Cockpit Anime Racer Character (clearly visible from rear & front)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.86, -0.06);

  const driverBody = new THREE.Group();
  driverGroup.add(driverBody);

  const suitMat = track(
    new THREE.MeshStandardMaterial({ color: driver.suitColor, roughness: 0.48 })
  );
  const collarMat = track(
    new THREE.MeshStandardMaterial({ color: driver.secondaryColor, roughness: 0.4 })
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({ color: '#FDE6D8', roughness: 0.62 })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({ color: driver.hairColor, roughness: 0.45 })
  );
  const goggleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#0EA5E9',
      roughness: 0.1,
      metalness: 0.25,
      clearcoat: 1.0,
    })
  );
  const eyeMat = track(
    new THREE.MeshBasicMaterial({ color: '#0F172A' })
  );

  // Racing seat backrest
  const seatGeo = track(new THREE.BoxGeometry(0.58, 0.56, 0.14));
  const seat = new THREE.Mesh(seatGeo, darkFrameMat);
  seat.position.set(0, 0.2, -0.3);
  seat.rotation.x = -0.18;
  driverGroup.add(seat);

  // Steering column & wheel
  const swGeo = track(new THREE.TorusGeometry(0.2, 0.04, 8, 16));
  const sw = new THREE.Mesh(swGeo, darkFrameMat);
  sw.position.set(0, 0.4, 0.48);
  sw.rotation.x = -0.5;
  driverGroup.add(sw);

  // Driver Torso + Shoulders + Back Racing Stripe
  const torsoGeo = track(new THREE.CapsuleGeometry(0.27, 0.34, 8, 14));
  const torso = new THREE.Mesh(torsoGeo, suitMat);
  torso.position.set(0, 0.3, -0.02);
  torso.castShadow = true;
  driverBody.add(torso);

  const shoulderGeo = track(new THREE.BoxGeometry(0.76, 0.2, 0.32));
  const shoulders = new THREE.Mesh(shoulderGeo, suitMat);
  shoulders.position.set(0, 0.46, -0.02);
  shoulders.castShadow = true;
  driverBody.add(shoulders);

  const backStripeGeo = track(new THREE.BoxGeometry(0.24, 0.42, 0.08));
  const backStripe = new THREE.Mesh(backStripeGeo, accentMat);
  backStripe.position.set(0, 0.34, -0.26);
  driverBody.add(backStripe);

  const collarGeo = track(new THREE.TorusGeometry(0.2, 0.06, 8, 16));
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(0, 0.57, 0);
  driverBody.add(collar);

  // Left & Right Arms + Gloved Hands gripping steering wheel
  const armGeo = track(new THREE.CapsuleGeometry(0.08, 0.38, 6, 10));
  const handGeo = track(new THREE.SphereGeometry(0.1, 10, 10));
  const armL = new THREE.Mesh(armGeo, suitMat);
  armL.position.set(-0.32, 0.43, 0.22);
  armL.rotation.set(Math.PI / 2.2, 0, -0.35);
  const handL = new THREE.Mesh(handGeo, accentMat);
  handL.position.set(-0.19, 0.42, 0.45);

  const armR = new THREE.Mesh(armGeo, suitMat);
  armR.position.set(0.32, 0.43, 0.22);
  armR.rotation.set(Math.PI / 2.2, 0, 0.35);
  const handR = new THREE.Mesh(handGeo, accentMat);
  handR.position.set(0.19, 0.42, 0.45);
  driverBody.add(armL, handL, armR, handR);

  // Expressive Anime / Cartoon Head Group (large enough to read clearly in 3rd-person)
  const driverHead = new THREE.Group();
  driverHead.position.set(0, 0.92, 0.02);
  if (driver.gender === 'cartoon') {
    driverHead.scale.setScalar(1.16);
  }
  driverBody.add(driverHead);

  const headGeo = track(new THREE.SphereGeometry(0.36, 18, 16));
  const head = new THREE.Mesh(
    headGeo,
    driver.gender === 'cartoon' ? hairMat : skinMat
  );
  head.castShadow = true;
  driverHead.add(head);

  if (driver.gender === 'cartoon') {
    // Round cartoon mascot ears + cream snout + rosy cheeks
    const mEarGeo = track(new THREE.SphereGeometry(0.16, 12, 10));
    const mEarL = new THREE.Mesh(mEarGeo, hairMat);
    mEarL.position.set(-0.29, 0.31, -0.02);
    const mEarR = new THREE.Mesh(mEarGeo, hairMat);
    mEarR.position.set(0.29, 0.31, -0.02);
    const innerEarGeo = track(new THREE.SphereGeometry(0.085, 10, 8));
    const innerL = new THREE.Mesh(innerEarGeo, secondaryMat);
    innerL.position.set(-0.29, 0.31, 0.08);
    const innerR = new THREE.Mesh(innerEarGeo, secondaryMat);
    innerR.position.set(0.29, 0.31, 0.08);
    const snoutGeo = track(new THREE.SphereGeometry(0.16, 12, 10));
    snoutGeo.scale(1.25, 0.85, 0.8);
    const snout = new THREE.Mesh(snoutGeo, secondaryMat);
    snout.position.set(0, -0.09, 0.3);
    const noseGeo = track(new THREE.SphereGeometry(0.055, 8, 8));
    const nose = new THREE.Mesh(noseGeo, eyeMat);
    nose.position.set(0, -0.05, 0.43);
    const cheekMat = track(new THREE.MeshBasicMaterial({ color: '#FB7185' }));
    const cheekGeo = track(new THREE.SphereGeometry(0.06, 8, 8));
    const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
    cheekL.position.set(-0.22, -0.06, 0.28);
    const cheekR = new THREE.Mesh(cheekGeo, cheekMat);
    cheekR.position.set(0.22, -0.06, 0.28);
    const tailBallGeo = track(new THREE.SphereGeometry(0.15, 10, 10));
    const tailBall = new THREE.Mesh(tailBallGeo, secondaryMat);
    tailBall.position.set(0, 0.14, -0.36);
    driverHead.add(mEarL, mEarR, innerL, innerR, snout, nose, cheekL, cheekR);
    driverBody.add(tailBall);
  } else {
    // Full Back & Top Anime Hair Shell (so head looks vivid & styled from behind!)
    const hairCapGeo = track(
      new THREE.SphereGeometry(0.385, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.65)
    );
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.rotation.x = -0.35;
    hairCap.castShadow = true;
    driverHead.add(hairCap);

    const backHairGeo = track(
      new THREE.SphereGeometry(0.385, 16, 14, Math.PI * 0.65, Math.PI * 1.7, 0.15, Math.PI * 0.72)
    );
    const backHair = new THREE.Mesh(backHairGeo, hairMat);
    backHair.rotation.y = Math.PI / 2;
    driverHead.add(backHair);
  }

  // Anime / Cartoon Eyes on Front (+Z)
  const eyeGeo = track(new THREE.SphereGeometry(driver.gender === 'cartoon' ? 0.068 : 0.055, 8, 8));
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.13, 0.03, 0.335);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.13, 0.03, 0.335);
  driverHead.add(eyeL, eyeR);

  // Goggle band around head + front goggles perched on forehead
  const bandGeo = track(new THREE.CylinderGeometry(0.395, 0.395, 0.09, 18, 1, true));
  const band = new THREE.Mesh(bandGeo, accentMat);
  band.position.set(0, 0.13, 0);
  driverHead.add(band);

  const goggleFrameGeo = track(new THREE.BoxGeometry(0.46, 0.16, 0.14));
  const goggleFrame = new THREE.Mesh(goggleFrameGeo, goggleMat);
  goggleFrame.position.set(0, 0.14, 0.34);
  driverHead.add(goggleFrame);

  // Style-specific prominent silhouettes (clearly readable from rear chase camera!)
  if (driver.style === 'cute') {
    // Cute twin-tail puffs + prominent cat/bunny ears + back ribbon
    const earGeo = track(new THREE.ConeGeometry(0.12, 0.32, 10));
    const earL = new THREE.Mesh(earGeo, paintMat);
    earL.position.set(-0.22, 0.42, 0.02);
    earL.rotation.z = 0.32;
    const earR = new THREE.Mesh(earGeo, paintMat);
    earR.position.set(0.22, 0.42, 0.02);
    earR.rotation.z = -0.32;
    const puffGeo = track(new THREE.SphereGeometry(0.18, 12, 10));
    const puffL = new THREE.Mesh(puffGeo, hairMat);
    puffL.position.set(-0.38, -0.05, -0.22);
    const puffR = new THREE.Mesh(puffGeo, hairMat);
    puffR.position.set(0.38, -0.05, -0.22);
    driverHead.add(earL, earR, puffL, puffR);
  } else if (driver.style === 'youthful') {
    // Sporty racing cap with visible back brim + energetic ponytail
    const capGeo = track(new THREE.SphereGeometry(0.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45));
    const cap = new THREE.Mesh(capGeo, paintMat);
    cap.position.set(0, 0.04, 0);
    const brimGeo = track(new THREE.BoxGeometry(0.44, 0.06, 0.28));
    const brim = new THREE.Mesh(brimGeo, accentMat);
    brim.position.set(0, 0.16, -0.38);
    brim.rotation.x = 0.25;
    const tailGeo = track(new THREE.ConeGeometry(0.12, 0.42, 10));
    tailGeo.rotateX(-Math.PI * 0.65);
    const tail = new THREE.Mesh(tailGeo, hairMat);
    tail.position.set(0, -0.05, -0.45);
    driverHead.add(cap, brim, tail);
  } else if (driver.style === 'sexy') {
    // Long flowing hair + fluttering crimson/rose racing scarf ribbons behind
    const longHairGeo = track(new THREE.ConeGeometry(0.24, 0.64, 10));
    longHairGeo.rotateX(-0.35);
    const longHair = new THREE.Mesh(longHairGeo, hairMat);
    longHair.position.set(0, -0.22, -0.34);
    const scarfGeo = track(new THREE.BoxGeometry(0.16, 0.06, 0.68));
    const scarfL = new THREE.Mesh(scarfGeo, paintMat);
    scarfL.position.set(-0.14, 0.56, -0.42);
    scarfL.rotation.set(0.15, -0.18, 0);
    const scarfR = new THREE.Mesh(scarfGeo, paintMat);
    scarfR.position.set(0.14, 0.56, -0.42);
    scarfR.rotation.set(0.22, 0.18, 0);
    driverHead.add(longHair);
    driverBody.add(scarfL, scarfR);
  } else if (driver.style === 'handsome') {
    // Cool spiked anime hair + twin aero fins
    const spikeGeo = track(new THREE.ConeGeometry(0.11, 0.34, 8));
    for (let s = -1; s <= 1; s++) {
      const spike = new THREE.Mesh(spikeGeo, hairMat);
      spike.position.set(s * 0.16, 0.36, -0.12);
      spike.rotation.x = -0.55;
      spike.rotation.z = -s * 0.35;
      driverHead.add(spike);
    }
    const wingFinGeo = track(new THREE.BoxGeometry(0.06, 0.24, 0.38));
    const finL = new THREE.Mesh(wingFinGeo, accentMat);
    finL.position.set(-0.34, 0.2, -0.14);
    const finR = new THREE.Mesh(wingFinGeo, accentMat);
    finR.position.set(0.34, 0.2, -0.14);
    driverHead.add(finL, finR);
  } else {
    // Elite golden crown crest + tailored shoulder capelet
    const crownGeo = track(new THREE.TorusGeometry(0.26, 0.045, 8, 16, Math.PI));
    const crown = new THREE.Mesh(crownGeo, accentMat);
    crown.position.set(0, 0.34, -0.02);
    const capeGeo = track(new THREE.ConeGeometry(0.38, 0.55, 8, 1, false, 0, Math.PI));
    const cape = new THREE.Mesh(capeGeo, paintMat);
    cape.position.set(0, 0.26, -0.26);
    cape.rotation.set(0.32, Math.PI, 0);
    driverHead.add(crown);
    driverBody.add(cape);
  }

  bodyGroup.add(driverGroup);

  return {
    root,
    bodyGroup,
    driverBody,
    driverHead,
    frontLeftPivot,
    frontRightPivot,
    wheels,
    flameLeft,
    flameRight,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
