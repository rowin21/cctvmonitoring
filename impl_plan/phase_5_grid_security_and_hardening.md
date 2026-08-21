# Phase 5: Multi-Camera Grid Layouts, Security & Hardening

This plan handles layout optimization (1x1 to 4x4 grids), resolution optimizations, audio controls, app lockout gates, and credential envelope encryption.

## Tasks to Complete

### 1. Flexible Grid Engine & Tours
- Implement a CSS Grid component with configurations (1x1, 2x2, 3x3, 4x4, asymmetrical focus views).
- Program resolution switching: Active grid cells fetch low-res streams; full-screen or focused cells switch to the high-res streams.
- Audio muting constraints: Mute all streams by default; only allow un-muting one stream at a time.
- Implement camera rotating Tours (cycles list of cameras on a configured timer).
- Integrate an Intersection Observer to disconnect out-of-view streams.

### 2. Envelope Encryption & Keyring Manager
- Write a Rust interface matching `keyring-rs`.
- Build a fallback system using AES-256-GCM envelope keys derived via Argon2id from a user security PIN.
- Store encrypted credentials inside the SQLite DB.

### 3. Screen Shield Lockout UI
- Create a launch lockout page requiring a 4-to-6 digit PIN entry.
- Implement lockout rules: Disable entry fields for 15 minutes after 5 unsuccessful attempts.

## Verification & Testing Plan

### Automated Verification
- Verify encryption and decryption logic matches using unit tests:
  ```powershell
  cargo test --package app encryption_tests
  ```

### Manual Verification
1. **Grid Load test:** Load 16 streams simultaneously on a low-spec system. Verify hardware resource utilization profiles and ensure warning dialogs prompt when overloading.
2. **Keyring Failover Check:** Lock or disable Windows Credential Manager. Verify that the app falls back gracefully to local PIN-derived envelope key decryption.
3. **Subprocess Leak Test:** Close the application abruptly (Alt+F4 or Task Manager termination). Verify that no `mediamtx` processes continue running in the background.
