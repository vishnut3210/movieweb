import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createTicketTexture } from '../../utils/ticketTexture';

function createTicketShape(width = 6.2, height = 2.78, notchR = 0.34, cornerR = 0.22) {
  const hw = width / 2;
  const hh = height / 2;
  const s = new THREE.Shape();

  s.moveTo(-hw + cornerR, -hh);
  s.lineTo(hw - cornerR, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cornerR);
  // Right semicircular ticket notch
  s.lineTo(hw, -notchR);
  s.absarc(hw, 0, notchR, -Math.PI / 2, Math.PI / 2, true);
  s.lineTo(hw, hh - cornerR);
  s.quadraticCurveTo(hw, hh, hw - cornerR, hh);
  s.lineTo(-hw + cornerR, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cornerR);
  // Left semicircular ticket notch
  s.lineTo(-hw, notchR);
  s.absarc(-hw, 0, notchR, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(-hw, -hh + cornerR);
  s.quadraticCurveTo(-hw, -hh, -hw + cornerR, -hh);

  return s;
}

export function Ticket3D({ progressRef, reducedMotion = false, isMobile = false }) {
  const ticketGroupRef = useRef();
  const ringRef = useRef();
  const [ticketTexture, setTicketTexture] = useState(null);

  useEffect(() => {
    let active = true;
    let createdTex = null;
    createTicketTexture('https://imovies.app/verify/IMV-9482-SOLAR-DRIFT').then((tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      createdTex = tex;
      setTicketTexture(tex);
    });
    return () => {
      active = false;
      createdTex?.dispose();
    };
  }, []);

  const bodyGeo = useMemo(() => {
    const shape = createTicketShape(6.2, 2.78, 0.34, 0.22);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 24,
    });
    geo.center();
    return geo;
  }, []);

  // Position ticket on right side on desktop so "Book Now" panel sits cleanly on left
  const baseX = isMobile ? 0 : 2.35;
  const baseY = isMobile ? 1.55 : 2.4;
  const baseZ = -88;

  useFrame((state) => {
    if (!ticketGroupRef.current) return;
    const p = progressRef?.current ?? 0;
    const reveal = THREE.MathUtils.clamp((p - 0.72) / 0.22, 0, 1);
    const ease = 1 - Math.pow(1 - reveal, 3);
    const t = state.clock.elapsedTime;

    const floatY = reducedMotion ? 0 : Math.sin(t * 1.4) * 0.16;
    const wobbleY = reducedMotion ? -0.18 : Math.sin(t * 0.65) * 0.14 - 0.22;
    const wobbleX = reducedMotion ? 0.04 : Math.cos(t * 0.55) * 0.06;

    ticketGroupRef.current.position.y = baseY + floatY - (1 - ease) * 1.2;
    ticketGroupRef.current.rotation.y = (1 - ease) * 1.35 + wobbleY;
    ticketGroupRef.current.rotation.x = (1 - ease) * -0.25 + wobbleX;
    ticketGroupRef.current.rotation.z = (1 - ease) * 0.12;

    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z = t * 0.22;
    }
  });

  return (
    <group position={[baseX, 0, baseZ]}>
      {/* Dramatic gold-red halo behind the ticket */}
      <group ref={ringRef} position={[0, baseY, -1.6]}>
        <mesh>
          <torusGeometry args={[3.9, 0.04, 16, 96]} />
          <meshStandardMaterial
            color="#FFB347"
            emissive="#FFB347"
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[0, 0, 0.4]}>
          <torusGeometry args={[4.45, 0.025, 12, 96]} />
          <meshStandardMaterial
            color="#FF2A1A"
            emissive="#FF2A1A"
            emissiveIntensity={1.7}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Floating sculpted ticket */}
      <group ref={ticketGroupRef} position={[0, baseY, 0]} scale={isMobile ? 0.72 : 0.94}>
        {/* Metallic obsidian/gold ticket slab */}
        <mesh geometry={bodyGeo}>
          <meshStandardMaterial
            color="#261015"
            metalness={0.85}
            roughness={0.22}
          />
        </mesh>

        {/* Gold foil trim band */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[6.12, 2.7, 0.16]} />
          <meshStandardMaterial
            color="#FFB347"
            emissive="#8A4B10"
            emissiveIntensity={0.45}
            metalness={0.92}
            roughness={0.18}
          />
        </mesh>

        {/* Front printed ticket texture with scannable QR */}
        <mesh position={[0, 0, 0.125]}>
          <planeGeometry args={[5.96, 2.66]} />
          {ticketTexture ? (
            <meshStandardMaterial
              map={ticketTexture}
              emissiveMap={ticketTexture}
              emissive="#ffffff"
              emissiveIntensity={0.34}
              roughness={0.32}
              metalness={0.18}
            />
          ) : (
            <meshStandardMaterial color="#18080E" roughness={0.4} metalness={0.4} />
          )}
        </mesh>

        {/* Back side */}
        <mesh position={[0, 0, -0.125]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[5.96, 2.66]} />
          {ticketTexture ? (
            <meshStandardMaterial
              map={ticketTexture}
              color="#6E4A52"
              roughness={0.35}
              metalness={0.55}
            />
          ) : (
            <meshStandardMaterial color="#12060B" roughness={0.4} metalness={0.5} />
          )}
        </mesh>
      </group>

      {/* Key & rim lighting for ticket reveal */}
      <pointLight position={[-3, baseY + 3, 5]} intensity={32} distance={20} color="#FFB347" />
      <pointLight position={[4, baseY - 2, 4]} intensity={24} distance={18} color="#FF2A1A" />
    </group>
  );
}
