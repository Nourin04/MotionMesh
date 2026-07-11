import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { 
  CameraOff, 
  RefreshCw, 
  Radio, 
  Sliders, 
  Maximize2, 
  Minimize2, 
  Activity 
} from 'lucide-react';
import { useHandTracking } from '../hooks/useHandTracking';
import { HandOverlay } from './HandOverlay';
import { HologramScene } from './HologramScene';

interface CameraViewProps {
  stream: MediaStream | null;
  devices: MediaDeviceInfo[];
  activeDeviceId: string | null;
  isLoading: boolean;
  onSwitchCamera: (deviceId: string) => void;
  onStopCamera: () => void;
}

export const CameraView: React.FC<CameraViewProps> = ({
  stream,
  devices,
  activeDeviceId,
  isLoading: cameraLoading,
  onSwitchCamera,
  onStopCamera,
}) => {
  // Callback ref for reactive video DOM node capture
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  const videoRef = useCallback((node: HTMLVideoElement | null) => {
    setVideoEl(node);
  }, []);

  // UI States (collapsible settings, full-screen tracker)
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Hologram scale & reset tracking states
  const [hudScale, setHudScale] = useState<number>(1.0);
  const [resetTrigger, setResetTrigger] = useState<number>(0);

  // Detect mobile environment
  const isMobile = useMemo(() => {
    return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  }, []);

  // Settings states stored in localStorage
  const [showSkeleton, setShowSkeleton] = useState<boolean>(() => {
    const saved = localStorage.getItem('hc_show_skeleton');
    return saved !== null ? saved === 'true' : true;
  });
  
  const [showConnections, setShowConnections] = useState<boolean>(() => {
    const saved = localStorage.getItem('hc_show_connections');
    return saved !== null ? saved === 'true' : true;
  });

  const [showParticles, setShowParticles] = useState<boolean>(() => {
    const saved = localStorage.getItem('hc_show_particles');
    return saved !== null ? saved === 'true' : true;
  });

  const [showFps, setShowFps] = useState<boolean>(() => {
    const saved = localStorage.getItem('hc_show_fps');
    return saved !== null ? saved === 'true' : true;
  });

  const [smoothingStrength, setSmoothingStrength] = useState<number>(() => {
    const saved = localStorage.getItem('hc_smoothing');
    return saved !== null ? parseFloat(saved) : 0.2;
  });

  const [pinchSensitivity, setPinchSensitivity] = useState<number>(() => {
    const saved = localStorage.getItem('hc_pinch_sens');
    return saved !== null ? parseFloat(saved) : 0.05;
  });

  // Persist settings in localStorage
  useEffect(() => {
    localStorage.setItem('hc_show_skeleton', String(showSkeleton));
  }, [showSkeleton]);

  useEffect(() => {
    localStorage.setItem('hc_show_connections', String(showConnections));
  }, [showConnections]);

  useEffect(() => {
    localStorage.setItem('hc_show_particles', String(showParticles));
  }, [showParticles]);

  useEffect(() => {
    localStorage.setItem('hc_show_fps', String(showFps));
  }, [showFps]);

  useEffect(() => {
    localStorage.setItem('hc_smoothing', String(smoothingStrength));
  }, [smoothingStrength]);

  useEffect(() => {
    localStorage.setItem('hc_pinch_sens', String(pinchSensitivity));
  }, [pinchSensitivity]);

  // Hand tracking hook
  const { 
    handsRef, 
    handsMeta,
    globalGesture, 
    handDistance, 
    modelLoading, 
    fps, 
    error: trackingError 
  } = useHandTracking(
    videoEl,
    !!stream,
    smoothingStrength,
    pinchSensitivity
  );

  // Play video stream when node/stream is ready
  useEffect(() => {
    if (videoEl && stream) {
      videoEl.srcObject = stream;
      videoEl.play().catch((err) => {
        console.error('Failed to play video stream:', err);
      });
    }
  }, [videoEl, stream]);

  // Fullscreen toggle handler
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch((err) => console.error('Error entering fullscreen:', err));
    } else {
      document.exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch((err) => console.error('Error exiting fullscreen:', err));
    }
  };

  // Keep full-screen state in sync with external browser exits (e.g. Esc key)
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const otherCameras = devices.filter((d) => d.deviceId !== activeDeviceId);
  const isTrackingActive = handsMeta.length > 0;

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#03000a] flex items-center justify-center">
      {/* 1. Live Webcam Feed */}
      {stream && (
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
          playsInline
          muted
        />
      )}

      {/* 2. Soft Dark Sci-Fi Overlay & Grid */}
      <div className="absolute inset-0 bg-black/55 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/65 pointer-events-none" />
      <div className="absolute inset-0 sci-fi-grid pointer-events-none opacity-10" />
      <div className="absolute inset-x-0 top-0 scanner-line pointer-events-none" />

      {/* 3. Outer Sci-Fi HUD Border */}
      <div className="absolute inset-4 border border-cyan-500/10 pointer-events-none z-10">
        <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-cyan-500/40" />
        <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-cyan-500/40" />
        <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-cyan-500/40" />
        <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-cyan-500/40" />
      </div>

      {/* 4. Hand Tracking Skeleton Canvas Overlay */}
      {stream && (
        <HandOverlay handsRef={handsRef} showSkeleton={showSkeleton} />
      )}

      {/* 5. 3D Holographic Scene Overlay (Three.js / React Three Fiber) */}
      {stream && !modelLoading && (
        <HologramScene
          handsRef={handsRef}
          globalGesture={globalGesture}
          showConnections={showConnections}
          showParticles={showParticles}
          resetTrigger={resetTrigger}
          onScaleUpdate={setHudScale}
        />
      )}

      {/* 6. Information Panel (Top Left HUD) */}
      <div className="absolute top-8 left-8 flex flex-col gap-4 z-40 select-none">
        {/* Core System Status Badge */}
        <div className="flex items-center gap-3 glass-panel px-4 py-2 rounded-lg border-cyan-500/20 w-fit">
          <div className="relative flex h-2 w-2">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              isTrackingActive ? 'bg-green-400' : 'bg-cyan-400'
            }`}></span>
            <span className={`relative inline-flex rounded-full h-2 w-2 ${
              isTrackingActive ? 'bg-green-500' : 'bg-cyan-500'
            }`}></span>
          </div>
          <span className="font-mono text-[10px] tracking-widest text-cyan-400 font-semibold uppercase">
            {cameraLoading ? 'SYS.CONNECTING' : modelLoading ? 'MODEL.LOADING' : isTrackingActive ? 'TRACKING.ACTIVE' : 'TRACKING.SEARCHING'}
          </span>
          {isMobile && (
            <span className="font-mono text-[9px] text-purple-400 border border-purple-500/30 px-1.5 py-0.5 rounded bg-purple-950/20">
              MOBILE_OPT
            </span>
          )}
        </div>

        {/* HUD Information Telemetry */}
        {!modelLoading && (
          <div className="glass-panel p-4 rounded-xl border-purple-500/20 w-64 text-left font-mono">
            <h3 className="text-xs font-semibold text-purple-400 mb-3 tracking-widest uppercase border-b border-purple-500/10 pb-2 flex items-center justify-between">
              <span>Telemetry HUD</span>
              <Activity className="w-3.5 h-3.5 text-purple-400/70" />
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Detected:</span>
                <span className="text-cyan-400 font-semibold">{handsMeta.length} Hand{handsMeta.length !== 1 ? 's' : ''}</span>
              </div>
              
              {showFps && (
                <div className="flex justify-between">
                  <span className="text-gray-400 uppercase">FPS:</span>
                  <span className="text-pink-400 font-semibold">{fps}</span>
                </div>
              )}
              
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Gesture:</span>
                <span className="text-purple-300 font-semibold uppercase tracking-wide">
                  {globalGesture}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Distance:</span>
                <span className="text-cyan-300 font-semibold">
                  {handDistance !== null ? `${handDistance}%` : 'N/A'}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-400 uppercase">Obj Scale:</span>
                <span className="text-pink-300 font-semibold">
                  {(hudScale * 100).toFixed(0)}%
                </span>
              </div>
              
              {handsMeta.map((hand, idx) => (
                <div key={idx} className="border-t border-purple-500/10 pt-2 mt-2 space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-purple-300 font-bold uppercase">{hand.handedness} Hand</span>
                    <span className="text-cyan-400 uppercase">{hand.gesture}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 7. Top Right Controls Bar */}
      <div className="absolute top-8 right-8 flex items-center gap-2 z-40">
        {/* Toggle Settings Panel */}
        <button
          onClick={() => setSettingsOpen(!settingsOpen)}
          className={`glass-panel p-2.5 rounded-lg border-purple-500/20 text-gray-300 transition-all duration-200 cursor-pointer ${
            settingsOpen ? 'text-cyan-400 border-cyan-500/30' : 'hover:text-cyan-400 hover:border-cyan-500/30'
          }`}
          title="Toggle Settings"
        >
          <Sliders className="w-4 h-4" />
        </button>

        {/* Toggle Fullscreen */}
        <button
          onClick={toggleFullscreen}
          className="glass-panel p-2.5 rounded-lg border-purple-500/20 text-gray-300 hover:text-cyan-400 hover:border-cyan-500/30 transition-all duration-200 cursor-pointer"
          title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* Switch Camera */}
        {otherCameras.length > 0 && (
          <button
            onClick={() => onSwitchCamera(otherCameras[0].deviceId)}
            className="glass-panel p-2.5 rounded-lg border-purple-500/20 text-gray-300 hover:text-cyan-400 hover:border-cyan-500/30 transition-all duration-200 cursor-pointer"
            title="Switch Camera"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}

        {/* Disconnect Camera */}
        <button
          onClick={onStopCamera}
          className="glass-panel p-2.5 rounded-lg border-red-500/20 text-red-400 hover:text-red-300 hover:bg-red-950/20 hover:border-red-500/40 transition-all duration-200 cursor-pointer"
          title="Terminate Link"
        >
          <CameraOff className="w-4 h-4" />
        </button>
      </div>

      {/* 8. Collapsible Settings Panel */}
      {settingsOpen && (
        <div className="absolute right-8 top-22 w-72 glass-panel p-5 rounded-xl border-purple-500/20 z-40 font-mono text-xs text-left animate-in fade-in slide-in-from-right-4 duration-200">
          <h3 className="text-xs font-semibold text-purple-400 mb-4 tracking-widest uppercase border-b border-purple-500/10 pb-2 flex items-center justify-between">
            <span>System Parameters</span>
            <Sliders className="w-3.5 h-3.5 text-purple-400" />
          </h3>
          
          <div className="space-y-4">
            {/* Show Skeleton Toggle */}
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Hand Skeleton</span>
              <button
                onClick={() => setShowSkeleton(!showSkeleton)}
                className={`px-3 py-1 rounded border font-semibold text-[10px] tracking-wider uppercase cursor-pointer transition-all ${
                  showSkeleton 
                    ? 'border-cyan-500 bg-cyan-950/20 text-cyan-400' 
                    : 'border-gray-600 text-gray-400 hover:border-gray-500'
                }`}
              >
                {showSkeleton ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {/* Show Connections Toggle */}
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Hologram Links</span>
              <button
                onClick={() => setShowConnections(!showConnections)}
                className={`px-3 py-1 rounded border font-semibold text-[10px] tracking-wider uppercase cursor-pointer transition-all ${
                  showConnections 
                    ? 'border-cyan-500 bg-cyan-950/20 text-cyan-400' 
                    : 'border-gray-600 text-gray-400 hover:border-gray-500'
                }`}
              >
                {showConnections ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {/* Show Particles Toggle */}
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Star Particles</span>
              <button
                onClick={() => setShowParticles(!showParticles)}
                className={`px-3 py-1 rounded border font-semibold text-[10px] tracking-wider uppercase cursor-pointer transition-all ${
                  showParticles 
                    ? 'border-cyan-500 bg-cyan-950/20 text-cyan-400' 
                    : 'border-gray-600 text-gray-400 hover:border-gray-500'
                }`}
              >
                {showParticles ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {/* Show FPS Toggle */}
            <div className="flex justify-between items-center">
              <span className="text-gray-400">FPS Counter</span>
              <button
                onClick={() => setShowFps(!showFps)}
                className={`px-3 py-1 rounded border font-semibold text-[10px] tracking-wider uppercase cursor-pointer transition-all ${
                  showFps 
                    ? 'border-cyan-500 bg-cyan-950/20 text-cyan-400' 
                    : 'border-gray-600 text-gray-400 hover:border-gray-500'
                }`}
              >
                {showFps ? 'Visible' : 'Hidden'}
              </button>
            </div>

            {/* Smoothing Strength Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-400">Smoothing Strength</span>
                <span className="text-cyan-400 font-bold">{(smoothingStrength * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="0.95"
                step="0.05"
                value={smoothingStrength}
                onChange={(e) => setSmoothingStrength(parseFloat(e.target.value))}
                className="w-full h-1 bg-purple-950 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            {/* Pinch Sensitivity Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-400">Pinch Sensitivity</span>
                <span className="text-cyan-400 font-bold">{(pinchSensitivity * 1000).toFixed(0)}</span>
              </div>
              <input
                type="range"
                min="0.02"
                max="0.10"
                step="0.01"
                value={pinchSensitivity}
                onChange={(e) => setPinchSensitivity(parseFloat(e.target.value))}
                className="w-full h-1 bg-purple-950 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>
            
            {/* Reset Object Button */}
            <div className="pt-2 border-t border-purple-500/10 flex flex-col gap-2">
              <button
                onClick={() => setResetTrigger((prev) => prev + 1)}
                className="w-full py-2 bg-purple-950/40 hover:bg-purple-900/35 border border-purple-500/30 hover:border-purple-400 text-purple-200 rounded font-semibold text-[10px] tracking-wider uppercase cursor-pointer transition-all"
              >
                Reset Object
              </button>
            </div>

            <div className="pt-2 text-[10px] text-gray-500 text-center">
              Settings save automatically.
            </div>
          </div>
        </div>
      )}

      {/* 9. Center Loading Indicators */}
      {(cameraLoading || modelLoading) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 z-35">
          <div className="relative w-16 h-16 mb-4 flex items-center justify-center rounded-full border border-cyan-500/20">
            <Radio className="w-6 h-6 text-cyan-400 animate-pulse" />
            <div className="absolute inset-0 rounded-full border border-t-cyan-400 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
          </div>
          <span className="font-mono text-sm tracking-widest text-cyan-400 uppercase animate-pulse">
            {cameraLoading ? 'Configuring Optic Stream...' : 'Calibrating Neural Vision Mesh...'}
          </span>
        </div>
      )}

      {/* Tracking Errors display */}
      {trackingError && (
        <div className="absolute bottom-8 inset-x-8 flex justify-center z-40 pointer-events-none">
          <div className="glass-panel border-red-500/30 bg-red-950/20 px-4 py-2.5 rounded-lg pointer-events-auto text-red-200 text-xs font-mono">
            ⚠️ {trackingError}
          </div>
        </div>
      )}
    </div>
  );
};
export default CameraView;
