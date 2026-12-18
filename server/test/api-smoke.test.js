const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Certificate = require("../models/Certificate");

process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/lms-test";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-validation";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.NODE_ENV = "test";

const app = require("../server");

test("health endpoint returns service status", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;

  const response = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("etag"), null);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.status, "ok");

  const conditionalResponse = await fetch(`http://127.0.0.1:${port}/health`, {
    headers: { "If-None-Match": '"stale-validator"' },
  });
  assert.equal(conditionalResponse.status, 200);
  await new Promise((resolve) => server.close(resolve));
});

test("protected auth check rejects missing bearer token", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;

  const response = await fetch(`http://127.0.0.1:${port}/auth/check-auth`);
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.code, "UNAUTHENTICATED");
  await new Promise((resolve) => server.close(resolve));
});

test("assessment authoring, submission, and grading endpoints reject unauthenticated requests", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const requests = [
    fetch(`${baseUrl}/courses/507f1f77bcf86cd799439011/assignments`, { method: "POST" }),
    fetch(`${baseUrl}/assignments/507f1f77bcf86cd799439011/submissions`, { method: "POST" }),
    fetch(`${baseUrl}/courses/507f1f77bcf86cd799439011/quizzes`, { method: "POST" }),
    fetch(`${baseUrl}/quizzes/507f1f77bcf86cd799439011/start`, { method: "POST" }),
    fetch(`${baseUrl}/quizzes/507f1f77bcf86cd799439011/release-results`, { method: "PATCH" }),
    fetch(`${baseUrl}/submissions/507f1f77bcf86cd799439011/grade`, { method: "PATCH" }),
  ];
  const responses = await Promise.all(requests);
  assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401, 401, 401]);
  await new Promise((resolve) => server.close(resolve));
});

test("private certificate routes require auth while public verification remains available", async () => {
  const originalFindOne = Certificate.findOne;
  Certificate.findOne = () => ({ select: () => ({ lean: async () => null }) });
  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/certificates`;

    const [privateResponse, publicResponse] = await Promise.all([
      fetch(`${baseUrl}/mine`),
      fetch(`${baseUrl}/OC-2026-AAAAAAAAAAAAAAAA/verify`),
    ]);
    assert.equal(privateResponse.status, 401);
    assert.equal((await privateResponse.json()).code, "UNAUTHENTICATED");
    assert.equal(publicResponse.status, 404);
    assert.equal((await publicResponse.json()).code, "NOT_FOUND");
  } finally {
    Certificate.findOne = originalFindOne;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("certificate ownership routes reject authenticated non-students", async () => {
  const originalFindById = User.findById;
  User.findById = () => ({
    select: async () => ({
      _id: "507f1f77bcf86cd799439011",
      userName: "Instructor",
      userEmail: "instructor@example.test",
      role: "instructor",
      isActive: true,
    }),
  });
  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const token = jwt.sign({ _id: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET);
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/certificates/mine`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "FORBIDDEN");
  } finally {
    User.findById = originalFindById;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("registration rejects admin role and invalid input", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;

  const response = await fetch(`http://127.0.0.1:${port}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userName: "Admin Attempt",
      userEmail: "not-an-email",
      password: "short",
      role: "admin",
    }),
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.code, "VALIDATION_ERROR");
  await new Promise((resolve) => server.close(resolve));
});

test("unknown route uses stable not-found response", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const port = server.address().port;

  const response = await fetch(`http://127.0.0.1:${port}/does-not-exist`);
  assert.equal(response.status, 404);
  const body = await response.json();
  assert.equal(body.code, "NOT_FOUND");
  await new Promise((resolve) => server.close(resolve));
});
