const router = require("express").Router();
const Session = require("../models/LiveSession");
const { courses, access, reject } = require("../live/access");
const handle = (fn) => async (req, res, next) => {
  try {
    res.json({ success: true, data: await fn(req) });
  } catch (e) {
    next(e);
  }
};
router.use(require("../middleware/auth-middleware"));
router.get(
  "/",
  handle(async ({ user }) => {
    const available = await courses(user);
    const sessions = await Session.find({
      courseId: { $in: available.map((c) => c._id) },
    })
      .sort({ scheduledAt: 1 })
      .lean();
    return { courses: available, sessions };
  }),
);
router.post(
  "/",
  handle(async ({ user, body }) => {
    const { courseId, title, scheduledAt } = body;
    if (
      user.role !== "instructor" ||
      !(await courses(user)).some((c) => String(c._id) === courseId)
    )
      reject("Choose a published course you teach.");
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 100 ||
      !Number.isFinite(Date.parse(scheduledAt))
    )
      reject("Enter a title and valid time.", 400);
    return Session.create({ courseId, title, scheduledAt });
  }),
);
router.get(
  "/:id",
  handle((req) => access(req.user, req.params.id)),
);
router.patch(
  "/:id",
  handle(async (req) => {
    const { session } = await access(req.user, req.params.id, true);
    const status = req.body.status;
    if (!["live", "ended", "cancelled"].includes(status))
      reject("Invalid action.", 400);
    const before = status === "ended" ? "live" : "scheduled";
    const changed = await Session.findOneAndUpdate(
      { _id: session._id, status: before },
      {
        $set: {
          status,
          [status === "live" ? "startedAt" : "endedAt"]: new Date(),
        },
      },
      { new: true },
    );
    if (!changed) reject("Session already changed. Refresh and retry.", 409);
    if (status === "ended")
      await req.app.locals.closeLive?.(String(session._id));
    return changed;
  }),
);
router.get(
  "/:id/attendance",
  handle(async (req) => {
    await access(req.user, req.params.id, true);
    return require("../models/LiveVisit")
      .find({ sessionId: req.params.id })
      .sort({ joinedAt: 1 })
      .lean();
  }),
);
router.use("/:id/replays", require("../live/replays"));
module.exports = router;
