import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import {
  createCourseDiscussionService,
  createCourseReviewService,
  createDiscussionMessageService,
  fetchCourseDiscussionsService,
  fetchCourseReviewsService,
  fetchDiscussionMessagesService,
  reportCourseReviewService,
} from "@/services";
export default function Community({ enrolled, participate }) {
  const [reviewsData, setReviewsData] = useState({
    reviews: [],
    summary: { average: 0, count: 0 },
  });
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [reviewMessage, setReviewMessage] = useState("");
  const [threads, setThreads] = useState([]);
  const [threadForm, setThreadForm] = useState({ title: "", body: "" });
  const [selectedThread, setSelectedThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyBody, setReplyBody] = useState("");
  const [communityError, setCommunityError] = useState("");
  const { id } = useParams();
  const loadCommunity = useCallback(
    async (courseId) => {
      const [r, d] = await Promise.allSettled([
        fetchCourseReviewsService(courseId),
        participate ? fetchCourseDiscussionsService(courseId) : null,
      ]);
      if (r.value?.success) setReviewsData(r.value.data);
      else setCommunityError("Couldn’t load reviews.");
      if (participate) {
        if (d.value?.success && Array.isArray(d.value.data))
          setThreads(d.value.data);
        else setCommunityError("Couldn’t load discussions.");
      }
    },
    [participate],
  );
  useEffect(() => {
    loadCommunity(id);
  }, [id, loadCommunity]);
  async function submitReview() {
    setReviewMessage("");
    setCommunityError("");
    try {
      const res = await createCourseReviewService(id, {
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment,
      });
      if (res?.success) {
        setReviewMessage("Review saved.");
        loadCommunity(id);
      }
    } catch (e) {
      setCommunityError(e?.response?.data?.message || "Unable to save review.");
    }
  }

  async function reportReview(reviewId) {
    const reason = window.prompt("Why are you reporting this review?");
    if (!reason) return;
    try {
      await reportCourseReviewService(id, reviewId, { reason });
      setReviewMessage("Review reported for moderation.");
      loadCommunity(id);
    } catch (e) {
      setCommunityError(
        e?.response?.data?.message || "Unable to report review.",
      );
    }
  }

  async function createThread() {
    setCommunityError("");
    try {
      const res = await createCourseDiscussionService(id, threadForm);
      if (res?.success) {
        setThreadForm({ title: "", body: "" });
        loadCommunity(id);
      }
    } catch (e) {
      setCommunityError(
        e?.response?.data?.message || "Unable to post question.",
      );
    }
  }

  async function openThread(thread) {
    setSelectedThread(thread);
    try {
      const res = await fetchDiscussionMessagesService(thread._id);
      if (res?.success) {
        setSelectedThread(res.data.thread);
        setMessages(res.data.messages || []);
      }
    } catch (e) {
      setCommunityError(e?.response?.data?.message || "Unable to load thread.");
    }
  }

  async function replyThread() {
    if (!selectedThread?._id) return;
    try {
      const res = await createDiscussionMessageService(selectedThread._id, {
        body: replyBody,
      });
      if (res?.success) {
        setReplyBody("");
        openThread(selectedThread);
      }
    } catch (e) {
      setCommunityError(e?.response?.data?.message || "Unable to post reply.");
    }
  }

  return (
    <div className="community">
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Reviews</CardTitle>
          <p className="text-sm text-slate-600">
            Average: {Number(reviewsData?.summary?.average || 0).toFixed(1)} (
            {reviewsData?.summary?.count || 0} reviews)
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {enrolled && (
            <div className="grid gap-2 md:grid-cols-4">
              <select
                aria-label="Review rating"
                className="rounded border px-2 py-2"
                value={reviewForm.rating}
                onChange={(e) =>
                  setReviewForm({ ...reviewForm, rating: e.target.value })
                }
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} star{r > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
              <input
                className="md:col-span-2 rounded border px-2 py-2"
                aria-label="Write a review (enrolled students)"
                placeholder="Write a review (enrolled students)"
                value={reviewForm.comment}
                onChange={(e) =>
                  setReviewForm({ ...reviewForm, comment: e.target.value })
                }
              />
              <Button onClick={submitReview}>Save review</Button>
            </div>
          )}
          {reviewMessage ? (
            <p className="text-sm text-emerald-700">{reviewMessage}</p>
          ) : null}
          {communityError ? (
            <p className="text-sm text-red-700">{communityError}</p>
          ) : null}
          <div className="space-y-3">
            {(reviewsData?.reviews || []).length === 0 ? (
              <p className="text-sm text-slate-500">No visible reviews yet.</p>
            ) : (
              (reviewsData.reviews || []).map((review) => (
                <div key={review._id} className="rounded border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium">
                      {review.studentId?.userName || "Student"} ·{" "}
                      {review.rating}/5
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => reportReview(review._id)}
                    >
                      Report
                    </Button>
                  </div>
                  <p className="text-sm text-slate-700 mt-1">
                    {review.comment || "(No comment)"}
                  </p>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Course discussion</CardTitle>
          <p className="text-sm text-slate-600">
            Discuss lessons with your instructor and classmates.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {participate ? (
            <>
              {" "}
              <div className="grid gap-2">
                <input
                  className="rounded border px-2 py-2"
                  aria-label="Question title"
                  placeholder="Question title"
                  value={threadForm.title}
                  onChange={(e) =>
                    setThreadForm({ ...threadForm, title: e.target.value })
                  }
                />
                <textarea
                  className="rounded border px-2 py-2"
                  rows={3}
                  aria-label="Describe your question"
                  placeholder="Describe your question"
                  value={threadForm.body}
                  onChange={(e) =>
                    setThreadForm({ ...threadForm, body: e.target.value })
                  }
                />
                <Button onClick={createThread}>Post question</Button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="font-medium">Threads</div>
                  {threads.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No discussion threads yet.
                    </p>
                  ) : (
                    threads.map((t) => (
                      <button
                        key={t._id}
                        className={`w-full rounded border p-3 text-left ${selectedThread?._id === t._id ? "bg-slate-50" : ""}`}
                        onClick={() => openThread(t)}
                      >
                        <div className="font-medium">{t.title}</div>
                        <div className="text-xs text-slate-500">
                          {t.authorId?.userName || "User"} · {t.status}
                        </div>
                      </button>
                    ))
                  )}
                </div>
                <div className="space-y-2">
                  <div className="font-medium">Messages</div>
                  {!selectedThread ? (
                    <p className="text-sm text-slate-500">Select a thread.</p>
                  ) : (
                    <>
                      <div className="rounded border p-3 bg-slate-50">
                        <div className="font-medium">
                          {selectedThread.title}
                        </div>
                        <p className="text-sm mt-1 whitespace-pre-wrap">
                          {selectedThread.body}
                        </p>
                      </div>
                      {messages.map((m) => (
                        <div key={m._id} className="rounded border p-3">
                          <div className="text-xs text-slate-500">
                            {m.authorId?.userName || "User"} (
                            {m.authorId?.role || ""})
                          </div>
                          <p className="text-sm whitespace-pre-wrap mt-1">
                            {m.body}
                          </p>
                        </div>
                      ))}
                      <textarea
                        className="w-full rounded border px-2 py-2"
                        rows={3}
                        aria-label="Reply"
                        placeholder="Reply"
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                      />
                      <Button onClick={replyThread}>Reply</Button>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <p>Join the course to participate.</p>
          )}{" "}
        </CardContent>
      </Card>
    </div>
  );
}
