import { useEffect, useState } from "react";
import api from "@/api/axiosInstance";
export function Attendance({ id }) {
  const [rows, set] = useState(null);
  async function load() {
    try {
      set((await api.get("/api/live/" + id + "/attendance")).data.data);
    } catch {
      set(false);
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) load();
      }}
    >
      <summary>Attendance</summary>
      {rows === false
        ? "Unavailable"
        : !rows
          ? "Loading…"
          : rows.length
            ? rows.map((v) => (
                <p key={v._id}>
                  {v.name} · {new Date(v.joinedAt).toLocaleTimeString()} ·{" "}
                  {Math.max(
                    0,
                    Math.round(
                      (Date.parse(v.leftAt || v.lastSeen) -
                        Date.parse(v.joinedAt)) /
                        1000,
                    ),
                  )}
                  s
                </p>
              ))
            : "No visits"}
    </details>
  );
}
export default function Panel({ people, self, socket, messages, poll }) {
  const [choice, select] = useState(null);
  useEffect(() => select(null), [poll?.question]);
  function send(type, value) {
    socket.emit("action", { type, value });
  }
  function field(type, label) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(type, e.target.elements.entry.value);
          e.target.reset();
        }}
      >
        <input
          name="entry"
          aria-label={label}
          required
          placeholder={
            type === "poll" ? "Ask a yes/no question" : "Write a message"
          }
          maxLength={type === "poll" ? 160 : 500}
        />
        <button>{label}</button>
      </form>
    );
  }
  return (
    <aside>
      <h2>People · {people.length}</h2>
      {self && !self.host && (
        <div>
          <button onClick={() => send("hand")}>
            {self.hand ? "Lower hand" : "Raise hand"}
          </button>
          {!self.screen && (
            <button onClick={() => send("request")}>
              {self.request ? "Cancel request" : "Request screen share"}
            </button>
          )}
        </div>
      )}
      {people.map((p) => (
        <div className="person" key={p.uid}>
          <strong>{p.name}</strong> {p.host ? "· Teacher" : ""}
          {p.hand ? " · Hand raised" : ""}
          {p.request ? " · Wants to share" : ""}
          {self?.host && !p.host && (
            <div>
              {p.hand && (
                <button onClick={() => send("lower", p.uid)}>Lower hand</button>
              )}
              {p.request && (
                <>
                  <button onClick={() => send("allow", p.uid)}>
                    Allow sharing
                  </button>
                  <button onClick={() => send("deny", p.uid)}>Decline</button>
                </>
              )}
              {p.screen && (
                <button onClick={() => send("revoke", p.uid)}>
                  Revoke sharing
                </button>
              )}
              <button onClick={() => send("mute", p.uid)}>Mute mic</button>
              <button
                onClick={() =>
                  confirm("Remove this student for the rest of class?") &&
                  send("remove", p.uid)
                }
              >
                Remove
              </button>
            </div>
          )}
        </div>
      ))}
      <h2>Quick poll</h2>
      {poll && (
        <div>
          <p>{poll.question}</p>
          {["Yes", "No"].map((label, i) => (
            <button
              key={label}
              disabled={self?.host || poll.closed}
              aria-pressed={choice === i}
              onClick={() => {
                send("vote", i);
                select(i);
              }}
            >
              {label} · {poll.counts[i]}
            </button>
          ))}
          {poll.closed
            ? "Closed"
            : self?.host && (
                <button onClick={() => send("close")}>Close poll</button>
              )}
        </div>
      )}
      {self?.host && (!poll || poll.closed) && field("poll", "Ask")}
      {!poll && !self?.host && <p>No poll yet</p>}
      <h2>Class chat</h2>
      <div role="log">
        {messages.map((m, i) => (
          <p key={i}>
            <strong>
              {m.name}
              {m.host ? " (teacher)" : ""}
            </strong>{" "}
            {m.text}
          </p>
        ))}
      </div>
      {field("chat", "Send")}
    </aside>
  );
}
