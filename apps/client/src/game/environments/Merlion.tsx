import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const STONE = '#f3f0e6';
const SHADE = '#d9d4c4';

const BODY = [[1.25, 0], [1.4, 0.5], [1.32, 1.2], [1.12, 2], [0.92, 2.8], [0.84, 3.5], [0.9, 4]].map(([x, y]) => new THREE.Vector2(x, y));
const bodyRadius = (y: number) => {
  const i = Math.max(1, BODY.findIndex((p) => p.y >= y));
  const [a, b] = [BODY[i - 1], BODY[i]];
  return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y));
};

function Stone({ color = STONE }: { color?: string }) {
  return <meshStandardMaterial color={color} roughness={0.65} emissive={color} emissiveIntensity={0.08} />;
}

function Scales() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const ROWS = 8, PER_ROW = 14;
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    for (let row = 0; row < ROWS; row++) {
      const y = 0.45 + row * 0.38;
      const r = bodyRadius(y);
      for (let i = 0; i < PER_ROW; i++) {
        const a = ((i + (row % 2) / 2) / PER_ROW) * Math.PI * 2;
        o.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
        o.rotation.set(0, a, 0);
        o.scale.set(r * 0.23, 0.26, 0.09);
        o.updateMatrix();
        ref.current!.setMatrixAt(row * PER_ROW + i, o.matrix);
      }
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, ROWS * PER_ROW]}>
      <sphereGeometry args={[1, 10, 8]} />
      <Stone color={SHADE} />
    </instancedMesh>
  );
}

function Mane() {
  const locks = [
    { count: 13, radius: 0.98, z: 0.12, size: 0.27 },
    { count: 15, radius: 1.16, z: -0.25, size: 0.33 },
    { count: 13, radius: 0.95, z: -0.65, size: 0.38 },
  ];
  return (
    <>
      {locks.flatMap((ring, k) => Array.from({ length: ring.count }, (_, i) => {
        const a = ((i + k / 2) / ring.count) * Math.PI * 2;
        return (
          <mesh key={`${k}-${i}`} position={[Math.sin(a) * ring.radius, Math.cos(a) * ring.radius, ring.z]}
            rotation={[0, 0, -a]} scale={[ring.size * 0.8, ring.size * 1.45, ring.size]}>
            <sphereGeometry args={[1, 10, 8]} />
            <Stone color={k === 1 ? SHADE : STONE} />
          </mesh>
        );
      }))}
    </>
  );
}

function WaterJet() {
  const dropsRef = useRef<THREE.Points>(null);
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 4.55, 1.35), new THREE.Vector3(0, 5.1, 4.6), new THREE.Vector3(0, -0.4, 6.2)), []);
  const drops = useMemo(() => new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), []);

  useFrame(({ clock }) => {
    const pos = dropsRef.current!.geometry.attributes.position as THREE.BufferAttribute;
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const f = (clock.elapsedTime * 0.7 + i * 0.618) % 1;
      curve.getPoint(f, p);
      pos.setXYZ(i, p.x + Math.sin(i * 12.9) * 0.35 * f, p.y + Math.cos(i * 7.3) * 0.25 * f, p.z);
    }
    pos.needsUpdate = true;
  });

  return (
    <>
      <mesh>
        <tubeGeometry args={[curve, 24, 0.17, 8]} />
        <meshStandardMaterial color="#e8f7ff" transparent opacity={0.75} roughness={0.15} emissive="#bfe6ff" emissiveIntensity={0.35} />
      </mesh>
      <points ref={dropsRef} geometry={drops} frustumCulled={false}>
        <pointsMaterial color="#ffffff" size={0.22} transparent opacity={0.8} depthWrite={false} />
      </points>
    </>
  );
}

/** Lion head on a scaled fish body, spouting water. Faces +Z. */
export function Merlion() {
  return (
    <group>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[2.3, 2.6, 0.5, 24]} /><Stone color="#b9b4a6" /></mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
        const a = (i / 9) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 1.7, 0.6, Math.cos(a) * 1.7]} rotation={[0, a, 0]}>
            <torusGeometry args={[0.5, 0.17, 8, 16, Math.PI]} /><Stone color="#8fc6d8" />
          </mesh>
        );
      })}

      <group position={[0, 0.5, 0]}>
        <mesh><latheGeometry args={[BODY, 28]} /><Stone /></mesh>
        <Scales />
        <mesh position={[0, 1.1, -1.35]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.95, 0.3, 10, 20, Math.PI * 1.15]} /><Stone />
        </mesh>
        {[-0.4, 0.4].map((r) => (
          <mesh key={r} position={[0, 2, -2.35]} rotation={[-0.5, 0, r]} scale={[0.45, 1, 0.14]}>
            <coneGeometry args={[1, 1.5, 12]} /><Stone color={SHADE} />
          </mesh>
        ))}
      </group>

      <group position={[0, 5.1, 0]}>
        <Mane />
        <mesh scale={[0.95, 1, 0.95]}><sphereGeometry args={[0.95, 24, 18]} /><Stone /></mesh>
        <mesh position={[0, -0.12, 0.82]} scale={[0.52, 0.34, 0.5]}><sphereGeometry args={[1, 18, 14]} /><Stone /></mesh>
        <mesh position={[0, -0.72, 0.72]} scale={[0.4, 0.17, 0.45]}><sphereGeometry args={[1, 16, 12]} /><Stone /></mesh>
        <mesh position={[0, -0.48, 0.92]} scale={[0.34, 0.16, 0.36]}><sphereGeometry args={[1, 14, 10]} /><Stone color="#5b4a44" /></mesh>
        <mesh position={[0, 0.08, 1.24]} scale={[0.2, 0.12, 0.12]}><sphereGeometry args={[1, 12, 10]} /><Stone color="#6d625a" /></mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * 0.36, 0.3, 0.8]} scale={[0.15, 0.1, 0.08]}><sphereGeometry args={[1, 12, 10]} /><Stone color="#3c3632" /></mesh>
            <mesh position={[side * 0.38, 0.47, 0.78]} rotation={[0, 0, side * 0.25]} scale={[0.24, 0.07, 0.12]}><sphereGeometry args={[1, 12, 8]} /><Stone /></mesh>
            <mesh position={[side * 0.72, 0.92, 0.2]} rotation={[0.2, 0, side * -0.5]}><coneGeometry args={[0.24, 0.5, 12]} /><Stone /></mesh>
          </group>
        ))}
      </group>
      <WaterJet />
    </group>
  );
}
