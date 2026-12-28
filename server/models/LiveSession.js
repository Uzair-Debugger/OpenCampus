const mongoose = require("mongoose");
const ref = (ref) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref,
  required: true,
  index: true,
});
module.exports = mongoose.model(
  "LiveSession",
  new mongoose.Schema(
    {
      courseId: ref("Course"),
      title: { type: String, trim: true, maxlength: 100, required: true },
      scheduledAt: { type: Date, required: true, index: true },
      status: {
        type: String,
        enum: ["scheduled", "live", "ended", "cancelled"],
        default: "scheduled",
      },
      removed: { type: [String], default: [], select: false },
      startedAt: Date,
      endedAt: Date,
    },
    { timestamps: true },
  ),
);
