const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");
const User = require("../models/User");

process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-validation";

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

test("authenticate accepts a valid signed token", async () => {
  const originalFindById = User.findById;
  User.findById = () => ({
    select: async () => ({
      _id: "1",
      userName: "Test Student",
      userEmail: "student@example.com",
      role: "student",
      isActive: true,
    }),
  });
  const token = jwt.sign({ _id: "1" }, process.env.JWT_SECRET);
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = {};
  let called = false;
  await authenticate(req, res, () => { called = true; });
  User.findById = originalFindById;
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

test("authenticate rejects a disabled account", async () => {
  const originalFindById = User.findById;
  User.findById = () => ({
    select: async () => ({
      _id: "1",
      userName: "Disabled",
      userEmail: "disabled@example.com",
      role: "student",
      isActive: false,
    }),
  });
  const token = jwt.sign({ _id: "1" }, process.env.JWT_SECRET);
  const req = { headers: { authorization: `Bearer ${token}` } };
  let statusCode;
  const res = {
    status(code) { statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
  await authenticate(req, res, () => assert.fail("next should not be called"));
  User.findById = originalFindById;
  assert.equal(statusCode, 403);
  assert.equal(res.payload.code, "ACCOUNT_DISABLED");
});

test("authenticate rejects an invalid bearer token", async () => {
  const req = { headers: { authorization: "Bearer invalid-token" } };
  let statusCode;
  const res = {
    status(code) { statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
  await authenticate(req, res, () => assert.fail("next should not be called"));
  assert.equal(statusCode, 401);
  assert.equal(res.payload.code, "UNAUTHENTICATED");
});
