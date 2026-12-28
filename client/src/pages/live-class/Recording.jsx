import { useState, useRef, useEffect } from "react";
import api from "@/api/axiosInstance";

function capture(room, finish) {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported("video/webm"))
    throw Error();
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  const audio = new AudioContext();
  const mix = audio.createMediaStreamDestination();
  const inputs = new Map();
  function draw() {
    ctx.fillStyle = "#103d36";
    ctx.fillRect(0, 0, 1280, 720);
    const screen = document.querySelector(".podium .screen video");
    const videos = screen
      ? [screen]
      : Array.from(document.querySelectorAll(".cameras video"));
    const columns = Math.max(1, Math.ceil(Math.sqrt(videos.length)));
    const w = 1280 / columns,
      h = 720 / Math.ceil(Math.max(1, videos.length) / columns);
    videos.forEach((v, i) => {
      if (!v.videoWidth || v.readyState < 2) return;
      const scale = Math.min(w / v.videoWidth, h / v.videoHeight);
      const width = v.videoWidth * scale,
        height = v.videoHeight * scale;
      ctx.drawImage(
        v,
        (i % columns) * w + (w - width) / 2,
        Math.floor(i / columns) * h + (h - height) / 2,
        width,
        height,
      );
    });
    ctx.fillStyle = "#fffaf1";
    ctx.font = "20px sans-serif";
    ctx.fillText("OpenCampus Live", 22, 696);
    const active = new Set();
    for (const peer of [
      room.localParticipant,
      ...room.remoteParticipants.values(),
    ]) {
      for (const pub of peer.audioTrackPublications.values()) {
        const track = pub.track?.mediaStreamTrack;
        if (!track || pub.isMuted || track.readyState !== "live") continue;
        active.add(track);
        if (!inputs.has(track)) {
          const source = audio.createMediaStreamSource(
            new MediaStream([track]),
          );
          source.connect(mix);
          inputs.set(track, source);
        }
      }
    }
    for (const [track, node] of inputs)
      if (!active.has(track)) {
        node.disconnect();
        inputs.delete(track);
      }
  }
  const output = canvas.captureStream(12);
  output.addTrack(mix.stream.getAudioTracks()[0]);
  let timer, limit;
  const close = () => {
    clearInterval(timer);
    clearTimeout(limit);
    output.getTracks().forEach((t) => t.stop());
    audio.close();
  };
  try {
    const recorder = new MediaRecorder(output, {
      mimeType: "video/webm",
      videoBitsPerSecond: 900000,
    });
    const chunks = [];
    let bytes = 0;
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
      bytes += e.data.size;
      if (bytes > 110 * 1024 * 1024 && recorder.state === "recording")
        recorder.stop();
    };
    recorder.onstop = () => {
      close();
      finish(new Blob(chunks, { type: "video/webm" }));
    };
    draw();
    recorder.start(1000);
    timer = setInterval(draw, 1000 / 12);
    const stop = () => {
      if (recorder.state === "recording") recorder.stop();
    };
    limit = setTimeout(stop, 12 * 60 * 1000);
    return stop;
  } catch (e) {
    close();
    throw e;
  }
}
export function Recorder({ id, room, socket, setLocked }) {
  const stop = useRef();
  const [state, set] = useState("");
  const [backup, retain] = useState("");
  useEffect(() => () => stop.current?.(), []);
  useEffect(
    () => () => {
      if (backup) URL.revokeObjectURL(backup);
    },
    [backup],
  );
  async function save(blob) {
    socket.emit("action", { type: "recording", value: false });
    set("Saving…");
    try {
      const body = new FormData();
      body.append("recording", blob, "lecture.webm");
      await api.post("/api/live/" + id + "/replays", body);
      set("Replay saved");
    } catch {
      retain(URL.createObjectURL(blob));
      set("Save failed");
    } finally {
      setLocked(false);
    }
  }
  function record() {
    if (state === "Recording") {
      stop.current();
      return;
    }
    if (
      !confirm(
        "Have all participants agreed? Record the shared screen or camera grid and room audio for up to 12 minutes. Course members can watch the saved clip.",
      )
    )
      return;
    try {
      stop.current = capture(room, save);
      setLocked(true);
      set("Recording");
      socket.emit("action", { type: "recording", value: true });
    } catch {
      set("Recording unavailable");
    }
  }
  return (
    <div>
      {state !== "Recording" && state + " "}
      {backup ? (
        <a download="lecture.webm" href={backup}>
          Download backup before leaving
        </a>
      ) : (
        <button disabled={state === "Saving…"} onClick={record}>
          {state === "Recording" ? "Stop and save" : "Record clip"}
        </button>
      )}
    </div>
  );
}
export function Replays({ id }) {
  const path = "/api/live/" + id + "/replays";
  const [files, list] = useState([]);
  const [url, show] = useState("");
  const [error, fail] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function load(clip) {
    try {
      fail("");
      if (clip)
        show(
          URL.createObjectURL(
            (await api.get(path + "/" + clip, { responseType: "blob" })).data,
          ),
        );
      else list((await api.get(path)).data.data);
    } catch {
      fail("Unable to load recordings.");
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) load();
        else show("");
      }}
    >
      <summary>Replays</summary>
      {error ||
        (!files.length
          ? "No recordings"
          : files.map((f) => (
              <button key={f._id} onClick={() => load(f._id)}>
                Play · {new Date(f.uploadDate).toLocaleString()}
              </button>
            )))}
      {url && <video className="replay" controls autoPlay src={url} />}
    </details>
  );
}
