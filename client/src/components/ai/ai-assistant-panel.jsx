import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  askCourseAssistantService,
  clearAiChatHistoryService,
  fetchAiChatHistoryService,
  reportAiMessageService,
} from "@/services/ai";
import { useCallback, useEffect, useState } from "react";

const MODES = [
  { value: "chat", label: "Ask course" },
  { value: "explain_simple", label: "Explain simply" },
  { value: "examples", label: "Examples" },
  { value: "practice", label: "Practice" },
  { value: "review", label: "Review" },
];

function aiStatus(error) {
  const code = error?.code || "";
  if (code === "AI_QUOTA_EXCEEDED") return { tone: "warning", text: "Daily AI limit reached. Please try again tomorrow." };
  if (code === "AI_NOT_CONFIGURED" || code === "AI_PROVIDER_UNAVAILABLE" || code === "AI_TIMEOUT") return { tone: "warning", text: "AI is temporarily unavailable. Course content remains available." };
  if (code === "AI_MODERATION") return { tone: "warning", text: "This request was blocked by content safety rules." };
  if (code === "ENROLLMENT_REQUIRED" || code === "FORBIDDEN") return { tone: "danger", text: "You do not have access to this course assistant." };
  return { tone: "danger", text: error?.message || "The AI assistant could not complete this request." };
}

export default function AiAssistantPanel({ courseId, lessonId = "" }) {
  const [mode, setMode] = useState("chat");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const loadHistory = useCallback(async () => {
    if (!courseId) return;
    try {
      const response = await fetchAiChatHistoryService(courseId);
      if (response?.success) setMessages(response.data || []);
    } catch {
      // History is non-critical.
    }
  }, [courseId]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  async function handleAsk(event) {
    event.preventDefault();
    if (!courseId || question.trim().length < 3 || loading) return;
    const asked = question.trim();
    setQuestion("");
    setStatus(null);
    setLoading(true);
    setMessages((current) => [...current, { role: "user", content: asked }]);
    try {
      const response = await askCourseAssistantService(courseId, { question: asked, lessonId, mode });
      if (!response?.success) throw Object.assign(new Error(response?.message || "AI request failed"), { code: response?.code });
      const answer = response.data;
      setMessages((current) => [...current, {
        role: "assistant",
        content: answer.answer,
        citations: answer.citations || [],
        sourceIds: answer.sourceIds || [],
        insufficientContext: answer.insufficientContext,
        refused: answer.refused,
        messageId: answer.message?._id,
      }]);
    } catch (error) {
      setMessages((current) => current.slice(0, -1));
      setStatus(aiStatus(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleClear() {
    if (!courseId) return;
    setStatus(null);
    try {
      await clearAiChatHistoryService(courseId);
      setMessages([]);
    } catch (error) {
      setStatus(aiStatus(error));
    }
  }

  async function handleReport(message) {
    if (!message?.messageId || !courseId) return;
    const reason = window.prompt("Why are you reporting this answer?");
    if (!reason || reason.trim().length < 3) return;
    try {
      await reportAiMessageService(courseId, message.messageId, reason.trim());
      setStatus({ tone: "success", text: "Thank you. The answer was reported for review." });
    } catch (error) {
      setStatus(aiStatus(error));
    }
  }

  return (
    <div className="flex h-full flex-col gap-3 p-3 text-slate-100">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">AI study assistant</h3>
          <p className="text-[11px] text-slate-400">Answers use enrolled course sources only.</p>
        </div>
        <Button variant="ghost" size="sm" className="text-xs text-slate-300" onClick={handleClear} disabled={loading}>
          Clear
        </Button>
      </div>

      {status && (
        <div className={`rounded-md border px-3 py-2 text-xs ${
          status.tone === "warning" ? "border-amber-800 bg-amber-950/40 text-amber-100"
            : status.tone === "success" ? "border-emerald-800 bg-emerald-950/40 text-emerald-100"
              : "border-red-900 bg-red-950/40 text-red-100"
        }`}>
          {status.text}
        </div>
      )}

      <ScrollArea className="flex-1 rounded-md border border-slate-700 bg-slate-900/40">
        <div className="space-y-3 p-3">
          {messages.length === 0 && (
            <p className="text-xs text-slate-400">Ask a question about this course. AI answers may be incomplete.</p>
          )}
          {messages.map((message, index) => (
            <div key={message._id || `${message.role}-${index}`} className={`rounded-md p-2 text-xs ${message.role === "user" ? "bg-slate-700" : "bg-slate-800"}`}>
              <p className="mb-1 font-semibold text-slate-300">{message.role === "user" ? "You" : "Assistant"}</p>
              <p className="whitespace-pre-wrap text-slate-100">{message.content}</p>
              {message.insufficientContext && (
                <p className="mt-2 text-[11px] text-amber-300">Insufficient course context.</p>
              )}
              {Array.isArray(message.citations) && message.citations.length > 0 && (
                <div className="mt-2 border-t border-slate-700 pt-2 text-[11px] text-slate-300">
                  <p className="font-semibold">Sources</p>
                  {message.citations.map((citation) => (
                    <p key={`${citation.sourceId}-${citation.chunkIndex}`} className="truncate">
                      {citation.sourceId} · {citation.title}
                    </p>
                  ))}
                </div>
              )}
              {message.role === "assistant" && message.messageId && (
                <Button variant="ghost" size="sm" className="mt-1 h-6 px-2 text-[11px] text-slate-400" onClick={() => handleReport(message)}>
                  Report
                </Button>
              )}
            </div>
          ))}
          {loading && <p className="text-xs text-slate-400">AI is thinking...</p>}
        </div>
      </ScrollArea>

      <form onSubmit={handleAsk} className="space-y-2">
        <select
          value={mode}
          onChange={(event) => setMode(event.target.value)}
          className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-slate-100"
          aria-label="AI study mode"
        >
          {MODES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about this course"
          rows={3}
          className="w-full resize-none rounded-md border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-slate-100 placeholder:text-slate-500"
        />
        <Button type="submit" className="w-full bg-slate-700 text-white hover:bg-slate-600" disabled={loading || question.trim().length < 3}>
          {loading ? "Loading..." : "Ask"}
        </Button>
      </form>
    </div>
  );
}
