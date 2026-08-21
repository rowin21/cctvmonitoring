# Phase 3: Single Camera Live Playback & Branch Management

This plan coordinates dynamic RTSP-to-WebRTC mapping pipelines and hierarchical Branch/Camera management views.

## Tasks to Complete

### 1. Dynamic Stream Mapping API
- Create a Tauri command that queries the ONVIF stream URI via `GetStreamUri`.
- Issue a payload to the MediaMTX HTTP API dynamically adding a stream path (e.g. `/stream/camera-id`).
- Return the WebRTC WHEP/WHIP endpoint URL to the React frontend.

### 2. Frontend Player Integration
- Create a `<CameraPlayer>` React component wrapping the HTML5 `<video>` element.
- Set up WebRTC client connection scripts to initiate handshakes with the local MediaMTX endpoint.
- Implement UI connection indicators: Offline, Connecting, Live, Disconnected.

### 3. Sidebar Organization Tree
- Design a custom sidebar component rendering the branch tree hierarchically:
  - Branch -> NVR (if any) -> Camera channels.
- Add drag-and-drop mechanics or simple modal selectors to move cameras between branches.

## Verification & Testing Plan

### Automated Verification
- Run Vitest for the player component mounting states:
  ```powershell
  npm run test -- src/components/CameraPlayer.test.tsx
  ```

### Manual Verification
1. **Live Playback Latency:** Stream a clock with millisecond precision, compare it against the player rendering, and ensure the difference is under 1 second.
2. **Auto-Reconnection:** Disconnect the camera network line or stream path. Ensure the UI shows a "Disconnected" state, and performs auto-reconnection once the connection is restored.
