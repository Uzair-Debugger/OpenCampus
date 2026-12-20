const assert = require("node:assert/strict");
const http = require("node:http");
const test = require("node:test");

const adapter = require("../services/ai/provider-adapter");
const { getAiConfig } = require("../config/ai-config");

function withProviderConfig(overrides, fn) {
  const keys = ["AI_PROVIDER", "AI_API_KEY", "AI_MODEL", "AI_BASE_URL", "AI_TIMEOUT_MS", "AI_MAX_RETRIES", "AI_MAX_OUTPUT_TOKENS"];
  const original = {};
  for (const key of keys) original[key] = process.env[key];
  Object.assign(process.env, {
    AI_PROVIDER: "openai-compatible",
    AI_API_KEY: "sk-test-secret-123",
    AI_MODEL: "unit-test-model",
    AI_BASE_URL: "",
    AI_TIMEOUT_MS: "400",
    AI_MAX_RETRIES: "0",
    AI_MAX_OUTPUT_TOKENS: "256",
    ...overrides,
  });
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of keys) {
        if (original[key] === undefined) delete process.env[key];
        else process.env[key] = original[key];
      }
    });
}

function startServer(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function closeServer(server) {
  server.closeAllConnections?.();
  return new Promise((resolve) => server.close(resolve));
}

function chatPayload(content, usage = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }) {
  return JSON.stringify({ id: "chatcmpl-test", model: "unit-test-model", choices: [{ message: { role: "assistant", content } }], usage });
}

test("provider adapter validates structured output schema", () => {
  assert.equal(adapter.validateSchema({ title: "ok", items: [1] }, {
    type: "object", required: ["title", "items"], properties: { title: { type: "string" }, items: { type: "array", minItems: 1 } },
  }).length, 0);
  const errors = adapter.validateSchema({ title: "ok", items: [] }, {
    type: "object", required: ["title", "items"], properties: { title: { type: "string" }, items: { type: "array", minItems: 1 } },
  });
  assert.ok(errors.some((e) => e.path.endsWith("items")));
});

test("provider adapter rejects invalid JSON from provider", async () => {
  const { server, baseUrl } = await startServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(chatPayload("not json at all"));
  });
  await withProviderConfig({ AI_BASE_URL: baseUrl }, async () => {
    await assert.rejects(
      adapter.generateStructured({ system: "s", user: "u", schema: { type: "object", required: ["title"], properties: { title: { type: "string" } } } }),
      { code: "AI_INVALID_OUTPUT" }
    );
  });
  await closeServer(server);
});

test("provider adapter redacts secrets in provider error messages", async () => {
  const { server, baseUrl } = await startServer((req, res) => {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "failed with sk-leaked-secret-999 and Bearer abc123" } }));
  });
  await withProviderConfig({ AI_BASE_URL: baseUrl }, async () => {
    const error = await adapter.generateText({ system: "s", user: "u" }).catch((e) => e);
    assert.ok(error instanceof Error);
    assert.ok(!error.message.includes("sk-leaked-secret-999"));
    assert.ok(!error.message.includes("abc123"));
    assert.ok(error.message.includes("[redacted]"));
  });
  await closeServer(server);
});

test("provider adapter maps quota errors and retries server errors", async () => {
  let calls = 0;
  const { server, baseUrl } = await startServer((req, res) => {
    calls += 1;
    res.writeHead(429, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "rate limit" } }));
  });
  await withProviderConfig({ AI_BASE_URL: baseUrl, AI_MAX_RETRIES: "2" }, async () => {
    const error = await adapter.generateText({ system: "s", user: "u" }).catch((e) => e);
    assert.equal(error.code, "AI_PROVIDER_QUOTA");
    assert.equal(error.status, 429);
    assert.equal(calls, 3, "quota response should be retried per adapter policy");
  });
  await closeServer(server);
});

test("provider adapter times out without blocking caller", async () => {
  const { server, baseUrl } = await startServer(() => { /* never respond */ });
  await withProviderConfig({ AI_BASE_URL: baseUrl, AI_TIMEOUT_MS: "100", AI_MAX_RETRIES: "0" }, async () => {
    const started = Date.now();
    const error = await adapter.generateText({ system: "s", user: "u" }).catch((e) => e);
    assert.equal(error.code, "AI_TIMEOUT");
    assert.ok(Date.now() - started < 2000);
  });
  await closeServer(server);
});

test("provider adapter maps moderation blocks to a safe client code", async () => {
  const { server, baseUrl } = await startServer((req, res) => {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "request blocked by content policy" } }));
  });
  await withProviderConfig({ AI_BASE_URL: baseUrl, AI_MAX_RETRIES: "0" }, async () => {
    const error = await adapter.generateText({ system: "s", user: "u" }).catch((e) => e);
    assert.equal(error.code, "AI_MODERATION");
    assert.equal(error.status, 400);
    assert.equal(error.retryable, false);
  });
  await closeServer(server);
});

test("provider adapter maps finish_reason content_filter to moderation", async () => {
  const { server, baseUrl } = await startServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ finish_reason: "content_filter", message: { content: "" } }], usage: {} }));
  });
  await withProviderConfig({ AI_BASE_URL: baseUrl, AI_MAX_RETRIES: "0" }, async () => {
    const error = await adapter.generateText({ system: "s", user: "u" }).catch((e) => e);
    assert.equal(error.code, "AI_MODERATION");
    assert.equal(error.status, 400);
  });
  await closeServer(server);
});

test("AI config remains disabled without secrets", () => {
  const keys = ["AI_PROVIDER", "AI_API_KEY", "AI_MODEL"];
  const original = keys.map((k) => process.env[k]);
  delete process.env.AI_PROVIDER; delete process.env.AI_API_KEY; delete process.env.AI_MODEL;
  assert.equal(getAiConfig().enabled, false);
  keys.forEach((k, i) => { if (original[i] === undefined) delete process.env[k]; else process.env[k] = original[i]; });
});
