const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const Course = require("../../models/Course");
const {
  uploadMediaToCloudinary,
  deleteMediaFromCloudinary,
} = require("../../helpers/cloudinary");

const router = express.Router();
const authenticate = require("../../middleware/auth-middleware");
const { authorize } = require("../../middleware/auth-middleware");
router.use(authenticate, authorize("instructor", "admin"));

const uploadDir = path.join(__dirname, "..", "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 500 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (!["video/", "image/"].some((type) => file.mimetype.startsWith(type))) {
      const error = new Error("Only image and video uploads are allowed");
      error.status = 400;
      error.code = "INVALID_FILE_TYPE";
      return cb(error);
    }
    cb(null, true);
  },
});

function removeTempFile(file) {
  if (file?.path) {
    fs.unlink(file.path, () => {});
  }
}

router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success:false, message:"Choose an image or video." });
    const result = await uploadMediaToCloudinary(req.file.path);
    removeTempFile(req.file);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (e) {
    removeTempFile(req.file);

    return res.status(500).json({ success: false, code: "UPLOAD_FAILED", message: "Error uploading file" });
  }
});

router.delete("/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Asset Id is required",
      });
    }
    const ownedFilter = {
      $or: [{ "curriculum.public_id": id }, { "modules.lessons.public_id": id }],
    };
    if (req.user.role !== "admin") ownedFilter.instructorId = req.user._id;
    const ownedCourse = await Course.findOne(ownedFilter);
    if (req.user.role !== "admin" && !ownedCourse) {
      return res.status(403).json({ success: false, code: "FORBIDDEN", message: "Not authorized to delete this media asset" });
    }

    await deleteMediaFromCloudinary(id);

    res.status(200).json({
      success: true,
      message: "Asset deleted successfully from cloudinary",
    });
  } catch (e) {
    res.status(500).json({ success: false, message: "Error deleting file" });
  }
});

router.post("/bulk-upload", upload.array("files", 10), async (req, res) => {
  try {
    if (!req.files?.length) return res.status(400).json({ success:false, message:"Choose at least one video." });
    const uploadPromises = req.files.map((fileItem) =>
      uploadMediaToCloudinary(fileItem.path)
    );

    const results = await Promise.all(uploadPromises);
    req.files.forEach(removeTempFile);

    res.status(200).json({
      success: true,
      data: results,
    });
  } catch (event) {
    req.files?.forEach(removeTempFile);

    res
      .status(500)
      .json({ success: false, message: "Error in bulk uploading files" });
  }
});

module.exports = router;
