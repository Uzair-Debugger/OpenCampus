const assert = require("node:assert/strict");
const test = require("node:test");

process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/lms-test";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-validation";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.NODE_ENV = "test";

const app = require("../server");

test("AI endpoints reject unauthenticated access without calling a provider", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/ai`;
  const requests = [
    { method: "POST", path: "/courses/507f1f77bcf86cd799439011/chat" },
    { method: "GET", path: "/courses/507f1f77bcf86cd799439011/chat/history" },
    { method: "POST", path: "/courses/507f1f77bcf86cd799439011/summaries" },
    { method: "GET", path: "/search?q=react" },
    { method: "GET", path: "/recommendations" },
  ];
  for (const request of requests) {
    const response = await fetch(`${baseUrl}${request.path}`, { method: request.method });
    assert.equal(response.status, 401, `${request.method} ${request.path} should require auth`);
    const body = await response.json();
    assert.equal(body.code, "UNAUTHENTICATED");
  }
  await new Promise((resolve) => server.close(resolve));
});
