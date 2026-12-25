const test = require("node:test");
const assert = require("node:assert/strict");
const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const LessonProgress = require("../models/LessonProgress");
const { getCoursesByStudentId } = require("../controllers/student-controller/student-courses-controller");

test("library groups progress by enrollment and keeps new courses at zero", async (t) => {
  t.mock.method(Enrollment, "find", ({userId}) => {
    assert.equal(userId, "sam");
    return { sort: async () => [
      {_id:"one", courseId:"a", status:"active"},
      {_id:"two", courseId:"b", status:"active"},
    ] };
  });
  t.mock.method(Course, "find", () => ({
    select: () => ({lean: async () => [
      {_id:"a", modules:[{lessons:[{_id:"1"},{_id:"2"}]}]},
      {_id:"b", curriculum:[{_id:"1"}]},
    ]}),
  }));
  t.mock.method(LessonProgress, "find", ({userId,enrollmentId}) => {
    assert.equal(userId,"sam");
    assert.deepEqual(enrollmentId.$in,["one","two"]);
    return {select: () => ({sort: () => ({lean: async () => [
      {enrollmentId:"one",lessonId:"2",updatedAt:200,completed:false},
      {enrollmentId:"one",lessonId:"1",updatedAt:100,completed:true},
    ]})})};
  });
  let result;
  await getCoursesByStudentId({user:{_id:"sam"}}, {
    status(code){this.code=code;return this;},
    json(body){result=body;},
  });
  assert.equal(result.success,true);
  assert.deepEqual(result.data.map(c=>[c.percentComplete,c.lastStudied]),[[50,200],[0,null]]);
});
