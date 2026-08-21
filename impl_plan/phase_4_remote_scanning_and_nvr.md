# Phase 4: Remote Subnet Scanning (TCP Sweeper) & NVR Adapters

This plan addresses remote subnet port scanning capabilities over VPN channels, and introduces pluggable adapters for bulk importing camera configurations from NVR endpoints.

## Tasks to Complete

### 1. TCP Port Sweeper (Rust Backend)
- Implement an async port scanning framework using `tokio::net::TcpStream`.
- Sweep input CIDR blocks (e.g. `192.168.10.0/24`) on standard RTSP and camera control ports (`554`, `80`, `88`, `8000`, `8080`).
- Expose safety configurations: concurrency limits (max workers) and connection timeouts (in ms).
- Enforce network safety: Reject scanning public WAN/IP formats.

### 2. Pluggable NVR Adapter Trait
- Design a Rust interface trait `NvrAdapter`:
  ```rust
  pub trait NvrAdapter {
      async fn enumerate_channels(&self, ip: &str, creds: Credentials) -> Result<Vec<CameraChannel>, Error>;
  }
  ```
- Implement brand implementations:
  - **Hikvision ISAPI Adapter** (HTTP endpoints).
  - **Dahua HTTP Adapter** (IPC parameters query).
  - **Uniview SDK/API Adapter**.
  - **ONVIF Profile S/G Adapter** (SOAP commands).

### 3. Subnet Scan & NVR Wizard UI
- Build a wizard wizard interface to:
  - Input scan scopes (CIDRs, ports, timeouts).
  - Show scan progress bars, active speeds, and real-time results.
  - Import bulk NVR channels to selected branches.

## Verification & Testing Plan

### Automated Verification
- Unit test the CIDR validation parsing rules and mock the TCP sweeping engine:
  ```powershell
  cargo test --package app scanner_tests
  ```

### Manual Verification
1. **VPN Bandwidth Simulation:** Execute a port sweep across a simulated VPN subnet with concurrency set to low and verify that scan speed adapts without freezing or saturating the link.
2. **NVR Import Accuracy:** Connect a Hikvision or Dahua simulator/device, request imports, and confirm that all channels are extracted with appropriate credentials.
