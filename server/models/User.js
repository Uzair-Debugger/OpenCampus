const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  userName: { type: String, required: true, trim: true },
  userEmail: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["student", "instructor", "admin"], default: "student", required: true },
  isActive: { type: Boolean, default: true },
  instructorVerified: { type: Boolean, default: false },
  instructorVerificationNote: { type: String, trim: true, maxlength: 500, default: "" },
  emailNotificationsEnabled: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model("User", UserSchema);
