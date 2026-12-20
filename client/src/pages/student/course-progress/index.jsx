import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import VideoPlayer from "@/components/video-player";
import AiAssistantPanel from "@/components/ai/ai-assistant-panel";
import { StudentContext } from "@/context/student-context";
import {
  getCurrentCourseProgressService,
  markLectureAsViewedService,
  resetCourseProgressService,
} from "@/services";
import { Check, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { useCallback, useContext, useEffect, useState } from "react";
import Confetti from "react-confetti";
import { useNavigate, useParams } from "react-router-dom";

function StudentViewCourseProgressPage() {
  const navigate = useNavigate();
  const { studentCurrentCourseProgress, setStudentCurrentCourseProgress } =
    useContext(StudentContext);
  const [lockCourse, setLockCourse] = useState(false);
  const [currentLecture, setCurrentLecture] = useState(null);
  const [showCourseCompleteDialog, setShowCourseCompleteDialog] =
    useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [isSideBarOpen, setIsSideBarOpen] = useState(true);
  const [progressError, setProgressError] = useState("");
  const { id } = useParams();

  const fetchCurrentCourseProgress = useCallback(async () => {
    setProgressError("");
    try {
      const response = await getCurrentCourseProgressService(id);
      if (!response?.success) {
        setProgressError(response?.message || "Unable to load this course right now.");
        return;
      }

      if (!response?.data?.isPurchased) {
        setLockCourse(true);
        return;
      }

      setStudentCurrentCourseProgress({
        courseDetails: response?.data?.courseDetails,
        progress: response?.data?.progress,
      });

      if (response?.data?.completed) {
        setCurrentLecture(response?.data?.courseDetails?.curriculum[0]);
        setShowCourseCompleteDialog(true);
        setShowConfetti(true);
        return;
      }

      if (response?.data?.progress?.length === 0) {
        setCurrentLecture(response?.data?.courseDetails?.curriculum[0]);
        return;
      }

      const lessonProgress = response?.data?.lessonProgress || [];
      const viewedIds = new Set(
        lessonProgress.filter((item) => item.viewed).map((item) => String(item.lessonId))
      );
      const curriculum = response?.data?.courseDetails?.curriculum || [];
      const nextLectureIndex = curriculum.findIndex(
        (lecture) => !viewedIds.has(String(lecture._id))
      );
      setCurrentLecture(
        nextLectureIndex >= 0 ? curriculum[nextLectureIndex] : curriculum[0]
      );
    } catch (error) {
      setProgressError(
        error?.response?.data?.message || "Unable to load this course right now."
      );
    }
  }, [id, setStudentCurrentCourseProgress]);

  const updateCourseProgress = useCallback(async () => {
    if (currentLecture) {
      const response = await markLectureAsViewedService(
        studentCurrentCourseProgress?.courseDetails?._id,
        currentLecture._id
      );

      if (response?.success) {
        fetchCurrentCourseProgress();
      }
    }
  }, [currentLecture, studentCurrentCourseProgress?.courseDetails?._id, fetchCurrentCourseProgress]);

  async function completeTextLesson() {
    if (!currentLecture) return;
    const response = await markLectureAsViewedService(
      studentCurrentCourseProgress?.courseDetails?._id,
      currentLecture._id,
      { completed: true }
    );
    if (response?.success) fetchCurrentCourseProgress();
  }

  async function handleRewatchCourse() {
    const response = await resetCourseProgressService(
      studentCurrentCourseProgress?.courseDetails?._id
    );

    if (response?.success) {
      setCurrentLecture(null);
      setShowConfetti(false);
      setShowCourseCompleteDialog(false);
      fetchCurrentCourseProgress();
    }
  }

  useEffect(() => {
    fetchCurrentCourseProgress();
  }, [fetchCurrentCourseProgress]);

  useEffect(() => {
    if (currentLecture?.progressValue === 1) updateCourseProgress();
  }, [currentLecture, updateCourseProgress]);

  useEffect(() => {
    if (showConfetti) setTimeout(() => setShowConfetti(false), 15000);
  }, [showConfetti]);

  return (
    <div className="flex flex-col h-screen bg-[#151719] text-slate-100">
      {showConfetti && <Confetti />}
      <div className="flex items-center justify-between p-4 bg-[#1c1d1f] border-b border-slate-700">
        <div className="flex items-center space-x-4">
          <Button
            onClick={() => navigate("/student-courses")}
            className="text-slate-200 hover:bg-slate-700 hover:text-white"
            variant="ghost"
            size="sm"
          >
            <ChevronLeft className="h-4 w-4 mr-2" />
            Back to My Courses Page
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(`/course/${id}/assessments`)}
            className="border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700 hover:text-white"
          >
            Assignments & quizzes
          </Button>
          <h1 className="text-lg font-bold text-white hidden md:block">
            {studentCurrentCourseProgress?.courseDetails?.title}
          </h1>
        </div>
        <Button
          onClick={() => setIsSideBarOpen(!isSideBarOpen)}
          className="bg-slate-700 text-white hover:bg-slate-600"
        >
          {isSideBarOpen ? (
            <ChevronRight className="h-5 w-5" />
          ) : (
            <ChevronLeft className="h-5 w-5" />
          )}
        </Button>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div
          className={`flex-1 ${
            isSideBarOpen ? "mr-[400px]" : ""
          } transition-all duration-300`}
        >
          {progressError ? (
            <div className="flex h-full items-center justify-center p-8">
              <div className="max-w-md rounded-lg border border-red-900/60 bg-red-950/40 p-6 text-center">
                <p className="text-lg font-semibold text-red-100">Course content unavailable</p>
                <p className="mt-2 text-sm text-red-100/80">{progressError}</p>
                <Button className="mt-4" onClick={fetchCurrentCourseProgress}>
                  Try again
                </Button>
              </div>
            </div>
          ) : !currentLecture ? (
            <div className="flex h-full items-center justify-center">
              <p className="text-lg text-slate-300">Loading course content...</p>
            </div>
          ) : currentLecture.type === "text" ? (
            <section className="max-h-[500px] overflow-y-auto bg-slate-100 p-8 text-slate-900">
              <h2 className="mb-4 text-2xl font-bold">{currentLecture.title}</h2>
              <p className="whitespace-pre-wrap">{currentLecture.content}</p>
              <Button className="mt-6" onClick={completeTextLesson}>
                Mark lesson complete
              </Button>
            </section>
          ) : currentLecture.videoUrl ? (
            <VideoPlayer
              key={currentLecture._id}
              width="100%"
              height="500px"
              url={currentLecture.videoUrl}
              onProgressUpdate={setCurrentLecture}
              progressData={currentLecture}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-8">
              <p className="text-lg text-slate-300">
                No video is available for this lesson yet.
              </p>
            </div>
          )}
          <div className="p-6 bg-[#1c1d1f]">
            <h2 className="text-2xl font-bold mb-2 text-white">{currentLecture?.title}</h2>
          </div>
        </div>
        <div
          className={`fixed top-[64px] right-0 bottom-0 w-[400px] bg-[#1c1d1f] border-l border-slate-700 transition-all duration-300 ${
            isSideBarOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <Tabs defaultValue="content" className="h-full flex flex-col">
            <TabsList className="grid bg-[#1c1d1f] w-full grid-cols-3 p-0 h-14">
              <TabsTrigger
                value="content"
                className="rounded-none h-full text-slate-300 hover:text-white data-[state=active]:bg-slate-700 data-[state=active]:text-white"
              >
                Course Content
              </TabsTrigger>
              <TabsTrigger
                value="overview"
                className="rounded-none h-full text-slate-300 hover:text-white data-[state=active]:bg-slate-700 data-[state=active]:text-white"
              >
                Overview
              </TabsTrigger>
              <TabsTrigger
                value="ai"
                className="rounded-none h-full text-slate-300 hover:text-white data-[state=active]:bg-slate-700 data-[state=active]:text-white"
              >
                AI Assistant
              </TabsTrigger>
            </TabsList>
            <TabsContent value="content">
              <ScrollArea className="h-full">
                <div className="p-4 space-y-4">
                  {studentCurrentCourseProgress?.courseDetails?.curriculum.map(
                    (item) => (
                      <div
                        className={`flex items-center space-x-2 rounded-md px-2 py-2 text-sm font-medium cursor-pointer transition-colors hover:bg-slate-700 ${
                          String(currentLecture?._id) === String(item._id)
                            ? "bg-slate-700 text-white"
                            : "text-slate-200"
                        }`}
                        key={item._id}
                        onClick={() => setCurrentLecture(item)}
                      >
                        {studentCurrentCourseProgress?.progress?.find(
                          (progressItem) => String(progressItem.lectureId) === String(item._id)
                        )?.viewed ? (
                          <Check className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Play className="h-4 w-4 text-slate-300" />
                        )}
                        <span>{item?.title}</span>
                      </div>
                    )
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
            <TabsContent value="overview" className="flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <div className="p-4">
                  <h2 className="text-xl font-bold mb-4 text-white">About this course</h2>
                  <p className="text-slate-300">
                    {studentCurrentCourseProgress?.courseDetails?.description}
                  </p>
                </div>
              </ScrollArea>
            </TabsContent>
            <TabsContent value="ai" className="flex-1 overflow-hidden">
              <AiAssistantPanel courseId={id} lessonId={currentLecture?._id || ""} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
      <Dialog open={lockCourse}>
        <DialogContent className="sm:w-[425px]">
          <DialogHeader>
            <DialogTitle>You can't view this page</DialogTitle>
            <DialogDescription>
              Please purchase this course to get access
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
      <Dialog open={showCourseCompleteDialog}>
        <DialogContent showOverlay={false} className="sm:w-[425px]">
          <DialogHeader>
            <DialogTitle>Congratulations!</DialogTitle>
            <DialogDescription className="flex flex-col gap-3">
              <Label>You have completed the course</Label>
              <div className="flex flex-row gap-3">
                <Button onClick={() => navigate("/student-courses")}>
                  My Courses Page
                </Button>
                <Button onClick={handleRewatchCourse}>Rewatch Course</Button>
              </div>
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default StudentViewCourseProgressPage;
