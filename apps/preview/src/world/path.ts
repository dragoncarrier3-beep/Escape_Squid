import * as THREE from 'three';

export interface Frame { x: number; z: number; yaw: number }
const STEP = 2;

/** A route on the ground. `side` is metres across it: positive is the land side, negative the water side. */
export class Route {
  readonly length: number;
  private table: THREE.Vector3[];
  private count: number;

  constructor(points: [number, number][], readonly closed: boolean, private landOnLeft = false) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');
    curve.arcLengthDivisions = 1600;
    this.length = curve.getLength();
    this.count = Math.floor(this.length / STEP);
    this.table = Array.from({ length: this.count + 1 }, (_, i) => curve.getPointAt(Math.min(1, i / this.count)));
  }

  private point(i: number) {
    return this.closed ? this.table[((i % this.count) + this.count) % this.count] : this.table[Math.min(this.count, Math.max(0, i))];
  }

  at(s: number, side = 0): Frame {
    const f = this.closed ? (s / this.length) * this.count : Math.min(this.count - 1.001, Math.max(0, (s / this.length) * this.count));
    const i = Math.floor(f), k = f - i, a = this.point(i), b = this.point(i + 1), c = this.point(i + 2);
    const dx = (b.x - a.x) * (1 - k) + (c.x - b.x) * k, dz = (b.z - a.z) * (1 - k) + (c.z - b.z) * k, n = Math.hypot(dx, dz) || 1;
    const across = this.landOnLeft ? -side : side;
    return { x: a.x + (b.x - a.x) * k - (dz / n) * across, z: a.z + (b.z - a.z) * k + (dx / n) * across, yaw: Math.atan2(-dx, -dz) };
  }

  place<T extends THREE.Object3D>(object: T, s: number, side = 0, y = 0, turn = 0) {
    const f = this.at(s, side);
    object.position.set(f.x, y, f.z);
    object.rotation.y = f.yaw + turn;
    return object;
  }

  /** Distance along the route of the point closest to a place on the map. */
  nearest(x: number, z: number) {
    let best = Infinity, s = 0;
    for (let i = 0; i < this.count; i++) { const d = (this.table[i].x - x) ** 2 + (this.table[i].z - z) ** 2; if (d < best) { best = d; s = (i / this.count) * this.length; } }
    return s;
  }

  /** How far s is ahead of `from`; on a loop, the shorter way round. */
  ahead(s: number, from: number) {
    const d = s - from;
    return this.closed ? d - Math.round(d / this.length) * this.length : d;
  }

  /** +1 when land is on the traveller's right. */
  get hand() { return this.landOnLeft ? -1 : 1; }
}

/**
 * Marina Bay, compressed to about 60% but laid out as it is in Singapore. East is +x and south is +z.
 * The run circles the bay with the water on its left: Merlion Park, Fullerton Bay, the Financial Centre,
 * Marina Bay Sands, the Helix Bridge, then the Esplanade.
 */
const K = 1.045;
const map = (points: [number, number][]) => points.map(([x, z]): [number, number] => [x * K, z * K]);
export const bay = new Route(map([
  [-150, -400], [-262, -365], [-335, -280], [-325, -175], [-262, -85], [-185, 5], [-115, 95], [-50, 195], [25, 285],
  [125, 320], [215, 270], [250, 165], [235, 50], [225, -70], [240, -190], [215, -300], [125, -375], [0, -415],
]), true);
/** The ride follows the outer shore from Bayfront past Marina Barrage to Gardens by the Bay. */
export const coast = new Route([
  [330, 440], [450, 452], [560, 432], [645, 385], [695, 300], [705, 190], [685, 70], [640, -50], [570, -160], [490, -250], [420, -330],
], false, true);

const merlion = bay.nearest(-262 * K, -85 * K);
export const PLACES = {
  merlion, runStart: merlion - 34, esplanade: merlion - 413,
  helixFrom: bay.nearest(226 * K, -62 * K), helixTo: bay.nearest(238 * K, -205 * K),
  sands: bay.nearest(248 * K, 130 * K), rideStart: 60, barrage: 274, gardens: 480,
};
