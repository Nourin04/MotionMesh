import { useState, useEffect, useCallback, useRef } from 'react';

export interface UseCameraResult {
  stream: MediaStream | null;
  devices: MediaDeviceInfo[];
  activeDeviceId: string | null;
  isLoading: boolean;
  error: string | null;
  hasPermission: boolean;
  requestPermission: () => Promise<void>;
  switchCamera: (deviceId: string) => Promise<void>;
  stopCamera: () => void;
}

export function useCamera(): UseCameraResult {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean>(false);
  
  const streamRef = useRef<MediaStream | null>(null);

  // Stop all active camera tracks
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      streamRef.current = null;
    }
    setStream(null);
    setIsLoading(false);
  }, []);

  // Fetch available video input devices
  const getCameraDevices = useCallback(async () => {
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = allDevices.filter((device) => device.kind === 'videoinput');
      setDevices(videoDevices);
      return videoDevices;
    } catch (err) {
      console.error('Error enumerating video devices:', err);
      return [];
    }
  }, []);

  // Start camera stream with optional deviceId
  const startCamera = useCallback(async (deviceId?: string) => {
    stopCamera();
    setIsLoading(true);
    setError(null);

    const constraints: MediaStreamConstraints = {
      video: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 60, max: 60 },
        facingMode: deviceId ? undefined : 'user', // Default to front camera on mobile
      },
      audio: false, // Do not request audio
    };

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('UNSUPPORTED_BROWSER');
      }

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = newStream;
      setStream(newStream);
      setHasPermission(true);

      // Identify active device ID from stream tracks
      const videoTrack = newStream.getVideoTracks()[0];
      if (videoTrack) {
        const settings = videoTrack.getSettings();
        if (settings.deviceId) {
          setActiveDeviceId(settings.deviceId);
        }
      }

      // Enumerate devices once we have permission
      await getCameraDevices();
    } catch (err: any) {
      console.error('Error starting camera stream:', err);
      stopCamera();

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('PERMISSION_DENIED');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError('NO_CAMERA_DETECTED');
      } else if (err.message === 'UNSUPPORTED_BROWSER') {
        setError('UNSUPPORTED_BROWSER');
      } else {
        setError('CAMERA_LOADING_FAILED');
      }
    } finally {
      setIsLoading(false);
    }
  }, [stopCamera, getCameraDevices]);

  // Request permission explicitly by starting the camera
  const requestPermission = useCallback(async () => {
    await startCamera();
  }, [startCamera]);

  // Switch to a specific camera device
  const switchCamera = useCallback(async (deviceId: string) => {
    if (deviceId === activeDeviceId) return;
    await startCamera(deviceId);
  }, [activeDeviceId, startCamera]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    stream,
    devices,
    activeDeviceId,
    isLoading,
    error,
    hasPermission,
    requestPermission,
    switchCamera,
    stopCamera,
  };
}
