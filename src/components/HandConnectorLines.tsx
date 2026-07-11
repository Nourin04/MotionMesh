import React from 'react';
import { useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type { HandData } from '../types/handTracking';

interface HandConnectorLinesProps {
  handsRef: React.RefObject<HandData[]>;
  showConnections: boolean;
}

// Finger tip landmark indices
const FINGER_TIPS = [4, 8, 12, 16, 20];

export const HandConnectorLines: React.FC<HandConnectorLinesProps> = ({
  handsRef,
  showConnections,
}) => {
  const { viewport } = useThree();

  const hands = handsRef.current || [];

  if (!showConnections || hands.length !== 2) return null;

  const leftHand = hands.find((h) => h.handedness === 'Left');
  const rightHand = hands.find((h) => h.handedness === 'Right');

  if (!leftHand || !rightHand) return null;

  // Helper to map normalized coordinates to 3D Three.js coordinates
  const mapToThree = (landmark: { x: number; y: number; z: number }) => {
    return new THREE.Vector3(
      (landmark.x - 0.5) * viewport.width,
      (0.5 - landmark.y) * viewport.height,
      -landmark.z * 4
    );
  };

  // 1. Generate straight connections between corresponding fingertips
  const primaryLinks = FINGER_TIPS.map((tipIdx) => {
    const leftPt = leftHand.landmarks[tipIdx];
    const rightPt = rightHand.landmarks[tipIdx];
    
    if (leftPt && rightPt) {
      return [mapToThree(leftPt), mapToThree(rightPt)];
    }
    return null;
  }).filter((link): link is THREE.Vector3[] => link !== null);

  // 2. Generate diagonal cross-connections to form a 3D structural mesh
  const diagonalPairs = [
    [4, 8],
    [8, 12],
    [12, 16],
    [16, 20],
    [20, 4]
  ];

  const diagonalLinks = diagonalPairs.map(([leftIdx, rightIdx]) => {
    const leftPt = leftHand.landmarks[leftIdx];
    const rightPt = rightHand.landmarks[rightIdx];

    if (leftPt && rightPt) {
      return [mapToThree(leftPt), mapToThree(rightPt)];
    }
    return null;
  }).filter((link): link is THREE.Vector3[] => link !== null);

  // Colors for corresponding fingertip lines
  const colors = [
    '#f43f5e', // Thumb: Pink/Red
    '#06b6d4', // Index: Cyan
    '#8b5cf6', // Middle: Purple
    '#10b981', // Ring: Green
    '#eab308'  // Pinky: Yellow
  ];

  return (
    <group>
      {/* Draw Primary Connections */}
      {primaryLinks.map((points, idx) => (
        <Line
          key={`prim-${idx}`}
          points={points}
          color={colors[idx] || '#06b6d4'}
          lineWidth={2.5}
          transparent
          opacity={0.7}
        />
      ))}

      {/* Draw Diagonal Connections */}
      {diagonalLinks.map((points, idx) => (
        <Line
          key={`diag-${idx}`}
          points={points}
          color="#a855f7" // Purple accent for diagonals
          lineWidth={1.2}
          transparent
          opacity={0.45}
        />
      ))}
    </group>
  );
};
export default HandConnectorLines;
