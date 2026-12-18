const mongoose = require("mongoose");

const CertificateSchema = new mongoose.Schema(
  {
    verificationId: { type: String, required: true, unique: true, index: true, immutable: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true, immutable: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true, immutable: true },
    enrollmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Enrollment",
      required: true,
      unique: true,
      index: true,
      immutable: true,
    },
    // Public verification only exposes this title snapshot, never student details.
    courseTitleSnapshot: { type: String, required: true, trim: true, immutable: true },
    issueDate: { type: Date, required: true, immutable: true },
    status: { type: String, enum: ["valid", "revoked"], default: "valid" },
    templateVersion: { type: String, default: "v1", immutable: true },
    evidence: {
      lessonsRequired: { type: Number, default: 0, immutable: true },
      lessonsCompleted: { type: Number, default: 0, immutable: true },
      assignmentsRequired: { type: Number, default: 0, immutable: true },
      assignmentsSatisfied: { type: Number, default: 0, immutable: true },
      quizzesRequired: { type: Number, default: 0, immutable: true },
      quizzesSatisfied: { type: Number, default: 0, immutable: true },
      completedAt: { type: Date, default: null, immutable: true },
    },
  },
  { timestamps: true }
);

// One immutable credential per canonical enrollment/course/user pair.
CertificateSchema.index({ userId: 1, courseId: 1 }, { unique: true });

const IMMUTABLE_UPDATE_FIELDS = [
  "verificationId",
  "userId",
  "courseId",
  "enrollmentId",
  "courseTitleSnapshot",
  "issueDate",
  "evidence",
  "templateVersion",
];

function hasImmutableUpdate(update) {
  if (!update || Array.isArray(update)) return true;
  return Object.entries(update).some(([operator, value]) => {
    if (!operator.startsWith("$")) {
      return IMMUTABLE_UPDATE_FIELDS.some((field) => operator === field || operator.startsWith(`${field}.`));
    }
    if (!value || typeof value !== "object") return false;
    return Object.entries(value).some(([path, target]) =>
      IMMUTABLE_UPDATE_FIELDS.some((field) => path === field || path.startsWith(`${field}.`)) ||
      (operator === "$rename" && IMMUTABLE_UPDATE_FIELDS.some((field) =>
        target === field || String(target).startsWith(`${field}.`)
      ))
    );
  });
}

function rejectImmutableUpdate(next) {
  const update = this.getUpdate();
  if (this.op === "replaceOne" || hasImmutableUpdate(update)) {
    return next(new Error("Certificate issue fields are immutable"));
  }
  next();
}

// Status can be changed by trusted server code; issue-time data cannot be
// rewritten through query updates or replacement/deletion operations.
["findOneAndUpdate", "updateOne", "updateMany", "replaceOne"].forEach((operation) => {
  CertificateSchema.pre(operation, rejectImmutableUpdate);
});
["findOneAndDelete", "deleteOne", "deleteMany"].forEach((operation) => {
  CertificateSchema.pre(operation, function rejectCertificateDeletion(next) {
    next(new Error("Issued certificates cannot be deleted"));
  });
});
CertificateSchema.pre("deleteOne", { document: true, query: false }, function rejectDocumentDeletion(next) {
  next(new Error("Issued certificates cannot be deleted"));
});
CertificateSchema.pre("bulkWrite", function rejectUnsafeBulkUpdates(next, operations = []) {
  const unsafe = operations.some((operation) => {
    if (operation.deleteOne || operation.deleteMany || operation.replaceOne) return true;
    const update = operation.updateOne?.update || operation.updateMany?.update;
    return update ? hasImmutableUpdate(update) : false;
  });
  if (unsafe) return next(new Error("Issued certificate records are immutable"));
  next();
});

module.exports = mongoose.model("Certificate", CertificateSchema);
