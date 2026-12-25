import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

type Vec = [number, number, number];

const UP = new THREE.Vector3(0, 1, 0);
const WHEEL_RADIUS = 0.23;
const CRANK: Vec = [0, 0.31, 0.02];
const CRANK_LENGTH = 0.13;
const HIP_Y = 1.0;
const HIP_Z = -0.2;
const THIGH = 0.43;
const SHIN = 0.44;

function Tube({ from, to, r = 0.02, color, metalness = 0.5 }: { from: Vec; to: Vec; r?: number; color: string; metalness?: number }) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return (
    <mesh position={a.add(b).multiplyScalar(0.5)} quaternion={quaternion} castShadow>
      <capsuleGeometry args={[r, dir.length(), 4, 10]} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={0.4} />
    </mesh>
  );
}

function Wheel({ z, wheelRef }: { z: number; wheelRef: React.RefObject<THREE.Group> }) {
  return (
    <group ref={wheelRef} position={[0, WHEEL_RADIUS, z]}>
      <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[WHEEL_RADIUS - 0.025, 0.025, 8, 28]} />
        <meshStandardMaterial color="#1b1b1f" roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} rotation={[(i * Math.PI) / 5, 0, 0]}>
          <boxGeometry args={[0.006, (WHEEL_RADIUS - 0.03) * 2, 0.006]} />
          <meshStandardMaterial color="#d5dbe0" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

const a = new THREE.Vector3();
const b = new THREE.Vector3();
function placeLimb(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, a.copy(to).sub(from).normalize());
}

/** Small-wheeled folding bike with a rider whose feet follow the pedals. Faces +Z. */
export function FoldingBikeRider({ motion, jersey, frame = '#e23b3b' }: {
  motion: () => { speedKmh: number; cadence: number };
  jersey: string;
  frame?: string;
}) {
  const front = useRef<THREE.Group>(null);
  const rear = useRef<THREE.Group>(null);
  const crank = useRef<THREE.Group>(null);
  const upper = useRef<THREE.Group>(null);
  const limbs = useRef<THREE.Group>(null);
  const phase = useRef(0);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const { speedKmh, cadence } = motion();
    const spin = (speedKmh / 3.6 / WHEEL_RADIUS) * delta;
    front.current!.rotation.x += spin;
    rear.current!.rotation.x += spin;
    phase.current += (cadence / 60) * Math.PI * 2 * delta;
    crank.current!.rotation.x = phase.current;
    upper.current!.rotation.z = Math.sin(phase.current) * 0.035;

    [-1, 1].forEach((side, i) => {
      const angle = phase.current + (i === 0 ? 0 : Math.PI);
      const x = side * 0.1;
      const footY = CRANK[1] + Math.cos(angle) * CRANK_LENGTH + 0.07;
      const footZ = CRANK[2] + Math.sin(angle) * CRANK_LENGTH - 0.03;
      const dy = footY - HIP_Y, dz = footZ - HIP_Z;
      const reach = Math.min(Math.hypot(dy, dz), THIGH + SHIN - 0.001);
      const along = (THIGH ** 2 - SHIN ** 2 + reach ** 2) / (2 * reach);
      const out = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2));
      const uy = dy / reach, uz = dz / reach;
      const hip = new THREE.Vector3(x, HIP_Y, HIP_Z);
      const knee = new THREE.Vector3(x, HIP_Y + uy * along + uz * out, HIP_Z + uz * along - uy * out);
      const foot = b.set(x, footY, footZ);
      const [thigh, shin, shoe] = limbs.current!.children.slice(i * 3, i * 3 + 3) as THREE.Mesh[];
      placeLimb(thigh, hip, knee);
      placeLimb(shin, knee, foot);
      shoe.position.set(x, footY - 0.03, footZ + 0.05);
    });
  });

  const skin = '#c98e68';
  return (
    <group>
      <Wheel z={-0.5} wheelRef={rear} />
      <Wheel z={0.54} wheelRef={front} />

      <Tube from={[0, 0.5, 0.42]} to={[0, 0.4, 0.1]} r={0.032} color={frame} />
      <Tube from={[0, 0.4, 0.1]} to={[0, 0.42, -0.16]} r={0.032} color={frame} />
      <Tube from={[0, 0.31, 0.02]} to={[0, 0.58, -0.17]} r={0.024} color={frame} />
      {[-0.05, 0.05].map((x) => (
        <group key={x}>
          <Tube from={[x, 0.31, 0]} to={[x, WHEEL_RADIUS, -0.5]} r={0.013} color={frame} />
          <Tube from={[x, 0.52, -0.18]} to={[x, WHEEL_RADIUS, -0.5]} r={0.013} color={frame} />
          <Tube from={[x, 0.5, 0.44]} to={[x, WHEEL_RADIUS, 0.54]} r={0.014} color={frame} />
        </group>
      ))}
      <Tube from={[0, 0.5, -0.17]} to={[0, 0.9, -0.22]} r={0.017} color="#c9d0d6" metalness={0.8} />
      <Tube from={[0, 0.48, 0.43]} to={[0, 1.0, 0.36]} r={0.018} color="#26282c" />
      <Tube from={[-0.25, 1.03, 0.36]} to={[0.25, 1.03, 0.36]} r={0.014} color="#26282c" />
      {[-0.24, 0.24].map((x) => <Tube key={x} from={[x - 0.04, 1.03, 0.36]} to={[x + 0.04, 1.03, 0.36]} r={0.022} color="#111" />)}
      <mesh position={[0, 0.93, -0.22]} castShadow>
        <boxGeometry args={[0.15, 0.05, 0.26]} />
        <meshStandardMaterial color="#1b1b1f" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.6, 0.58]} castShadow>
        <boxGeometry args={[0.32, 0.26, 0.15]} />
        <meshStandardMaterial color="#071A35" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.48, -0.52]} rotation={[0.2, 0, 0]}>
        <boxGeometry args={[0.07, 0.05, 0.03]} />
        <meshStandardMaterial color="#ff2020" emissive="#ff2020" emissiveIntensity={0.8} />
      </mesh>

      <group ref={crank} position={CRANK}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.08, 0.08, 0.012, 20]} />
          <meshStandardMaterial color="#8a9096" metalness={0.8} roughness={0.3} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <Tube from={[side * 0.05, 0, 0]} to={[side * 0.05, side * -CRANK_LENGTH, 0]} r={0.01} color="#8a9096" metalness={0.8} />
            <mesh position={[side * 0.1, side * -CRANK_LENGTH, 0]}>
              <boxGeometry args={[0.09, 0.02, 0.07]} />
              <meshStandardMaterial color="#1b1b1f" />
            </mesh>
          </group>
        ))}
      </group>

      <group ref={limbs}>
        {[-1, 1].flatMap((side) => [
          <mesh key={`thigh${side}`} castShadow>
            <capsuleGeometry args={[0.075, THIGH - 0.08, 4, 10]} />
            <meshStandardMaterial color="#071A35" roughness={0.8} />
          </mesh>,
          <mesh key={`shin${side}`} castShadow>
            <capsuleGeometry args={[0.052, SHIN - 0.08, 4, 10]} />
            <meshStandardMaterial color={skin} roughness={0.7} />
          </mesh>,
          <mesh key={`shoe${side}`} castShadow>
            <boxGeometry args={[0.09, 0.07, 0.25]} />
            <meshStandardMaterial color="#f5f5f5" roughness={0.5} />
          </mesh>,
        ])}
      </group>
      <mesh position={[0, HIP_Y + 0.02, HIP_Z]} castShadow>
        <sphereGeometry args={[0.16, 14, 10]} />
        <meshStandardMaterial color="#071A35" roughness={0.8} />
      </mesh>

      <group ref={upper} position={[0, HIP_Y, HIP_Z]}>
        <mesh position={[0, 0.27, 0.12]} rotation={[0.42, 0, 0]} scale={[1.2, 1, 0.85]} castShadow>
          <cylinderGeometry args={[0.18, 0.14, 0.48, 16]} />
          <meshStandardMaterial color={jersey} roughness={0.6} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <Tube from={[side * 0.17, 0.46, 0.21]} to={[side * 0.2, 0.46, 0.21]} r={0.07} color={jersey} metalness={0} />
            <Tube from={[side * 0.21, 0.45, 0.22]} to={[side * 0.29, 0.2, 0.34]} r={0.048} color={jersey} metalness={0} />
            <Tube from={[side * 0.29, 0.2, 0.34]} to={[side * 0.24, 0.05, 0.55]} r={0.04} color={skin} metalness={0} />
          </group>
        ))}
        <Tube from={[0, 0.48, 0.22]} to={[0, 0.6, 0.28]} r={0.05} color={skin} metalness={0} />
        <mesh position={[0, 0.7, 0.32]} castShadow>
          <sphereGeometry args={[0.12, 16, 14]} />
          <meshStandardMaterial color={skin} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.73, 0.31]} scale={[1, 0.9, 1.2]} castShadow>
          <sphereGeometry args={[0.14, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#ffffff" roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}
