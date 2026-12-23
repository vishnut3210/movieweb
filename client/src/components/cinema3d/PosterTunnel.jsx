import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SHOWCASE_MOVIES, createPosterTexture } from '../../utils/posterGenerator';

export function PosterTunnel({
  reducedMotion = false,
  onSelectPoster,
  onHoverPoster,
}) {
  const ringRefs = useRef([]);
  const [textures, setTextures] = useState(() =>
    SHOWCASE_MOVIES.map((movie) => createPosterTexture(movie))
  );

  // Load REAL local official theatrical posters for the 3D tunnel (zero CORS errors!)
  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();

    Promise.all(
      SHOWCASE_MOVIES.map(
        (movie) =>
          new Promise((resolve) => {
            if (!movie.posterUrl) {
              resolve(createPosterTexture(movie));
              return;
            }
            loader.load(
              movie.posterUrl,
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = 4;
                resolve(tex);
              },
              undefined,
              () => resolve(createPosterTexture(movie))
            );
          })
      )
    ).then((loaded) => {
      if (!active) {
        loaded.forEach((t) => t.dispose());
        return;
      }
      setTextures(loaded);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      textures.forEach((tex) => tex.dispose());
    };
  }, [textures]);

  const posters = useMemo(() => {
    const items = [];
    const total = 14;
    for (let i = 0; i < total; i++) {
      const movie = SHOWCASE_MOVIES[i % SHOWCASE_MOVIES.length];
      const z = -14 - i * 2.55;
      const side = i % 2 === 0 ? -1 : 1;
      const angle = i * 0.62;
      const radiusX = 5.4 + (i % 3) * 0.7;
      const x = side * radiusX * 0.78 + Math.cos(angle) * 0.85;
      const y = Math.sin(angle * 1.1) * 1.9 + 0.3;
      const rotY = -side * 0.52;
      const rotZ = side * (i % 2 === 0 ? 0.04 : -0.04);
      items.push({
        id: `${i}-${movie.id}`,
        movie,
        pos: [x, y, z],
        rot: [0, rotY, rotZ],
        texture: textures[i % textures.length],
        phase: i * 0.7,
        isGold: i % 3 === 0,
      });
    }
    return items;
  }, [textures]);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    ringRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.rotation.z = t * (idx % 2 === 0 ? 0.14 : -0.14);
    });
  });

  return (
    <group>
      {/* Glowing tunnel arch rings framing the flight path */}
      {[-15, -22, -29, -36, -43].map((z, idx) => (
        <mesh
          key={z}
          position={[0, 0.25, z]}
          ref={(el) => {
            ringRefs.current[idx] = el;
          }}
        >
          <torusGeometry args={[7.2, idx % 2 === 0 ? 0.045 : 0.03, 12, 64]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? '#FFB347' : '#FF2A1A'}
            emissive={idx % 2 === 0 ? '#FFB347' : '#FF2A1A'}
            emissiveIntensity={1.65}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Subtle guiding floor strips */}
      <mesh position={[-4.2, -3.5, -29]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.08, 34]} />
        <meshBasicMaterial color="#FFB347" />
      </mesh>
      <mesh position={[4.2, -3.5, -29]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.08, 34]} />
        <meshBasicMaterial color="#FFB347" />
      </mesh>

      {/* Clickable floating movie posters */}
      {posters.map((item) => (
        <PosterCard
          key={item.id}
          item={item}
          reducedMotion={reducedMotion}
          onSelectPoster={onSelectPoster}
          onHoverPoster={onHoverPoster}
        />
      ))}

      <pointLight position={[0, 2, -22]} intensity={28} distance={26} color="#FF2A1A" />
      <pointLight position={[0, 1, -36]} intensity={24} distance={24} color="#FFB347" />
    </group>
  );
}

function PosterCard({ item, reducedMotion, onSelectPoster, onHoverPoster }) {
  const groupRef = useRef();
  const [hovered, setHovered] = useState(false);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    if (!reducedMotion) {
      groupRef.current.position.y = item.pos[1] + Math.sin(t * 0.9 + item.phase) * 0.22;
    }
    const targetScale = hovered ? 1.09 : 1;
    const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 1 - Math.exp(-delta * 10));
    groupRef.current.scale.set(s, s, s);
  });

  const handleOver = (e) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
    onHoverPoster?.(item.movie);
  };

  const handleOut = (e) => {
    e.stopPropagation();
    setHovered(false);
    document.body.style.cursor = '';
    onHoverPoster?.(null);
  };

  const handleClick = (e) => {
    e.stopPropagation();
    document.body.style.cursor = '';
    onSelectPoster?.(item.movie);
  };

  const rimColor = hovered ? '#FFD38A' : item.isGold ? '#FFB347' : '#FF2A1A';

  return (
    <group
      ref={groupRef}
      position={item.pos}
      rotation={item.rot}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
      onClick={handleClick}
    >
      {/* Poster art plane */}
      <mesh>
        <planeGeometry args={[2.55, 3.82]} />
        <meshStandardMaterial
          map={item.texture}
          emissiveMap={item.texture}
          emissive="#ffffff"
          emissiveIntensity={hovered ? 0.72 : 0.44}
          roughness={0.32}
          metalness={0.12}
        />
      </mesh>

      {/* Backing box */}
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[2.68, 3.96, 0.08]} />
        <meshStandardMaterial color="#16060C" metalness={0.75} roughness={0.3} />
      </mesh>

      {/* Glowing neon rim */}
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[hovered ? 2.82 : 2.72, hovered ? 4.1 : 4.0, 0.02]} />
        <meshStandardMaterial
          color={rimColor}
          emissive={rimColor}
          emissiveIntensity={hovered ? 2.6 : 1.55}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
