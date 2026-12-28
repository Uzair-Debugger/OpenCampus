import { useRef, useState, useEffect } from "react";
export default function ScreenTest() {
  const video = useRef(null);
  const [sharing, set] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    const el = video.current;
    return () => el.srcObject?.getTracks().forEach((t) => t.stop());
  }, []);
  async function test() {
    const el = video.current;
    if (el.srcObject) {
      el.srcObject.getTracks().forEach((t) => t.stop());
      el.srcObject = null;
      set(false);
      return;
    }
    fail("");
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      if (!el.isConnected || el.srcObject) {
        display.getTracks().forEach((t) => t.stop());
        return;
      }
      el.srcObject = display;
      set(true);
      display.getVideoTracks()[0].onended = () => {
        if (el.srcObject === display) {
          el.srcObject = null;
          set(false);
        }
      };
    } catch {
      fail("Screen capture unavailable or cancelled. Try a desktop browser.");
    }
  }
  return (
    <section>
      <button onClick={test}>
        {sharing ? "Stop screen test" : "Test screen capture"}
      </button>
      <video hidden={!sharing} ref={video} muted autoPlay playsInline />
      {error && <p role="status">{error}</p>}
    </section>
  );
}
