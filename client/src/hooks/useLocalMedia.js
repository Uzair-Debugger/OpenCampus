import { useEffect, useRef, useState } from "react";

function release(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

export default function useLocalMedia() {
  const current = useRef(null);
  const request = useRef(0);
  const [stream, setStream] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const [enabled, setEnabled] = useState({ audio: true, video: true });

  function toggle(kind) {
    const track = current.current?.getTracks().find((t) => t.kind === kind);
    if (!track || track.readyState !== "live") return;

    track.enabled = !track.enabled;
    const value = track.enabled;
    setEnabled((prev) => ({ ...prev, [kind]: value }));
  }

  const [devices, setDevices] = useState([]);
  const [selected, setSelected] = useState({ audio: "", video: "" });

  function constraint(kind) {
    const id = selected[kind];
    return id ? { deviceId: { exact: id } } : true;
  }
  function stop() {
    request.current++;
    release(current.current);
    current.current = null;
    setStream(null);
    setPending(false);
  }

  async function start() {
    if (pending || current.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Use localhost or HTTPS in a supported browser.");
      return;
    }

    const id = ++request.current;
    setPending(true);
    setError("");

    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: constraint("video"),
        audio: constraint("audio"),
      });

      if (id !== request.current) {
        release(next);
        return;
      }

      current.current = next;
      setStream(next);
      setEnabled({ audio: true, video: true });
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          if (id === request.current) setDevices(list);
        })
        .catch(() => {
          if (id === request.current)
            setError("Preview works. Device list unavailable.");
        });

      for (const track of next.getTracks()) {
        track.onended = () => {
          if (current.current !== next) return;
          stop();
          setError("A device disconnected or permission changed. Try again.");
        };
      }
    } catch (err) {
      if (id !== request.current) return;
      const messages = {
        OverconstrainedError:
          "Device unavailable. Select Browser default and retry.",

        NotAllowedError: "Allow camera and microphone access in site settings.",
        NotFoundError: "Check that both devices are connected.",
        NotReadableError: "Check OS permissions or close other camera apps.",
      };
      setError(messages[err.name] || "Could not start the preview. Try again.");
    } finally {
      if (id === request.current) setPending(false);
    }
  }

  useEffect(() => {
    const counter = request;
    return () => {
      counter.current++;
      release(current.current);
      current.current = null;
    };
  }, []);

  return {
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
  };
}
