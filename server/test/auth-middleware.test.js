const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");

test("authenticate rejects missing bearer credentials", () => {
  const req = { headers: {} };
  let statusCode;
  const res = {
    status(code) { statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
  authenticate(req, res, () => assert.fail("next should not be called"));
  assert.equal(statusCode, 401);
});

test("authenticate accepts a valid signed token", () => {
  const token = jwt.sign({ _id: "1", role: "student" }, process.env.JWT_SECRET || "development-only-secret");
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = {};
  let called = false;
  authenticate(req, res, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.user.role, "student");
});

test("authorize rejects a role outside the allowed set", () => {
  const req = { user: { role: "student" } };
  let statusCode;
  const res = {
    status(code) { statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
  authorize("instructor", "admin")(req, res, () => assert.fail("next should not be called"));
  assert.equal(statusCode, 403);
});
