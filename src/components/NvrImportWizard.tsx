import React, { useState } from "react";
import { X, Server, CheckCircle2 } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

interface NvrChannel {
  channel_id: number;
  name: string;
  rtsp_url: string;
}

interface NvrImportWizardProps {
  onClose: () => void;
  onImportComplete: (channels: { name: string; url: string }[]) => void;
}

export const NvrImportWizard: React.FC<NvrImportWizardProps> = ({ onClose, onImportComplete }) => {
  const [ip, setIp] = useState("127.0.0.1"); // Default to simulator IP
  const [brand, setBrand] = useState("mock"); // Default to mock brand
  const [port, setPort] = useState(80);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  
  const [status, setStatus] = useState<"idle" | "connecting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [channels, setChannels] = useState<NvrChannel[]>([]);

  const handleTestConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("connecting");
    setErrorMsg("");
    setChannels([]);

    try {
      // Connect and query the NVR channel list
      const results: NvrChannel[] = await invoke("import_nvr_channels", {
        ip,
        brand,
        port: Number(port),
        user: username,
        pass: password,
      });

      setChannels(results);
      setStatus("success");
    } catch (e: any) {
      setStatus("error");
      setErrorMsg(e.message || e.toString() || "Failed to establish NVR session");
    }
  };

  const handleImport = () => {
    const formatted = channels.map((c) => ({
      name: c.name,
      url: c.rtsp_url,
    }));
    onImportComplete(formatted);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-md bg-[#17181d] border border-[#2b2e36] rounded-lg overflow-hidden text-[#e9eaee] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-[#2b2e36] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-[#5b87f5]" />
            <span className="text-sm font-bold">NVR Import Wizard</span>
          </div>
          <button onClick={onClose} className="hover:text-[#ea6472] transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <form onSubmit={handleTestConnection} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Brand Type</label>
                <select
                  value={brand}
                  onChange={(e) => {
                    setBrand(e.target.value);
                    if (e.target.value === "mock") setIp("127.0.0.1");
                  }}
                  className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
                >
                  <option value="mock">Simulator (Mock)</option>
                  <option value="hikvision">Hikvision</option>
                  <option value="dahua">Dahua</option>
                  <option value="uniview">Uniview</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">IP Address</label>
                <input
                  type="text"
                  value={ip}
                  onChange={(e) => setIp(e.target.value)}
                  disabled={brand === "mock"}
                  required
                  className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5] disabled:opacity-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1 col-span-1">
                <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Port</label>
                <input
                  type="number"
                  value={port}
                  onChange={(e) => setPort(Number(e.target.value))}
                  required
                  className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
                />
              </div>
              <div className="flex flex-col gap-1 col-span-2">
                <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold text-[#9ba0ac]">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="bg-[#121317] border border-[#2b2e36] rounded px-2.5 py-1.5 text-xs text-[#e9eaee] focus:outline-none focus:border-[#5b87f5]"
              />
            </div>

            <button
              type="submit"
              disabled={status === "connecting"}
              className="w-full bg-[#2b2e36] hover:bg-[#5b87f5] text-white text-xs font-semibold py-2 rounded transition-colors disabled:opacity-50"
            >
              {status === "connecting" ? "Connecting..." : "Fetch Channels"}
            </button>
          </form>

          {/* Results mapping details */}
          {status === "success" && (
            <div className="flex-1 flex flex-col gap-3.5 border-t border-[#2b2e36] pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4abe73]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Found {channels.length} channels on NVR</span>
              </div>
              
              <div className="max-h-40 overflow-y-auto flex flex-col gap-1 border border-[#2b2e36] rounded p-1">
                {channels.map((chan) => (
                  <div key={chan.channel_id} className="flex justify-between items-center bg-[#121317] px-2.5 py-1.5 rounded text-[11px]">
                    <span className="font-medium truncate">{chan.name}</span>
                    <span className="text-[9px] text-[#9ba0ac] truncate font-mono max-w-[150px]">Ch {chan.channel_id}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={handleImport}
                className="w-full bg-[#5b87f5] hover:bg-[#7398f7] text-white text-xs font-bold py-2 rounded transition-colors"
              >
                Import Channels to Branch
              </button>
            </div>
          )}

          {status === "error" && (
            <div className="p-3 bg-[#2e191c] border border-[#ea6472]/30 rounded text-xs text-[#ea6472] flex flex-col gap-1">
              <span className="font-bold">Connection Failed:</span>
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
