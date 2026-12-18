const test = require("node:test");
const assert = require("node:assert/strict");
const Certificate = require("../models/Certificate");

test("certificates have unique verification IDs and one credential per course/user", () => {
  const indexes = Certificate.schema.indexes();
  assert.ok(indexes.some(([fields, options]) => fields.verificationId === 1 && options.unique));
  assert.ok(indexes.some(([fields, options]) =>
    fields.userId === 1 && fields.courseId === 1 && options.unique
  ));
  assert.ok(indexes.some(([fields, options]) => fields.enrollmentId === 1 && options.unique));
});

test("certificate issue fields are required and default to a valid credential", () => {
  const certificate = new Certificate({
    verificationId: "OC-2026-ABCDEF12",
    userId: "65b000000000000000000001",
    courseId: "65b000000000000000000002",
    enrollmentId: "65b000000000000000000003",
    courseTitleSnapshot: "Course",
    issueDate: new Date("2026-06-01T00:00:00.000Z"),
  });
  assert.equal(certificate.status, "valid");
  assert.equal(certificate.templateVersion, "v1");
  assert.equal(certificate.evidence.lessonsRequired, 0);
});

test("certificate issue data is immutable while status remains mutable", () => {
  [
    "verificationId",
    "userId",
    "courseId",
    "enrollmentId",
    "courseTitleSnapshot",
    "issueDate",
    "templateVersion",
    "evidence.lessonsRequired",
    "evidence.lessonsCompleted",
    "evidence.assignmentsRequired",
    "evidence.assignmentsSatisfied",
    "evidence.quizzesRequired",
    "evidence.quizzesSatisfied",
    "evidence.completedAt",
  ].forEach((path) => {
    assert.equal(Certificate.schema.path(path).options.immutable, true, `${path} must be immutable`);
  });
  assert.notEqual(Certificate.schema.path("status").options.immutable, true);
});

test("certificate query updates and deletes reject changes to issued records", async () => {
  await assert.rejects(
    () => Certificate.updateOne(
      { verificationId: "OC-2026-ABCDEF12" },
      { $set: { "evidence.lessonsCompleted": 99 } }
    ).exec(),
    /Certificate issue fields are immutable/
  );
  await assert.rejects(
    () => Certificate.deleteOne({ verificationId: "OC-2026-ABCDEF12" }).exec(),
    /Issued certificates cannot be deleted/
  );
});
