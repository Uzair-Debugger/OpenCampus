const test = require("node:test");
const assert = require("node:assert/strict");
const { permission, ticket } = require("../live/media");
const { TrackSource, TokenVerifier } = require("livekit-server-sdk");
const { access } = require("../live/access");
const Session = require("../models/LiveSession");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const interactions = require("../live/interactions");
const id = "0123456789abcdef01234567";
test("student grant omits screen and room management, scoped to one identity", async () => {
  Object.assign(process.env, {
    LIVEKIT_URL: "ws://localhost:7880",
    LIVEKIT_API_KEY: "test",
    LIVEKIT_API_SECRET: "x".repeat(32),
  });
  const { token } = await ticket(id, { _id: "user1", userName: "Test" }, false);
  const claims = await new TokenVerifier("test", "x".repeat(32)).verify(token);
  assert.equal(claims.sub, "user1");
  assert.equal(claims.video.room, id);
  assert.equal(claims.video.roomJoin, true);
  assert.ok(!claims.video.roomAdmin);
  assert.deepEqual(claims.video.canPublishSources, ["camera", "microphone"]);
  assert.ok(
    permission(true).canPublishSources.includes(TrackSource.SCREEN_SHARE),
  );
});
test("course access binds host to owner and checks enrollment status", async (t) => {
  t.mock.method(Session, "findById", () => ({
    lean: () => ({ courseId: id }),
  }));
  t.mock.method(Course, "findById", () => ({
    select: () => ({
      lean: () => ({ instructorId: "teacher", status: "published" }),
    }),
  }));
  t.mock.method(
    Enrollment,
    "exists",
    (q) =>
      q.userId === "student" &&
      q.status.$in.includes("active") &&
      !q.status.$in.includes("cancelled"),
  );
  assert.equal(
    (await access({ _id: "teacher", role: "instructor" }, id, true)).host,
    true,
  );
  assert.equal(
    (await access({ _id: "student", role: "student" }, id)).host,
    false,
  );
  await assert.rejects(access({ _id: "other", role: "instructor" }, id, true));
  await assert.rejects(access({ _id: "outsider", role: "student" }, id));
  await assert.rejects(access({ _id: "student", role: "student" }, id, true));
  await assert.rejects(
    access({ _id: "teacher", role: "instructor" }, "bad id"),
  );
});
test("students cannot grant sharing or start polls, voting twice replaces the first vote", async () => {
  const group = { members: new Map() },
    events = [];
  const io = {
    to: () => ({ emit: (type, data) => events.push([type, data]) }),
  };
  function connect(uid, host) {
    let act;
    const member = { uid, host };
    group.members.set(uid, member);
    const socket = {
      data: { uid, host, id },
      on: (_, fn) => (act = fn),
      emit: () => {},
    };
    interactions({ io, socket, member, group, broadcast: () => {} });
    return (type, value) => act({ type, value });
  }
  const host = connect("teacher", true),
    student = connect("learner", false);
  await student("request");
  await student("allow", "learner");
  assert.ok(!group.members.get("learner").screen);
  await student("poll", "Bad poll");
  assert.equal(group.question, undefined);
  await host("poll", "Ready?");
  await student("vote", 0);
  await student("vote", 1);
  assert.deepEqual(events.at(-1)[1].counts, [0, 1]);
  await host("close");
  await student("vote", 0);
  assert.deepEqual(events.at(-1)[1].counts, [0, 1]);
  await student("chat", "a".repeat(900));
  assert.equal(group.chat[0].text.length, 500);
});
