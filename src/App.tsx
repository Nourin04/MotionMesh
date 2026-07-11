import { useCamera } from './hooks/useCamera';
import { CameraPermission } from './components/CameraPermission';
import { CameraView } from './components/CameraView';

function App() {
  const {
    stream,
    devices,
    activeDeviceId,
    isLoading,
    error,
    hasPermission,
    requestPermission,
    switchCamera,
    stopCamera,
  } = useCamera();

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#03000a] text-slate-100 select-none">
      {!hasPermission || error ? (
        <CameraPermission
          onRequestPermission={requestPermission}
          isLoading={isLoading}
          error={error}
        />
      ) : (
        <CameraView
          stream={stream}
          devices={devices}
          activeDeviceId={activeDeviceId}
          isLoading={isLoading}
          onSwitchCamera={switchCamera}
          onStopCamera={stopCamera}
        />
      )}
    </div>
  );
}

export default App;
