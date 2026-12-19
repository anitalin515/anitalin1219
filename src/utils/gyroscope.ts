export type GyroPermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function isGyroSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

export function needsIosGyroPermission(): boolean {
  if (typeof window === 'undefined') return false;
  const doe = window.DeviceOrientationEvent as unknown as
    | DeviceOrientationEventWithPermission
    | undefined;
  return Boolean(doe && typeof doe.requestPermission === 'function');
}

export async function requestGyroPermission(): Promise<GyroPermissionState> {
  if (!isGyroSupported()) return 'unsupported';
  const doe = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
  if (typeof doe.requestPermission === 'function') {
    try {
      const res = await doe.requestPermission();
      return res === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

export function extractTiltAngle(e: DeviceOrientationEvent): number {
  const beta = e.beta ?? 0;
  const gamma = e.gamma ?? 0;

  const angle =
    window.screen?.orientation?.angle ??
    ((window as unknown as { orientation?: number }).orientation || 0);

  // Landscape orientations map device pitch (beta) as steering wheel tilt;
  // Portrait orientation maps device roll (gamma) as left/right tilt.
  if (angle === 90) {
    return beta;
  }
  if (angle === -90 || angle === 270) {
    return -beta;
  }
  if (angle === 180) {
    return -gamma;
  }
  // Fallback check via viewport aspect when orientation API isn't reporting
  if (window.innerWidth > window.innerHeight && Math.abs(beta) > 1) {
    return beta;
  }
  return gamma;
}

export function computeCalibratedSteer(
  rawAngle: number,
  zeroAngle: number,
  deadzoneDeg = 3.2,
  maxTiltDeg = 28
): number {
  let delta = rawAngle - zeroAngle;
  // Wrap smoothly across -180..180
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;

  if (Math.abs(delta) <= deadzoneDeg) return 0;
  const effective = Math.sign(delta) * (Math.abs(delta) - deadzoneDeg);
  const maxSpan = Math.max(8, maxTiltDeg - deadzoneDeg);
  return Math.max(-1, Math.min(1, effective / maxSpan));
}
