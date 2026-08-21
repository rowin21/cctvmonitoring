import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Sidebar } from "./components/Sidebar";
import { CameraPlayer } from "./components/CameraPlayer";
import { SubnetScanPanel } from "./components/SubnetScanPanel";
import { NvrImportWizard } from "./components/NvrImportWizard";
import { Monitor, HelpCircle, Server } from "lucide-react";

interface DiscoveredDevice {
  address: String;
  endpoint: String;
}

function App() {
  const [branches, setBranches] = useState<string[]>([]);
  const [activeBranch, setActiveBranch] = useState<string | null>(null);
  
  // Scanning state
  const [isScanning, setIsScanning] = useState(false);
  const [discoveredDevices, setDiscoveredDevices] = useState<DiscoveredDevice[]>([]);

  // Active Stream state
  const [activeStreamUrl, setActiveStreamUrl] = useState<string | null>(null);
  const [activeCameraName, setActiveCameraName] = useState<string>("CCTV Live Channel");

  useEffect(() => {
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      const list: string[] = await invoke("get_branches");
      setBranches(list);
      if (list.length > 0 && !activeBranch) {
        setActiveBranch(list[0]);
      }
    } catch (e) {
      console.error("Failed to query branch locations:", e);
    }
  };

  const handleAddBranch = async (name: string) => {
    try {
      await invoke("add_branch", { name });
      fetchBranches();
    } catch (e) {
      console.error("Failed to write branch:", e);
    }
  };

  const handleTriggerScan = async () => {
    setIsScanning(true);
    setDiscoveredDevices([]);
    try {
      const devices: DiscoveredDevice[] = await invoke("discover_cameras");
      setDiscoveredDevices(devices);
    } catch (e) {
      console.error("Scanning failed:", e);
    } finally {
      setIsScanning(false);
    }
  };

  const handlePlayDiscovered = async (device: DiscoveredDevice) => {
    try {
      const mockRtspUrl = `rtsp://${device.address}:554/stream1`;
      const streamId = `cam_${device.address.replace(/\./g, "_")}`;
      
      // Call backend to add stream mapping
      const whepUrl: string = await invoke("map_camera_stream", {
        streamId,
        rtspUrl: mockRtspUrl,
      });

      setActiveStreamUrl(whepUrl);
      setActiveCameraName(`Camera (${device.address})`);
    } catch (e) {
      console.error("Failed to map stream playback target:", e);
    }
  };

  // Manual RTSP Input state
  const [manualRtspUrl, setManualRtspUrl] = useState("");
  const [manualName, setManualName] = useState("");

  // Modal control states
  const [showNvrModal, setShowNvrModal] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);

  const handlePlayManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualRtspUrl) return;

    try {
      const cleanName = manualName.trim() || "Manual Camera Feed";
      const streamId = `manual_${Date.now()}`;
      
      const whepUrl: string = await invoke("map_camera_stream", {
        streamId,
        rtspUrl: manualRtspUrl,
      });

      setActiveStreamUrl(whepUrl);
      setActiveCameraName(cleanName);
    } catch (e) {
      console.error("Failed to map manual RTSP stream:", e);
    }
  };

  const handleImportedFeeds = async (feeds: { name: string; url: string }[]) => {
    if (feeds.length > 0) {
      // Connect to first imported channel automatically
      try {
        const first = feeds[0];
        const streamId = `import_${Date.now()}`;
        const whepUrl: string = await invoke("map_camera_stream", {
          streamId,
          rtspUrl: first.url,
        });
        setActiveStreamUrl(whepUrl);
        setActiveCameraName(first.name);
      } catch (e) {
        console.error("Failed to map imported channel:", e);
      }
    }
  };

  return (
    <div className="flex w-screen h-screen bg-[#121317] overflow-hidden font-sans text-[#e9eaee] antialiased">
      {/* Sidebar navigation */}
      <Sidebar
        branches={branches}
        activeBranch={activeBranch}
        onSelectBranch={setActiveBranch}
        onAddBranch={handleAddBranch}
        onTriggerScan={handleTriggerScan}
        isScanning={isScanning}
      />

      {/* Main Panel Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Header bar */}
        <header className="h-14 border-b border-[#2b2e36] bg-[#17181d] px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <Monitor className="w-5 h-5 text-[#5b87f5]" />
            <h1 className="text-sm font-bold tracking-tight">CCTV Live Viewer Dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowScanModal(true)}
              className="bg-[#2b2e36] hover:bg-[#5b87f5] text-xs font-semibold px-3 py-1.5 rounded transition-colors"
            >
              Scan Subnets
            </button>
            <button
              onClick={() => setShowNvrModal(true)}
              className="bg-[#2b2e36] hover:bg-[#5b87f5] text-xs font-semibold px-3 py-1.5 rounded transition-colors"
            >
              Import NVR
            </button>
            <div className="flex items-center gap-1.5 bg-[#2b2e36] px-3 py-1.5 rounded text-xs text-[#9ba0ac]">
              <Server className="w-3.5 h-3.5" />
              <span>Relay Port: 8554</span>
            </div>
          </div>
        </header>

        {/* Dashboard Center layout */}
        <main className="flex-1 overflow-hidden p-6 flex gap-6">
          {/* Active Live Video Stream Cell */}
          <div className="flex-1 h-full">
            <CameraPlayer
              streamUrl={activeStreamUrl}
              cameraName={activeCameraName}
            />
          </div>

          {/* Configuration and Discovered items panel */}
          <div className="w-80 shrink-0 flex flex-col gap-4 overflow-hidden">
            {/* Custom Manual RTSP stream connector form */}
            <div className="bg-[#17181d] border border-[#2b2e36] rounded-lg p-4 flex flex-col gap-3 shrink-0">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#9ba0ac]">Connect Manual RTSP Stream</h2>
              <form onSubmit={handlePlayManual} className="flex flex-col gap-2.5">
                <input
                  type="text"
                  placeholder="Camera name (e.g. Lobby)"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className="w-full bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
                />
                <input
                  type="text"
                  placeholder="rtsp://username:password@ip:554/path"
                  value={manualRtspUrl}
                  onChange={(e) => setManualRtspUrl(e.target.value)}
                  required
                  className="w-full bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
                />
                <button
                  type="submit"
                  className="w-full bg-[#5b87f5] hover:bg-[#7398f7] text-white text-xs font-semibold py-2 rounded transition-colors"
                >
                  Connect Stream
                </button>
              </form>
            </div>

            {/* Discovered cameras side helper panel */}
            <div className="flex-1 bg-[#17181d] border border-[#2b2e36] rounded-lg flex flex-col overflow-hidden">
              <div className="p-4 border-b border-[#2b2e36]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#9ba0ac]">Discovered Devices</h2>
              </div>
              
              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
                {discoveredDevices.map((device) => (
                  <div
                    key={device.address.toString()}
                    className="bg-[#121317] border border-[#2b2e36] hover:border-[#5b87f5]/40 p-3 rounded transition-colors flex flex-col gap-2"
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-semibold text-[#e9eaee]">{device.address}</span>
                      <span className="text-[10px] bg-[#1b2436] text-[#5b87f5] px-1.5 py-0.5 rounded font-mono">ONVIF</span>
                    </div>
                    <p className="text-[10px] text-[#9ba0ac] truncate font-mono">{device.endpoint}</p>
                    <button
                      onClick={() => handlePlayDiscovered(device)}
                      className="w-full text-center bg-[#2b2e36] hover:bg-[#5b87f5] hover:text-white text-[10px] font-bold py-1.5 rounded transition-colors"
                    >
                      View Live Stream
                    </button>
                  </div>
                ))}

                {discoveredDevices.length === 0 && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-[#9297a3] gap-2.5">
                    <HelpCircle className="w-10 h-10 opacity-30" />
                    <span className="text-xs">No cameras discovered yet. Click "Scan local cameras" above.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Render Scan and Import Modals conditionally */}
      {showScanModal && (
        <SubnetScanPanel
          onClose={() => setShowScanModal(false)}
          onImportCameras={handleImportedFeeds}
        />
      )}

      {showNvrModal && (
        <NvrImportWizard
          onClose={() => setShowNvrModal(false)}
          onImportComplete={handleImportedFeeds}
        />
      )}
    </div>
  );
}

export default App;
