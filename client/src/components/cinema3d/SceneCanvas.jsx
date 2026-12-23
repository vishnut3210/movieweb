import React, { Component, Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { CameraRig } from './CameraRig';
import { FilmReel } from './FilmReel';
import { PosterTunnel } from './PosterTunnel';
import { TheatreHall } from './TheatreHall';
import { Ticket3D } from './Ticket3D';
import { FloatingDust } from './ProjectorEffects';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background:
              'radial-gradient(circle at 50% 42%, rgba(110,0,24,0.55) 0%, #0B0508 68%)',
          }}
        />
      );
    }
    return this.props.children;
  }
}

export function SceneCanvas({
  progressRef,
  isMobile = false,
  reducedMotion = false,
  onSelectPoster,
  onHoverPoster,
}) {
  const [contextLost, setContextLost] = useState(false);

  if (contextLost) {
    return (
      <div
        className="home-canvas-layer"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(110,0,24,0.55) 0%, #0B0508 68%)',
        }}
      />
    );
  }

  const enablePostFX = !isMobile && !reducedMotion;

  return (
    <div className="home-canvas-layer" aria-hidden="true">
      <WebGLErrorBoundary>
        <Canvas
          dpr={isMobile ? [1, 1.35] : [1, 2]}
          camera={{ fov: isMobile ? 54 : 46, near: 0.2, far: 180, position: [0, 1.3, 14.5] }}
          gl={{
            antialias: !isMobile,
            powerPreference: 'high-performance',
            alpha: false,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (e) => {
              e.preventDefault();
              setContextLost(true);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
          }}
        >
          <color attach="background" args={['#0B0508']} />
          <fogExp2 attach="fog" args={['#0B0508', isMobile ? 0.021 : 0.019]} />

          {/* Base atmospheric cinema lighting */}
          <ambientLight intensity={0.28} color="#4A212C" />
          <hemisphereLight args={['#FFB347', '#26060F', 0.35]} />
          <directionalLight position={[6, 12, 10]} intensity={0.85} color="#FFD38A" />
          <directionalLight position={[-8, 5, -20]} intensity={0.6} color="#FF2A1A" />

          <Suspense fallback={null}>
            <CameraRig
              progressRef={progressRef}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
            />
            <FloatingDust
              count={isMobile ? 160 : reducedMotion ? 120 : 440}
              reducedMotion={reducedMotion}
            />
            <FilmReel reducedMotion={reducedMotion} />
            <PosterTunnel
              reducedMotion={reducedMotion}
              onSelectPoster={onSelectPoster}
              onHoverPoster={onHoverPoster}
            />
            <TheatreHall reducedMotion={reducedMotion} />
            <Ticket3D
              progressRef={progressRef}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
            />

            {enablePostFX && (
              <EffectComposer multisampling={0}>
                <Bloom
                  mipmapBlur
                  luminanceThreshold={0.92}
                  intensity={0.55}
                  radius={0.65}
                />
                <Vignette eskil={false} offset={0.28} darkness={0.58} />
              </EffectComposer>
            )}
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
