const fs = require("node:fs");
const { pipeline } = require("node:stream/promises");
const mongoose = require("mongoose");
const { access, reject } = require("./access");
const router = require("express").Router({ mergeParams: true });
const upload = require("multer")({
  dest: require("node:os").tmpdir(),
  limits: { files: 1, fileSize: 128 * 1024 * 1024, fields: 0 },
}).single("recording");
const bucket = () =>
  new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "lectureReplays",
  });
router.use(async (req, res, next) => {
  try {
    const { session } = await access(
      req.user,
      req.params.id,
      req.method !== "GET" && req.method !== "HEAD",
    );
    if (!session.startedAt) reject("This class has not started.");
    next();
  } catch (e) {
    next(e);
  }
});
router.post("/", upload, async (req, res, next) => {
  let out;
  try {
    if (!req.file || req.file.mimetype !== "video/webm")
      reject("Select a WebM recording.", 400);
    const file = await fs.promises.open(req.file.path, "r");
    try {
      const head = Buffer.alloc(4);
      await file.read(head);
      if (head.toString("hex") !== "1a45dfa3") reject("Invalid video.", 400);
    } finally {
      await file.close();
    }
    out = bucket().openUploadStream("lecture.webm", {
      metadata: { session: req.params.id },
    });
    await pipeline(fs.createReadStream(req.file.path), out);
    res.status(201).json({ success: true, data: String(out.id) });
  } catch (e) {
    if (out) await out.abort().catch(() => {});
    next(e);
  } finally {
    if (req.file) fs.promises.unlink(req.file.path).catch(() => {});
  }
});
router.get("/", async (req, res, next) => {
  try {
    const files = await bucket()
      .find({ "metadata.session": req.params.id })
      .sort({ uploadDate: -1 })
      .toArray();
    res.json({
      success: true,
      data: files.map(({ _id, uploadDate, length }) => ({
        _id,
        uploadDate,
        length,
      })),
    });
  } catch (e) {
    next(e);
  }
});
router.get("/:clip", async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.clip))
      reject("Unknown clip.", 404);
    const _id = new mongoose.Types.ObjectId(req.params.clip);
    const store = bucket();
    if (!(await store.find({ _id, "metadata.session": req.params.id }).next()))
      reject("Unknown clip.", 404);
    res.set({
      "Content-Type": "video/webm",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    });
    await pipeline(store.openDownloadStream(_id), res);
  } catch (e) {
    next(e);
  }
});
module.exports = router;
