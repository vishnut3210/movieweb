import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Move,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatCurrency } from '../../utils/format';

function detectWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

class SeatViewErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function isDirectVideoUrl(url = '') {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(String(url).trim());
}

/**
 * Computes exact physical 3D auditorium coordinates in meters.
 * Convention: Screen centered at (0, screenY, 0); audience sits at +Z looking toward -Z.
 * Seated eye height = 1.20 m above that row's stepped floor.
 */
function buildHallLayout(rows = [], seatsPerRow = 12, aisleAfterCols = []) {
  const aisleSet = new Set(aisleAfterCols);
  const seatPitch = 0.78;
  const aisleGap = 0.85;

  // Build X positions per column with real aisle gaps from 2D seat map
  let cursor = 0;
  const colX = [];
  const aisleCenterX = [];
  for (let c = 1; c <= seatsPerRow; c++) {
    colX.push(cursor);
    if (aisleSet.has(c)) {
      aisleCenterX.push(cursor + seatPitch / 2 + aisleGap / 2);
      cursor += seatPitch + aisleGap;
    } else {
      cursor += seatPitch;
    }
  }
  const seatsWidth = cursor - seatPitch;
  const offsetX = seatsWidth / 2;
  const finalColX = colX.map((x) => x - offsetX);
  const finalAislesX = aisleCenterX.map((x) => x - offsetX);

  // rows array is ordered back (Recliner, idx 0) -> front (closest to screen, last idx)
  const totalRows = Math.max(1, rows.length);
  const rowMeta = [];
  let runningZ = 4.3; // Closest row starts 4.3 m from screen center
  let runningFloorY = 0;

  // Compute front -> back so stepped risers strictly climb upward each row
  for (let i = totalRows - 1; i >= 0; i--) {
    const row = rows[i];
    const isRecliner = String(row.category || '').toLowerCase().includes('recliner');
    const stepPitch = isRecliner ? 1.52 : 1.22;
    const stepRise = isRecliner ? 0.42 : 0.36;
    if (i < totalRows - 1) {
      runningZ += stepPitch;
      runningFloorY += stepRise;
    }
    rowMeta[i] = {
      rowIdx: i,
      rowLabel: row.row,
      category: row.category,
      isRecliner,
      z: runningZ,
      floorY: runningFloorY,
      eyeY: runningFloorY + 1.2, // Seated eye height ~1.2 m above row floor
      depth: stepPitch,
    };
  }

  const maxZ = runningZ + 2.4;
  const roomWidth = Math.max(11.6, seatsWidth + 4.4);
  const screenW = Math.min(roomWidth - 1.4, Math.max(9.6, seatsWidth + 2.2));
  const screenH = Math.max(4.6, screenW * 0.44);
  const screenY = Math.max(2.9, screenH / 2 + 0.85);
  const ceilY = Math.max(screenY + screenH / 2 + 1.6, runningFloorY + 3.1);

  return {
    colX: finalColX,
    aislesX: finalAislesX,
    rowMeta,
    seatsWidth,
    roomWidth,
    maxZ,
    screenW,
    screenH,
    screenY,
    ceilY,
    curveDepth: Math.min(1.15, screenW * 0.085),
  };
}

/**
 * Slightly curved concave cinema screen facing +Z (toward the seated audience).
 */
function createCurvedScreenGeometry(width, height, curveDepth, segments = 32) {
  const geo = new THREE.PlaneGeometry(width, height, segments, 1);
  const pos = geo.attributes.position;
  const halfW = width / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = x / halfW; // -1..1
    // Center bows slightly away (-Z), outer edges curve gently toward viewer (+Z)
    const z = t * t * curveDepth;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a crisp glowing green EXIT sign texture.
 */
function createExitSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#072A18';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#6EE7B7';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 128, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a lush widescreen 16:9 theatre screen backdrop texture from the movie's poster.
 */
function createBackdropTexture(img, title = 'IMOVIES') {
  const w = 1024;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich cinema dark gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1C060D');
  bg.addColorStop(0.5, '#2E0914');
  bg.addColorStop(1, '#120409');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (img) {
    // Blurred stretched ambient backdrop filling curved screen
    ctx.save();
    ctx.filter = 'blur(26px) brightness(0.45) saturate(1.25)';
    ctx.drawImage(img, -60, -140, w + 120, h + 280);
    ctx.restore();

    // Soft side vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.18, w / 2, h / 2, w * 0.56);
    vig.addColorStop(0, 'rgba(11,5,8,0.08)');
    vig.addColorStop(1, 'rgba(11,5,8,0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Sharp poster centered cleanly inside widescreen frame
    const drawH = h - 34;
    const drawW = Math.min(w * 0.34, drawH * (img.width / Math.max(1, img.height)));
    const x = (w - drawW) / 2;
    const y = (h - drawH) / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.78)';
    ctx.shadowBlur = 32;
    ctx.drawImage(img, x, y, drawW, drawH);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,179,71,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, drawW, drawH);

    // Side subtle cinema title typography
    ctx.fillStyle = 'rgba(255,211,138,0.86)';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('NOW SHOWING • LASER IMAX', 42, h / 2 - 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 28px sans-serif';
    ctx.fillText(String(title).toUpperCase().slice(0, 18), 42, h / 2 + 16);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,179,71,0.85)';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('DOLBY ATMOS', w - 42, h / 2 - 12);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 14px sans-serif';
    ctx.fillText('IMOVIES EXPERIENCE', w - 42, h / 2 + 14);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFB347';
    ctx.font = '700 16px sans-serif';
    ctx.fillText('NOW SHOWING AT IMOVIES', w / 2, h / 2 - 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px sans-serif';
    ctx.fillText(String(title).toUpperCase(), w / 2, h / 2 + 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function SmoothSeatCamera({
  eyePos,
  lookTarget,
  targetYawRef,
  targetPitchRef,
  targetFovRef,
}) {
  const { camera } = useThree();
  const curYaw = useRef(0);
  const curPitch = useRef(0);
  const curFov = useRef(58);
  const curPos = useRef(new THREE.Vector3(eyePos.x, eyePos.y, eyePos.z));

  const baseAngles = useMemo(() => {
    const dummy = new THREE.PerspectiveCamera();
    dummy.position.set(eyePos.x, eyePos.y, eyePos.z);
    dummy.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
    dummy.rotation.order = 'YXZ';
    return { pitch: dummy.rotation.x, yaw: dummy.rotation.y };
  }, [eyePos.x, eyePos.y, eyePos.z, lookTarget.x, lookTarget.y, lookTarget.z]);

  useFrame((_, delta) => {
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 10);

    // Smoothly move camera when switching seats
    curPos.current.x = THREE.MathUtils.lerp(curPos.current.x, eyePos.x, k);
    curPos.current.y = THREE.MathUtils.lerp(curPos.current.y, eyePos.y, k);
    curPos.current.z = THREE.MathUtils.lerp(curPos.current.z, eyePos.z, k);

    curYaw.current = THREE.MathUtils.lerp(curYaw.current, targetYawRef.current, k);
    curPitch.current = THREE.MathUtils.lerp(curPitch.current, targetPitchRef.current, k);
    curFov.current = THREE.MathUtils.lerp(curFov.current, targetFovRef.current, k);

    camera.position.copy(curPos.current);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(
      THREE.MathUtils.clamp(baseAngles.pitch + curPitch.current, -0.45, 0.68),
      baseAngles.yaw + curYaw.current,
      0
    );

    if (Math.abs(camera.fov - curFov.current) > 0.05) {
      camera.fov = curFov.current;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}

function DetailedAuditoriumScene({
  layout,
  rows,
  activeSeat,
  movie,
  isMobile,
  targetYawRef,
  targetPitchRef,
  targetFovRef,
  onReady,
}) {
  const cushionRef = useRef();
  const backrestRef = useRef();
  const headrestRef = useRef();
  const armrestRef = useRef();
  const screenGlowRef = useRef();

  const [screenTexture, setScreenTexture] = useState(null);
  const exitTex = useMemo(() => createExitSignTexture(), []);
  const screenGeo = useMemo(
    () =>
      createCurvedScreenGeometry(
        layout.screenW,
        layout.screenH,
        layout.curveDepth,
        isMobile ? 16 : 32
      ),
    [layout.screenW, layout.screenH, layout.curveDepth, isMobile]
  );

  // Load muted trailer video texture if direct video URL, otherwise composite crisp widescreen poster backdrop
  useEffect(() => {
    let active = true;
    let videoEl = null;
    let createdTex = null;

    if (isDirectVideoUrl(movie?.trailerUrl)) {
      videoEl = document.createElement('video');
      videoEl.src = movie.trailerUrl;
      videoEl.muted = true;
      videoEl.loop = true;
      videoEl.playsInline = true;
      videoEl.crossOrigin = 'anonymous';
      videoEl.play().catch(() => {});
      createdTex = new THREE.VideoTexture(videoEl);
      createdTex.colorSpace = THREE.SRGBColorSpace;
      setScreenTexture(createdTex);
      onReady?.();
    } else if (movie?.posterUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!active) return;
        createdTex = createBackdropTexture(img, movie?.title);
        setScreenTexture(createdTex);
        onReady?.();
      };
      img.onerror = () => {
        if (!active) return;
        createdTex = createBackdropTexture(null, movie?.title);
        setScreenTexture(createdTex);
        onReady?.();
      };
      img.src = movie.posterUrl;
    } else {
      createdTex = createBackdropTexture(null, movie?.title);
      setScreenTexture(createdTex);
      onReady?.();
    }

    return () => {
      active = false;
      if (videoEl) {
        videoEl.pause();
        videoEl.src = '';
      }
      createdTex?.dispose();
    };
  }, [movie?.posterUrl, movie?.trailerUrl, movie?.title, onReady]);

  useEffect(() => {
    return () => {
      exitTex.dispose();
      screenGeo.dispose();
    };
  }, [exitTex, screenGeo]);

  // Camera origin at exact selected seat row & col, 1.2 m seated eye height
  const activeRowMeta = useMemo(() => {
    const idx = rows.findIndex((r) => r.row === activeSeat.row);
    return layout.rowMeta[idx >= 0 ? idx : Math.floor(rows.length / 2)];
  }, [rows, layout.rowMeta, activeSeat.row]);

  const activeX = layout.colX[Math.max(0, activeSeat.col - 1)] ?? 0;
  const eyePos = {
    x: activeX,
    y: activeRowMeta?.eyeY ?? 1.2,
    z: activeRowMeta?.z ?? 8,
  };

  // Gently flicker screen bounce light for cinema realism
  useFrame((state) => {
    if (screenGlowRef.current) {
      screenGlowRef.current.intensity = 28 + Math.sin(state.clock.elapsedTime * 2.1) * 2.4;
    }
  });

  // Build instanced matrices for ALL seats except the active camera seat
  const seatInstances = useMemo(() => {
    const cushions = [];
    const backrests = [];
    const headrests = [];
    const armrests = [];
    const colors = [];
    const dummy = new THREE.Object3D();

    const colorRecliner = new THREE.Color('#7E1028');
    const colorGold = new THREE.Color('#6E0018');
    const colorSilver = new THREE.Color('#4B0A1B');

    rows.forEach((row, rIdx) => {
      const rm = layout.rowMeta[rIdx];
      const baseColor = rm.isRecliner
        ? colorRecliner
        : String(row.category || '').toLowerCase().includes('gold')
        ? colorGold
        : colorSilver;

      row.seats.forEach((seat) => {
        if (seat.seatId === activeSeat.seatId) return;
        const sx = layout.colX[seat.col - 1] ?? 0;
        const widthScale = rm.isRecliner ? 1.18 : 1.0;

        // Cushion
        dummy.position.set(sx, rm.floorY + 0.36, rm.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(widthScale, 1, rm.isRecliner ? 1.12 : 1);
        dummy.updateMatrix();
        cushions.push(dummy.matrix.clone());
        colors.push(baseColor);

        // Backrest (reclined slightly back toward +Z)
        dummy.position.set(sx, rm.floorY + 0.72, rm.z + 0.24);
        dummy.rotation.set(rm.isRecliner ? 0.22 : 0.14, 0, 0);
        dummy.scale.set(widthScale, rm.isRecliner ? 1.12 : 1, 1);
        dummy.updateMatrix();
        backrests.push(dummy.matrix.clone());

        // Curved headrest / top of seat visible in rows in front
        dummy.position.set(sx, rm.floorY + (rm.isRecliner ? 1.12 : 1.02), rm.z + 0.31);
        dummy.rotation.set(0, 0, Math.PI / 2);
        dummy.scale.set(1, widthScale, 1);
        dummy.updateMatrix();
        headrests.push(dummy.matrix.clone());

        // Left & right armrests
        if (!isMobile) {
          for (const side of [-1, 1]) {
            dummy.position.set(sx + side * (0.32 * widthScale), rm.floorY + 0.56, rm.z + 0.02);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, rm.isRecliner ? 1.1 : 1);
            dummy.updateMatrix();
            armrests.push(dummy.matrix.clone());
          }
        }
      });
    });

    return { cushions, backrests, headrests, armrests, colors };
  }, [rows, layout, activeSeat.seatId, isMobile]);

  useEffect(() => {
    if (!cushionRef.current || !backrestRef.current || !headrestRef.current) return;
    seatInstances.cushions.forEach((m, i) => {
      cushionRef.current.setMatrixAt(i, m);
      cushionRef.current.setColorAt(i, seatInstances.colors[i]);
    });
    seatInstances.backrests.forEach((m, i) => {
      backrestRef.current.setMatrixAt(i, m);
      backrestRef.current.setColorAt(i, seatInstances.colors[i]);
    });
    seatInstances.headrests.forEach((m, i) => {
      headrestRef.current.setMatrixAt(i, m);
      headrestRef.current.setColorAt(i, seatInstances.colors[i]);
    });

    cushionRef.current.instanceMatrix.needsUpdate = true;
    backrestRef.current.instanceMatrix.needsUpdate = true;
    headrestRef.current.instanceMatrix.needsUpdate = true;
    if (cushionRef.current.instanceColor) cushionRef.current.instanceColor.needsUpdate = true;
    if (backrestRef.current.instanceColor) backrestRef.current.instanceColor.needsUpdate = true;
    if (headrestRef.current.instanceColor) headrestRef.current.instanceColor.needsUpdate = true;

    if (armrestRef.current && seatInstances.armrests.length > 0) {
      seatInstances.armrests.forEach((m, i) => armrestRef.current.setMatrixAt(i, m));
      armrestRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [seatInstances]);

  const sconceZs = useMemo(() => {
    const arr = [];
    const step = isMobile ? 5.2 : 3.2;
    for (let z = 3.2; z < layout.maxZ - 1; z += step) arr.push(z);
    return arr;
  }, [layout.maxZ, isMobile]);

  return (
    <>
      <color attach="background" args={['#080306']} />
      <fog attach="fog" args={['#080306', 8, layout.maxZ + 20]} />

      {/* Dim cinema ambient + warm screen bounce */}
      <ambientLight intensity={0.28} color="#4A2030" />
      <hemisphereLight args={['#3B1C28', '#140509', 0.34]} />
      <pointLight
        ref={screenGlowRef}
        position={[0, layout.screenY, 3.2]}
        intensity={28}
        distance={layout.maxZ + 12}
        color="#FFAE6A"
      />
      <pointLight
        position={[0, layout.ceilY - 0.8, layout.maxZ * 0.55]}
        intensity={7}
        distance={18}
        color="#6E0018"
      />

      <SmoothSeatCamera
        eyePos={eyePos}
        lookTarget={{ x: 0, y: layout.screenY - 0.08, z: 0 }}
        targetYawRef={targetYawRef}
        targetPitchRef={targetPitchRef}
        targetFovRef={targetFovRef}
      />

      {/* Stepped risers + warm gold aisle floor step LEDs */}
      {layout.rowMeta.map((rm) => (
        <group key={rm.rowLabel}>
          <mesh position={[0, rm.floorY - 0.25, rm.z]}>
            <boxGeometry args={[layout.roomWidth, 0.52, rm.depth + 0.04]} />
            <meshStandardMaterial color="#12060B" roughness={0.88} metalness={0.08} />
          </mesh>

          {/* Edge wall aisle LED strips */}
          <mesh position={[-layout.roomWidth / 2 + 0.45, rm.floorY + 0.02, rm.z - rm.depth / 2 + 0.14]}>
            <boxGeometry args={[0.14, 0.03, 0.28]} />
            <meshBasicMaterial color="#FFB347" />
          </mesh>
          <mesh position={[layout.roomWidth / 2 - 0.45, rm.floorY + 0.02, rm.z - rm.depth / 2 + 0.14]}>
            <boxGeometry args={[0.14, 0.03, 0.28]} />
            <meshBasicMaterial color="#FFB347" />
          </mesh>

          {/* Floor LED strips right inside real seat-map aisles */}
          {layout.aislesX.map((ax, idx) => (
            <mesh key={idx} position={[ax, rm.floorY + 0.015, rm.z - rm.depth / 2 + 0.1]}>
              <boxGeometry args={[0.24, 0.025, 0.08]} />
              <meshBasicMaterial color="#FFB347" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Front stage floor between row G and screen */}
      <mesh position={[0, -0.02, 2.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[layout.roomWidth, 4.8]} />
        <meshStandardMaterial color="#0A0407" roughness={0.82} />
      </mesh>

      {/* Instanced detailed seats: cushions, backrests, curved headrests, armrests */}
      {seatInstances.cushions.length > 0 && (
        <>
          <instancedMesh ref={cushionRef} args={[null, null, seatInstances.cushions.length]}>
            <boxGeometry args={[0.6, 0.16, 0.52]} />
            <meshStandardMaterial roughness={0.65} metalness={0.08} />
          </instancedMesh>
          <instancedMesh ref={backrestRef} args={[null, null, seatInstances.backrests.length]}>
            <boxGeometry args={[0.58, 0.62, 0.13]} />
            <meshStandardMaterial roughness={0.58} metalness={0.1} />
          </instancedMesh>
          <instancedMesh ref={headrestRef} args={[null, null, seatInstances.headrests.length]}>
            <cylinderGeometry args={[0.095, 0.095, 0.52, isMobile ? 6 : 10]} />
            <meshStandardMaterial roughness={0.55} metalness={0.12} />
          </instancedMesh>
          {!isMobile && (
            <instancedMesh ref={armrestRef} args={[null, null, seatInstances.armrests.length]}>
              <boxGeometry args={[0.075, 0.1, 0.42]} />
              <meshStandardMaterial color="#1E1015" roughness={0.45} metalness={0.5} />
            </instancedMesh>
          )}
        </>
      )}

      {/* Side acoustic walls & rear wall */}
      <mesh position={[-layout.roomWidth / 2, layout.ceilY / 2, layout.maxZ / 2 - 0.5]}>
        <boxGeometry args={[0.28, layout.ceilY + 1, layout.maxZ + 2.5]} />
        <meshStandardMaterial color="#13060C" roughness={0.92} />
      </mesh>
      <mesh position={[layout.roomWidth / 2, layout.ceilY / 2, layout.maxZ / 2 - 0.5]}>
        <boxGeometry args={[0.28, layout.ceilY + 1, layout.maxZ + 2.5]} />
        <meshStandardMaterial color="#13060C" roughness={0.92} />
      </mesh>
      <mesh position={[0, layout.ceilY / 2, layout.maxZ + 0.4]}>
        <boxGeometry args={[layout.roomWidth, layout.ceilY + 1, 0.3]} />
        <meshStandardMaterial color="#0D0408" roughness={0.95} />
      </mesh>

      {/* Soft warm wall sconces along both side walls */}
      {sconceZs.map((z) => (
        <React.Fragment key={z}>
          <mesh position={[-layout.roomWidth / 2 + 0.2, 2.8 + (z / layout.maxZ) * 1.4, z]}>
            <boxGeometry args={[0.06, 0.85, 0.12]} />
            <meshBasicMaterial color="#FF9E44" />
          </mesh>
          <mesh position={[layout.roomWidth / 2 - 0.2, 2.8 + (z / layout.maxZ) * 1.4, z]}>
            <boxGeometry args={[0.06, 0.85, 0.12]} />
            <meshBasicMaterial color="#FF9E44" />
          </mesh>
        </React.Fragment>
      ))}

      {/* Ceiling & subtle acoustic baffle ribs */}
      <mesh position={[0, layout.ceilY, layout.maxZ / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[layout.roomWidth + 0.4, layout.maxZ + 2]} />
        <meshStandardMaterial color="#090306" roughness={0.96} />
      </mesh>
      {!isMobile &&
        [4, 8, 12].map(
          (z) =>
            z < layout.maxZ && (
              <mesh key={z} position={[0, layout.ceilY - 0.12, z]}>
                <boxGeometry args={[layout.roomWidth - 0.6, 0.14, 0.18]} />
                <meshStandardMaterial color="#18080E" roughness={0.8} />
              </mesh>
            )
        )}

      {/* Glowing green EXIT signs flanking the front screen walls */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (layout.roomWidth / 2 - 0.24), 2.55, 2.15]}>
          {/* Dark exit door outline */}
          <mesh position={[side * 0.04, -1.3, 0]}>
            <boxGeometry args={[0.05, 2.15, 0.96]} />
            <meshStandardMaterial color="#180C10" roughness={0.8} />
          </mesh>
          {/* Glowing EXIT sign facing inward */}
          <mesh rotation={[0, side === -1 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <planeGeometry args={[0.72, 0.27]} />
            <meshBasicMaterial map={exitTex} />
          </mesh>
        </group>
      ))}

      {/* Slightly curved illuminated cinema screen */}
      <group position={[0, layout.screenY, 0]}>
        {/* Subtle dark masking bezel behind screen */}
        <mesh position={[0, 0, -0.25]}>
          <boxGeometry args={[layout.screenW + 0.9, layout.screenH + 0.7, 0.22]} />
          <meshStandardMaterial color="#050204" roughness={0.6} />
        </mesh>

        {/* Curved screen projection surface */}
        <mesh geometry={screenGeo}>
          {screenTexture ? (
            <meshBasicMaterial map={screenTexture} toneMapped={false} />
          ) : (
            <meshStandardMaterial color="#1E0810" emissive="#421020" emissiveIntensity={0.6} />
          )}
        </mesh>
      </group>
    </>
  );
}

function Static2DFallback({ movie, activeSeat, rowRatio, colRatio, distanceMeters }) {
  const scale = 0.72 + rowRatio * 0.44;
  const shiftX = (0.5 - colRatio) * 18;
  return (
    <div className="seatview-fallback">
      <div
        className="seatview-fallback-screen"
        style={{
          transform: `perspective(700px) rotateY(${shiftX}deg) scale(${scale})`,
        }}
      >
        {movie?.posterUrl ? (
          <img src={movie.posterUrl} alt={movie.title} style={{ height: '100%', objectFit: 'contain' }} />
        ) : (
          <span className="font-display">{movie?.title}</span>
        )}
      </div>
      <div className="seatview-fallback-seats">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="seatview-fallback-row">
            {Array.from({ length: 9 }).map((__, j) => (
              <span key={j} className="seatview-fallback-dot" />
            ))}
          </div>
        ))}
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: 10 }}>
        2D preview for {activeSeat.seatId} (~{distanceMeters} m from screen) — WebGL unavailable on this device.
      </p>
    </div>
  );
}

export function SeatView3DModal({
  isOpen,
  onClose,
  initialSeatId = null,
  selectedIds = [],
  onToggleSeat,
  rows = [],
  seatsPerRow = 12,
  aisleAfterCols = [],
  movie,
  screenName,
}) {
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
  const [webglOk, setWebglOk] = useState(true);
  const [sceneReady, setSceneReady] = useState(false);
  const [activeSeatId, setActiveSeatId] = useState(null);

  const targetYawRef = useRef(0);
  const targetPitchRef = useRef(0);
  const targetFovRef = useRef(58);
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, pinchDist: null });

  const allSeats = useMemo(() => rows.flatMap((r) => r.seats), [rows]);
  const layout = useMemo(
    () => buildHallLayout(rows, seatsPerRow, aisleAfterCols),
    [rows, seatsPerRow, aisleAfterCols]
  );

  useEffect(() => {
    setWebglOk(detectWebGL());
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setSceneReady(false);
    const pick =
      (initialSeatId && allSeats.find((s) => s.seatId === initialSeatId)?.seatId) ||
      (selectedIds.length > 0 && selectedIds[selectedIds.length - 1]) ||
      allSeats[Math.floor(allSeats.length / 2)]?.seatId ||
      null;
    setActiveSeatId(pick);
    targetYawRef.current = 0;
    targetPitchRef.current = 0;
    targetFovRef.current = 58;
  }, [isOpen, initialSeatId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen || allSeats.length === 0) return null;

  const activeIdx = Math.max(0, allSeats.findIndex((s) => s.seatId === activeSeatId));
  const activeSeat = allSeats[activeIdx] || allSeats[0];
  const rIdx = Math.max(0, rows.findIndex((r) => r.row === activeSeat.row));
  const rm = layout.rowMeta[rIdx] || layout.rowMeta[0];
  const sx = layout.colX[Math.max(0, activeSeat.col - 1)] ?? 0;

  // True 3D Euclidean distance from seated eye position to center of curved screen
  const distanceMeters = Math.hypot(sx, (rm?.eyeY ?? 1.2) - layout.screenY, rm?.z ?? 8).toFixed(1);
  const isSelected = selectedIds.includes(activeSeat.seatId);
  const isUnavailable = activeSeat.state === 'booked' || activeSeat.state === 'held';

  const resetView = () => {
    targetYawRef.current = 0;
    targetPitchRef.current = 0;
    targetFovRef.current = 58;
  };

  const stepSeat = (delta) => {
    const nextIdx = (activeIdx + delta + allSeats.length) % allSeats.length;
    setActiveSeatId(allSeats[nextIdx].seatId);
    resetView();
  };

  const adjustZoom = (deltaFov) => {
    targetFovRef.current = THREE.MathUtils.clamp(targetFovRef.current + deltaFov, 34, 78);
  };

  // Drag / swipe + pinch zoom handlers
  const onPointerDown = (e) => {
    dragRef.current.active = true;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    targetYawRef.current = THREE.MathUtils.clamp(targetYawRef.current - dx * 0.0052, -0.98, 0.98);
    targetPitchRef.current = THREE.MathUtils.clamp(targetPitchRef.current - dy * 0.0042, -0.34, 0.56);
  };

  const onPointerUp = (e) => {
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const onWheel = (e) => {
    e.preventDefault();
    adjustZoom(e.deltaY > 0 ? 4 : -4);
  };

  const onTouchMove = (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (dragRef.current.pinchDist !== null) {
        adjustZoom((dragRef.current.pinchDist - dist) * 0.14);
      }
      dragRef.current.pinchDist = dist;
    }
  };

  const onTouchEnd = () => {
    dragRef.current.pinchDist = null;
  };

  const aisleSet = new Set(aisleAfterCols);
  const rowRatio = rows.length > 1 ? rIdx / (rows.length - 1) : 0.5;
  const colRatio = seatsPerRow > 1 ? (activeSeat.col - 1) / (seatsPerRow - 1) : 0.5;

  const fallback = (
    <Static2DFallback
      movie={movie}
      activeSeat={activeSeat}
      rowRatio={rowRatio}
      colRatio={colRatio}
      distanceMeters={distanceMeters}
    />
  );

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="3D view from seat"
    >
      <div className="modal-panel seatview-modal seatview-modal--v2" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="seatview-header">
          <div>
            <span className="badge" style={{ marginBottom: 6 }}>
              <Eye size={12} /> 3D View From Seat
            </span>
            <h2 className="font-display" style={{ fontSize: '1.12rem', letterSpacing: '0.06em' }}>
              {movie?.title} — <span style={{ color: 'var(--gold-bright)' }}>{screenName}</span>
            </h2>
          </div>
          <button type="button" className="btn-ghost btn-sm" onClick={onClose} aria-label="Close seat view">
            <X size={15} /> Close
          </button>
        </div>

        {/* Info bar: seat #, category, price, distance to screen, status */}
        <div className="seatview-infobar">
          <span><strong>Seat:</strong> {activeSeat.seatId}</span>
          <span><strong>Category:</strong> {activeSeat.category}</span>
          <span><strong>Price:</strong> {formatCurrency(activeSeat.price)}</span>
          <span><strong>Distance:</strong> {distanceMeters} m</span>
          <span
            className={`badge ${
              isSelected ? 'badge--green' : isUnavailable ? 'badge--red' : 'badge--muted'
            }`}
            style={{ fontSize: '0.64rem' }}
          >
            {isSelected ? 'Selected' : activeSeat.state === 'booked' ? 'Booked' : activeSeat.state === 'held' ? 'Held' : 'Available'}
          </span>
        </div>

        {/* Main 3D Viewport */}
        <div
          className="seatview-canvas-box"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {webglOk ? (
            <SeatViewErrorBoundary fallback={fallback}>
              <Canvas
                dpr={isMobile ? [1, 1.35] : [1, 1.85]}
                camera={{ fov: 58, near: 0.1, far: 80 }}
                gl={{ antialias: !isMobile, powerPreference: 'high-performance' }}
                onCreated={({ gl }) => {
                  gl.domElement.addEventListener(
                    'webglcontextlost',
                    (ev) => {
                      ev.preventDefault();
                      setWebglOk(false);
                    },
                    false
                  );
                }}
              >
                <DetailedAuditoriumScene
                  layout={layout}
                  rows={rows}
                  activeSeat={activeSeat}
                  movie={movie}
                  isMobile={isMobile}
                  targetYawRef={targetYawRef}
                  targetPitchRef={targetPitchRef}
                  targetFovRef={targetFovRef}
                  onReady={() => setSceneReady(true)}
                />
              </Canvas>
            </SeatViewErrorBoundary>
          ) : (
            fallback
          )}

          {webglOk && !sceneReady && (
            <div className="seatview-loading">
              <div className="spinner" style={{ width: 28, height: 28 }} />
              <span>Loading 3D auditorium...</span>
            </div>
          )}

          {webglOk && (
            <div className="seatview-hint">
              <Move size={13} /> Drag to look • Scroll/pinch to zoom
            </div>
          )}
        </div>

        {/* Camera & Navigation Controls */}
        <div className="seatview-controls-row">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn-ghost btn-sm" onClick={() => stepSeat(-1)} aria-label="Previous seat">
              <ChevronLeft size={14} /> Prev seat
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => stepSeat(1)} aria-label="Next seat">
              Next seat <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn-ghost btn-sm" onClick={() => adjustZoom(-8)} aria-label="Zoom in">
              <ZoomIn size={14} />
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => adjustZoom(8)} aria-label="Zoom out">
              <ZoomOut size={14} />
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={resetView}>
              <RotateCcw size={13} /> Reset view
            </button>
          </div>
        </div>

        {/* Interactive Mini Seat Map */}
        <div className="seatview-minimap">
          <div className="seatview-minimap-screen">SCREEN</div>
          <div className="seatview-minimap-grid">
            {rows.map((row) => (
              <div key={row.row} className="seatview-mini-row">
                <span className="seatview-mini-label">{row.row}</span>
                {row.seats.map((seat) => {
                  const isCurrent = seat.seatId === activeSeat.seatId;
                  const isChosen = selectedIds.includes(seat.seatId);
                  const cls = ['seatview-mini-dot'];
                  if (isCurrent) cls.push('is-current');
                  else if (isChosen) cls.push('is-selected');
                  else if (seat.state === 'booked' || seat.state === 'held') cls.push('is-taken');
                  return (
                    <React.Fragment key={seat.seatId}>
                      <button
                        type="button"
                        className={cls.join(' ')}
                        title={`${seat.seatId} (${seat.category}) - ${seat.state}`}
                        onClick={() => {
                          setActiveSeatId(seat.seatId);
                          resetView();
                        }}
                        aria-label={`Preview seat ${seat.seatId}`}
                      />
                      {aisleSet.has(seat.col) && <span className="seatview-mini-aisle" />}
                    </React.Fragment>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Footer action buttons */}
        <div className="seatview-footer">
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={isUnavailable}
            onClick={() => onToggleSeat?.(activeSeat)}
          >
            {isUnavailable
              ? `Seat ${activeSeat.seatId} Unavailable`
              : isSelected
              ? <><Check size={14} /> Selected (Click to Deselect)</>
              : `Select this seat (${activeSeat.seatId})`}
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
