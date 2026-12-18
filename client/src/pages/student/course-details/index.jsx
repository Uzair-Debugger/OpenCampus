import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import VideoPlayer from "@/components/video-player";
import { AuthContext } from "@/context/auth-context";
import { StudentContext } from "@/context/student-context";
import {
  createCourseDiscussionService,
  createCourseReviewService,
  createDiscussionMessageService,
  createPaymentService,
  enrollInFreeCourseService,
  fetchCourseDiscussionsService,
  fetchCourseReviewsService,
  fetchDiscussionMessagesService,
  fetchStudentViewCourseDetailsService,
  reportCourseReviewService,
} from "@/services";
import { CheckCircle, Globe, Lock, PlayCircle } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

function StudentViewCourseDetailsPage() {
  const {
    studentViewCourseDetails,
    setStudentViewCourseDetails,
    currentCourseDetailsId,
    setCurrentCourseDetailsId,
    loadingState,
    setLoadingState,
  } = useContext(StudentContext);

  const { auth } = useContext(AuthContext);

  const [displayCurrentVideoFreePreview, setDisplayCurrentVideoFreePreview] =
    useState(null);
  const [showFreePreviewDialog, setShowFreePreviewDialog] = useState(false);
  const [approvalUrl, setApprovalUrl] = useState("");
  const [reviewsData, setReviewsData] = useState({ reviews: [], summary: { average: 0, count: 0 } });
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [reviewMessage, setReviewMessage] = useState("");
  const [threads, setThreads] = useState([]);
  const [threadForm, setThreadForm] = useState({ title: "", body: "" });
  const [selectedThread, setSelectedThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyBody, setReplyBody] = useState("");
  const [communityError, setCommunityError] = useState("");
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();

  async function loadCommunity(courseId) {
    try {
      const [r, d] = await Promise.all([fetchCourseReviewsService(courseId), fetchCourseDiscussionsService(courseId)]);
      if (r?.success) setReviewsData(r.data);
      if (d?.success) setThreads(d.data || []);
    } catch (e) {
      // keep details page usable when user is not enrolled yet
    }
  }

  async function submitReview() {
    setReviewMessage(""); setCommunityError("");
    try {
      const res = await createCourseReviewService(id, { rating: Number(reviewForm.rating), comment: reviewForm.comment });
      if (res?.success) { setReviewMessage("Review saved."); loadCommunity(id); }
    } catch (e) { setCommunityError(e?.response?.data?.message || "Unable to save review."); }
  }

  async function reportReview(reviewId) {
    const reason = window.prompt("Why are you reporting this review?");
    if (!reason) return;
    try { await reportCourseReviewService(id, reviewId, { reason }); setReviewMessage("Review reported for moderation."); loadCommunity(id); } catch (e) { setCommunityError(e?.response?.data?.message || "Unable to report review."); }
  }

  async function createThread() {
    setCommunityError("");
    try {
      const res = await createCourseDiscussionService(id, threadForm);
      if (res?.success) { setThreadForm({ title: "", body: "" }); loadCommunity(id); }
    } catch (e) { setCommunityError(e?.response?.data?.message || "Unable to post question."); }
  }

  async function openThread(thread) {
    setSelectedThread(thread);
    try { const res = await fetchDiscussionMessagesService(thread._id); if (res?.success) { setSelectedThread(res.data.thread); setMessages(res.data.messages || []); } } catch (e) { setCommunityError(e?.response?.data?.message || "Unable to load thread."); }
  }

  async function replyThread() {
    if (!selectedThread?._id) return;
    try {
      const res = await createDiscussionMessageService(selectedThread._id, { body: replyBody });
      if (res?.success) { setReplyBody(""); openThread(selectedThread); }
    } catch (e) { setCommunityError(e?.response?.data?.message || "Unable to post reply."); }
  }

  async function fetchStudentViewCourseDetails() {
    // const checkCoursePurchaseInfoResponse =
    //   await checkCoursePurchaseInfoService(
    //     currentCourseDetailsId,
    //     auth?.user._id
    //   );

    // if (
    //   checkCoursePurchaseInfoResponse?.success &&
    //   checkCoursePurchaseInfoResponse?.data
    // ) {
    //   navigate(`/course-progress/${currentCourseDetailsId}`);
    //   return;
    // }

    const response = await fetchStudentViewCourseDetailsService(
      currentCourseDetailsId
    );

    if (response?.success) {
      setStudentViewCourseDetails(response?.data);
      setLoadingState(false);
    } else {
      setStudentViewCourseDetails(null);
      setLoadingState(false);
    }
  }

  function handleSetFreePreview(getCurrentVideoInfo) {
    setDisplayCurrentVideoFreePreview(getCurrentVideoInfo?.videoUrl);
  }

  async function handleFreeEnrollment() {
    const response = await enrollInFreeCourseService(studentViewCourseDetails?._id);
    if (response?.success) {
      navigate(`/course-progress/${studentViewCourseDetails?._id}`);
    }
  }

  async function handleCreatePayment() {
    const paymentPayload = {
      userId: auth?.user?._id,
      userName: auth?.user?.userName,
      userEmail: auth?.user?.userEmail,
      orderStatus: "pending",
      paymentMethod: "paypal",
      paymentStatus: "initiated",
      orderDate: new Date(),
      paymentId: "",
      payerId: "",
      instructorId: studentViewCourseDetails?.instructorId,
      instructorName: studentViewCourseDetails?.instructorName,
      courseImage: studentViewCourseDetails?.image,
      courseTitle: studentViewCourseDetails?.title,
      courseId: studentViewCourseDetails?._id,
      coursePricing: studentViewCourseDetails?.pricing,
    };

    const response = await createPaymentService(paymentPayload);

    if (response.success) {
      sessionStorage.setItem(
        "currentOrderId",
        JSON.stringify(response?.data?.orderId)
      );
      setApprovalUrl(response?.data?.approveUrl);
    }

  }

  useEffect(() => {
    if (displayCurrentVideoFreePreview !== null) setShowFreePreviewDialog(true);
  }, [displayCurrentVideoFreePreview]);

  useEffect(() => {
    if (currentCourseDetailsId !== null) fetchStudentViewCourseDetails();
  }, [currentCourseDetailsId]);

  useEffect(() => {
    if (id) {
      setCurrentCourseDetailsId(id);
      loadCommunity(id);
    }
  }, [id]);

  useEffect(() => {
    if (!location.pathname.includes("course/details"))
      setStudentViewCourseDetails(null),
        setCurrentCourseDetailsId(null);
  }, [location.pathname]);

  if (loadingState) return <Skeleton />;

  if (approvalUrl !== "") {
    window.location.href = approvalUrl;
  }

  const getIndexOfFreePreviewUrl =
    studentViewCourseDetails !== null
      ? studentViewCourseDetails?.curriculum?.findIndex(
          (item) => item.freePreview
        )
      : -1;

  return (
    <div className=" mx-auto p-4">
      <div className="bg-gray-900 text-white p-8 rounded-t-lg">
        <h1 className="text-3xl font-bold mb-4">
          {studentViewCourseDetails?.title}
        </h1>
        <p className="text-xl mb-4">{studentViewCourseDetails?.subtitle}</p>
        <div className="flex items-center space-x-4 mt-2 text-sm">
          <span>Created By {studentViewCourseDetails?.instructorName}</span>
          <span>Created On {studentViewCourseDetails?.date.split("T")[0]}</span>
          <span className="flex items-center">
            <Globe className="mr-1 h-4 w-4" />
            {studentViewCourseDetails?.primaryLanguage}
          </span>
        </div>
      </div>
      <div className="flex flex-col md:flex-row gap-8 mt-8">
        <main className="flex-grow">
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>What you'll learn</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {studentViewCourseDetails?.objectives
                  .split(",")
                  .map((objective, index) => (
                    <li key={index} className="flex items-start">
                      <CheckCircle className="mr-2 h-5 w-5 text-green-500 flex-shrink-0" />
                      <span>{objective}</span>
                    </li>
                  ))}
              </ul>
            </CardContent>
          </Card>
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Course Description</CardTitle>
            </CardHeader>
            <CardContent>{studentViewCourseDetails?.description}</CardContent>
          </Card>
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Course Curriculum</CardTitle>
            </CardHeader>
            <CardContent>
              {studentViewCourseDetails?.curriculum?.map(
                (curriculumItem, index) => (
                  <li
                    className={`${
                      curriculumItem?.freePreview
                        ? "cursor-pointer"
                        : "cursor-not-allowed"
                    } flex items-center mb-4`}
                    onClick={
                      curriculumItem?.freePreview
                        ? () => handleSetFreePreview(curriculumItem)
                        : null
                    }
                  >
                    {curriculumItem?.freePreview ? (
                      <PlayCircle className="mr-2 h-4 w-4" />
                    ) : (
                      <Lock className="mr-2 h-4 w-4" />
                    )}
                    <span>{curriculumItem?.title}</span>
                  </li>
                )
              )}
            </CardContent>
          </Card>
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Reviews</CardTitle>
              <p className="text-sm text-slate-600">Average: {Number(reviewsData?.summary?.average || 0).toFixed(1)} ({reviewsData?.summary?.count || 0} reviews)</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2 md:grid-cols-4">
                <select className="rounded border px-2 py-2" value={reviewForm.rating} onChange={(e)=>setReviewForm({...reviewForm, rating: e.target.value})}>
                  {[5,4,3,2,1].map((r)=><option key={r} value={r}>{r} star{r>1?"s":""}</option>)}
                </select>
                <input className="md:col-span-2 rounded border px-2 py-2" placeholder="Write a review (enrolled students)" value={reviewForm.comment} onChange={(e)=>setReviewForm({...reviewForm, comment: e.target.value})} />
                <Button onClick={submitReview}>Save review</Button>
              </div>
              {reviewMessage ? <p className="text-sm text-emerald-700">{reviewMessage}</p> : null}
              {communityError ? <p className="text-sm text-red-700">{communityError}</p> : null}
              <div className="space-y-3">
                {(reviewsData?.reviews || []).length === 0 ? <p className="text-sm text-slate-500">No visible reviews yet.</p> : (reviewsData.reviews || []).map((review) => (
                  <div key={review._id} className="rounded border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium">{review.studentId?.userName || "Student"} · {review.rating}/5</div>
                      <Button size="sm" variant="outline" onClick={() => reportReview(review._id)}>Report</Button>
                    </div>
                    <p className="text-sm text-slate-700 mt-1">{review.comment || "(No comment)"}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Course Q&A / Discussion</CardTitle>
              <p className="text-sm text-slate-600">Ask questions asynchronously. Enrolled students and course instructors can participate.</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <input className="rounded border px-2 py-2" placeholder="Question title" value={threadForm.title} onChange={(e)=>setThreadForm({...threadForm, title: e.target.value})} />
                <textarea className="rounded border px-2 py-2" rows={3} placeholder="Describe your question" value={threadForm.body} onChange={(e)=>setThreadForm({...threadForm, body: e.target.value})} />
                <Button onClick={createThread}>Post question</Button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="font-medium">Threads</div>
                  {threads.length === 0 ? <p className="text-sm text-slate-500">No discussion threads yet.</p> : threads.map((t) => (
                    <button key={t._id} className={`w-full rounded border p-3 text-left ${selectedThread?._id===t._id?"bg-slate-50":""}`} onClick={()=>openThread(t)}>
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-slate-500">{t.authorId?.userName || "User"} · {t.status}</div>
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  <div className="font-medium">Messages</div>
                  {!selectedThread ? <p className="text-sm text-slate-500">Select a thread.</p> : (
                    <>
                      <div className="rounded border p-3 bg-slate-50">
                        <div className="font-medium">{selectedThread.title}</div>
                        <p className="text-sm mt-1 whitespace-pre-wrap">{selectedThread.body}</p>
                      </div>
                      {messages.map((m) => (
                        <div key={m._id} className="rounded border p-3">
                          <div className="text-xs text-slate-500">{m.authorId?.userName || "User"} ({m.authorId?.role || ""})</div>
                          <p className="text-sm whitespace-pre-wrap mt-1">{m.body}</p>
                        </div>
                      ))}
                      <textarea className="w-full rounded border px-2 py-2" rows={3} placeholder="Reply" value={replyBody} onChange={(e)=>setReplyBody(e.target.value)} />
                      <Button onClick={replyThread}>Reply</Button>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
        <aside className="w-full md:w-[500px]">
          <Card className="sticky top-4">
            <CardContent className="p-6">
              <div className="aspect-video mb-4 rounded-lg flex items-center justify-center">
                <VideoPlayer
                  url={
                    getIndexOfFreePreviewUrl !== -1
                      ? studentViewCourseDetails?.curriculum[
                          getIndexOfFreePreviewUrl
                        ].videoUrl
                      : ""
                  }
                  width="450px"
                  height="200px"
                />
              </div>
              <div className="mb-4">
                <span className="text-3xl font-bold">
                  ${studentViewCourseDetails?.pricing}
                </span>
              </div>
              {Number(studentViewCourseDetails?.pricing || 0) > 0 ? (
                <Button onClick={handleCreatePayment} className="w-full">
                  Buy Now
                </Button>
              ) : (
                <Button onClick={handleFreeEnrollment} className="w-full">
                  Enroll for Free
                </Button>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
      <Dialog
        open={showFreePreviewDialog}
        onOpenChange={() => {
          setShowFreePreviewDialog(false);
          setDisplayCurrentVideoFreePreview(null);
        }}
      >
        <DialogContent className="w-[800px]">
          <DialogHeader>
            <DialogTitle>Course Preview</DialogTitle>
          </DialogHeader>
          <div className="aspect-video rounded-lg flex items-center justify-center">
            <VideoPlayer
              url={displayCurrentVideoFreePreview}
              width="450px"
              height="200px"
            />
          </div>
          <div className="flex flex-col gap-2">
            {studentViewCourseDetails?.curriculum
              ?.filter((item) => item.freePreview)
              .map((filteredItem) => (
                <p
                  onClick={() => handleSetFreePreview(filteredItem)}
                  className="cursor-pointer text-[16px] font-medium"
                >
                  {filteredItem?.title}
                </p>
              ))}
          </div>
          <DialogFooter className="sm:justify-start">
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Close
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default StudentViewCourseDetailsPage;
