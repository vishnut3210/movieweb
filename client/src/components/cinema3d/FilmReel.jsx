import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ProjectorBeam } from './ProjectorEffects';

function createReelFlangeGeometry(outerRadius = 4.6, innerRadius = 0.95) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);

  // Center spindle hole
  const hubHole = new THREE.Path();
  hubHole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hubHole);

  // 6 iconic cinema reel petal cutouts
  const cutouts = 6;
  for (let i = 0; i < cutouts; i++) {
    const angle = (i / cutouts) * Math.PI * 2;
    const cx = Math.cos(angle) * 2.75;
    const cy = Math.sin(angle) * 2.75;
    const hole = new THREE.Path();
    hole.absarc(cx, cy, 0.92, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  // Tiny sprocket accents around rim
  const rivets = 18;
  for (let i = 0; i < rivets; i++) {
    const angle = (i / rivets) * Math.PI * 2;
    const rx = Math.cos(angle) * 4.18;
    const ry = Math.sin(angle) * 4.18;
    const hole = new THREE.Path();
    hole.absarc(rx, ry, 0.11, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 48,
  });
  geometry.center();
  return geometry;
}

function createFilmRibbonGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.4, -2.5, 0.3),
    new THREE.Vector3(4.8, -3.4, -2.8),
    new THREE.Vector3(2.2, -3.9, -7.2),
    new THREE.Vector3(-1.4, -2.8, -11.5),
    new THREE.Vector3(-3.2, -1.5, -16.5),
  ]);
  return new THREE.TubeGeometry(curve, 64, 0.12, 8, false);
}

export function FilmReel({ reducedMotion = false }) {
  const spinGroupRef = useRef();
  const haloRef = useRef();

  const flangeGeo = useMemo(() => createReelFlangeGeometry(), []);
  const ribbonGeo = useMemo(() => createFilmRibbonGeometry(), []);

  useFrame((state, delta) => {
    if (!spinGroupRef.current) return;
    if (!reducedMotion) {
      spinGroupRef.current.rotation.z -= delta * 0.24;
      if (haloRef.current) {
        haloRef.current.rotation.z += delta * 0.12;
        const s = 1 + Math.sin(state.clock.elapsedTime * 1.6) * 0.03;
        haloRef.current.scale.set(s, s, 1);
      }
    }
  });

  return (
    <group position={[0, 0.65, 0]}>
      {/* Overhead atmospheric projector cones behind the reel */}
      <ProjectorBeam
        position={[-2.2, 5.2, -4.5]}
        rotation={[0.28, 0, -0.34]}
        length={24}
        topRadius={0.35}
        bottomRadius={7.8}
        color="#FFB347"
        opacity={0.14}
      />
      <ProjectorBeam
        position={[2.4, 5.0, -5.0]}
        rotation={[0.26, 0, 0.38]}
        length={22}
        topRadius={0.3}
        bottomRadius={6.4}
        color="#FF2A1A"
        opacity={0.11}
      />

      {/* Glowing halo ring behind the reel */}
      <group ref={haloRef} position={[0, 0, -1.4]}>
        <mesh>
          <torusGeometry args={[5.25, 0.06, 16, 96]} />
          <meshStandardMaterial
            color="#FFB347"
            emissive="#FFB347"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0, -0.25]}>
          <torusGeometry args={[5.85, 0.035, 12, 96]} />
          <meshStandardMaterial
            color="#FF2A1A"
            emissive="#FF2A1A"
            emissiveIntensity={2.0}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Main tilted spinning reel */}
      <group rotation={[0.16, -0.28, 0.08]}>
        <group ref={spinGroupRef}>
          {/* Front metallic flange */}
          <mesh geometry={flangeGeo} position={[0, 0, 0.85]}>
            <meshStandardMaterial
              color="#261217"
              metalness={0.88}
              roughness={0.24}
            />
          </mesh>

          {/* Back metallic flange */}
          <mesh geometry={flangeGeo} position={[0, 0, -0.85]}>
            <meshStandardMaterial
              color="#1A0B10"
              metalness={0.86}
              roughness={0.28}
            />
          </mesh>

          {/* Bright glowing outer rim accents */}
          <mesh position={[0, 0, 0.96]}>
            <torusGeometry args={[4.58, 0.07, 16, 96]} />
            <meshStandardMaterial
              color="#FFB347"
              emissive="#FFB347"
              emissiveIntensity={1.9}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0, -0.96]}>
            <torusGeometry args={[4.58, 0.06, 16, 96]} />
            <meshStandardMaterial
              color="#FF2A1A"
              emissive="#FF2A1A"
              emissiveIntensity={1.8}
              toneMapped={false}
            />
          </mesh>

          {/* Wound film roll core */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[3.45, 3.45, 1.56, 48]} />
            <meshStandardMaterial
              color="#120609"
              metalness={0.55}
              roughness={0.35}
            />
          </mesh>

          {/* Inner glowing crimson-gold core ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.05, 1.05, 2.02, 32]} />
            <meshStandardMaterial
              color="#6E0018"
              metalness={0.78}
              roughness={0.22}
              emissive="#FF2A1A"
              emissiveIntensity={1.1}
            />
          </mesh>

          {/* Center spindle glowing gem */}
          <mesh position={[0, 0, 0.98]}>
            <torusGeometry args={[0.7, 0.055, 12, 48]} />
            <meshStandardMaterial
              color="#FFB347"
              emissive="#FFB347"
              emissiveIntensity={2.6}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Leading glowing film ribbon guiding viewer toward the poster tunnel */}
        <mesh geometry={ribbonGeo}>
          <meshStandardMaterial
            color="#6E0018"
            emissive="#FF2A1A"
            emissiveIntensity={1.35}
            metalness={0.6}
            roughness={0.3}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Warm local point lights to give metallic sheen */}
      <pointLight position={[3, 2, 5]} intensity={32} distance={22} color="#FFB347" />
      <pointLight position={[-4, -2, 3]} intensity={26} distance={20} color="#FF2A1A" />
    </group>
  );
}
