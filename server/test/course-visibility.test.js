const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildPublishedCourseFilter,
  getPublicationFields,
  isPublicCourse,
} = require("../services/course-visibility");

test("publishing through the existing course form sets canonical published status", () => {
  const result = getPublicationFields({ isPublised: true });
  assert.equal(result.status, "published");
  assert.equal(result.isPublised, true);
  assert.ok(result.publishedAt instanceof Date);
});

test("existing draft records with legacy published flag remain visible", () => {
  assert.equal(isPublicCourse({ status: "draft", isPublised: true }), true);
  assert.equal(isPublicCourse({ status: "archived", isPublised: true }), false);
  assert.equal(isPublicCourse({ status: "draft", isPublised: false }), false);
});

test("search and category filters preserve the publication constraint", () => {
  const filter = buildPublishedCourseFilter({
    category: ["web-development"],
    search: "React",
  });
  assert.equal(filter.$and.length, 2);
  assert.ok(filter.$and[0].$or.some((condition) => condition.status === "published"));
  assert.ok(filter.$and[1].$or.some((condition) => condition.title));
  assert.deepEqual(filter.category, { $in: ["web-development"] });
});

test("empty catalog filters do not match every course to an empty list", () => {
  const filter = buildPublishedCourseFilter({ category: [], level: [], primaryLanguage: [] });
  assert.equal(Object.prototype.hasOwnProperty.call(filter, "category"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(filter, "level"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(filter, "primaryLanguage"), false);
});
