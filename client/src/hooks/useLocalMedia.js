import { useEffect, useRef, useState } from "react";

function release(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

export default function useLocalMedia() {
  const current = useRef(null);
  const request = useRef(0);
  const [stream, setStream] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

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
        video: true,
        audio: true,
      });

      if (id !== request.current) {
        release(next);
        return;
      }

      current.current = next;
      setStream(next);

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
    return () => {
      request.current++;
      release(current.current);
      current.current = null;
    };
  }, []);

  return { stream, pending, error, start, stop };
}
