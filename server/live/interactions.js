const { permission, service } = require("./media");
const { TrackSource } = require("livekit-server-sdk");
const Session = require("../models/LiveSession");
function interactions({ socket, io, group, member, broadcast }) {
  const { uid, host, id } = socket.data;
  const room = io.to(id);
  const sendPoll = () => {
    const counts = [0, 0];
    for (const vote of group.votes.values()) counts[vote]++;
    room.emit("poll", {
      question: group.question,
      counts,
      closed: group.closed,
    });
  };
  if (group.question) sendPoll();
  socket.emit("history", group.chat || []);
  let credits = 20,
    last = Date.now();
  socket.on("action", async (input) => {
    const now = Date.now();
    credits = Math.min(20, credits + (now - last) / 500);
    last = now;
    if (credits < 1 || !input || typeof input !== "object") return;
    credits--;
    const { type, value } = input;
    const text = typeof value === "string" ? value.trim().slice(0, 500) : "";
    try {
      if (type === "recording" && host) {
        member.recording = value === true;
        broadcast();
        return;
      }
      if (type === "hand" && !host) member.hand = !member.hand;
      else if (type === "request" && !host && !member.screen)
        member.request = !member.request;
      else if (type === "chat" && text) {
        const msg = { name: member.name, text, host };
        group.chat = [...(group.chat || []), msg].slice(-50);
        room.emit("message", msg);
        return;
      } else if (type === "poll" && host && text) {
        group.question = text.slice(0, 160);
        group.votes = new Map();
        group.closed = false;
        return sendPoll();
      } else if (type === "close" && host && group.question) {
        group.closed = true;
        return sendPoll();
      } else if (
        type === "vote" &&
        !host &&
        group.question &&
        !group.closed &&
        [0, 1].includes(value)
      ) {
        group.votes.set(uid, value);
        return sendPoll();
      } else if (host) {
        const target = group.members.get(value);
        if (!target || target.host) return;
        if (type === "lower") target.hand = false;
        else if (type === "deny") target.request = false;
        else if (
          (type === "allow" && target.request) ||
          (type === "revoke" && target.screen)
        ) {
          const grant = type === "allow";
          await service().updateParticipant(id, value, {
            permission: permission(grant),
          });
          target.screen = grant;
          target.request = false;
        } else if (type === "mute") {
          const participant = await service().getParticipant(id, value);
          const mic = participant.tracks.find(
            (t) => t.source === TrackSource.MICROPHONE,
          );
          if (mic) await service().mutePublishedTrack(id, value, mic.sid, true);
          else socket.emit("notice", "Microphone is already off.");
          return;
        } else if (type === "remove") {
          await Session.updateOne(
            { _id: id },
            { $addToSet: { removed: value } },
          );
          io.sockets.sockets.get(target.socket)?.disconnect(true);
          await service().removeParticipant(id, value);
          return;
        } else return;
      } else return;
      broadcast();
    } catch {
      socket.emit(
        "notice",
        "Classroom action failed. Check participant connection.",
      );
    }
  });
}
module.exports = interactions;
