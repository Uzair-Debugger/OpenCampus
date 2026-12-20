const { getAiConfig } = require("../../config/ai-config");

class AiProviderError extends Error {
  constructor(message, { code = "AI_PROVIDER_ERROR", status = 502, details = [], retryable = false } = {}) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryable = retryable;
  }
}

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

function sanitizeErrorMessage(message) {
  return String(message || "AI provider request failed")
    .replace(/sk-[a-zA-Z0-9]+/g, "[redacted]")
    .replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]")
    .slice(0, 500);
}

function extractJsonObject(text) {
  const raw = String(text || "").trim();
  if (!raw) throw new AiProviderError("Provider returned empty output", { code: "AI_INVALID_OUTPUT", status: 502 });
  try { return JSON.parse(raw); } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try { return JSON.parse(raw.slice(start, end + 1)); } catch { /* fallthrough */ }
    }
    throw new AiProviderError("Provider returned invalid JSON", { code: "AI_INVALID_OUTPUT", status: 502 });
  }
}

function validateSchema(value, schema, path = "root") {
  const errors = [];
  if (!schema) return errors;
  if (schema.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) { errors.push({ path, message: "Expected object" }); return errors; }
    for (const key of schema.required || []) { if (!(key in value)) errors.push({ path: `${path}.${key}`, message: "Required" }); }
    for (const [key, childSchema] of Object.entries(schema.properties || {})) {
      if (key in value) errors.push(...validateSchema(value[key], childSchema, `${path}.${key}`));
    }
    return errors;
  }
  if (schema.type === "array") {
    if (!Array.isArray(value)) { errors.push({ path, message: "Expected array" }); return errors; }
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push({ path, message: `Expected at least ${schema.minItems} items` });
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push({ path, message: `Expected at most ${schema.maxItems} items` });
    if (schema.items) value.forEach((item, index) => errors.push(...validateSchema(item, schema.items, `${path}[${index}]`)));
    return errors;
  }
  if (schema.type === "string") {
    if (typeof value !== "string") errors.push({ path, message: "Expected string" });
    else {
      if (schema.minLength !== undefined && value.length < schema.minLength) errors.push({ path, message: `Expected min length ${schema.minLength}` });
      if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push({ path, message: `Expected max length ${schema.maxLength}` });
      if (schema.enum && !schema.enum.includes(value)) errors.push({ path, message: "Invalid value" });
    }
    return errors;
  }
  if (schema.type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) errors.push({ path, message: "Expected number" });
    else {
      if (schema.minimum !== undefined && value < schema.minimum) errors.push({ path, message: `Expected >= ${schema.minimum}` });
      if (schema.maximum !== undefined && value > schema.maximum) errors.push({ path, message: `Expected <= ${schema.maximum}` });
    }
    return errors;
  }
  if (schema.type === "boolean") { if (typeof value !== "boolean") errors.push({ path, message: "Expected boolean" }); return errors; }
  return errors;
}

async function callOpenAiCompatible({ messages, responseFormat, temperature = 0.2 }) {
  const config = getAiConfig();
  if (!config.enabled) throw new AiProviderError("AI provider is not configured", { code: "AI_NOT_CONFIGURED", status: 503 });
  if (config.provider !== "openai-compatible") throw new AiProviderError(`Unsupported AI provider: ${config.provider}`, { code: "AI_PROVIDER_UNSUPPORTED", status: 501 });

  const url = `${config.baseUrl || "https://api.openai.com/v1"}/chat/completions`;
  const body = { model: config.model, messages, temperature, max_tokens: config.maxOutputTokens };
  if (responseFormat === "json") body.response_format = { type: "json_object" };

  let lastError;
  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
    const started = Date.now();
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const latencyMs = Date.now() - started;
      const text = await response.text();
      let payload; try { payload = text ? JSON.parse(text) : {}; } catch { payload = { raw: text }; }
      if (!response.ok) {
        const rawMessage = String(payload?.error?.message || payload?.message || `Provider HTTP ${response.status}`);
        const moderation = /moderation|content policy|safety( filter| violation)?|blocked by policy/i.test(rawMessage);
        const message = sanitizeErrorMessage(rawMessage);
        const code = moderation ? "AI_MODERATION"
          : response.status === 401 || response.status === 403 ? "AI_PROVIDER_AUTH"
          : response.status === 429 ? "AI_PROVIDER_QUOTA"
          : response.status >= 500 ? "AI_PROVIDER_UNAVAILABLE" : "AI_PROVIDER_ERROR";
        const err = new AiProviderError(message, {
          code,
          status: moderation ? 400 : (response.status === 429 ? 429 : (response.status >= 500 ? 503 : 502)),
          retryable: !moderation && (response.status === 429 || response.status >= 500),
        });
        err.latencyMs = latencyMs; err.usage = payload?.usage; throw err;
      }
      const choice = payload?.choices?.[0] || {};
      if (choice?.finish_reason === "content_filter" || payload?.error?.code === "content_policy_violation") {
        throw new AiProviderError("The provider blocked this request by content policy", { code: "AI_MODERATION", status: 400, retryable: false });
      }
      const content = choice?.message?.content;
      const contentText = Array.isArray(content) ? content.map((p) => (typeof p === "string" ? p : p?.text || "")).join("\n") : String(content || "");
      return {
        text: contentText,
        usage: { promptTokens: Number(payload?.usage?.prompt_tokens || 0), completionTokens: Number(payload?.usage?.completion_tokens || 0), totalTokens: Number(payload?.usage?.total_tokens || 0) },
        latencyMs, model: payload?.model || config.model, provider: config.provider, rawId: payload?.id || "",
      };
    } catch (error) {
      const latencyMs = Date.now() - started;
      if (error?.name === "AbortError") { lastError = new AiProviderError("AI provider request timed out", { code: "AI_TIMEOUT", status: 504, retryable: true }); lastError.latencyMs = latencyMs; }
      else if (error instanceof AiProviderError) { lastError = error; if (!lastError.latencyMs) lastError.latencyMs = latencyMs; }
      else { lastError = new AiProviderError(sanitizeErrorMessage(error.message), { code: "AI_PROVIDER_ERROR", status: 502, retryable: true }); lastError.latencyMs = latencyMs; }
      if (attempt < config.maxRetries && lastError.retryable) { await sleep(300 * (attempt + 1)); continue; }
      throw lastError;
    } finally { clearTimeout(timeout); }
  }
  throw lastError || new AiProviderError("AI provider request failed");
}

async function generateText({ system, user, temperature = 0.2 }) {
  return callOpenAiCompatible({ messages: [{ role: "system", content: system }, { role: "user", content: user }], temperature });
}

async function generateStructured({ system, user, schema, temperature = 0.1 }) {
  const result = await callOpenAiCompatible({
    messages: [{ role: "system", content: `${system}\nReturn only valid JSON. No markdown fences.` }, { role: "user", content: user }],
    responseFormat: "json", temperature,
  });
  const parsed = extractJsonObject(result.text);
  const errors = validateSchema(parsed, schema);
  if (errors.length) throw new AiProviderError("Provider returned schema-invalid JSON", { code: "AI_INVALID_OUTPUT", status: 502, details: errors.slice(0, 20) });
  return { ...result, data: parsed };
}

async function createEmbedding(input) {
  const config = getAiConfig();
  if (!config.embeddingsEnabled) throw new AiProviderError("AI embeddings are not configured", { code: "AI_EMBEDDINGS_NOT_CONFIGURED", status: 503 });
  const url = `${config.baseUrl || "https://api.openai.com/v1"}/embeddings`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const started = Date.now();
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({ model: config.embeddingModel, input: String(input || "").slice(0, 8000) }),
      signal: controller.signal,
    });
    const text = await response.text();
    let payload; try { payload = text ? JSON.parse(text) : {}; } catch { payload = {}; }
    if (!response.ok) throw new AiProviderError(sanitizeErrorMessage(payload?.error?.message || `Provider HTTP ${response.status}`), { code: response.status === 429 ? "AI_PROVIDER_QUOTA" : "AI_PROVIDER_ERROR", status: response.status === 429 ? 429 : 502, retryable: response.status >= 500 || response.status === 429 });
    const embedding = payload?.data?.[0]?.embedding;
    if (!Array.isArray(embedding)) throw new AiProviderError("Invalid embedding response", { code: "AI_INVALID_OUTPUT", status: 502 });
    return { embedding, usage: { promptTokens: Number(payload?.usage?.prompt_tokens || 0), completionTokens: 0, totalTokens: Number(payload?.usage?.total_tokens || 0) }, latencyMs: Date.now() - started, model: payload?.model || config.embeddingModel, provider: config.provider };
  } catch (error) {
    if (error instanceof AiProviderError) throw error;
    if (error?.name === "AbortError") throw new AiProviderError("Embedding request timed out", { code: "AI_TIMEOUT", status: 504, retryable: true });
    throw new AiProviderError(sanitizeErrorMessage(error.message), { code: "AI_PROVIDER_ERROR", status: 502, retryable: true });
  } finally { clearTimeout(timeout); }
}

module.exports = { AiProviderError, generateText, generateStructured, createEmbedding, validateSchema };
