# Phase 1: Project Scaffolding & MediaMTX Integration Spike

This plan details the steps to set up the Tauri workspace, configure the MediaMTX subprocess as a sidecar, manage its lifecycle from Rust, and verify local WebRTC streaming.

## Tasks to Complete

### 1. Tauri sidecar Configuration
- Download target-platform `mediamtx` binary (or mock placeholder for local testing if compiler is restricted).
- Set up Tauri configuration in `src-tauri/tauri.conf.json` to bundle MediaMTX as a sidecar:
  ```json
  "bundle": {
    "externalBin": [
      "bin/mediamtx"
    ]
  }
  ```

### 2. MediaMTX Config Template
- Write a secure configuration template `mediamtx.yml` to a temporary application folder on startup.
- Enforce the **Zero-Disk-Storage** constraint:
  - Disable local recordings: `record: no`.
  - Enable WebRTC: `webrtc: yes`.
  - Bind interface to `127.0.0.1` strictly.

### 3. Rust Lifecycle Management & Watchdog
- Write a Rust manager module to spawn the MediaMTX process using `tokio::process::Command`.
- Set up a lifecycle Watchdog (Windows Job Objects or Unix signals) to terminate the sidecar when the main Tauri window exits or crashes.

## Verification & Testing Plan

### Automated Verification
- Run compilation and tests for the Rust backend:
  ```powershell
  cargo test --package app
  ```

### Manual Verification
1. **Process Management test:** Launch the Tauri app, and verify that the `mediamtx` process starts. Terminate the Tauri window and verify that the `mediamtx` process is killed immediately (no orphaned processes).
2. **WebRTC Latency Spike:** Connect a mock RTSP stream and verify in the frontend `<video>` element that playback initializes and runs under 1 second of latency.
