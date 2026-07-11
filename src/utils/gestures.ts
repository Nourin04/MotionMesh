import type { Landmark, GestureType } from '../types/handTracking';

/**
 * Calculates the 3D Euclidean distance between two landmarks
 */
export function getDistance(a: Landmark, b: Landmark): number {
  return Math.sqrt(
    Math.pow(a.x - b.x, 2) +
    Math.pow(a.y - b.y, 2) +
    Math.pow(a.z - b.z, 2)
  );
}

/**
 * Heuristically determines if a finger is extended.
 * A finger is considered extended if the distance from its tip to the wrist (0)
 * is greater than the distance from its PIP (second) joint to the wrist.
 */
function isFingerExtended(
  landmarks: Landmark[],
  tipIdx: number,
  pipIdx: number
): boolean {
  const wrist = landmarks[0];
  const tipDist = getDistance(landmarks[tipIdx], wrist);
  const pipDist = getDistance(landmarks[pipIdx], wrist);
  return tipDist > pipDist;
}

/**
 * Classifies the active gesture for a single hand.
 * Supports hysteresis for entering and exiting PINCH mode to avoid jitter.
 */
export function detectHandGesture(
  landmarks: Landmark[],
  previousGesture: GestureType,
  pinchThreshold: number = 0.05
): GestureType {
  if (!landmarks || landmarks.length < 21) {
    return 'NONE';
  }

  // 1. Check for PINCH (Thumb tip 4 to Index tip 8)
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const pinchDist = getDistance(thumbTip, indexTip);

  // Apply hysteresis
  const isCurrentlyPinching = previousGesture === 'PINCH';
  const effectiveThreshold = isCurrentlyPinching 
    ? pinchThreshold * 1.25 // Easier to stay in pinch
    : pinchThreshold;       // Harder to enter pinch

  if (pinchDist < effectiveThreshold) {
    return 'PINCH';
  }

  // 2. Check extensions of index, middle, ring, pinky
  const indexExtended = isFingerExtended(landmarks, 8, 6);
  const middleExtended = isFingerExtended(landmarks, 12, 10);
  const ringExtended = isFingerExtended(landmarks, 16, 14);
  const pinkyExtended = isFingerExtended(landmarks, 20, 18);
  
  // Thumb tip to index knuckle (5) for thumb extension
  const thumbJoint = landmarks[2];
  const thumbDist = getDistance(landmarks[4], landmarks[0]);
  const thumbJointDist = getDistance(thumbJoint, landmarks[0]);
  const thumbExtended = thumbDist > thumbJointDist;

  // 3. Evaluate POINT gesture
  // Index extended, others folded
  if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return 'POINT';
  }

  // 4. Evaluate CLOSED FIST gesture
  // All four fingers are folded
  if (!indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return 'FIST';
  }

  // 5. Evaluate OPEN PALM gesture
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
