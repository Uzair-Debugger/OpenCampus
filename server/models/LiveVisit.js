const mongoose = require("mongoose");
module.exports = mongoose.model(
  "LiveVisit",
  new mongoose.Schema({
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LiveSession",
      index: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: String,
    joinedAt: Date,
    lastSeen: Date,
    leftAt: Date,
  }),
);
