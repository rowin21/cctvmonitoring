# Camera Live Playback App — Requirements Document

## 1. Overview

A cross-platform desktop application that discovers IP cameras (directly on a
network, or via an NVR) across multiple branch sites connected by site-to-site
VPN, and provides live streaming playback **without recording or storing any
footage**. The app itself does not persist video anywhere on disk — it only
relays live streams for viewing.

## 2. Goals

- Discover cameras automatically on the local subnet the app is running on.
- Discover cameras on remote branch subnets reachable over a site-to-site VPN,
  via user-configured subnet/IP-range scanning (not multicast, since multicast
  does not route over VPN tunnels).
- Ingest an NVR's channel list directly, given its IP and credentials.
- Provide low-latency live playback in-app, for one or many cameras at once.
- Store zero footage. No recording, no buffering to disk beyond in-memory
  relay.
- Ship as native builds for Windows (.exe), macOS, and Linux from one
  codebase.

## 3. Non-Goals (out of scope for v1)

- Video recording, motion detection, or any form of clip storage.
- Cloud/SaaS multi-tenant hosting — this is a locally-run desktop tool.
- Mobile apps (Tauri supports this later if ever needed, not v1).
- AI/analytics on camera feeds.

## 4. Functional Requirements

### 4.1 Discovery — Local Subnet
- Use ONVIF WS-Discovery (UDP multicast, 239.255.255.250:3702) to auto-detect
  ONVIF-compliant cameras on the same LAN the app is running on.
- Display discovered devices with IP, manufacturer/model (from ONVIF device
  info), and an "Add" action.

### 4.2 Discovery — Remote/VPN Branch Subnets
- User can define one or more **named scan targets**, each a subnet/CIDR
  range (e.g. "Branch A – 192.168.10.0/24").
- For each defined range, run a **unicast TCP port sweep** across common
  RTSP/ONVIF/HTTP management ports (554, 80, 88, 8000, 8080, and a
  user-editable custom port list).
- For any host that responds on a relevant port, attempt a direct ONVIF
  `GetDeviceInformation` / `GetCapabilities` SOAP call (unicast, no multicast
  required) to confirm it's a camera/NVR and pull its metadata.
- Scan targets are saved and re-runnable with one action (no re-entering
  ranges each time).
- Scanning must be concurrent/pooled for reasonable speed across a /24 or
  larger, with a configurable concurrency limit and timeout per host.

### 4.3 NVR Ingestion
- User can add an NVR directly by IP + credentials.
- Primary path: ONVIF Profile S/G to enumerate channels and their RTSP URIs.
- Fallback paths for common brands where ONVIF is incomplete: Hikvision
  ISAPI, Dahua HTTP API, Uniview API (implement as pluggable adapters so more
  brands can be added later).

### 4.4 Manual Add
- User can manually add a single camera by RTSP URL + credentials, bypassing
  discovery entirely (for anything discovery can't reach or identify).

### 4.5 Live Playback
- Selected camera streams are relayed through a locally-run MediaMTX instance
  (bundled with the app, started as a background process) and republished as
  WebRTC on localhost.
- MediaMTX configured with **no recording paths** — enforced at config level,
  not just app-level policy.
- In-app player (webview `<video>` via WebRTC) supports single-camera focus
  view and multi-camera grid view (2x2, 3x3, custom).
- Graceful handling of camera offline/unreachable state (retry with backoff,
  visible status indicator).

### 4.6 Multi-Camera Grid View
- **Fixed layouts**: 1x1, 2x2, 3x3, 4x4.
- **Asymmetric layouts**: 1 large + 5 small, 1 large + 7 small, 1 large + 12
  small (one focal camera, others peripheral).
- **Custom/free-form layout**: resizable grid cells, drag-and-drop camera
  assignment; layouts can be saved and named (e.g. per branch, per shift).
- Default layout is rememberd per branch and auto-loads on branch switch.
- Click-to-assign or drag-drop a camera into a cell; empty cells show an
  "Add camera" placeholder.
- Double-click a tile to go full-screen/1x1 for that camera; double-click or
  Esc to return to grid.
- **Camera tours**: optional auto-rotation of a defined camera group through
  the visible grid cells on a configurable timer, for sites with more
  cameras than grid cells.
- Audio: muted by default across all tiles; clicking a tile unmutes only
  that camera's audio (single active audio stream at a time).
- **Sub-stream vs main-stream selection**: cameras/NVRs exposing a
  low-resolution secondary stream (e.g. Hikvision channel 101/102 convention)
  should be requested at sub-stream resolution while in a grid cell, and
  switched to main-stream resolution only when focused/full-screened.
  MediaMTX should expose both paths per camera where available so the app
  can pick per view state.
- Off-screen/inactive tiles (e.g. paged-through camera groups) must not
  continue decoding in the background.
- Enforce a sensible default cap on concurrent decoded streams (e.g. 16),
  with a warning if a chosen layout/camera count is likely to exceed what
  typical branch-office hardware can decode.
- Hardware-accelerated video decode should be used where the OS/webview
  supports it; verify this explicitly on lower-spec branch machines rather
  than assuming it's automatic.

### 4.7 Branch/Organization Structure
- Cameras and scan targets are grouped under named branches/sites for
  organization, even though this is a single-installation tool (not
  multi-tenant).

### 4.8 Credential & Config Management
- All camera/NVR credentials encrypted at rest.
- App-level login/PIN gate required before the UI shows any stream or stored
  credential — do not rely on OS login alone, since the app may run on
  shared machines.

## 5. Non-Functional Requirements

### 5.1 Security
- **No footage storage** — enforced in MediaMTX config, verified in testing
  (confirm no recording paths are ever active, including accidentally via
  default config).
- **Credential encryption**: OS keychain integration where available (Windows
  Credential Manager, macOS Keychain, Linux Secret Service); AES-256
  envelope encryption as fallback where no keychain is available.
- **Tauri IPC boundary**: use Tauri's capability/allowlist system — only
  expose the exact commands the frontend needs (start scan, add camera, get
  stream URL, etc.), default-deny everything else.
- **No direct camera exposure to the internet** — the app only talks to
  cameras/NVRs over the local network or VPN; MediaMTX's WebRTC listener
  binds to localhost only.
- **Input validation on scan ranges** — reject or warn on ranges that look
  like non-camera targets (e.g. cloud metadata IPs, obviously out-of-scope
  ranges) to avoid the tool being misused as a general network scanner.
- **Rate limiting / lockout** on the app's own login/PIN.
- **Dependency hygiene**: pin and track CVEs for MediaMTX, ONVIF libraries,
  and Tauri itself; establish a patch cadence.
- A security review / basic pen-test pass before this is distributed to any
  client machine.

### 5.2 Performance
- Concurrent scanning must complete a /24 sweep in a reasonable time
  (target: under a defined threshold, TBD with dev team based on timeout
  settings).
- Live playback latency target: sub-second via WebRTC where network
  conditions allow.

### 5.3 Cross-Platform
- Single Rust/Tauri codebase, native builds for:
  - Windows → `.exe` (installer via NSIS or similar)
  - macOS → `.app` / signed DMG
  - Linux → AppImage and/or `.deb`

## 6. Suggested Tech Stack

| Layer | Choice |
|---|---|
| App framework | Tauri (Rust backend + webview frontend) |
| Discovery/scan engine | Rust (async TCP scanning, ONVIF SOAP client) |
| Stream relay | MediaMTX, bundled as a local subprocess |
| Local storage | SQLite (embedded) for branches, scan targets, camera/NVR metadata |
| Credential storage | OS keychain APIs, AES-256 fallback |
| Frontend UI | Web-based (React/TS or plain HTML/TS) inside Tauri webview |
| Video playback | WebRTC via `<video>` element, pointed at local MediaMTX |

## 7. Data Model (high level)

- **Branch**: id, name
- **ScanTarget**: id, branch_id, subnet/CIDR, port list, last_scanned_at
- **Camera**: id, branch_id, source (discovered/manual/NVR-channel), ip,
  rtsp_url, onvif_info (manufacturer/model), encrypted_credentials_ref
- **NVR**: id, branch_id, ip, brand/adapter type, encrypted_credentials_ref
- **AppUser/PIN config**: local auth settings only (single-user tool, not
  multi-account in v1)

## 8. Suggested Milestones

1. **M1**: Local subnet ONVIF discovery + manual add + single-camera WebRTC
   playback via bundled MediaMTX.
2. **M2**: Configurable subnet/CIDR scanning (VPN branch support) + concurrent
   scan engine.
3. **M3**: NVR ingestion (ONVIF Profile S/G first, then Hikvision/Dahua
   adapters).
4. **M4**: Multi-camera grid view, branch organization, credential
   encryption via OS keychain, app login/PIN.
5. **M5**: Cross-platform build pipeline (Windows/macOS/Linux), security
   review pass, packaging/distribution.

## 9. Open Questions for Dev Team

- Target scan concurrency/timeout defaults — balance speed vs. network load
  on customer VPNs.
- Which NVR brand adapters to prioritize beyond Hikvision/Dahua based on
  actual client camera inventory.
- Auto-update mechanism for distributing the app to client machines.
