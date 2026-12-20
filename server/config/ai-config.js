function getAiConfig() {
  const provider = String(process.env.AI_PROVIDER || "").trim().toLowerCase();
  const apiKey = String(process.env.AI_API_KEY || "").trim();
  const model = String(process.env.AI_MODEL || "").trim();
  const embeddingModel = String(process.env.AI_EMBEDDING_MODEL || "").trim();
  const baseUrl = String(process.env.AI_BASE_URL || "").trim().replace(/\/$/, "");
  const timeoutMs = Math.max(1000, Number(process.env.AI_TIMEOUT_MS || 20000));
  const maxRetries = Math.min(3, Math.max(0, Number(process.env.AI_MAX_RETRIES || 1)));
  const maxInputChars = Math.max(500, Number(process.env.AI_MAX_INPUT_CHARS || 12000));
  const maxOutputTokens = Math.max(64, Number(process.env.AI_MAX_OUTPUT_TOKENS || 800));
  const dailyUserLimit = Math.max(1, Number(process.env.AI_DAILY_USER_LIMIT || 40));
  const dailyCourseLimit = Math.max(1, Number(process.env.AI_DAILY_COURSE_LIMIT || 200));
  const embeddingDimensions = Math.max(0, Number(process.env.AI_EMBEDDING_DIMENSIONS || 0));
  return {
    provider,
    apiKey,
    model,
    embeddingModel,
    baseUrl,
    timeoutMs,
    maxRetries,
    maxInputChars,
    maxOutputTokens,
    dailyUserLimit,
    dailyCourseLimit,
    embeddingDimensions,
    enabled: Boolean(provider && apiKey && model),
    embeddingsEnabled: Boolean(provider && apiKey && embeddingModel),
  };
}

module.exports = { getAiConfig };
