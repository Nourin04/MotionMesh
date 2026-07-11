import React from 'react';
import { Camera, ShieldAlert, Monitor } from 'lucide-react';

interface CameraPermissionProps {
  onRequestPermission: () => void;
  isLoading: boolean;
  error: string | null;
}

export const CameraPermission: React.FC<CameraPermissionProps> = ({
  onRequestPermission,
  isLoading,
  error,
}) => {
  const getErrorMessage = () => {
    switch (error) {
      case 'PERMISSION_DENIED':
        return 'Camera permission was denied. Please allow camera access in your browser settings to continue.';
      case 'NO_CAMERA_DETECTED':
        return 'No camera was detected. Please connect a webcam and try again.';
      case 'UNSUPPORTED_BROWSER':
        return 'Your browser does not support webcam access. Please use a modern browser like Chrome, Edge, or Safari.';
      default:
        return 'An error occurred while loading the camera. Please refresh and try again.';
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center relative overflow-hidden bg-[#03000a] px-4">
      {/* Fullscreen camera connection loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 z-50 animate-in fade-in duration-200">
          <div className="relative w-16 h-16 mb-4 flex items-center justify-center rounded-full border border-cyan-500/20">
            <div className="absolute inset-0 rounded-full border border-t-cyan-400 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
            <Camera className="w-6 h-6 text-cyan-400 animate-pulse" />
          </div>
          <span className="font-mono text-sm tracking-widest text-cyan-400 uppercase animate-pulse">
            Configuring Optic Stream...
          </span>
        </div>
      )}

      {/* Background visual accents */}
      <div className="absolute inset-0 sci-fi-grid pointer-events-none opacity-20" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-600/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Container */}
      <div className="w-full max-w-lg glass-panel p-8 rounded-2xl border border-purple-500/20 text-center relative z-10">
        {/* Glow corner elements */}
        <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-cyan-400 rounded-tl-lg" />
        <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-cyan-400 rounded-tr-lg" />
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-cyan-400 rounded-bl-lg" />
        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-cyan-400 rounded-br-lg" />

        {/* Title */}
        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-wider bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-500 bg-clip-text text-transparent mb-2 select-none uppercase font-mono">
            MotionMesh
          </h1>
          <p className="text-gray-400 text-sm tracking-wide uppercase font-mono">
            Sci-Fi Gesture Control System
          </p>
        </div>

        {/* Device Alert for Mobile */}
        <div className="mb-6 flex items-start gap-3 bg-purple-950/20 border border-purple-800/30 p-3 rounded-lg text-left text-xs text-purple-200">
          <Monitor className="w-5 h-5 flex-shrink-0 text-purple-400" />
          <div>
            <span className="font-semibold block mb-0.5">Device Optimization</span>
            While mobile is supported, a desktop or laptop browser provides the most stable performance and optimal aspect ratio.
          </div>
        </div>

        {/* Error Screen or Request View */}
        {error ? (
          <div className="mb-8 p-4 bg-red-950/20 border border-red-500/30 rounded-xl flex flex-col items-center gap-3">
            <ShieldAlert className="w-10 h-10 text-red-500 animate-pulse" />
            <p className="text-red-200 text-sm font-medium leading-relaxed">
              {getErrorMessage()}
            </p>
            <button
              onClick={onRequestPermission}
              className="mt-2 px-5 py-2 text-xs font-mono font-semibold tracking-wider text-red-200 uppercase bg-red-950/40 border border-red-500/50 rounded-lg hover:bg-red-500/20 hover:text-white transition duration-200 cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        ) : (
          <div className="mb-8">
            <div className="relative w-20 h-20 mx-auto mb-6 flex items-center justify-center rounded-full bg-cyan-950/40 border border-cyan-500/30 glow-border-cyan">
              <Camera className="w-8 h-8 text-cyan-400" />
              <div className="absolute inset-0 rounded-full border border-cyan-500/40 animate-ping opacity-25" />
            </div>

            <button
              onClick={onRequestPermission}
              disabled={isLoading}
              className="w-full py-4 px-6 text-sm font-mono font-bold tracking-widest text-black uppercase bg-gradient-to-r from-cyan-400 to-purple-500 rounded-xl hover:from-cyan-300 hover:to-purple-400 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Establishing Link...' : 'Enable System Camera'}
            </button>
          </div>
        )}

        {/* Privacy Notice */}
        <div className="pt-6 border-t border-purple-500/10 text-xs text-gray-500 leading-relaxed font-mono">
          <p className="flex justify-center items-center gap-1.5 text-gray-400 font-semibold mb-1">
            🔒 Local Edge Processing
          </p>
          <p>
            Your camera feed is processed locally in your browser. No video, images, or telemetry are uploaded or stored.
          </p>
        </div>
      </div>
    </div>
  );
};
