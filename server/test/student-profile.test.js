const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/User");
const router = require("../routes/auth-routes");
const route = router.stack.find(layer => layer.route?.path === "/profile").route;
const save = route.stack.at(-1).handle;
const user = { _id: "current", role: "student" };
function response() {
  return {
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; },
  };
}

test("profile updates only the signed-in student's name", async t => {
  t.mock.method(User, "exists", async () => false);
  const update = t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
  const res = response();
  await save({ user, body: { _id: "other", userName: "  Ali  ", role: "admin", userEmail: "new@example.org" } }, res, assert.fail);
  assert.equal(res.code, 200);
  assert.deepEqual(update.mock.calls[0].arguments.slice(0,2), [
    { _id: "current", isActive: true, role: "student" },
    { $set: { userName: "Ali" } },
  ]);
});

test("profile rejects invalid and duplicate names", async t => {
  t.mock.method(User, "exists", async () => true);
  const update = t.mock.method(User, "updateOne", assert.fail);
  for (const userName of [" ", {}, "a".repeat(81), "Taken"]) {
    const res = response();
    await save({ user, body: { userName } }, res, assert.fail);
    assert.equal(res.code, userName === "Taken" ? 409 : 400);
  }
  assert.equal(update.mock.callCount(), 0);
});
