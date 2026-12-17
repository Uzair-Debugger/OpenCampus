const test = require("node:test");
const assert = require("node:assert/strict");
const Enrollment = require("../models/Enrollment");
const LessonProgress = require("../models/LessonProgress");
const Course = require("../models/Course");

test("Enrollment has a unique user/course index", () => {
  const indexes = Enrollment.schema.indexes();
  assert.ok(indexes.some(([keys, options]) =>
    keys.userId === 1 && keys.courseId === 1 && options.unique === true
  ));
});

test("LessonProgress has a unique enrollment/lesson index", () => {
  const indexes = LessonProgress.schema.indexes();
  assert.ok(indexes.some(([keys, options]) =>
    keys.enrollmentId === 1 && keys.lessonId === 1 && options.unique === true
  ));
});

test("Course accepts legacy curriculum and module structure", () => {
  const course = new Course({
    instructorId: "507f1f77bcf86cd799439011",
    title: "Phase 1 Course",
    curriculum: [{ title: "Legacy lecture", videoUrl: "https://example.com/video", freePreview: true }],
    modules: [{ title: "Module 1", order: 0, lessons: [{ title: "Lesson 1", type: "video", order: 0 }] }],
  });
  assert.equal(course.curriculum.length, 1);
  assert.equal(course.modules.length, 1);
  assert.equal(course.status, "draft");
});

test("Course status rejects unknown values", () => {
  const course = new Course({
    instructorId: "507f1f77bcf86cd799439011",
    title: "Invalid status",
    status: "unknown",
  });
  const error = course.validateSync();
  assert.ok(error?.errors.status);
});
