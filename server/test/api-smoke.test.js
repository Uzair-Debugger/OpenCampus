const test = require("node:test");
const assert = require("node:assert/strict");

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
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.status, "ok");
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
