import React from 'react';
import { Canvas } from '@react-three/fiber';
import { HologramMesh } from './HologramMesh';
import { HandConnectorLines } from './HandConnectorLines';
import type { HandData } from '../types/handTracking';

interface HologramSceneProps {
  handsRef: React.RefObject<HandData[]>;
  globalGesture: string;
  showConnections: boolean;
  showParticles: boolean;
  resetTrigger: number;
  onScaleUpdate?: (scale: number) => void;
}

export const HologramScene: React.FC<HologramSceneProps> = ({
  handsRef,
  globalGesture,
  showConnections,
  showParticles,
  resetTrigger,
  onScaleUpdate,
}) => {
  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-20">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 60 }}
        gl={{ alpha: true, antialias: true }}
        style={{ background: 'transparent' }}
        // Match horizontal mirroring
        className="scale-x-[-1]"
      >
        {/* Lights for depth */}
        <ambientLight intensity={0.4} />
        <pointLight position={[10, 10, 10]} intensity={1.5} color="#06b6d4" />
        <pointLight position={[-10, -10, -10]} intensity={1.0} color="#ec4899" />

        {/* 3D Holographic Object with Particles */}
        <HologramMesh 
          handsRef={handsRef} 
          globalGesture={globalGesture} 
          resetTrigger={resetTrigger}
          showParticles={showParticles}
          showConnections={showConnections}
          onScaleUpdate={onScaleUpdate}
        />

        {/* 3D Inter-hand fingertip connector lines */}
        <HandConnectorLines handsRef={handsRef} showConnections={showConnections} />
      </Canvas>
    </div>
  );
};
export default HologramScene;
