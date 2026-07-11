import { useState, useEffect, useRef, useCallback } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { HandData, GlobalGestureType, GestureType, HandMeta } from '../types/handTracking';
import { LandmarkSmoother } from '../utils/landmarkSmoothing';
import { detectHandGesture, getDistance } from '../utils/gestures';

// Singleton instance to prevent loading the model multiple times
let landmarkerInstance: HandLandmarker | null = null;
let landmarkerPromise: Promise<HandLandmarker> | null = null;

async function getHandLandmarker(): Promise<HandLandmarker> {
  if (landmarkerInstance) return landmarkerInstance;
  
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );
      
      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      
      landmarkerInstance = landmarker;
      return landmarker;
    })();
  }
  
  return landmarkerPromise;
}

export interface UseHandTrackingResult {
  handsRef: React.RefObject<HandData[]>;
  handsMeta: HandMeta[];
  globalGesture: GlobalGestureType;
  handDistance: number | null;
  modelLoading: boolean;
  fps: number;
  error: string | null;
}

export function useHandTracking(
  videoElement: HTMLVideoElement | null,
  streamActive: boolean,
  smoothingStrength: number,
  pinchSensitivity: number
): UseHandTrackingResult {
  // Reference for high-frequency coordinate data (60 FPS rendering)
  const handsRef = useRef<HandData[]>([]);
  // Local ref to check metadata differences
  const handsMetaRef = useRef<HandMeta[]>([]);
  
  // Low-frequency metadata state (updates HUD on change)
  const [handsMeta, setHandsMeta] = useState<HandMeta[]>([]);
  const [globalGesture, setGlobalGesture] = useState<GlobalGestureType>('NONE');
  const [handDistance, setHandDistance] = useState<number | null>(null);
  
  const [modelLoading, setModelLoading] = useState<boolean>(true);
  const [fps, setFps] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const animationFrameIdRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastDetectionTimeRef = useRef<number>(0);
  
  const fpsFrameCountRef = useRef<number>(0);
  const fpsLastTimeRef = useRef<number>(performance.now());
  const frameIdRef = useRef<number>(0);

  const smootherRef = useRef<LandmarkSmoother>(new LandmarkSmoother());
  
  const previousGesturesRef = useRef<Record<string, GestureType>>({
    Left: 'NONE',
    Right: 'NONE',
  });

  // Load the landmarker model
  useEffect(() => {
    let active = true;
    
    getHandLandmarker()
      .then((landmarker) => {
        if (!active) return;
        landmarkerRef.current = landmarker;
        setModelLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load Hand Landmarker model:', err);
        if (!active) return;
        setError('Failed to load hand tracking model.');
        setModelLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Hand tracking detection loop
  const detectHands = useCallback(() => {
    const video = videoElement;
    const landmarker = landmarkerRef.current;

    // Calculate FPS of the visual rendering animation loop
    fpsFrameCountRef.current++;
    const nowTime = performance.now();
    const elapsed = nowTime - fpsLastTimeRef.current;
    
    if (elapsed >= 1000) {
      setFps(Math.round((fpsFrameCountRef.current * 1000) / elapsed));
      fpsFrameCountRef.current = 0;
      fpsLastTimeRef.current = nowTime;
    }

    if (!video || !landmarker || !streamActive) {
      animationFrameIdRef.current = requestAnimationFrame(detectHands);
      return;
    }

    // Ensure video is playing and has frames
    if (video.readyState >= 2) {
      const currentTime = video.currentTime;

      // Optimize: Cap MediaPipe landmarker execution to once every 30ms (~33 FPS)
      // This prevents the synchronous model call from blocking the main thread,
      // allowing the Three.js and Canvas animations to render at a buttery-smooth 60+ FPS.
      if (currentTime !== lastVideoTimeRef.current && (nowTime - lastDetectionTimeRef.current >= 30)) {
        lastVideoTimeRef.current = currentTime;
        lastDetectionTimeRef.current = nowTime;
        frameIdRef.current++;
        
        try {
          const startTime = performance.now();
          const results = landmarker.detectForVideo(video, startTime);
          
          // Parse results
          if (results && results.landmarks) {
            const detectedHandednesses = new Set<string>();

            const parsedHands: HandData[] = results.landmarks.map((landmarksList, idx) => {
              const handednessData = results.handednesses[idx];
              const handednessStr = handednessData && handednessData[0]
                ? (handednessData[0].categoryName as 'Left' | 'Right')
                : 'Right';
              
              detectedHandednesses.add(handednessStr);
              
              const score = handednessData && handednessData[0]
                ? handednessData[0].score
                : 1.0;

              // Apply EMA smoothing
              const smoothedLandmarks = smootherRef.current.smooth(
                handednessStr,
                landmarksList,
                smoothingStrength,
                frameIdRef.current
              );

              // Perform gesture recognition with hysteresis
              const prevGesture = previousGesturesRef.current[handednessStr] || 'NONE';
              const gesture = detectHandGesture(smoothedLandmarks, prevGesture, pinchSensitivity);
              previousGesturesRef.current[handednessStr] = gesture;

              return {
                landmarks: smoothedLandmarks,
                worldLandmarks: results.worldLandmarks[idx] || smoothedLandmarks,
                handedness: handednessStr,
                score,
                gesture,
              };
            });

            // Reset smoothing history for missing hands
            if (!detectedHandednesses.has('Left')) smootherRef.current.reset('Left');
            if (!detectedHandednesses.has('Right')) smootherRef.current.reset('Right');
            
            // Save coordinates directly to Ref
            handsRef.current = parsedHands;

            // Extract metadata for low-frequency HUD state updates
            const parsedMeta: HandMeta[] = parsedHands.map((h) => ({
              handedness: h.handedness,
              score: h.score,
              gesture: h.gesture,
            }));

            // Only trigger state re-render if metadata (gesture, counts) changed
            if (JSON.stringify(parsedMeta) !== JSON.stringify(handsMetaRef.current)) {
              handsMetaRef.current = parsedMeta;
              setHandsMeta(parsedMeta);
            }

            // Compute global gesture
            const leftHand = parsedHands.find(h => h.handedness === 'Left');
            const rightHand = parsedHands.find(h => h.handedness === 'Right');

            let curGlobalGesture: GlobalGestureType = 'NONE';
            let curHandDistance: number | null = null;

            if (leftHand && rightHand) {
              if (leftHand.gesture === 'PINCH' && rightHand.gesture === 'PINCH') {
                curGlobalGesture = 'TWO-HAND PINCH';
              } else if (leftHand.gesture !== 'NONE') {
                curGlobalGesture = leftHand.gesture;
              } else {
                curGlobalGesture = rightHand.gesture;
              }

              const wristDist = getDistance(leftHand.landmarks[0], rightHand.landmarks[0]);
              curHandDistance = Math.round(wristDist * 100);
            } else if (leftHand) {
              curGlobalGesture = leftHand.gesture;
            } else if (rightHand) {
              curGlobalGesture = rightHand.gesture;
            }

            setGlobalGesture(curGlobalGesture);
            setHandDistance(curHandDistance);
          } else {
            handsRef.current = [];
            if (handsMetaRef.current.length > 0) {
              handsMetaRef.current = [];
              setHandsMeta([]);
            }
            setGlobalGesture('NONE');
            setHandDistance(null);
            smootherRef.current.reset('Left');
            smootherRef.current.reset('Right');
          }
        } catch (err) {
          console.error('Error during hand detection:', err);
        }
      }
    }

    animationFrameIdRef.current = requestAnimationFrame(detectHands);
  }, [videoElement, streamActive, smoothingStrength, pinchSensitivity]);

  // Start/stop detection loop
  useEffect(() => {
    if (!modelLoading && !error && streamActive && videoElement) {
      animationFrameIdRef.current = requestAnimationFrame(detectHands);
    }

    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
        animationFrameIdRef.current = null;
      }
      handsRef.current = [];
      handsMetaRef.current = [];
      setHandsMeta([]);
      setGlobalGesture('NONE');
      setHandDistance(null);
    };
  }, [modelLoading, error, streamActive, videoElement, detectHands]);

  return {
    handsRef,
    handsMeta,
    globalGesture,
    handDistance,
    modelLoading,
    fps,
    error,
  };
}
export default useHandTracking;
