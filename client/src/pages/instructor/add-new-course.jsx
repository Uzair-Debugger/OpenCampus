import CourseCurriculum from "@/components/instructor-view/courses/add-new-course/course-curriculum";
import CourseLanding from "@/components/instructor-view/courses/add-new-course/course-landing";
import CourseSettings from "@/components/instructor-view/courses/add-new-course/course-settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  courseModulesInitialFormData,
  courseLandingInitialFormData,
} from "@/config";
import { InstructorContext } from "@/context/instructor-context";
import {
  addNewCourseService,
  fetchInstructorCourseDetailsService,
  updateCourseByIdService,
} from "@/services";
import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

function AddNewCoursePage() {
  const {
    courseLandingFormData,
    courseModulesFormData,
    setCourseLandingFormData,
    setCourseModulesFormData,
    currentEditedCourseId,
    mediaUploadProgress,
    setCurrentEditedCourseId,
  } = useContext(InstructorContext);

  const navigate = useNavigate();
  const params = useParams();
  const [loadingCourse, setLoadingCourse] = useState(false);
  const [savingCourse, setSavingCourse] = useState(false);
  const [courseError, setCourseError] = useState("");
  const [courseNotice, setCourseNotice] = useState("");

  function isEmpty(value) {
    if (Array.isArray(value)) {
      return value.length === 0;
    }

    return value === "" || value === null || value === undefined;
  }

  function validateFormData(requirePublishedFields) {
    if (!requirePublishedFields) return true;
    for (const key in courseLandingFormData) {
      if (["welcomeMessage", "objectives"].includes(key)) continue;
      if (isEmpty(courseLandingFormData[key])) {
        return false;
      }
    }

    if (courseModulesFormData.length === 0) return false;
    let hasFreePreview = false;
    for (const module of courseModulesFormData) {
      if (isEmpty(module.title) || module.lessons.length === 0) return false;
      for (const lesson of module.lessons) {
        if (isEmpty(lesson.title)) return false;
        if (
          lesson.type === "text"
            ? isEmpty(lesson.content)
            : isEmpty(lesson.videoUrl) || isEmpty(lesson.public_id)
        )
          return false;
        if (lesson.freePreview) hasFreePreview = true;
      }
    }
    return hasFreePreview;
  }

  async function handleCreateCourse(status) {
    setSavingCourse(true);
    setCourseError("");
    setCourseNotice("");
    if (status === "published" && !validateFormData(true)) {
      setCourseError(
        "Complete all course details and add at least one free-preview lesson before publishing.",
      );
      setSavingCourse(false);
      return;
    }
    const courseFinalFormData = {
      date: new Date(),
      ...courseLandingFormData,
      modules: courseModulesFormData.map((module, order) => ({
        ...module,
        order,
        lessons: module.lessons
          .filter((lesson) => lesson.title?.trim())
          .map((lesson, lessonOrder) => ({ ...lesson, order: lessonOrder })),
      })),
      status,
      isPublised:
        status === "published" ? true : status === "draft" ? false : undefined,
    };
    try {
      const response =
        currentEditedCourseId !== null
          ? await updateCourseByIdService(
              currentEditedCourseId,
              courseFinalFormData,
            )
          : await addNewCourseService(courseFinalFormData);

      if (response?.success) {
        setCourseNotice(
          status === "published"
            ? "Course published."
            : status === "in_review"
              ? "Course submitted for review."
              : status === "archived"
                ? "Course archived."
                : "Draft saved.",
        );
        setCourseLandingFormData(courseLandingInitialFormData);
        setCourseModulesFormData(courseModulesInitialFormData);
        setCurrentEditedCourseId(null);
        navigate("/instructor?view=courses");
      } else {
        setCourseError(response?.message || "Course could not be saved.");
      }
    } catch (error) {
      setCourseError(
        error?.response?.data?.message ||
          error?.message ||
          "Course could not be saved.",
      );
    } finally {
      setSavingCourse(false);
    }
  }

  const fetchCurrentCourseDetails = useCallback(async () => {
    setLoadingCourse(true);
    setCourseError("");
    try {
      const response = await fetchInstructorCourseDetailsService(
        params.courseId,
      );
      if (response?.success) {
        const setCourseFormData = Object.keys(
          courseLandingInitialFormData,
        ).reduce((acc, key) => {
          acc[key] = response?.data[key] ?? courseLandingInitialFormData[key];
          return acc;
        }, {});
        setCourseFormData.isFree = response.data.isFree ? "free" : "paid";
        setCourseLandingFormData(setCourseFormData);
        setCourseModulesFormData(
          response?.data?.modules?.some((module) => module.lessons?.length)
            ? response.data.modules
            : response?.data?.curriculum?.length
              ? [
                  {
                    title: "Module 1",
                    order: 0,
                    lessons: response.data.curriculum.map((lesson, order) => ({
                      ...lesson,
                      type: "video",
                      order,
                    })),
                  },
                ]
              : courseModulesInitialFormData,
        );
        setCurrentEditedCourseId(params.courseId);
      } else {
        setCourseError(response?.message || "Course could not be loaded.");
      }
    } catch (error) {
      setCourseError(
        error?.response?.data?.message ||
          error?.message ||
          "Course could not be loaded.",
      );
    } finally {
      setLoadingCourse(false);
    }
  }, [
    params.courseId,
    setCourseLandingFormData,
    setCourseModulesFormData,
    setCurrentEditedCourseId,
  ]);

  useEffect(() => {
    if (params.courseId) fetchCurrentCourseDetails();
    else {
      setCurrentEditedCourseId(null);
      setCourseLandingFormData(courseLandingInitialFormData);
      setCourseModulesFormData(courseModulesInitialFormData);
    }
  }, [
    fetchCurrentCourseDetails,
    params.courseId,
    setCourseLandingFormData,
    setCourseModulesFormData,
    setCurrentEditedCourseId,
  ]);

  return (
    <div className="editor">
      <div className="bar">
        <h1 className="text-3xl font-extrabold mb-5">
          {params.courseId ? "Edit course" : "Create a new course"}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={savingCourse || loadingCourse || mediaUploadProgress}
            variant="outline"
            onClick={() => handleCreateCourse("draft")}
          >
            Save draft
          </Button>
          <Button
            disabled={
              savingCourse ||
              loadingCourse ||
              mediaUploadProgress ||
              !validateFormData(true)
            }
            onClick={() => handleCreateCourse("in_review")}
          >
            Submit for Review
          </Button>
          {params.courseId && (
            <Button
              disabled={savingCourse || loadingCourse || mediaUploadProgress}
              variant="destructive"
              onClick={() => handleCreateCourse("archived")}
            >
              Archive
            </Button>
          )}
        </div>
      </div>
      {!validateFormData(true) && (
        <p className="mb-5 text-sm">
          For review, complete the details, choose a cover and add content to
          every lesson. Mark at least one lesson as a free preview.
        </p>
      )}
      {courseError && (
        <p
          role="alert"
          className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-red-800"
        >
          {courseError}
        </p>
      )}
      {courseNotice && (
        <p
          role="status"
          className="mb-4 rounded border border-green-300 bg-green-50 p-3 text-green-800"
        >
          {courseNotice}
        </p>
      )}
      {loadingCourse && (
        <p role="status" className="mb-4">
          Loading course…
        </p>
      )}
      <Card>
        <CardContent>
          <div className="editor">
            <Tabs
              defaultValue={
                params.courseId ? "curriculum" : "course-landing-page"
              }
              className="space-y-4"
            >
              <TabsList>
                <TabsTrigger value="course-landing-page">Details</TabsTrigger>
                <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
                <TabsTrigger value="settings">Cover</TabsTrigger>
              </TabsList>
              <TabsContent value="curriculum">
                <CourseCurriculum />
              </TabsContent>
              <TabsContent value="course-landing-page">
                <CourseLanding />
              </TabsContent>
              <TabsContent value="settings">
                <CourseSettings />
              </TabsContent>
            </Tabs>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default AddNewCoursePage;
