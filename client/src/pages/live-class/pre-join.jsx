import { useEffect, useRef } from "react";
import useLocalMedia from "@/hooks/useLocalMedia";
import "./classroom.css";

export default function PreJoinPage() {
  const videoRef = useRef(null);
  const { stream, pending, error, start, stop } = useLocalMedia();

  useEffect(() => {
    const video = videoRef.current;
    video.srcObject = stream;
    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <main className="live-preview">
      <h1>Check your camera and microphone</h1>
      <p>Only you can see this preview.</p>
      <video ref={videoRef} autoPlay muted playsInline aria-label="Your camera" />
      <p role="status">
        {pending ? "Waiting for permission…" :
          stream ? "Camera and microphone active" : "Preview off"}
      </p>
      {error && <p role="alert">{error}</p>}
      <button onClick={start} disabled={pending || !!stream}>
        Start preview
      </button>
      <button onClick={stop} disabled={!pending && !stream}>
        {pending ? "Cancel" : "Stop preview"}
      </button>
    </main>
  );
}
