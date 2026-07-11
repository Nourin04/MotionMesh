# MotionMesh

MotionMesh is a browser-based hand gesture interaction system that uses real-time computer vision to control a 3D holographic object through natural hand movements.

The application detects up to two hands from a live webcam feed, identifies gestures such as pinch, open palm, fist, and point, and maps them to interactive 3D transformations. All camera processing happens locally in the browser. Video frames and images are not recorded, uploaded, or stored.

**Live Demo:** https://gesture-recognition1.netlify.app/

> For the best tracking performance, use the application on a laptop or desktop in a well-lit environment.

## Features

### Real-Time Hand Tracking

- Detects up to two hands simultaneously
- Tracks 21 landmarks on each hand
- Displays a real-time hand skeleton overlay
- Uses separate visual accents for the left and right hands
- Shows live hand count, gesture state, tracking status, FPS, and inter-hand distance

### Gesture Recognition

MotionMesh currently recognizes the following gestures:

| Gesture | Detection | Interaction |
| --- | --- | --- |
| Pinch | Thumb and index fingertips move within the configured threshold | Activates gesture-based interaction |
| Two-Hand Pinch | Both hands perform a pinch | Enables scaling and rotation |
| Open Palm | At least four fingers are extended | Expands and brightens the hologram |
| Fist | Index, middle, ring, and little fingers are folded | Collapses the hologram |
| Point | Only the index finger is extended | Creates a fingertip indicator and motion trail |

Pinch detection uses hysteresis with separate activation and release thresholds to reduce rapid state changes caused by tracking noise.

### Interactive 3D Hologram

- Wireframe crystal rendered using WebGL
- Transparent geometric faces
- Glowing vertex points
- Smooth position interpolation
- Real-time fingertip connections between both hands
- Gesture-controlled scale and rotation
- Expansion and collapse animations
- Depth response based on MediaPipe landmark data

### Visual Effects

- Neon hand skeletons
- Colored fingertip connection lines
- Ambient particle field
- Gesture-responsive particle expansion and contraction
- Pointing trails with gradual decay
- Transparent WebGL layer rendered over the webcam feed

### Camera Controls

- Camera permission handling
- Front-facing camera support
- Multi-camera device detection and switching
- Mirrored camera preview for natural interaction
- Camera loading and error states
- Automatic media-track cleanup

### Privacy

Camera data is processed locally in the browser.

MotionMesh does not:

- Record webcam video
- Capture or store images
- Upload camera frames
- Send camera data to a server

The webcam stream is stopped when the camera is disabled or when the application is closed.

## Tech Stack

| Technology | Purpose |
| --- | --- |
| React 19 | User interface and component architecture |
| TypeScript | Static typing |
| Vite | Development and build tooling |
| Tailwind CSS v4 | Styling and responsive layouts |
| MediaPipe Tasks Vision | Real-time hand landmark detection |
| React Three Fiber | React renderer for Three.js |
| Three.js | WebGL-based 3D rendering |
| Drei | React Three Fiber utilities |
| Lucide React | Interface icons |
| Netlify | Deployment |

## How It Works

The application is divided into four main processing layers.

### 1. Camera Input

The `useCamera` hook requests access to the webcam using the browser's `navigator.mediaDevices.getUserMedia()` API.

The camera feed is mirrored horizontally to make movement feel natural. Camera state, device selection, permission errors, and media-track cleanup are managed independently from the interface.

### 2. Hand Landmark Detection

MediaPipe Hand Landmarker processes frames from the live video stream and detects up to two hands.

Each detected hand contains 21 normalized three-dimensional landmarks:

```text
Wrist
├── Thumb
├── Index finger
├── Middle finger
├── Ring finger
└── Little finger
```

The detected landmarks are stored in refs rather than React state. This allows the canvas and WebGL rendering loops to access current tracking data without triggering a React component re-render for every camera frame.

### 3. Gesture Classification

Raw landmark positions are passed through an Exponential Moving Average filter:

```text
filteredValue =
    alpha × currentValue
    + (1 - alpha) × previousValue
```

The filtered landmarks are then evaluated using geometric gesture heuristics.

Gesture classification considers:

- Thumb-to-index distance
- Fingertip distance from the wrist
- Finger extension states
- Finger folding states
- Simultaneous gestures across both hands

### 4. WebGL Interaction

MediaPipe coordinates are converted into the React Three Fiber coordinate system:

```text
X = (landmarkX - 0.5) × viewportWidth

Y = (0.5 - landmarkY) × viewportHeight

Z = -landmarkZ × depthScale
```

The hologram follows the midpoint between two detected hands. If only one hand is visible, it follows the available hand.

Object transformations are interpolated within the WebGL animation loop to reduce abrupt movement.

## Gesture Controls

### Scale

Perform a pinch with both hands, then move the hands farther apart or closer together.

```text
targetScale =
    initialScale
    × (currentHandDistance / initialHandDistance)
```

The resulting scale is constrained between `0.4×` and `3.0×`.

### Rotation

While maintaining a two-hand pinch, change the angle between both hands.

The application calculates the two-dimensional hand angle using:

```text
angle = atan2(
    rightHandY - leftHandY,
    rightHandX - leftHandX
)
```

The angle difference is applied to the hologram's Z-axis rotation.

### Expansion

Show an open palm to expand the hologram, increase its visual intensity, and move surrounding particles outward.

### Collapse

Make a fist to reduce the hologram to a smaller, dimmed state and contract the surrounding particles.

### Pointing

Extend the index finger while keeping the remaining fingers folded. A glowing indicator follows the fingertip and generates a temporary motion trail.

## Project Structure

```text
src/
├── components/
│   ├── CameraPermission.tsx
│   ├── CameraView.tsx
│   ├── GesturePanel.tsx
│   ├── HandOverlay.tsx
│   ├── HologramMesh.tsx
│   ├── HologramScene.tsx
│   ├── HandConnectorLines.tsx
│   └── SettingsPanel.tsx
│
├── hooks/
│   ├── useCamera.ts
│   ├── useGestureRecognition.ts
│   └── useHandTracking.ts
│
├── utils/
│   ├── coordinates.ts
│   ├── gestures.ts
│   ├── handConnections.ts
│   └── landmarkSmoothing.ts
│
├── types/
│   └── handTracking.ts
│
├── App.tsx
├── main.tsx
└── index.css
```

> The exact file structure may differ depending on the current implementation.

## Local Setup

### Prerequisites

Install the following before running the project:

- Node.js 18 or later
- npm

### Installation

Clone the repository:

```bash
git clone <repository-url>
```

Move into the project directory:

```bash
cd motion-mesh
```

Install the dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed by Vite in a supported browser.

Camera access requires a secure context. Use `localhost` during development or HTTPS in production.

## Production Build

Create an optimized production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Performance

The application is designed to keep high-frequency tracking data outside React's render cycle.

Performance optimizations include:

- Hand coordinates stored in mutable refs
- WebGL components reading landmark data directly during animation frames
- Reduced React state updates
- Direct updates to particle buffer attributes
- Landmark smoothing without additional component renders
- Reduced particle counts on smaller screens
- Automatic cleanup of animation frames and camera streams

Actual performance depends on the device, browser, camera frame rate, lighting conditions, and GPU capability.

## Browser Support

The application requires:

- Webcam access
- WebGL support
- WebAssembly support
- `navigator.mediaDevices`
- `getUserMedia()`

Recent versions of the following browsers are recommended:

- Google Chrome
- Microsoft Edge
- Safari
- Firefox

Desktop Chrome or Edge generally provides the most consistent experience.

Mobile browser behavior may vary depending on camera permissions, device performance, and WebGL support.

## Known Limitations

- Gesture accuracy depends on lighting and hand visibility.
- Fast hand movements may temporarily reduce tracking accuracy.
- Overlapping hands can cause incorrect landmark classification.
- Some gestures may require adjustment of the sensitivity settings.
- Performance may decrease on devices with limited GPU capability.
- Camera and WebGL behavior can differ across mobile browsers.

## Future Improvements

- Custom trained gesture classification
- Additional gestures
- Gesture calibration for individual users
- Hand-controlled object selection
- Multiple holographic objects
- Improved depth estimation
- Physics-based object manipulation
- Gesture recording and playback
- Accessibility controls
- Additional visualization modes

## License

This project is available under the MIT License.
