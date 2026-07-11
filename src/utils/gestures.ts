import type { Landmark, GestureType } from '../types/handTracking';

// Calculate Euclidean distance between two 3D landmarks
export function getDistance(p1: Landmark, p2: Landmark): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  const dz = p1.z - p2.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Helper: Determine if a finger is extended relative to its base knuckle joint
function isFingerExtended(
  landmarks: Landmark[],
  tipIdx: number,
  pipIdx: number
): boolean {
  const wrist = landmarks[0];
  const tip = landmarks[tipIdx];
  const pip = landmarks[pipIdx];

  if (!wrist || !tip || !pip) return false;

  // Compare tip-to-wrist distance with pip-to-wrist distance.
  // If the tip is further from the wrist than the knuckle joint, the finger is extended.
  const tipDist = getDistance(tip, wrist);
  const pipDist = getDistance(pip, wrist);

  return tipDist > pipDist;
}

/**
 * Custom heuristics engine for real-time hand gesture recognition
 */
export function detectHandGesture(
  landmarks: Landmark[],
  previousGesture: GestureType,
  pinchThreshold: number
): GestureType {
  if (!landmarks || landmarks.length < 21) {
    return 'NONE';
  }

  // 1. Calculate finger extensions
  const indexExtended = isFingerExtended(landmarks, 8, 6);
  const middleExtended = isFingerExtended(landmarks, 12, 10);
  const ringExtended = isFingerExtended(landmarks, 16, 14);
  const pinkyExtended = isFingerExtended(landmarks, 20, 18);
  
  // Thumb tip to wrist vs thumb joint to wrist for thumb extension
  const thumbJoint = landmarks[2];
  const thumbDist = getDistance(landmarks[4], landmarks[0]);
  const thumbJointDist = getDistance(thumbJoint, landmarks[0]);
  const thumbExtended = thumbDist > thumbJointDist;

  // 2. Check for CLOSED FIST gesture first
  // All four fingers are folded
  if (!indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return 'FIST';
  }

  // 3. Check for POINT gesture
  // Index extended, others folded
  if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return 'POINT';
  }

  // 4. Check for PINCH (Thumb tip 4 to Index tip 8)
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const pinchDist = getDistance(thumbTip, indexTip);

  // Apply hysteresis to prevent pinch flicker
  const isCurrentlyPinching = previousGesture === 'PINCH';
  const effectiveThreshold = isCurrentlyPinching 
    ? pinchThreshold * 1.25 
    : pinchThreshold;

  if (pinchDist < effectiveThreshold) {
    return 'PINCH';
  }

  // 5. Check for OPEN PALM gesture
  // At least 4 of the 5 fingers are extended
  const extendedCount = 
    (indexExtended ? 1 : 0) +
    (middleExtended ? 1 : 0) +
    (ringExtended ? 1 : 0) +
    (pinkyExtended ? 1 : 0) +
    (thumbExtended ? 1 : 0);

  if (extendedCount >= 4) {
    return 'OPEN PALM';
  }

  return 'NONE';
}
