const test = require("node:test");
const assert = require("node:assert/strict");
const { flattenCourseLessons, presentCourseForStudent } = require("../services/course-content");

test("course lesson flattening preserves module order and falls back to legacy curriculum", () => {
  const modules = {
    modules: [
      { title: "Second", order: 2, lessons: [{ _id: "b", title: "B", order: 2 }] },
      { title: "First", order: 1, lessons: [{ _id: "a", title: "A", order: 1 }] },
    ],
    curriculum: [{ _id: "legacy" }],
  };
  assert.deepEqual(flattenCourseLessons(modules).map((lesson) => lesson._id), ["a", "b"]);
  assert.deepEqual(flattenCourseLessons({ modules: [{ lessons: [] }], curriculum: [{ _id: "legacy" }] }).map((lesson) => lesson._id), ["legacy"]);
});

test("public course projection exposes preview content but not paid media or student PII", () => {
  const result = presentCourseForStudent({
    _id: "course",
    students: [{ studentEmail: "private@example.test" }],
    modules: [{ title: "Module", order: 0, lessons: [
      { _id: "preview", title: "Preview", type: "video", freePreview: true, videoUrl: "https://media/preview", public_id: "preview-id", order: 0 },
      { _id: "paid", title: "Paid", type: "video", freePreview: false, videoUrl: "https://media/paid", public_id: "paid-id", order: 1 },
    ] }],
  });
  assert.equal("students" in result, false);
  assert.equal("modules" in result, false);
  assert.equal(result.curriculum[0].videoUrl, "https://media/preview");
  assert.equal("public_id" in result.curriculum[0], false);
  assert.equal("videoUrl" in result.curriculum[1], false);
  assert.equal("public_id" in result.curriculum[1], false);
});

test("lesson totals ignore partial plays, deleted lessons and duplicate records", () => {
  const { courseLessonStats } = require("../services/course-content");
  const rows = ["a","a","gone"].map(lessonId => ({lessonId,completed:true}));
  rows.push({lessonId:"b",completed:false});
  const lessons = [{_id:"a"},{_id:"b"}];
  for (const course of [{curriculum:lessons},{modules:[{lessons}]}]) {
    assert.deepEqual(courseLessonStats(course,rows), {lessonsRequired:2,lessonsCompleted:1,percentComplete:50});
  }
  assert.equal(courseLessonStats({},rows).percentComplete,0);
});
