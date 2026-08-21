import React, { useEffect, useRef, useState } from "react";
import { Play, AlertCircle } from "lucide-react";

interface CameraPlayerProps {
  streamUrl: string | null;
  cameraName: string;
}

export const CameraPlayer: React.FC<CameraPlayerProps> = ({ streamUrl, cameraName }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const [status, setStatus] = useState<"Offline" | "Connecting" | "Live" | "Disconnected">("Offline");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!streamUrl) {
      setStatus("Offline");
      closeConnection();
      return;
    }

    connectWebRTC(streamUrl);

    return () => {
      closeConnection();
    };
  }, [streamUrl]);

  const closeConnection = () => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const connectWebRTC = async (whepUrl: string) => {
    try {
      setStatus("Connecting");
      setErrorMsg(null);
      closeConnection();

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      peerConnectionRef.current = pc;

      // Handle incoming streams
      pc.ontrack = (event) => {
        if (videoRef.current && event.streams[0]) {
          videoRef.current.srcObject = event.streams[0];
          setStatus("Live");
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setStatus("Live");
        } else if (
          pc.connectionState === "disconnected" ||
          pc.connectionState === "failed"
        ) {
          setStatus("Disconnected");
        }
      };

      // Create dummy audio/video transceivers to receive streams from MediaMTX WHEP
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Exchange SDP handshake via MediaMTX WHEP HTTP API
      const response = await fetch(whepUrl, {
        method: "POST",
        headers: { "Content-Type": "application/sdp" },
        body: pc.localDescription?.sdp,
      });

      if (!response.ok) {
        throw new Error(`Signaling HTTP error: status ${response.status}`);
      }

      const answerSdp = await response.text();
      await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: answerSdp }));
    } catch (e: any) {
      console.error("WebRTC Setup failed:", e);
      setStatus("Disconnected");
      setErrorMsg(e.message || "Failed to establish WebRTC connection");
    }
  };

  return (
    <div className="relative w-full h-full bg-[#121317] rounded-lg overflow-hidden border border-[#2b2e36] flex flex-col items-center justify-center text-[#e9eaee] shadow-lg">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`w-full h-full object-cover transition-opacity duration-300 ${status === "Live" ? "opacity-100" : "opacity-0 absolute"}`}
      />

      {status !== "Live" && (
        <div className="flex flex-col items-center gap-3 p-4 text-center z-10">
          {status === "Connecting" && (
            <div className="w-10 h-10 border-4 border-[#5b87f5] border-t-transparent rounded-full animate-spin" />
          )}
          {status === "Offline" && <Play className="w-12 h-12 text-[#9ba0ac] opacity-50" />}
          {status === "Disconnected" && <AlertCircle className="w-12 h-12 text-[#ea6472]" />}
          <span className="text-sm font-medium">
            {status === "Connecting" && `Connecting to ${cameraName}...`}
            {status === "Offline" && "Select a camera to start live view"}
            {status === "Disconnected" && `Disconnected from ${cameraName}`}
          </span>
          {errorMsg && <p className="text-xs text-[#9ba0ac] max-w-md">{errorMsg}</p>}
        </div>
      )}

      {/* Top Header Overlay Bar */}
      <div className="absolute top-0 left-0 right-0 h-10 bg-gradient-to-b from-[#121317]/80 to-transparent flex items-center justify-between px-3 text-xs font-semibold z-20">
        <span className="truncate">{cameraName}</span>
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              status === "Live"
                ? "bg-[#4abe73] shadow-[0_0_8px_#4abe73]"
                : status === "Connecting"
                ? "bg-[#e0a03f]"
                : "bg-[#ea6472]"
            }`}
          />
          <span className="capitalize">{status}</span>
        </div>
      </div>
    </div>
  );
};
