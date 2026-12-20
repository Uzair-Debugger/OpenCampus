import axiosInstance from "@/api/axiosInstance";

async function request(path, options = {}) {
  try {
    const { data } = await (options.method
      ? axiosInstance.request({ url: path, ...options })
      : axiosInstance.get(path));
    return data;
  } catch (error) {
    const code = error?.response?.data?.code || "NETWORK_ERROR";
    const aiError = new Error(error?.response?.data?.message || "AI request failed");
    aiError.code = code;
    aiError.status = error?.response?.status || 0;
    aiError.details = error?.response?.data?.details;
    throw aiError;
  }
}

export async function askCourseAssistantService(courseId, payload) {
  return request(`/api/ai/courses/${courseId}/chat`, { method: "post", data: payload });
}

export async function fetchAiChatHistoryService(courseId, limit = 30) {
  return request(`/api/ai/courses/${courseId}/chat/history?limit=${limit}`);
}

export async function clearAiChatHistoryService(courseId) {
  return request(`/api/ai/courses/${courseId}/chat/history`, { method: "delete" });
}

export async function reportAiMessageService(courseId, messageId, reason) {
  return request(`/api/ai/courses/${courseId}/chat/${messageId}/report`, { method: "post", data: { reason } });
}

export async function generateAiSummaryService(courseId, payload) {
  return request(`/api/ai/courses/${courseId}/summaries`, { method: "post", data: payload });
}

export async function generateAiQuizDraftService(courseId, payload) {
  return request(`/api/ai/courses/${courseId}/quiz-drafts`, { method: "post", data: payload });
}

export async function generateAiCourseDraftService(courseId, kind, payload) {
  return request(`/api/ai/courses/${courseId}/drafts/${kind}`, { method: "post", data: payload });
}

export async function generateAiFlashcardsService(courseId, payload) {
  return request(`/api/ai/courses/${courseId}/flashcards`, { method: "post", data: payload });
}

export async function fetchAiDraftsService(courseId) {
  return request(`/api/ai/courses/${courseId}/drafts`);
}

export async function reviewAiDraftService(courseId, draftId, action, note = "") {
  return request(`/api/ai/courses/${courseId}/drafts/${draftId}/review`, { method: "patch", data: { action, note } });
}

export async function searchCoursesAiService(params = {}) {
  const query = new URLSearchParams(params).toString();
  return request(`/api/ai/search${query ? `?${query}` : ""}`);
}

export async function fetchRecommendationsService(limit = 6) {
  return request(`/api/ai/recommendations?limit=${limit}`);
}
