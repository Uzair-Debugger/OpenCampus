import ScreenTest from "./ScreenTest";
import { useEffect, useRef } from "react";
import useLocalMedia from "@/hooks/useLocalMedia";
import "./classroom.css";

export default function PreJoinPage({ join }) {
  const videoRef = useRef(null);
  const {
    stream,
    pending,
    error,
    start,
    stop,
    enabled,
    toggle,
    devices,
    selected,
    setSelected,
  } = useLocalMedia();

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
      {join && (
        <p>
          The teacher may record class audio and video for enrolled students.
          Join only if you agree. Recording is indicated in the room.
        </p>
      )}
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label="Your camera"
      />
      <p role="status">
        {pending
          ? "Waiting for permission…"
          : stream
            ? "Preview running"
            : "Preview off"}
      </p>
      <p>Stop to change inputs. Starting enables both devices.</p>
      {["audio", "video"].map((kind) => {
        const name = kind === "audio" ? "Microphone" : "Camera";
        const inputs = devices.filter(
          (d) => d.kind === kind + "input" && d.deviceId,
        );
        return (
          <div key={kind}>
            <label>
              {name}{" "}
              <select
                disabled={pending || !!stream}
                value={selected[kind]}
                onChange={(e) =>
                  setSelected({ ...selected, [kind]: e.target.value })
                }
              >
                <option value="">Browser default</option>
                {inputs.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || name + " " + (i + 1)}
                  </option>
                ))}
              </select>
            </label>
            {stream && (
              <button type="button" onClick={() => toggle(kind)}>
                {enabled[kind] ? "Disable" : "Enable"} {name}
              </button>
            )}
          </div>
        );
      })}

      {error && <p role="alert">{error}</p>}
      <button onClick={start} disabled={pending || !!stream}>
        Start preview
      </button>
      <button onClick={stop} disabled={!pending && !stream}>
        {pending ? "Cancel" : "Stop preview"}
      </button>
      <ScreenTest />
      {join && (
        <button
          disabled={pending}
          onClick={() => {
            stop();
            join(selected);
          }}
        >
          Join with mic and camera off
        </button>
      )}
    </main>
  );
}
