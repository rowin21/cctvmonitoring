import React, { useState } from "react";
import { X, Network, RefreshCw, CheckCircle2 } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

interface ScanResult {
  ip: string;
  port: number;
  open: boolean;
}

interface SubnetScanPanelProps {
  onClose: () => void;
  onImportCameras: (cameras: { name: string; url: string }[]) => void;
}

export const SubnetScanPanel: React.FC<SubnetScanPanelProps> = ({ onClose, onImportCameras }) => {
  const [cidr, setCidr] = useState("127.0.0.1/32"); // Default to single IP for loopback tests
  const [portList, setPortList] = useState("554, 80");
  const [concurrency, setConcurrency] = useState(100);
  const [timeout, setTimeout] = useState(1000);
  
  const [status, setStatus] = useState<"idle" | "scanning" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [foundHosts, setFoundHosts] = useState<ScanResult[]>([]);
  const [selectedHosts, setSelectedHosts] = useState<Record<string, boolean>>({});

  const handleStartScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("scanning");
    setErrorMsg("");
    setFoundHosts([]);
    setSelectedHosts({});

    try {
      const parsedPorts = portList
        .split(",")
        .map((p) => parseInt(p.trim()))
        .filter((p) => !isNaN(p));

      // Invoke remote port scanning API
      const results: ScanResult[] = await invoke("scan_subnet", {
        cidr,
        ports: parsedPorts,
        concurrency,
        timeoutMs: timeout,
      });

      setFoundHosts(results);
      
      // Auto-select all found hosts initially
      const initialSelection: Record<string, boolean> = {};
      results.forEach((h) => {
        initialSelection[`${h.ip}_${h.port}`] = true;
      });
      setSelectedHosts(initialSelection);
      
      setStatus("done");
    } catch (e: any) {
      setStatus("error");
      setErrorMsg(e.message || e.toString() || "Scan failed");
    }
  };

  const toggleSelectHost = (key: string) => {
    setSelectedHosts((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleImport = () => {
    const formatted = foundHosts
      .filter((h) => selectedHosts[`${h.ip}_${h.port}`])
      .map((h) => ({
        name: `Discovered (${h.ip}:${h.port})`,
        url: `rtsp://${h.ip}:${h.port}/stream1`,
      }));
    onImportCameras(formatted);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-md bg-[#17181d] border border-[#2b2e36] rounded-lg overflow-hidden text-[#e9eaee] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-[#2b2e36] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-[#5b87f5]" />
            <span className="text-sm font-bold">Subnet Port Sweeper</span>
          </div>
          <button onClick={onClose} className="hover:text-[#ea6472] transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scan parameters form */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <form onSubmit={handleStartScan} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Subnet CIDR Scope</label>
              <input
                type="text"
                value={cidr}
                onChange={(e) => setCidr(e.target.value)}
                placeholder="e.g. 192.168.1.0/24"
                required
                className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Scan Ports (comma-separated)</label>
              <input
                type="text"
                value={portList}
                onChange={(e) => setPortList(e.target.value)}
                required
                className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Concurrency Workers</label>
                <input
                  type="number"
                  value={concurrency}
                  onChange={(e) => setConcurrency(Number(e.target.value))}
                  required
                  className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Timeout (ms)</label>
                <input
                  type="number"
                  value={timeout}
                  onChange={(e) => setTimeout(Number(e.target.value))}
                  required
                  className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={status === "scanning"}
              className="w-full bg-[#2b2e36] hover:bg-[#5b87f5] text-white text-xs font-semibold py-2 rounded transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {status === "scanning" ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Scanning subnets...
                </>
              ) : (
                "Start Subnet Sweep"
              )}
            </button>
          </form>

          {/* Results parsing section */}
          {status === "done" && (
            <div className="flex-1 flex flex-col gap-3.5 border-t border-[#2b2e36] pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4abe73]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Discovered {foundHosts.length} open camera channels</span>
              </div>
              
              <div className="max-h-40 overflow-y-auto flex flex-col gap-1 border border-[#2b2e36] rounded p-1">
                {foundHosts.map((host) => {
                  const key = `${host.ip}_${host.port}`;
                  const isChecked = !!selectedHosts[key];
                  return (
                    <label key={key} className="flex items-center justify-between bg-[#121317] px-2.5 py-1.5 rounded text-[11px] cursor-pointer hover:bg-[#1a1c21]/40">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectHost(key)}
                          className="w-3.5 h-3.5 rounded border-[#2b2e36] text-[#5b87f5] focus:ring-0 focus:ring-offset-0 bg-[#121317]"
                        />
                        <span className="font-medium truncate">{host.ip}</span>
                      </div>
                      <span className="text-[9px] bg-[#1b2436] text-[#5b87f5] px-1.5 py-0.5 rounded font-mono">Port {host.port}</span>
                    </label>
                  );
                })}
              </div>

              {foundHosts.length > 0 && (
                <button
                  onClick={handleImport}
                  className="w-full bg-[#5b87f5] hover:bg-[#7398f7] text-white text-xs font-bold py-2 rounded transition-colors"
                >
                  Import Selected Feeds
                </button>
              )}
            </div>
          )}

          {status === "error" && (
            <div className="p-3 bg-[#2e191c] border border-[#ea6472]/30 rounded text-xs text-[#ea6472]">
              <span className="font-bold">Scan Error: </span>
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
