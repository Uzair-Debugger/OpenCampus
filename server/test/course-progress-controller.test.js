const test = require("node:test");
const assert = require("node:assert/strict");

const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const CourseProgress = require("../models/CourseProgress");
const LessonProgress = require("../models/LessonProgress");
const {
  getCurrentCourseProgress,
} = require("../controllers/student-controller/course-progress-controller");

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeCourse() {
  return {
    _id: "course-1",
    title: "Test Course",
    modules: [
      {
        order: 1,
        title: "Module 1",
        lessons: [
          {
            _id: "lesson-1",
            title: "Watch me",
            order: 1,
            videoUrl: "https://example.com/lesson-1.mp4",
          },
        ],
      },
    ],
    toObject() {
      return {
        _id: this._id,
        title: this.title,
        modules: this.modules,
      };
    },
  };
}

async function withStubs(stubs, run) {
  const originals = stubs.map(([object, name]) => [object, name, object[name]]);
  stubs.forEach(([object, name, value]) => {
    object[name] = value;
  });
  try {
    await run();
  } finally {
    originals.forEach(([object, name, value]) => {
      object[name] = value;
    });
  }
}

test("newly enrolled student gets a usable curriculum and video URL", async () => {
  const res = makeResponse();

  await withStubs(
    [
      [Course, "findById", async () => makeCourse()],
      [Enrollment, "findOne", async () => ({ _id: "enrollment-1" })],
      [CourseProgress, "findOne", async () => null],
      [LessonProgress, "find", () => ({ sort: async () => [] })],
    ],
    async () => {
      await getCurrentCourseProgress({ params: { courseId: "course-1" }, user: { _id: "user-1" } }, res);
    }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.isPurchased, true);
  assert.equal(res.body.data.courseDetails.curriculum.length, 1);
  assert.equal(res.body.data.courseDetails.curriculum[0].videoUrl, "https://example.com/lesson-1.mp4");
});

test("student with progress still gets the curriculum", async () => {
  const res = makeResponse();

  await withStubs(
    [
      [Course, "findById", async () => makeCourse()],
      [Enrollment, "findOne", async () => ({ _id: "enrollment-1" })],
      [
        CourseProgress,
        "findOne",
        async () => ({
          lecturesProgress: [{ lectureId: "lesson-1", viewed: true }],
          completed: false,
          completionDate: null,
        }),
      ],
      [LessonProgress, "find", () => ({ sort: async () => [{ lessonId: "lesson-1", viewed: true }] })],
    ],
    async () => {
      await getCurrentCourseProgress({ params: { courseId: "course-1" }, user: { _id: "user-1" } }, res);
    }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.courseDetails.curriculum[0].videoUrl, "https://example.com/lesson-1.mp4");
  assert.equal(res.body.data.progress.length, 1);
});

test("unpurchased course returns locked response without throwing", async () => {
  const res = makeResponse();

  await withStubs(
    [
      [Course, "findById", async () => makeCourse()],
      [Enrollment, "findOne", async () => null],
    ],
    async () => {
      await getCurrentCourseProgress({ params: { courseId: "course-1" }, user: { _id: "user-1" } }, res);
    }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.isPurchased, false);
});

test("missing course returns 404", async () => {
  const res = makeResponse();

  await withStubs([[Course, "findById", async () => null]], async () => {
    await getCurrentCourseProgress({ params: { courseId: "missing" }, user: { _id: "user-1" } }, res);
  });

  assert.equal(res.statusCode, 404);
});
