# Phase 2: Local Subnet Discovery & Database Scaffolding

This plan outlines setting up SQLite storage for branch and camera records, and establishing the UDP Multicast network scanner using ONVIF WS-Discovery.

## Tasks to Complete

### 1. Database Scaffolding (SQLite via Rusqlite)
- Create migration setup to initialize tables:
  - `branches`: ID, Name, Created At.
  - `cameras`: ID, Branch ID, Name, RTSP URL, ONVIF Endpoint, Credentials (encrypted).
  - `scan_ranges`: ID, Branch ID, CIDR Range, Ports, Concurrency, Timeout.

### 2. WS-Discovery Multicast Implementation
- Open a UDP socket in Rust binding to port `3702`.
- Send SOAP WS-Discovery probe messages to multicast group `239.255.255.250:3702`.
- Listen for responses, parse SOAP XML responses, and resolve active ONVIF IP addresses.

### 3. ONVIF Metadata Extraction
- Implement a XML parsing module to issue `GetDeviceInformation` requests.
- Retrieve manufacturer, model, and hardware details for each discovered device.

### 4. UI Discovery Manager
- Build a layout view to trigger local subnet scans.
- List discovered devices with metadata, status, and an action button to "Add to Branch".

## Verification & Testing Plan

### Automated Verification
- Verify database migration script runs correctly on a test database:
  ```powershell
  cargo test --test db_tests
  ```

### Manual Verification
1. **UDP Broadcast Test:** Connect the test PC to a local network containing at least one ONVIF IP camera. Trigger the scan in the app, and verify that the device is successfully discovered and listed.
2. **Metadata extraction audit:** Check the logs to ensure the XML payload correctly parsed details like `Manufacturer` and `Model`.
