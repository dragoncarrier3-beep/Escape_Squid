import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { GAME_CONFIG } from '@escapesquid/shared';

const LANE_LERP = 0.12;
const THIGH = 0.44;
const SHIN = 0.44;
const UPPER_ARM = 0.29;
const FOREARM = 0.27;

interface Pose {
  bodyY: number; lean: number; roll: number;
  thighL: number; thighR: number; kneeL: number; kneeR: number;
  armL: number; armR: number; elbowL: number; elbowR: number;
}

const blank = (): Pose => ({ bodyY: 0, lean: 0, roll: 0, thighL: 0, thighR: 0, kneeL: 0, kneeR: 0, armL: 0, armR: 0, elbowL: 0, elbowR: 0 });

type Look = { jersey: string; trim: string; shorts: string; skin: string; hair: string; shoes: string };
const LOOKS: Record<'female' | 'male', Look> = {
  female: { jersey: '#00E5D4', trim: '#071A35', shorts: '#071A35', skin: '#c98e68', hair: '#2a1a10', shoes: '#ffffff' },
  male: { jersey: '#FFBD26', trim: '#FF615C', shorts: '#1b2a4a', skin: '#8d5a3b', hair: '#111111', shoes: '#f2f2f2' },
};

export function PlayerCharacter() {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const elbowL = useRef<THREE.Group>(null);
  const elbowR = useRef<THREE.Group>(null);

  const currentX = useRef(0);
  const phase = useRef(0);
  const pose = useRef<Pose>(blank());
  const stumble = useRef(0);
  const wasInvincible = useRef(false);

  useFrame(({ clock }, rawDelta) => {
    if (!rootRef.current || !bodyRef.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const s = useGameStore.getState();
    const t = clock.elapsedTime;

    const targetX = GAME_CONFIG.lanes.positions[s.lane] ?? 0;
    const k = 1 - Math.pow(1 - LANE_LERP, delta * 60);
    const lateral = targetX - currentX.current;
    currentX.current += lateral * k;

    let y = 0;
    let jumpT = 0;
    if (s.isJumping) {
      jumpT = Math.min((performance.now() - s.jumpStartTime) / 1000 / GAME_CONFIG.player.jumpDuration, 1);
      y = Math.sin(jumpT * Math.PI) * GAME_CONFIG.player.jumpHeight;
    }
    rootRef.current.position.set(currentX.current, y, -s.distance);

    if (s.isInvincible && !wasInvincible.current) stumble.current = 1;
    wasInvincible.current = s.isInvincible;
    stumble.current = Math.max(0, stumble.current - delta * 1.8);

    const counting = performance.now() < s.raceStartAt;
    const running = s.isRacing && !counting && !s.isPaused;
    if (running) phase.current += delta * (4 + s.speed * 0.9);

    const target = blank();
    if (!running) {
      // Warm-up: light bounce on the toes with loose arm swings.
      const b = Math.sin(t * 6);
      target.bodyY = Math.abs(b) * 0.04;
      target.lean = 0.05;
      target.thighL = target.thighR = -0.1;
      target.kneeL = target.kneeR = 0.2 + Math.abs(b) * 0.1;
      target.armL = b * 0.3; target.armR = -b * 0.3;
      target.elbowL = target.elbowR = -0.9;
    } else if (s.isSliding) {
      target.bodyY = -0.42;
      target.lean = 0.75;
      target.thighL = target.thighR = -1.35;
      target.kneeL = target.kneeR = 2.1;
      target.armL = target.armR = -0.6;
      target.elbowL = target.elbowR = -1.6;
    } else if (s.isJumping) {
      const tuck = Math.sin(jumpT * Math.PI);
      target.lean = 0.2;
      target.thighL = -0.6 - tuck * 0.7; target.thighR = 0.2 - tuck * 0.5;
      target.kneeL = 0.6 + tuck * 0.9; target.kneeR = 0.9 + tuck * 0.6;
      target.armL = 0.9; target.armR = -1.4;
      target.elbowL = target.elbowR = -0.8;
    } else {
      const p = phase.current;
      const sL = Math.sin(p);
      const sR = Math.sin(p + Math.PI);
      const sprint = Math.min(1, Math.max(0, (s.speed - 6) / 4));
      const stride = 0.65 + sprint * 0.25;
      target.bodyY = Math.abs(Math.cos(p)) * 0.06;
      target.lean = 0.12 + sprint * 0.1;
      target.thighL = -sL * stride; target.thighR = -sR * stride;
      // Knees fold most while the leg swings forward through recovery.
      target.kneeL = 0.2 + Math.max(0, Math.cos(p)) * (1.2 + sprint * 0.4);
      target.kneeR = 0.2 + Math.max(0, Math.cos(p + Math.PI)) * (1.2 + sprint * 0.4);
      target.armL = sL * (0.7 + sprint * 0.3); target.armR = sR * (0.7 + sprint * 0.3);
      target.elbowL = target.elbowR = -1.35;
    }
    target.roll = THREE.MathUtils.clamp(-lateral * 0.12, -0.25, 0.25);
    target.lean -= stumble.current * 0.5;

    const pk = 1 - Math.pow(0.78, delta * 60);
    const cur = pose.current;
    (Object.keys(cur) as (keyof Pose)[]).forEach((key) => { cur[key] += (target[key] - cur[key]) * pk; });

    bodyRef.current.position.y = cur.bodyY;
    bodyRef.current.rotation.set(cur.lean, 0, cur.roll);
    legL.current!.rotation.x = cur.thighL; legR.current!.rotation.x = cur.thighR;
    kneeL.current!.rotation.x = cur.kneeL; kneeR.current!.rotation.x = cur.kneeR;
    armL.current!.rotation.x = cur.armL; armR.current!.rotation.x = cur.armR;
    elbowL.current!.rotation.x = cur.elbowL; elbowR.current!.rotation.x = cur.elbowR;

    bodyRef.current.visible = s.isInvincible ? Math.sin(t * 25) > -0.3 : true;
  });

  const character = useGameStore((s) => s.character);
  const look = LOOKS[character];
  const skin = <meshStandardMaterial color={look.skin} roughness={0.7} />;

  const leg = (side: number, legRef: React.RefObject<THREE.Group>, kneeRef: React.RefObject<THREE.Group>) => (
    <group ref={legRef} position={[side * 0.1, 0.94, 0]}>
      <mesh position={[0, -THIGH / 2, 0]} castShadow>
        <capsuleGeometry args={[0.072, THIGH - 0.1, 4, 10]} />
        {skin}
      </mesh>
      <mesh position={[0, -0.09, 0]}>
        <capsuleGeometry args={[0.085, 0.1, 4, 10]} />
        <meshStandardMaterial color={look.shorts} roughness={0.8} />
      </mesh>
      <group ref={kneeRef} position={[0, -THIGH, 0]}>
        <mesh position={[0, -SHIN / 2, 0]} castShadow>
          <capsuleGeometry args={[0.058, SHIN - 0.1, 4, 10]} />
          {skin}
        </mesh>
        <mesh position={[0, -SHIN + 0.08, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.08, 10]} />
          <meshStandardMaterial color="#ffffff" roughness={0.9} />
        </mesh>
        <mesh position={[0, -SHIN - 0.02, 0.05]} castShadow>
          <boxGeometry args={[0.1, 0.07, 0.24]} />
          <meshStandardMaterial color={look.shoes} roughness={0.5} />
        </mesh>
        <mesh position={[0, -SHIN - 0.055, 0.05]}>
          <boxGeometry args={[0.105, 0.02, 0.25]} />
          <meshStandardMaterial color={look.trim} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );

  const arm = (side: number, armRef: React.RefObject<THREE.Group>, elbowRef: React.RefObject<THREE.Group>) => (
    <group ref={armRef} position={[side * 0.23, 1.45, 0]}>
      <mesh position={[0, -0.04, 0]}>
        <sphereGeometry args={[0.065, 10, 8]} />
        <meshStandardMaterial color={look.jersey} roughness={0.55} />
      </mesh>
      <mesh position={[0, -UPPER_ARM / 2, 0]} castShadow>
        <capsuleGeometry args={[0.05, UPPER_ARM - 0.08, 4, 8]} />
        {skin}
      </mesh>
      <group ref={elbowRef} position={[0, -UPPER_ARM, 0]}>
        <mesh position={[0, -FOREARM / 2, 0]} castShadow>
          <capsuleGeometry args={[0.042, FOREARM - 0.07, 4, 8]} />
          {skin}
        </mesh>
        <mesh position={[0, -FOREARM - 0.03, 0]}>
          <sphereGeometry args={[0.048, 8, 6]} />
          {skin}
        </mesh>
      </group>
    </group>
  );

  return (
    <group ref={rootRef} scale={1.25}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.45, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} depthWrite={false} />
      </mesh>
      {/* Model is built facing +Z; rotate to face down the course (-Z). */}
      <group rotation={[0, Math.PI, 0]}>
        <group ref={bodyRef}>
          {leg(-1, legL, kneeL)}
          {leg(1, legR, kneeR)}

          {/* Pelvis / shorts */}
          <mesh position={[0, 0.97, 0]} castShadow>
            <capsuleGeometry args={[0.15, 0.08, 6, 12]} />
            <meshStandardMaterial color={look.shorts} roughness={0.8} />
          </mesh>
          {/* Torso: tapered singlet */}
          <mesh position={[0, 1.24, 0]} scale={[1.1, 1, 0.72]} castShadow>
            <cylinderGeometry args={[0.2, 0.15, 0.48, 14]} />
            <meshStandardMaterial color={look.jersey} roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.27, 0.115]}>
            <boxGeometry args={[0.2, 0.13, 0.01]} />
            <meshStandardMaterial color="#ffffff" roughness={0.6} />
          </mesh>
          <mesh position={[0, 1.1, 0]} scale={[1.08, 1, 0.74]}>
            <cylinderGeometry args={[0.152, 0.152, 0.035, 14]} />
            <meshStandardMaterial color={look.trim} roughness={0.6} />
          </mesh>
          {/* Neck and head */}
          <mesh position={[0, 1.53, 0]}>
            <cylinderGeometry args={[0.05, 0.058, 0.09, 10]} />
            {skin}
          </mesh>
          <mesh position={[0, 1.67, 0.01]} scale={[0.92, 1.08, 1]} castShadow>
            <sphereGeometry args={[0.115, 16, 14]} />
            {skin}
          </mesh>
          <mesh position={[0, 1.705, 0.008]} scale={[0.95, 0.9, 1]}>
            <sphereGeometry args={[0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color={look.hair} roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.7, 0.01]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
            <torusGeometry args={[0.112, 0.014, 6, 20]} />
            <meshStandardMaterial color={look.trim} roughness={0.5} />
          </mesh>
          {character === 'female' && (
            <mesh position={[0, 1.66, -0.15]} rotation={[0.5, 0, 0]}>
              <capsuleGeometry args={[0.035, 0.18, 4, 8]} />
              <meshStandardMaterial color={look.hair} roughness={0.9} />
            </mesh>
          )}
          {[-0.04, 0.04].map((x) => (
            <mesh key={x} position={[x, 1.68, 0.105]}>
              <sphereGeometry args={[0.012, 6, 6]} />
              <meshBasicMaterial color="#1a1a1a" />
            </mesh>
          ))}

          {arm(-1, armL, elbowL)}
          {arm(1, armR, elbowR)}
        </group>
      </group>
    </group>
  );
}
