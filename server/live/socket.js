const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Visit = require("../models/LiveVisit");
const { access, reject } = require("./access");
const { ticket, service } = require("./media");
async function authorize(token, id) {
  const claims = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findOne({ _id: claims._id, isActive: true }).select(
    "role userName",
  );
  if (!user) reject("Sign in again.");
  const { session, host } = await access(user, id);
  if (
    await require("../models/LiveSession").exists({
      _id: id,
      removed: String(user._id),
    })
  )
    reject("Removed from class.");
  if (session.status !== "live") reject("This class is not live.");
  return { user, host };
}
function attach(server, app, origin) {
  const io = new Server(server, { cors: { origin }, maxHttpBufferSize: 12000 });
  const rooms = new Map();
  app.locals.closeLive = async (id) => {
    const group = rooms.get(id);
    if (group) {
      io.to(id).emit("ended");
      io.in(id).disconnectSockets(true);
      rooms.delete(id);
    }
    try {
      await service().deleteRoom(id);
    } catch (err) {
      if (err.status !== 404) console.warn("Check media room cleanup", id);
    }
  };
  io.use(async (socket, next) => {
    try {
      const { token, id } = socket.handshake.auth;
      if (typeof id !== "string" || !/^[0-9a-f]{24}$/.test(id)) throw Error();
      const { user, host } = await authorize(token, id);
      socket.data = {
        id,
        host,
        user,
        uid: String(user._id),
        media: await ticket(id, user, host),
      };
      next();
    } catch {
      next(
        new Error(
          "Cannot join. Check sign-in, course access and live server settings.",
        ),
      );
    }
  });
  io.on("connection", (socket) => {
    const { id, uid, host, user, media } = socket.data;
    const group = rooms.get(id) || { members: new Map() };
    rooms.set(id, group);
    const members = group.members;
    const member = {
      uid,
      name: user.userName,
      host,
      socket: socket.id,
      screen: host,
      hand: false,
      request: false,
    };
    const broadcast = () =>
      io.to(id).emit(
        "people",
        [...members.values()].map(({ socket, ...person }) => person),
      );
    if (members.has(uid)) {
      socket.emit("duplicate");
      socket.disconnect(true);
      return;
    }
    members.set(uid, member);
    socket.join(id);
    let visit,
      checking = false;
    const timer = setInterval(async () => {
      if (checking) return;
      checking = true;
      try {
        await authorize(socket.handshake.auth.token, id);
        if (visit)
          await Visit.updateOne({ _id: visit._id }, { lastSeen: new Date() });
      } catch {
        socket.disconnect(true);
      } finally {
        checking = false;
      }
    }, 30000);
    socket.on("disconnect", () => {
      clearInterval(timer);
      if (members.get(uid) !== member) return;
      members.delete(uid);
      broadcast();
      if (!members.size) rooms.delete(id);
      if (visit)
        Visit.updateOne({ _id: visit._id }, { leftAt: new Date() }).catch(
          () => {},
        );
    });
    socket.once("present", async () => {
      try {
        if (!host) {
          visit = await Visit.create({
            userId: uid,
            sessionId: id,
            name: member.name,
            joinedAt: new Date(),
            lastSeen: new Date(),
          });
          if (!socket.connected)
            await Visit.updateOne({ _id: visit._id }, { leftAt: new Date() });
        }
      } catch {
        socket.emit("notice", "Attendance could not be saved.");
      }
    });
    require("./interactions")({ socket, io, group, member, broadcast });
    socket.emit("ticket", media);
    broadcast();
  });
  return io;
}
module.exports = { attach, authorize };
