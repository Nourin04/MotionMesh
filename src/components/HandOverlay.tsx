import React, { useRef, useEffect } from 'react';
import type { HandData } from '../types/handTracking';

interface HandOverlayProps {
  handsRef: React.RefObject<HandData[]>;
  showSkeleton: boolean;
}

// MediaPipe Hand landmarker connection joints
const SKELETON_CONNECTIONS = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Index
  [0, 5], [5, 6], [6, 7], [7, 8],
  // Middle
  [9, 10], [10, 11], [11, 12],
  // Ring
  [13, 14], [14, 15], [15, 16],
  // Pinky
  [0, 17], [17, 18], [18, 19], [19, 20],
  // Knuckles (palm edge)
  [5, 9], [9, 13], [13, 17]
];

export const HandOverlay: React.FC<HandOverlayProps> = ({ handsRef, showSkeleton }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const draw = () => {
      // Clear the canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const hands = handsRef.current || [];

      if (!showSkeleton || hands.length === 0) {
        animationFrameId = requestAnimationFrame(draw);
        return;
      }

      hands.forEach((hand) => {
        const isLeft = hand.handedness === 'Left';
        // Cyan for Left, Pink for Right
        const themeColor = isLeft ? '#06b6d4' : '#ec4899';
        const jointGlowColor = isLeft ? '#22d3ee' : '#f472b6';

        // Draw connections (Bones)
        ctx.beginPath();
        SKELETON_CONNECTIONS.forEach(([startIdx, endIdx]) => {
          const start = hand.landmarks[startIdx];
          const end = hand.landmarks[endIdx];
          
          if (start && end) {
            ctx.moveTo(start.x * canvas.width, start.y * canvas.height);
            ctx.lineTo(end.x * canvas.width, end.y * canvas.height);
          }
        });
        
        ctx.strokeStyle = themeColor;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 8;
        ctx.shadowColor = themeColor;
        ctx.stroke();

        // Draw joints (Landmarks)
        hand.landmarks.forEach((landmark, idx) => {
          const x = landmark.x * canvas.width;
          const y = landmark.y * canvas.height;

          ctx.beginPath();
          // Make tip landmarks slightly larger
          const isTip = [4, 8, 12, 16, 20].includes(idx);
          const radius = isTip ? 6 : 4;
          
          ctx.arc(x, y, radius, 0, 2 * Math.PI);
          ctx.fillStyle = idx === 0 ? '#a855f7' : jointGlowColor; // Purple for wrist, theme color for joints
          ctx.shadowBlur = 12;
          ctx.shadowColor = jointGlowColor;
          ctx.fill();

          // Add a tiny white core to joints for a premium glow look
          ctx.beginPath();
          ctx.arc(x, y, isTip ? 2 : 1.5, 0, 2 * Math.PI);
          ctx.fillStyle = '#ffffff';
          ctx.shadowBlur = 0;
          ctx.fill();
        });
      });

      animationFrameId = requestAnimationFrame(draw);
    };

    // Resize canvas logic to match CSS container dimensions
    const handleResize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
    };

    // Setup resize observer
    const resizeObserver = new ResizeObserver(() => handleResize());
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }
    
    // Initial size setup
    handleResize();
    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, [handsRef, showSkeleton]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none z-30"
    />
  );
};
export default HandOverlay;
