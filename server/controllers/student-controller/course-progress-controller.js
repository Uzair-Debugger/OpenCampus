const CourseProgress = require("../../models/CourseProgress");
const Course = require("../../models/Course");
const StudentCourses = require("../../models/StudentCourses");
const Enrollment = require("../../models/Enrollment");
const LessonProgress = require("../../models/LessonProgress");
const { flattenCourseLessons } = require("../../services/course-content");

//mark current lecture as viewed
const markCurrentLectureAsViewed = async (req, res) => {
  try {
    const { courseId, lectureId, positionSeconds = 0, durationSeconds = 0, completed = false } = req.body;
    const userId = req.user._id;
    const enrollment = await Enrollment.findOne({
      userId,
      courseId,
      status: { $in: ["active", "completed"] },
    });
    if (!enrollment) {
      return res.status(403).json({ success: false, code: "NOT_ENROLLED", message: "Enroll before accessing course progress" });
    }
    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Course not found" });
    const courseLessons = flattenCourseLessons(course);
    const validLecture = courseLessons.some((lecture) => String(lecture._id) === String(lectureId));
    if (!validLecture) return res.status(404).json({ success: false, code: "LESSON_NOT_FOUND", message: "Lesson not found in this course" });

    const shouldComplete = Boolean(completed) ||
      (Number(durationSeconds) > 0 && Number(positionSeconds) / Number(durationSeconds) >= 0.9);
    const lessonProgress = await LessonProgress.findOneAndUpdate(
      { enrollmentId: enrollment._id, lessonId: lectureId },
      {
        $set: {
          enrollmentId: enrollment._id,
          userId,
          courseId,
          lessonId: lectureId,
          positionSeconds: Math.max(0, Number(positionSeconds) || 0),
          durationSeconds: Math.max(0, Number(durationSeconds) || 0),
          viewed: true,
          dateViewed: new Date(),
          // Replaying a lesson must not undo its completion.
          ...(shouldComplete ? { completed: true, completedAt: new Date() } : {}),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    let progress = await CourseProgress.findOne({ userId, courseId });
    if (!progress) {
      progress = new CourseProgress({
        userId,
        courseId,
        lecturesProgress: [
          {
            lectureId,
            viewed: true,
            dateViewed: new Date(),
          },
        ],
      });
      await progress.save();
    } else {
      const lectureProgress = progress.lecturesProgress.find(
        (item) => item.lectureId === lectureId
      );

      if (lectureProgress) {
        lectureProgress.viewed = true;
        lectureProgress.dateViewed = new Date();
      } else {
        progress.lecturesProgress.push({
          lectureId,
          viewed: true,
          dateViewed: new Date(),
        });
      }
      await progress.save();
    }

    //check all the lectures are viewed or not
    const lessonCount = courseLessons.length;
    const completedLessonCount = await LessonProgress.countDocuments({
      enrollmentId: enrollment._id,
      completed: true,
    });
    const allLecturesViewed = lessonCount > 0 && completedLessonCount >= lessonCount;

    if (allLecturesViewed) {
      progress.completed = true;
      progress.completionDate = new Date();

      await progress.save();
      await Enrollment.updateOne({ _id: enrollment._id }, { status: "completed", completedAt: new Date() });
    }

    res.status(200).json({
      success: true,
      message: "Lecture marked as viewed",
      data: { progress, lessonProgress },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

//get current course progress
const getCurrentCourseProgress = async (req, res) => {
  try {
    const { courseId } = req.params;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        code: "NOT_FOUND",
        message: "Course not found",
      });
    }

    // Build the lesson list once so every response branch returns a usable curriculum.
    // The previous code referenced `courseDetails` in the no-progress branch before its
    // declaration (TDZ ReferenceError) and called an undefined `getCourseLessons()`.
    const courseDetails = course.toObject();
    courseDetails.curriculum = flattenCourseLessons(course);

    const enrollment = await Enrollment.findOne({
      userId,
      courseId,
      status: { $in: ["active", "completed"] },
    });

    if (!enrollment) {
      return res.status(200).json({
        success: true,
        data: {
          isPurchased: false,
        },
        message: "You need to purchase this course to access it.",
      });
    }

    const currentUserCourseProgress = await CourseProgress.findOne({ userId, courseId });
    const lessonProgress = await LessonProgress.find({ enrollmentId: enrollment._id }).sort({ updatedAt: 1 });

    if (!currentUserCourseProgress || currentUserCourseProgress.lecturesProgress?.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No progress found, you can start watching the course",
        data: {
          courseDetails,
          progress: [],
          lessonProgress: [],
          isPurchased: true,
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        courseDetails,
        progress: currentUserCourseProgress.lecturesProgress,
        lessonProgress,
        completed: currentUserCourseProgress.completed,
        completionDate: currentUserCourseProgress.completionDate,
        isPurchased: true,
      },
    });
  } catch (error) {
    console.error(JSON.stringify({ level: "error", event: "course_progress_fetch_failed", message: error.message }));
    return res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

//reset course progress

const resetCurrentCourseProgress = async (req, res) => {
  try {
    const { courseId } = req.body;
    const userId = req.user._id;

    const progress = await CourseProgress.findOne({ userId, courseId });
    const enrollment = await Enrollment.findOne({ userId, courseId });

    if (!progress) {
      return res.status(404).json({
        success: false,
        message: "Progress not found!",
      });
    }

    progress.lecturesProgress = [];
    progress.completed = false;
    progress.completionDate = null;

    await progress.save();
    if (enrollment) {
      await LessonProgress.deleteMany({ enrollmentId: enrollment._id });
      await Enrollment.updateOne({ _id: enrollment._id }, { status: "active", $unset: { completedAt: 1 } });
    }

    res.status(200).json({
      success: true,
      message: "Course progress has been reset",
      data: progress,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Some error occured!",
    });
  }
};

module.exports = {
  markCurrentLectureAsViewed,
  getCurrentCourseProgress,
  resetCurrentCourseProgress,
};
