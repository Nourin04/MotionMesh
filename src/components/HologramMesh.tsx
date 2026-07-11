import React, { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { HandData } from '../types/handTracking';
import { getDistance } from '../utils/gestures';

interface HologramMeshProps {
  handsRef: React.RefObject<HandData[]>;
  globalGesture: string;
  resetTrigger: number;
  showParticles: boolean;
  showConnections: boolean;
  onScaleUpdate?: (scale: number) => void;
}

export const HologramMesh: React.FC<HologramMeshProps> = ({
  handsRef,
  globalGesture,
  resetTrigger,
  showParticles,
  showConnections,
  onScaleUpdate,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const outerWireframeRef = useRef<THREE.Mesh>(null);
  const innerFacesRef = useRef<THREE.Mesh>(null);
  const vertexPointsRef = useRef<THREE.Points>(null);
  const pointsGeomRef = useRef<THREE.BufferGeometry>(null);
  const particlesRef = useRef<THREE.Points>(null);
  
  // High-tech additions: Gimbal rings & inner core refs
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  // Refs for pointing fingertip indicators
  const leftLineRef = useRef<THREE.Line>(null);
  const rightLineRef = useRef<THREE.Line>(null);
  const leftRingRef = useRef<THREE.Mesh>(null);
  const rightRingRef = useRef<THREE.Mesh>(null);

  const { viewport } = useThree();

  const isMobile = useMemo(() => {
    return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  }, []);

  // Particle positions buffer storage
  const particleCount = isMobile ? 100 : 300;
  const particleData = useMemo(() => {
    const positions = new Float32Array(particleCount * 3);
    const originalRadii = new Float32Array(particleCount);
    
    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const r = 0.6 + Math.random() * 0.9;
      
      originalRadii[i] = r;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    return { positions, originalRadii };
  }, [particleCount]);

  // Trails queues
  const leftTrail = useRef<THREE.Vector3[]>([]);
  const rightTrail = useRef<THREE.Vector3[]>([]);
  const maxTrailLen = 25;

  // Animation values
  const currentScale = useRef<number>(1.0);
  const currentRotationZ = useRef<number>(0.0);

  // Baselines for pinch
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartAngle = useRef<number | null>(null);
  const pinchStartScale = useRef<number>(1.0);
  const pinchStartRotation = useRef<number>(0.0);

  const lastResetRef = useRef<number>(0);
  const lastHudUpdate = useRef<number>(0);

  const mapToThree = (landmark: { x: number; y: number; z: number }) => {
    return new THREE.Vector3(
      (landmark.x - 0.5) * viewport.width,
      (0.5 - landmark.y) * viewport.height,
      -landmark.z * 4
    );
  };

  useFrame((state) => {
    const hands = handsRef.current || [];
    const leftHand = hands.find((h) => h.handedness === 'Left');
    const rightHand = hands.find((h) => h.handedness === 'Right');

    // 1. Reset handler
    if (resetTrigger > lastResetRef.current) {
      lastResetRef.current = resetTrigger;
      currentScale.current = 1.0;
      currentRotationZ.current = 0.0;
      pinchStartDist.current = null;
      pinchStartAngle.current = null;
      leftTrail.current = [];
      rightTrail.current = [];
    }

    // 2. Trails queue update
    if (leftHand && leftHand.gesture === 'POINT') {
      const tip = leftHand.landmarks[8];
      if (tip) {
        leftTrail.current.push(mapToThree(tip));
        if (leftTrail.current.length > maxTrailLen) leftTrail.current.shift();
      }
    } else {
      if (leftTrail.current.length > 0) leftTrail.current.shift();
    }

    if (rightHand && rightHand.gesture === 'POINT') {
      const tip = rightHand.landmarks[8];
      if (tip) {
        rightTrail.current.push(mapToThree(tip));
        if (rightTrail.current.length > maxTrailLen) rightTrail.current.shift();
      }
    } else {
      if (rightTrail.current.length > 0) rightTrail.current.shift();
    }

    // 3. Targets and gestures math
    const targetPos = new THREE.Vector3(0, 0, 0);
    if (hands.length === 2) {
      const leftWrist = leftHand?.landmarks[0];
      const rightWrist = rightHand?.landmarks[0];
      if (leftWrist && rightWrist) {
        targetPos.set(
          ((leftWrist.x + rightWrist.x) / 2 - 0.5) * viewport.width,
          (0.5 - (leftWrist.y + rightWrist.y) / 2) * viewport.height,
          -((leftWrist.z + rightWrist.z) / 2) * 4
        );
      }
    } else if (hands.length === 1) {
      const wrist = hands[0].landmarks[0];
      if (wrist) {
        targetPos.set(
          (wrist.x - 0.5) * viewport.width,
          (0.5 - wrist.y) * viewport.height,
          -wrist.z * 4
        );
      }
    } else {
      targetPos.set(0, Math.sin(state.clock.getElapsedTime() * 1.5) * 0.15, -1.0);
    }

    let targetScaleVal = 1.0;
    let opacityMultiplier = 1.0;
    let particleExpansion = 1.0;
    let particleSpeed = 1.0;

    const isFistActive = (leftHand && leftHand.gesture === 'FIST') || (rightHand && rightHand.gesture === 'FIST');
    const isOpenPalmBoth = leftHand && rightHand && leftHand.gesture === 'OPEN PALM' && rightHand.gesture === 'OPEN PALM';

    if (globalGesture === 'TWO-HAND PINCH') {
      const leftIndexTip = leftHand?.landmarks[8];
      const rightIndexTip = rightHand?.landmarks[8];

      if (leftIndexTip && rightIndexTip) {
        const curDist = getDistance(leftIndexTip, rightIndexTip);
        const curAngle = Math.atan2(
          rightIndexTip.y - leftIndexTip.y,
          rightIndexTip.x - leftIndexTip.x
        );

        if (pinchStartDist.current === null || pinchStartAngle.current === null) {
          pinchStartDist.current = curDist;
          pinchStartAngle.current = curAngle;
          pinchStartScale.current = currentScale.current;
          pinchStartRotation.current = currentRotationZ.current;
        } else {
          const ratio = curDist / pinchStartDist.current;
          targetScaleVal = Math.min(Math.max(pinchStartScale.current * ratio, 0.4), 3.0);
          
          const angleDelta = curAngle - pinchStartAngle.current;
          currentRotationZ.current = THREE.MathUtils.lerp(
            currentRotationZ.current,
            pinchStartRotation.current + angleDelta,
            0.5 // Ultra-fast rotation response
          );
        }
      }
      currentScale.current = THREE.MathUtils.lerp(currentScale.current, targetScaleVal, 0.5); // Ultra-fast scaling response
      particleExpansion = currentScale.current;
    } else {
      pinchStartDist.current = null;
      pinchStartAngle.current = null;

      if (isFistActive) {
        targetScaleVal = 0.35;
        opacityMultiplier = 0.4;
        particleExpansion = 0.35;
        particleSpeed = 0.4;
      } else if (isOpenPalmBoth) {
        targetScaleVal = 1.45;
        opacityMultiplier = 1.35;
        particleExpansion = 2.6;
        particleSpeed = 4.0;
      } else if (hands.length === 0) {
        targetScaleVal = 0.8;
        opacityMultiplier = 0.5;
        particleExpansion = 0.8;
        particleSpeed = 0.6;
      }

      currentScale.current = THREE.MathUtils.lerp(currentScale.current, targetScaleVal, 0.35); // Ultra-fast gesture scale transition
      currentRotationZ.current += 0.004;
    }

    // 4. Update parent group transforms (Positions, Scales, Rotations)
    if (groupRef.current) {
      groupRef.current.position.lerp(targetPos, 0.45); // Snap immediately to tracked hand positions
      groupRef.current.scale.set(currentScale.current, currentScale.current, currentScale.current);
      groupRef.current.rotation.z = currentRotationZ.current;

      const rotSpeed = state.clock.getElapsedTime();
      
      // Dynamic High-Frequency Flicker (glitchy hologram effect)
      const flicker = 0.88 + Math.random() * 0.12; 
      // Occasional visual translation glitch (1% chance)
      const hasGlitch = Math.random() < 0.008;
      const glitchOffset = hasGlitch ? (Math.random() - 0.5) * 0.07 : 0;

      // Rotate inner/outer hologram elements
      if (outerWireframeRef.current) {
        outerWireframeRef.current.rotation.y = rotSpeed * 0.12;
        outerWireframeRef.current.rotation.x = rotSpeed * 0.06;
        outerWireframeRef.current.scale.x = 1 + glitchOffset; // Apply glitch scaling distortion
        const mat = outerWireframeRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(Math.max((hands.length > 0 ? 0.75 : 0.3) * opacityMultiplier * flicker, 0.1), 0.95);
      }
      
      if (innerFacesRef.current) {
        innerFacesRef.current.rotation.y = -rotSpeed * 0.08;
        innerFacesRef.current.rotation.z = rotSpeed * 0.03;
        const mat = innerFacesRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(Math.max((hands.length > 0 ? 0.2 : 0.08) * opacityMultiplier * flicker, 0.05), 0.45);
      }

      if (vertexPointsRef.current) {
        const mat = vertexPointsRef.current.material as THREE.PointsMaterial;
        mat.opacity = Math.min(Math.max((hands.length > 0 ? 0.9 : 0.4) * opacityMultiplier * flicker, 0.15), 1.0);
      }

      // Rotate high-tech orbital gimbal rings
      if (ring1Ref.current) {
        ring1Ref.current.rotation.x = rotSpeed * 0.35;
        ring1Ref.current.rotation.y = rotSpeed * 0.15;
        const mat = ring1Ref.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(Math.max((hands.length > 0 ? 0.5 : 0.2) * opacityMultiplier * flicker, 0.05), 0.7);
      }

      if (ring2Ref.current) {
        ring2Ref.current.rotation.y = -rotSpeed * 0.25;
        ring2Ref.current.rotation.z = rotSpeed * 0.45;
        const mat = ring2Ref.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(Math.max((hands.length > 0 ? 0.4 : 0.15) * opacityMultiplier * flicker, 0.05), 0.6);
      }

      // Heartbeat pulse of the inner glowing energy core
      if (coreRef.current) {
        const pulse = 0.28 + Math.sin(rotSpeed * 4.5) * 0.04;
        coreRef.current.scale.set(pulse, pulse, pulse);
        const mat = coreRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(Math.max((hands.length > 0 ? 0.45 : 0.2) * opacityMultiplier * flicker, 0.05), 0.75);
      }
    }

    // 5. Ambient Particles animation
    if (showParticles && pointsGeomRef.current && particlesRef.current) {
      const { positions, originalRadii } = particleData;
      const posAttr = pointsGeomRef.current.attributes.position as THREE.BufferAttribute;
      const time = state.clock.getElapsedTime();
      
      for (let i = 0; i < particleCount; i++) {
        const x = positions[i * 3];
        const y = positions[i * 3 + 1];
        const z = positions[i * 3 + 2];
        const r = originalRadii[i];

        // Orbit rotation
        const orbitAngle = 0.006 * particleSpeed;
        const cosA = Math.cos(orbitAngle);
        const sinA = Math.sin(orbitAngle);
        
        const newX = x * cosA - z * sinA;
        const newZ = x * sinA + z * cosA;

        positions[i * 3] = newX;
        positions[i * 3 + 2] = newZ;

        const finalR = r * particleExpansion;
        const scaleAdjust = finalR / r;

        posAttr.setXYZ(
          i,
          newX * scaleAdjust + Math.sin(time + i) * 0.015,
          y * scaleAdjust + Math.cos(time + i) * 0.015,
          newZ * scaleAdjust
        );
      }
      posAttr.needsUpdate = true;

      // Pulse particle opacity
      const pMat = particlesRef.current.material as THREE.PointsMaterial;
      pMat.opacity = Math.min(Math.max((hands.length > 0 ? 0.65 : 0.25) * opacityMultiplier, 0.1), 0.9);
    }

    // 6. Direct line geometry trail bindings (prevents React re-renders)
    if (leftLineRef.current) {
      if (showConnections && leftTrail.current.length >= 2) {
        leftLineRef.current.geometry.setFromPoints(leftTrail.current);
        leftLineRef.current.geometry.attributes.position.needsUpdate = true;
        leftLineRef.current.visible = true;
      } else {
        leftLineRef.current.visible = false;
      }
    }

    if (rightLineRef.current) {
      if (showConnections && rightTrail.current.length >= 2) {
        rightLineRef.current.geometry.setFromPoints(rightTrail.current);
        rightLineRef.current.geometry.attributes.position.needsUpdate = true;
        rightLineRef.current.visible = true;
      } else {
        rightLineRef.current.visible = false;
      }
    }

    // 7. Direct fingertip ring target position updates
    if (leftRingRef.current) {
      if (showConnections && leftHand && leftHand.gesture === 'POINT' && leftTrail.current.length > 0) {
        leftRingRef.current.position.copy(leftTrail.current[leftTrail.current.length - 1]);
        leftRingRef.current.visible = true;
      } else {
        leftRingRef.current.visible = false;
      }
    }

    if (rightRingRef.current) {
      if (showConnections && rightHand && rightHand.gesture === 'POINT' && rightTrail.current.length > 0) {
        rightRingRef.current.position.copy(rightTrail.current[rightTrail.current.length - 1]);
        rightRingRef.current.visible = true;
      } else {
        rightRingRef.current.visible = false;
      }
    }

    // 8. Throttled UI Scale updates for HUD (5 times per second)
    const elapsed = state.clock.getElapsedTime();
    if (elapsed - lastHudUpdate.current > 0.2) {
      lastHudUpdate.current = elapsed;
      onScaleUpdate?.(currentScale.current);
    }
  });

  // Empty geometry arrays for trail initialization
  const initialTrailPositions = useMemo(() => {
    return new Float32Array(maxTrailLen * 3);
  }, [maxTrailLen]);

  const particlePositionsArray = useMemo(() => {
    return new Float32Array(particleData.positions.length);
  }, [particleData]);

  return (
    <group>
      {/* ========================================================
          Main Group: Contains the Crystal and Star Dust Particles
          This ensures all primary shapes scale/rotate/lerp in sync.
          ======================================================== */}
      <group ref={groupRef}>
        {/* Crystal Outer Wireframe Shell (Cyan) */}
        <mesh ref={outerWireframeRef}>
          <icosahedronGeometry args={[1.2, 1]} />
          <meshBasicMaterial 
            color="#06b6d4" 
            wireframe 
            transparent 
            depthWrite={false}
          />
        </mesh>

        {/* Crystal Inner Semi-transparent Faces (Purple) */}
        <mesh ref={innerFacesRef}>
          <icosahedronGeometry args={[1.18, 1]} />
          <meshBasicMaterial 
            color="#8b5cf6" 
            transparent 
            side={THREE.DoubleSide} 
            depthWrite={false}
          />
        </mesh>

        {/* Crystal Glowing Vertex Nodes (Pink) */}
        <points ref={vertexPointsRef}>
          <icosahedronGeometry args={[1.2, 1]} />
          <pointsMaterial 
            color="#ec4899" 
            size={0.12} 
            sizeAttenuation={true} 
            transparent 
          />
        </points>

        {/* High-tech Addition 1: Rotating Gimbal Ring 1 (Cyan) */}
        <mesh ref={ring1Ref}>
          <torusGeometry args={[1.5, 0.015, 8, 48]} />
          <meshBasicMaterial color="#06b6d4" transparent depthWrite={false} />
        </mesh>

        {/* High-tech Addition 2: Rotating Gimbal Ring 2 (Pink) */}
        <mesh ref={ring2Ref}>
          <torusGeometry args={[1.65, 0.015, 8, 48]} />
          <meshBasicMaterial color="#ec4899" transparent depthWrite={false} />
        </mesh>

        {/* High-tech Addition 3: Pulsing Inner Glowing Energy Core (White/Magenta) */}
        <mesh ref={coreRef}>
          <sphereGeometry args={[0.35, 32, 32]} />
          <meshBasicMaterial color="#e879f9" transparent depthWrite={false} />
        </mesh>

        {/* Floating Ambient Star Dust Particles */}
        {showParticles && (
          <points ref={particlesRef}>
            <bufferGeometry ref={pointsGeomRef}>
              <bufferAttribute
                attach="attributes-position"
                args={[particlePositionsArray, 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              color="#22d3ee"
              size={isMobile ? 0.08 : 0.05}
              sizeAttenuation={true}
              transparent
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </points>
        )}
      </group>

      {/* ========================================================
          Pointing Trails and Indicators (Outside main scale/rotation group)
          ======================================================== */}
      
      {/* Left Trail Line */}
      <line ref={leftLineRef as any}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[initialTrailPositions, 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial 
          color="#06b6d4" 
          transparent 
          opacity={0.7} 
          blending={THREE.AdditiveBlending} 
        />
      </line>

      {/* Left Fingertip Indicator Ring */}
      <mesh ref={leftRingRef} visible={false}>
        <ringGeometry args={[0.07, 0.11, 32]} />
        <meshBasicMaterial color="#06b6d4" transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Right Trail Line */}
      <line ref={rightLineRef as any}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[initialTrailPositions, 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial 
          color="#ec4899" 
          transparent 
          opacity={0.7} 
          blending={THREE.AdditiveBlending} 
        />
      </line>

      {/* Right Fingertip Indicator Ring */}
      <mesh ref={rightRingRef} visible={false}>
        <ringGeometry args={[0.07, 0.11, 32]} />
        <meshBasicMaterial color="#ec4899" transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};
export default HologramMesh;
