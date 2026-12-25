function flattenCourseLessons(course) {
  if (course.modules?.some((module) => module.lessons?.length)) {
    return course.modules
      .slice()
      .sort((a, b) => a.order - b.order)
      .flatMap((module) => (module.lessons || [])
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((lesson) => ({
          ...(typeof lesson.toObject === "function" ? lesson.toObject() : lesson),
          moduleTitle: module.title,
        })));
  }
  return course.curriculum || [];
}

function presentCourseForStudent(course, hasFullAccess = false) {
  const result = typeof course.toObject === "function" ? course.toObject() : { ...course };
  const lessons = flattenCourseLessons(course);
  delete result.modules;
  delete result.students;
  result.curriculum = lessons.map((lesson) => {
    const publicLesson = {
      _id: lesson._id,
      title: lesson.title,
      type: lesson.type || "video",
      freePreview: Boolean(lesson.freePreview),
      durationSeconds: lesson.durationSeconds || 0,
      moduleTitle: lesson.moduleTitle,
    };
    if (hasFullAccess || lesson.freePreview) {
      if (lesson.videoUrl) publicLesson.videoUrl = lesson.videoUrl;
      if (lesson.content) publicLesson.content = lesson.content;
    }
    return publicLesson;
  });
  return result;
}

function courseLessonStats(course, progressForCourse) {
  const lessons = flattenCourseLessons(course || {});
  const completedLessonIds = new Set(
    progressForCourse.filter((item) => item.completed).map((item) => String(item.lessonId))
  );
  const completed = lessons.filter((lesson) => completedLessonIds.has(String(lesson._id))).length;
  return {
    lessonsRequired: lessons.length,
    lessonsCompleted: completed,
    percentComplete: lessons.length ? Math.round(100 * completed / lessons.length) : 0,
  };
}

module.exports = { courseLessonStats, flattenCourseLessons, presentCourseForStudent };
