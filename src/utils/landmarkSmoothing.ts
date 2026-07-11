import type { Landmark } from '../types/handTracking';

export class LandmarkSmoother {
  private history: Record<string, Landmark[]> = {};
  private lastSeenFrame: Record<string, number> = {};
  private maxFrameGap = 10; // Number of frames after which history is reset

  /**
   * Smooths the hand landmarks using Exponential Moving Average (EMA)
   * alpha = 1 - strength. If strength is 0.8, alpha is 0.2 (more smoothing).
   */
  public smooth(
    handedness: 'Left' | 'Right',
    landmarks: Landmark[],
    strength: number,
    currentFrameId: number
  ): Landmark[] {
    const alpha = 1 - Math.min(Math.max(strength, 0), 0.95); // Cap smoothing at 0.95 to avoid freeze

    const prevLandmarks = this.history[handedness];
    const lastFrame = this.lastSeenFrame[handedness] || 0;
    const framesElapsed = currentFrameId - lastFrame;

    // Reset history if it is the first time or if the hand was missing for too long
    if (!prevLandmarks || prevLandmarks.length !== landmarks.length || framesElapsed > this.maxFrameGap) {
      this.history[handedness] = landmarks.map((l) => ({ ...l }));
    } else {
      // Apply EMA formula: y[t] = alpha * x[t] + (1 - alpha) * y[t-1]
      this.history[handedness] = landmarks.map((curr, idx) => {
        const prev = prevLandmarks[idx] || curr;
        return {
          x: alpha * curr.x + (1 - alpha) * prev.x,
          y: alpha * curr.y + (1 - alpha) * prev.y,
          z: alpha * curr.z + (1 - alpha) * prev.z,
        };
      });
    }

    this.lastSeenFrame[handedness] = currentFrameId;
    return this.history[handedness];
  }

  /**
   * Reset history for a specific hand
   */
  public reset(handedness: 'Left' | 'Right') {
    delete this.history[handedness];
    delete this.lastSeenFrame[handedness];
  }
}
export default LandmarkSmoother;
