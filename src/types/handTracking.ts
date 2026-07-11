export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export type Handedness = 'Left' | 'Right';

export type GestureType = 'NONE' | 'PINCH' | 'OPEN PALM' | 'FIST' | 'POINT';

export type GlobalGestureType = GestureType | 'TWO-HAND PINCH';

export interface HandData {
  landmarks: Landmark[];
  worldLandmarks: Landmark[]; // Raw 3D coordinates in meters relative to wrist
  handedness: Handedness;
  score: number;
  gesture: GestureType;
}

export interface HandMeta {
  handedness: Handedness;
  score: number;
  gesture: GestureType;
}

export interface HandTrackingSettings {
  showSkeleton: boolean;
  smoothingStrength: number;
  pinchSensitivity: number;
}
