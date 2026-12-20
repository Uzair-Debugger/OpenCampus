const mongoose = require("mongoose");

const AiResourceChunkSchema = new mongoose.Schema({
  resourceId: { type: mongoose.Schema.Types.ObjectId, ref: "AiResource", required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  lessonId: { type: String, default: "" },
  chunkIndex: { type: Number, required: true },
  text: { type: String, required: true },
  textHash: { type: String, default: "" },
  startOffset: { type: Number, default: 0 },
  endOffset: { type: Number, default: 0 },
  embedding: { type: [Number], default: undefined },
  embeddingModel: { type: String, default: "" },
  isActive: { type: Boolean, default: true, index: true },
  sourceTitle: { type: String, default: "" },
  sourceType: { type: String, default: "" },
}, { timestamps: true });

AiResourceChunkSchema.index({ courseId: 1, isActive: 1 });
AiResourceChunkSchema.index({ resourceId: 1, chunkIndex: 1 }, { unique: true });

module.exports = mongoose.model("AiResourceChunk", AiResourceChunkSchema);
