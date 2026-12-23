import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export function CameraRig({ progressRef, reducedMotion = false, isMobile = false }) {
  const { camera } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const smoothedProgress = useRef(0);
  const targetVec = useMemo(() => new THREE.Vector3(), []);
  const posVec = useMemo(() => new THREE.Vector3(), []);

  // Continuous cinematic spline through all 4 scenes
  const { camCurve, lookCurve } = useMemo(() => {
    const camPoints = [
      // Beat 1: Giant glowing film reel
      new THREE.Vector3(0, 1.3, 14.5),
      new THREE.Vector3(1.1, 0.9, 8.2),
      // Beat 2: Entering floating poster tunnel
      new THREE.Vector3(-0.7, 0.45, -10.0),
      new THREE.Vector3(0.4, 0.3, -24.5),
      new THREE.Vector3(-0.3, 0.45, -39.5),
      // Beat 3: Sweeping into 3D theatre auditorium
      new THREE.Vector3(0, 4.35, -49.5),
      new THREE.Vector3(0, 2.75, -58.5),
      new THREE.Vector3(0, 2.55, -67.0),
      // Beat 4: Pulling smoothly to the rotating 3D ticket
      new THREE.Vector3(isMobile ? 0 : -0.35, isMobile ? 2.15 : 2.55, isMobile ? -76.2 : -77.6),
    ];

    const lookPoints = [
      new THREE.Vector3(0, 0.65, 0),
      new THREE.Vector3(0, 0.55, -6),
      new THREE.Vector3(0, 0.35, -24),
      new THREE.Vector3(0, 0.25, -38),
      new THREE.Vector3(0, 1.6, -56),
      new THREE.Vector3(0, 2.6, -74.5),
      new THREE.Vector3(0, 2.7, -75.0),
      new THREE.Vector3(isMobile ? 0 : 1.1, 2.5, -83.5),
      new THREE.Vector3(isMobile ? 0 : 0.85, isMobile ? 1.55 : 2.35, -88.0),
    ];

    return {
      camCurve: new THREE.CatmullRomCurve3(camPoints, false, 'catmullrom', 0.42),
      lookCurve: new THREE.CatmullRomCurve3(lookPoints, false, 'catmullrom', 0.42),
    };
  }, [isMobile]);

  useEffect(() => {
    if (reducedMotion || isMobile) return undefined;
    const onMove = (e) => {
      pointerRef.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerRef.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reducedMotion, isMobile]);

  useFrame((_, delta) => {
    const raw = THREE.MathUtils.clamp(progressRef?.current ?? 0, 0, 1);
    const damp = reducedMotion ? 1 : 1 - Math.exp(-delta * 6.5);
    smoothedProgress.current = THREE.MathUtils.lerp(smoothedProgress.current, raw, damp);

    const u = smoothedProgress.current;
    camCurve.getPointAt(u, posVec);
    lookCurve.getPointAt(u, targetVec);

    if (!reducedMotion && !isMobile) {
      posVec.x += pointerRef.current.x * 0.65;
      posVec.y -= pointerRef.current.y * 0.35;
    }

    camera.position.copy(posVec);
    camera.lookAt(targetVec);
  });

  return null;
}
