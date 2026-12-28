import { Recorder } from "./Recording";
import Panel from "./Panel";
import { useState, useEffect, useRef, useContext } from "react";
import { Link, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { Room, RoomEvent as E, Track } from "livekit-client";
import { AuthContext } from "@/context/auth-context";
import api from "@/api/axiosInstance";
import PreJoinPage from "./pre-join";
import "./live.css";

function Media({ track, self = false }) {
  const ref = useRef();
  useEffect(() => {
    const node = ref.current;
    track.attach(node);
    return () => {
      track.detach(node);
    };
  }, [track]);
  return track.kind === "audio" ? (
    <audio ref={ref} autoPlay />
  ) : (
    <video ref={ref} muted={self} playsInline autoPlay />
  );
}
function Stage({ room }) {
  const peers = [room.localParticipant, ...room.remoteParticipants.values()];
  const shares = peers.filter((p) => p.isScreenShareEnabled);
  return (
    <div className="podium">
      {shares.map((p) => (
        <figure className="screen" key={p.identity}>
          {p.getTrackPublication(Track.Source.ScreenShare)?.track && (
            <Media
              track={p.getTrackPublication(Track.Source.ScreenShare).track}
              self={p.isLocal}
            />
          )}
          <figcaption>{p.name} · Screen</figcaption>
        </figure>
      ))}
      <div className="cameras">
        {peers.map((p) => {
          const camera = p.getTrackPublication(Track.Source.Camera)?.track;
          const mic = p.getTrackPublication(Track.Source.Microphone)?.track;
          return (
            <figure key={p.identity} className={p.isSpeaking ? "speaking" : ""}>
              {p.isCameraEnabled && camera ? (
                <Media track={camera} self={p.isLocal} />
              ) : (
                <b>{p.name?.slice(0, 1)}</b>
              )}
              {!p.isLocal && mic && <Media track={mic} />}
              <figcaption>
                {p.name}
                {p.isLocal ? " (you)" : ""}
                {!p.isMicrophoneEnabled ? " · Muted" : ""}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
function Meeting({ id, devices, leave, title }) {
  const { auth } = useContext(AuthContext);
  const [room] = useState(
    () =>
      new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: {
          resolution: { width: 640, height: 360, frameRate: 24 },
        },
      }),
  );
  const [socket] = useState(() =>
    io(new URL(api.defaults.baseURL, location.href).origin, {
      autoConnect: false,
      reconnection: false,
      auth: {
        id,
        token: JSON.parse(sessionStorage.getItem("accessToken") || "null"),
      },
    }),
  );
  const [messages, chat] = useState([]),
    [poll, vote] = useState(null);
  const [locked, setLocked] = useState(false);
  const [people, setPeople] = useState([]);
  const [status, setStatus] = useState("Connecting…");
  const [error, fail] = useState("");
  const [, redraw] = useState(0);
  const [busy, setBusy] = useState("");
  const self = people.find((p) => p.uid === auth.user._id);
  const local = room.localParticipant;
  const refresh = () => redraw((v) => v + 1);
  useEffect(() => {
    let active = true;
    function exit(message) {
      if (!active) return;
      active = false;
      socket.disconnect();
      room.disconnect();
      leave(message);
    }
    socket.on("history", chat);
    socket.on("message", (m) => chat((list) => [...list, m].slice(-50)));
    socket.on("poll", vote);
    socket.on("people", setPeople);
    socket.on("notice", fail);
    socket.on("ticket", async ({ url, token }) => {
      try {
        await room.connect(url, token);
        if (!active) {
          room.disconnect();
          return;
        }
        socket.emit("present");
        setStatus("Live");
      } catch {
        exit("Media server unreachable. Check LiveKit and try again.");
      }
    });
    socket.on("connect_error", (e) => exit(e.message));
    socket.on("duplicate", () =>
      exit("This account already joined on another tab."),
    );
    socket.on("ended", () => exit("Class ended."));
    socket.on("disconnect", () =>
      exit("Classroom connection closed. Rejoin to continue."),
    );
    for (const event of [
      E.TrackSubscribed,
      E.TrackUnsubscribed,
      E.ParticipantConnected,
      E.ParticipantDisconnected,
      E.TrackMuted,
      E.TrackUnmuted,
      E.LocalTrackPublished,
      E.LocalTrackUnpublished,
      E.ActiveSpeakersChanged,
      E.AudioPlaybackStatusChanged,
      E.ParticipantPermissionsChanged,
    ])
      room.on(event, refresh);
    room.on(E.Reconnecting, () => setStatus("Reconnecting…"));
    room.on(E.Reconnected, () => setStatus("Live"));
    room.on(E.Disconnected, () => exit("Media connection closed."));
    socket.connect();
    return () => {
      active = false;
      socket.removeAllListeners();
      socket.disconnect();
      room.disconnect();
    };
  }, [id, room, socket, leave]);
  async function act(kind) {
    fail("");
    setBusy(kind);
    try {
      if (kind === "audio")
        await local.setMicrophoneEnabled(!local.isMicrophoneEnabled, {
          deviceId: devices.audio || undefined,
          echoCancellation: true,
        });
      if (kind === "video")
        await local.setCameraEnabled(!local.isCameraEnabled, {
          deviceId: devices.video || undefined,
        });
      if (kind === "screen")
        await local.setScreenShareEnabled(!local.isScreenShareEnabled, {
          audio: false,
        });
      if (kind === "listen") await room.startAudio();
    } catch {
      fail("Media action unavailable or cancelled. Check device permissions.");
    } finally {
      setBusy("");
      refresh();
    }
  }
  return (
    <main className="theatre">
      <header className="lecture-bar">
        <strong>
          {title} · {status}
        </strong>
        {people.some((p) => p.recording) && <b role="status">● Recording</b>}
        {self?.host && status === "Live" && (
          <Recorder {...{ id, room, socket, setLocked }} />
        )}
        {self?.host && (
          <button
            disabled={locked}
            onClick={async () => {
              if (confirm("End class for everyone?"))
                try {
                  await api.patch("/api/live/" + id, { status: "ended" });
                } catch {
                  fail("Could not end class.");
                }
            }}
          >
            End class
          </button>
        )}
        <button disabled={locked} onClick={() => leave("You left the class.")}>
          Leave
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      {status === "Live" && (
        <>
          <div className="console">
            <div>
              <Stage room={room} />
              <div className="controls">
                {!room.canPlaybackAudio && (
                  <button onClick={() => act("listen")}>Enable sound</button>
                )}
                <button disabled={!!busy} onClick={() => act("audio")}>
                  {local.isMicrophoneEnabled ? "Mute" : "Unmute"}
                </button>
                <button disabled={!!busy} onClick={() => act("video")}>
                  {local.isCameraEnabled ? "Camera off" : "Camera on"}
                </button>
                {self?.screen && (
                  <button disabled={!!busy} onClick={() => act("screen")}>
                    {local.isScreenShareEnabled
                      ? "Stop sharing"
                      : "Share screen"}
                  </button>
                )}
              </div>
            </div>
            <Panel {...{ people, self, socket, messages, poll }} />
          </div>
        </>
      )}
    </main>
  );
}
export default function Classroom() {
  const { id } = useParams();
  return <Lobby key={id} id={id} />;
}
function Lobby({ id }) {
  const [title, setTitle] = useState("");
  useEffect(() => {
    let active = true;
    api
      .get("/api/live/" + id)
      .then(({ data }) => {
        if (!active) return;
        const { session } = data.data;
        if (session.status !== "live") leave("This class is not live.");
        else setTitle(session.title);
      })
      .catch(() => {
        if (active)
          leave("Unable to open this class. Check enrollment and sign-in.");
      });
    return () => {
      active = false;
    };
  }, [id]);
  const [devices, join] = useState(null);
  const [message, leave] = useState("");
  if (message)
    return (
      <main className="live-preview">
        <h1>{message}</h1>
        <Link to="/live">Return to classes</Link>
      </main>
    );
  if (!title) return <p role="status">Checking access…</p>;
  return devices ? (
    <Meeting title={title} key={id} id={id} devices={devices} leave={leave} />
  ) : (
    <>
      <div className="campus-wrap live-heading">
        <Link to="/live">← Live classes</Link>
        <h2>{title}</h2>
      </div>
      <PreJoinPage join={join} />
    </>
  );
}
