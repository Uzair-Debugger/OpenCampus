import MediaProgressbar from "@/components/media-progress-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import VideoPlayer from "@/components/video-player";
import { courseModulesInitialFormData } from "@/config";
import { InstructorContext } from "@/context/instructor-context";
import { mediaBulkUploadService, mediaUploadService } from "@/services";
import { Upload } from "lucide-react";
import { useContext, useRef, useState } from "react";

function CourseCurriculum() {
  const {
    courseModulesFormData,
    setCourseModulesFormData,
    mediaUploadProgress,
    setMediaUploadProgress,
    mediaUploadProgressPercentage,
    setMediaUploadProgressPercentage,
  } = useContext(InstructorContext);
  const [uploadError, setUploadError] = useState("");
  const bulkUploadInputRef = useRef(null);

  function updateLesson(moduleIndex, lessonIndex, changes) {
    setCourseModulesFormData((modules) =>
      modules.map((module, index) =>
        index === moduleIndex
          ? {
              ...module,
              lessons: module.lessons.map((lesson, current) =>
                current === lessonIndex ? { ...lesson, ...changes } : lesson,
              ),
            }
          : module,
      ),
    );
  }

  function addModule() {
    setCourseModulesFormData((modules) => [
      ...modules,
      {
        title: `Module ${modules.length + 1}`,
        order: modules.length,
        lessons: [],
      },
    ]);
  }

  function addLesson(moduleIndex) {
    setCourseModulesFormData((modules) =>
      modules.map((module, index) =>
        index === moduleIndex
          ? {
              ...module,
              lessons: [
                ...module.lessons,
                {
                  ...courseModulesInitialFormData[0].lessons[0],
                  order: module.lessons.length,
                },
              ],
            }
          : module,
      ),
    );
  }

  function updateModuleTitle(moduleIndex, title) {
    setCourseModulesFormData((modules) =>
      modules.map((module, index) =>
        index === moduleIndex ? { ...module, title } : module,
      ),
    );
  }

  async function uploadVideo(file, moduleIndex, lessonIndex) {
    if (!file) return;
    setUploadError("");
    const body = new FormData();
    body.append("file", file);
    setMediaUploadProgress(true);
    try {
      const response = await mediaUploadService(
        body,
        setMediaUploadProgressPercentage,
      );
      if (
        !response?.success ||
        !response.data?.url ||
        !response.data?.public_id
      )
        throw new Error("Video upload returned an invalid response.");
      updateLesson(moduleIndex, lessonIndex, {
        videoUrl: response.data.secure_url || response.data.url,
        public_id: response.data.public_id,
      });
    } catch (error) {
      setUploadError(
        error?.response?.data?.message ||
          error?.message ||
          "Video upload failed.",
      );
    } finally {
      setMediaUploadProgress(false);
    }
  }

  function deleteLesson(moduleIndex, lessonIndex) {
    if (!window.confirm("Remove this lesson from the course draft?")) return;
    setCourseModulesFormData((modules) =>
      modules.map((module, index) =>
        index === moduleIndex
          ? {
              ...module,
              lessons: module.lessons.filter(
                (_, current) => current !== lessonIndex,
              ),
            }
          : module,
      ),
    );
  }

  async function handleBulkUpload(event) {
    const selectedFiles = Array.from(event.target.files || []);
    if (selectedFiles.length === 0) return;
    const body = new FormData();
    selectedFiles.forEach((file) => body.append("files", file));
    setUploadError("");
    setMediaUploadProgress(true);
    try {
      const response = await mediaBulkUploadService(
        body,
        setMediaUploadProgressPercentage,
      );
      if (!response?.success || !Array.isArray(response.data))
        throw new Error("Bulk upload returned an invalid response.");
      setCourseModulesFormData((modules) => {
        const next = modules.length
          ? [...modules]
          : [{ title: "Module 1", order: 0, lessons: [] }];
        const target = { ...next[0], lessons: [...(next[0].lessons || [])] };
        response.data.forEach((item) =>
          target.lessons.push({
            title: `Lesson ${target.lessons.length + 1}`,
            type: "video",
            videoUrl: item.secure_url || item.url,
            public_id: item.public_id,
            freePreview: false,
            durationSeconds: item.duration || 0,
            resources: [],
            order: target.lessons.length,
          }),
        );
        next[0] = target;
        return next;
      });
    } catch (error) {
      setUploadError(
        error?.response?.data?.message ||
          error?.message ||
          "Bulk video upload failed.",
      );
    } finally {
      setMediaUploadProgress(false);
      event.target.value = "";
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row justify-between">
        <CardTitle>Course modules and lessons</CardTitle>
        <div>
          <Input
            type="file"
            ref={bulkUploadInputRef}
            accept="video/*"
            multiple
            className="hidden"
            onChange={handleBulkUpload}
          />
          <Button
            type="button"
            variant="outline"
            className="cursor-pointer"
            onClick={() => bulkUploadInputRef.current?.click()}
          >
            <Upload className="mr-2 h-4 w-5" />
            Bulk Upload
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {uploadError && (
          <p
            role="alert"
            className="mb-3 rounded border border-red-300 bg-red-50 p-3 text-red-800"
          >
            {uploadError}
          </p>
        )}
        <div className="mb-4 flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={mediaUploadProgress}
            onClick={addModule}
          >
            Add module
          </Button>
          <Button
            type="button"
            disabled={mediaUploadProgress}
            onClick={() => addLesson(0)}
          >
            Add lesson
          </Button>
        </div>
        {mediaUploadProgress && (
          <MediaProgressbar
            isMediaUploading
            progress={mediaUploadProgressPercentage}
          />
        )}
        <div className="mt-4 space-y-5">
          {courseModulesFormData.map((module, moduleIndex) => (
            <section
              key={moduleIndex}
              className="space-y-4 rounded-md border p-5"
            >
              <div className="flex flex-wrap items-center gap-3">
                <Label htmlFor={`module-title-${moduleIndex}`}>
                  Module {moduleIndex + 1}
                </Label>
                <Input
                  id={`module-title-${moduleIndex}`}
                  className="max-w-96"
                  required
                  maxLength={160}
                  value={module.title}
                  onChange={(event) =>
                    updateModuleTitle(moduleIndex, event.target.value)
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => addLesson(moduleIndex)}
                >
                  Add lesson
                </Button>
                {courseModulesFormData.length > 1 && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() =>
                      setCourseModulesFormData((modules) =>
                        modules.filter((_, index) => index !== moduleIndex),
                      )
                    }
                  >
                    Remove module
                  </Button>
                )}
              </div>
              {module.lessons.map((lesson, lessonIndex) => (
                <div
                  key={lesson._id || `${moduleIndex}-${lessonIndex}`}
                  className="space-y-3 rounded border p-4"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <strong>Lesson {lessonIndex + 1}</strong>
                    {(lesson.type === "text" || !lesson.videoUrl) && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => deleteLesson(moduleIndex, lessonIndex)}
                      >
                        Delete lesson
                      </Button>
                    )}
                    <Input
                      className="max-w-96"
                      required
                      maxLength={160}
                      placeholder="Lesson title"
                      value={lesson.title}
                      onChange={(event) =>
                        updateLesson(moduleIndex, lessonIndex, {
                          title: event.target.value,
                        })
                      }
                    />
                    <select
                      className="rounded border p-2"
                      value={lesson.type || "video"}
                      onChange={(event) =>
                        updateLesson(moduleIndex, lessonIndex, {
                          type: event.target.value,
                        })
                      }
                    >
                      <option value="video">Video lesson</option>
                      <option value="text">Text lesson</option>
                    </select>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={Boolean(lesson.freePreview)}
                        onCheckedChange={(value) =>
                          updateLesson(moduleIndex, lessonIndex, {
                            freePreview: value,
                          })
                        }
                        id={`preview-${moduleIndex}-${lessonIndex}`}
                      />
                      <Label htmlFor={`preview-${moduleIndex}-${lessonIndex}`}>
                        Free preview
                      </Label>
                    </div>
                  </div>
                  {lesson.type === "text" ? (
                    <textarea
                      className="min-h-32 w-full rounded border p-2"
                      maxLength={50000}
                      placeholder="Write the lesson content"
                      value={lesson.content || ""}
                      onChange={(event) =>
                        updateLesson(moduleIndex, lessonIndex, {
                          content: event.target.value,
                        })
                      }
                    />
                  ) : lesson.videoUrl ? (
                    <div className="flex flex-wrap gap-3">
                      <VideoPlayer
                        url={lesson.videoUrl}
                        width="100%"
                        height="200px"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          updateLesson(moduleIndex, lessonIndex, {
                            videoUrl: "",
                            public_id: "",
                          })
                        }
                      >
                        Replace video
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => deleteLesson(moduleIndex, lessonIndex)}
                      >
                        Delete lesson
                      </Button>
                    </div>
                  ) : (
                    <Input
                      type="file"
                      accept="video/*"
                      onChange={(event) =>
                        uploadVideo(
                          event.target.files?.[0],
                          moduleIndex,
                          lessonIndex,
                        )
                      }
                    />
                  )}
                  {lesson.type !== "text" && (
                    <label className="block text-sm">
                      Duration (seconds)
                      <Input
                        className="mt-1 max-w-40"
                        type="number"
                        min="0"
                        value={lesson.durationSeconds || 0}
                        onChange={(event) =>
                          updateLesson(moduleIndex, lessonIndex, {
                            durationSeconds: Number(event.target.value),
                          })
                        }
                      />
                    </label>
                  )}
                </div>
              ))}
              {module.lessons.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  This module has no lessons.
                </p>
              )}
            </section>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default CourseCurriculum;
