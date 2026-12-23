import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ProjectorBeam } from './ProjectorEffects';

function createScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Cinematic horizon backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#1B030A');
  bg.addColorStop(0.52, '#5A0216');
  bg.addColorStop(0.75, '#B22416');
  bg.addColorStop(1, '#120509');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Glowing golden sun / spotlight on screen
  const sun = ctx.createRadialGradient(512, 235, 20, 512, 235, 270);
  sun.addColorStop(0, '#FFE4A3');
  sun.addColorStop(0.28, '#FFB347');
  sun.addColorStop(0.55, 'rgba(255,42,26,0.45)');
  sun.addColorStop(1, 'rgba(11,5,8,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 1024, 512);

  // Thin letterbox cinema bars
  ctx.fillStyle = '#070204';
  ctx.fillRect(0, 0, 1024, 48);
  ctx.fillRect(0, 464, 1024, 48);

  // Title glow on screen
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,211,138,0.88)';
  ctx.font = '600 18px Orbitron, sans-serif';
  ctx.fillText('NOW SHOWING IN LASER IMAX', 512, 198);

  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(255,179,71,0.75)';
  ctx.shadowBlur = 24;
  ctx.font = '900 72px Orbitron, sans-serif';
  ctx.fillText('IMOVIES', 512, 282);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#FFD38A';
  ctx.font = '500 20px Inter, sans-serif';
  ctx.fillText('DOLBY ATMOS • 4K HFR • RESERVED SEATING', 512, 326);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function TheatreHall({ reducedMotion = false }) {
  const seatMeshRef = useRef();
  const backrestMeshRef = useRef();
  const screenGlowRef = useRef();

  const screenTexture = useMemo(() => createScreenTexture(), []);

  useEffect(() => {
    return () => screenTexture.dispose();
  }, [screenTexture]);

  // Auditorium starts around z = -49 and ends at screen z = -76
  const rows = 8;
  const colsPerSide = 6;
  const totalSeats = rows * colsPerSide * 2;

  const seatMatrices = useMemo(() => {
    const cushions = [];
    const backrests = [];
    const dummy = new THREE.Object3D();

    for (let r = 0; r < rows; r++) {
      const z = -51.5 - r * 2.15;
      const y = 1.65 - r * 0.28;

      for (let side of [-1, 1]) {
        for (let c = 0; c < colsPerSide; c++) {
          const x = side * (1.7 + c * 1.12);

          // Cushion
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          cushions.push(dummy.matrix.clone());

          // Backrest slightly tilted back
          dummy.position.set(x, y + 0.56, z + 0.34);
          dummy.rotation.set(-0.14, 0, 0);
          dummy.updateMatrix();
          backrests.push(dummy.matrix.clone());
        }
      }
    }
    return { cushions, backrests };
  }, []);

  useEffect(() => {
    if (!seatMeshRef.current || !backrestMeshRef.current) return;
    seatMatrices.cushions.forEach((m, i) => seatMeshRef.current.setMatrixAt(i, m));
    seatMatrices.backrests.forEach((m, i) => backrestMeshRef.current.setMatrixAt(i, m));
    seatMeshRef.current.instanceMatrix.needsUpdate = true;
    backrestMeshRef.current.instanceMatrix.needsUpdate = true;
  }, [seatMatrices]);

  useFrame((state) => {
    if (reducedMotion || !screenGlowRef.current) return;
    screenGlowRef.current.intensity = 22 + Math.sin(state.clock.elapsedTime * 1.8) * 3.5;
  });

  return (
    <group>
      {/* Tiered floor risers */}
      {Array.from({ length: rows }).map((_, r) => {
        const z = -51.5 - r * 2.15;
        const y = 1.25 - r * 0.28;
        return (
          <group key={r}>
            <mesh position={[0, y - 0.5, z]}>
              <boxGeometry args={[18.8, 1.0, 2.2]} />
              <meshStandardMaterial color="#12060B" roughness={0.85} metalness={0.12} />
            </mesh>
            {/* Warm gold aisle step LED strips flanking center walkway */}
            <mesh position={[-1.08, y + 0.02, z - 0.95]}>
              <boxGeometry args={[0.14, 0.05, 0.6]} />
              <meshStandardMaterial
                color="#FFB347"
                emissive="#FFB347"
                emissiveIntensity={2.2}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[1.08, y + 0.02, z - 0.95]}>
              <boxGeometry args={[0.14, 0.05, 0.6]} />
              <meshStandardMaterial
                color="#FFB347"
                emissive="#FFB347"
                emissiveIntensity={2.2}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}

      {/* Main stage floor near screen */}
      <mesh position={[0, -1.35, -71]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 14]} />
        <meshStandardMaterial color="#0D0408" roughness={0.75} metalness={0.2} />
      </mesh>

      {/* Instanced deep crimson plush theatre seats */}
      <instancedMesh ref={seatMeshRef} args={[null, null, totalSeats]}>
        <boxGeometry args={[0.88, 0.24, 0.72]} />
        <meshStandardMaterial color="#6E0018" roughness={0.62} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={backrestMeshRef} args={[null, null, totalSeats]}>
        <boxGeometry args={[0.84, 0.96, 0.22]} />
        <meshStandardMaterial color="#7B001C" roughness={0.58} metalness={0.12} />
      </instancedMesh>

      {/* Auditorium side walls */}
      <mesh position={[-9.5, 2.2, -62]}>
        <boxGeometry args={[0.4, 11, 29]} />
        <meshStandardMaterial color="#12050A" roughness={0.9} metalness={0.08} />
      </mesh>
      <mesh position={[9.5, 2.2, -62]}>
        <boxGeometry args={[0.4, 11, 29]} />
        <meshStandardMaterial color="#12050A" roughness={0.9} metalness={0.08} />
      </mesh>

      {/* Ceiling */}
      <mesh position={[0, 7.6, -62]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[19.5, 29]} />
        <meshStandardMaterial color="#0A0407" roughness={0.95} />
      </mesh>

      {/* Warm vertical wall sconces */}
      {[-52, -57, -62, -67].map((z) => (
        <React.Fragment key={z}>
          <mesh position={[-9.22, 3.3, z]}>
            <boxGeometry args={[0.08, 1.8, 0.14]} />
            <meshStandardMaterial
              color="#FFB347"
              emissive="#FFB347"
              emissiveIntensity={1.9}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[9.22, 3.3, z]}>
            <boxGeometry args={[0.08, 1.8, 0.14]} />
            <meshStandardMaterial
              color="#FFB347"
              emissive="#FFB347"
              emissiveIntensity={1.9}
              toneMapped={false}
            />
          </mesh>
        </React.Fragment>
      ))}

      {/* Giant Cinema Screen */}
      <group position={[0, 2.8, -74.6]}>
        {/* Outer frame */}
        <mesh position={[0, 0, -0.18]}>
          <boxGeometry args={[15.4, 7.6, 0.25]} />
          <meshStandardMaterial color="#0B0407" metalness={0.7} roughness={0.35} />
        </mesh>
        {/* Glowing gold-red border trim */}
        <mesh position={[0, 3.74, 0.02]}>
          <boxGeometry args={[15.3, 0.09, 0.08]} />
          <meshStandardMaterial
            color="#FF2A1A"
            emissive="#FF2A1A"
            emissiveIntensity={1.7}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -3.74, 0.02]}>
          <boxGeometry args={[15.3, 0.09, 0.08]} />
          <meshStandardMaterial
            color="#FFB347"
            emissive="#FFB347"
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
        {/* Lit projection surface */}
        <mesh>
          <planeGeometry args={[14.8, 7.1]} />
          <meshStandardMaterial
            map={screenTexture}
            emissiveMap={screenTexture}
            emissive="#ffffff"
            emissiveIntensity={1.1}
            roughness={0.45}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Overhead projector light beam aimed toward screen */}
      <ProjectorBeam
        position={[0, 4.9, -62.5]}
        rotation={[Math.PI / 2 + 0.14, 0, 0]}
        length={24}
        topRadius={0.28}
        bottomRadius={7.2}
        color="#FFE0A3"
        opacity={0.14}
      />

      {/* Screen spill light illuminating seats */}
      <pointLight
        ref={screenGlowRef}
        position={[0, 2.8, -68.5]}
        intensity={22}
        distance={30}
        color="#FF8C42"
      />
      <pointLight position={[0, 5.5, -56]} intensity={12} distance={24} color="#6E0018" />
    </group>
  );
}
