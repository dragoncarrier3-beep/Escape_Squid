export const RIDE_SECONDS = 90;
export const TARGET = { min: 60, max: 80 };
export const MAX_RPM = 120;
export const POINTS_PER_SECOND = 10;

export interface PaceState { label: string; hint: string; inZone: boolean }

/** Rounds first so the guidance always matches the number on the gauge. */
export function paceState(rpm: number): PaceState {
  const r = Math.round(rpm);
  if (r < 40) return { label: 'Too slow', hint: 'Increase your pace', inZone: false };
  if (r < 60) return { label: 'Approaching target', hint: 'A little faster', inZone: false };
  if (r <= 80) return { label: 'In target zone', hint: 'Great pace!', inZone: true };
  if (r <= 100) return { label: 'Too fast', hint: 'Slow down slightly', inZone: false };
  return { label: 'Over target', hint: 'Return to the target zone', inZone: false };
}

/** Metres per second for a pace. Gains taper above the target so racing ahead is not rewarded. */
export const paceSpeed = (rpm: number) => Math.min(rpm, 80) * 0.1 + Math.max(0, rpm - 80) * 0.05;

/** Points are awarded per whole second in the zone, so the total always matches the time shown. */
export const ridePoints = (secondsInZone: number) => Math.floor(secondsInZone + 1e-6) * POINTS_PER_SECOND;
