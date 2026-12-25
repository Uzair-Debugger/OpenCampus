const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const day = (n) => new Date(Date.now() + n * 86400000);
const create = (name, data) => require("../models/" + name).create(data);
async function seed() {
  const secret = process.env.DEMO_PASSWORD;
  if (!secret || secret.length < 16)
    throw Error(
      "Set DEMO_PASSWORD to a random password of at least 16 characters.",
    );
  const dbName = process.env.DEMO_DB || "opencampus_demo";
  if (!/^opencampus_demo(_[a-z0-9]+)?$/.test(dbName))
    throw Error("Use a dedicated demo database.");
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017", {
    dbName,
    autoCreate: false,
    autoIndex: false,
  });
  if ((await mongoose.connection.db.listCollections().toArray()).length)
    throw Error("Choose an empty demo database.");
  const names = [
    "Maya Iqbal",
    "Jamie Davis",
    "Uzair Ahmed",
    "Leila Khan",
    "Theo Wu",
    "Sam Rivera",
    "Noor Aziz",
    "Eva Moore",
    "Jon Park",
    "Mina Patel",
    "Amir Ali",
    "Sofia Reyes",
    "Luca Bell",
    "Priya Shah",
  ];
  const users = [];
  for (const [i, userName] of names.entries()) {
    const role = i === 0 ? "instructor" : i === 1 ? "admin" : "student";
    users.push(
      await create("User", {
        userName,
        userEmail: (i < 2 ? role : "student" + (i - 1)) + "@example.com",
        role,
        password: await bcrypt.hash(secret, 10),
        instructorVerified: i === 0,
        emailNotificationsEnabled: false,
      }),
    );
  }
  const instructorId = users[0]._id;
  const catalog = [
    [
      "Full-Stack Web Development",
      "web-development",
      49,
      "Build a course catalog API",
      "HTTP fundamentals",
      "Which method reads a resource?",
      "GET",
      "POST",
      "Resource paths",
      "Request methods",
      "Response codes",
      "Error handling",
    ],
    [
      "Introduction to Data Science",
      "data-science",
      35,
      "Analyze a survey",
      "Descriptive statistics",
      "Which measure resists outliers?",
      "Median",
      "Mean",
      "Sampling",
      "Missing values",
      "Median and mean",
      "Interpreting outliers",
    ],
    [
      "User Experience Design",
      "design",
      0,
      "Write an interview guide",
      "Research methods",
      "Which activity reveals usability issues?",
      "Observing users",
      "Counting pages",
      "Research goals",
      "Interview prompts",
      "Usability tests",
      "Design critique",
    ],
    ["Designing Accessible Interfaces", "design", 29],
    ["Data Visualization", "data-science", 0],
    ["Modern CSS Layouts", "web-development", 25],
  ];
  for (const [
    j,
    [title, category, pricing, task, topic, prompt, right, wrong, ...titles],
  ] of catalog.entries()) {
    const status = j < 4 ? "published" : j === 4 ? "in_review" : "draft";
    if (j < 3)
      await create("Category", {
        name: ["Web development", "Data science", "Design"][j],
        slug: category,
        createdBy: users[1]._id,
      });
    const lessons = (
      titles.length ? titles : ["Project brief", "Practical workshop"]
    ).map((t, k) => ({
      title: t,
      type: "text",
      order: k,
      freePreview: k === 0,
      content:
        "Consider the question: " +
        (prompt || "Who will use your work?") +
        "\n\nApply " +
        t.toLowerCase() +
        " to a project of your choice. Document one assumption, test it with two examples and explain what changed.",
    }));
    const course = await create("Course", {
      instructorId,
      instructorName: names[0],
      title,
      category,
      pricing,
      isFree: !pricing,
      level: "beginner",
      primaryLanguage: "english",
      description:
        "Learn through guided practice and peer critique. Complete a project and explain your decisions.",
      subtitle: task || "Build and review a practical portfolio project",
      objectives: "Plan a project,Test your assumptions,Present the results",
      welcomeMessage: "Start with the project brief.",
      image: "/campus/" + j + ".svg",
      date: day(-40),
      status,
      isPublised: status === "published",
      publishedAt: j < 4 ? day(-35) : undefined,
      modules: [{ title: topic || "Getting started", lessons }],
    });
    await create("AuditEvent", {
      actorId: users[1]._id,
      actorRole: "admin",
      targetType: "course",
      targetId: course._id,
      action: "course.review",
      summary: "Reviewed " + title + " · " + status,
      createdAt: day(-34),
    });
    if (j >= 3) continue;
    const courseId = course._id;
    const thread = await create("CourseDiscussionThread", {
      authorId: users[2]._id,
      courseId,
      title: "Examples for " + topic,
      body: "Can we use our own portfolio projects for the workshop?",
      status: "answered",
    });
    await create("CourseDiscussionMessage", {
      authorId: instructorId,
      courseId,
      threadId: thread._id,
      body: "Yes. Include a short explanation of your test results.",
    });
    const a = await create("Assignment", {
      instructorId,
      courseId,
      title: task,
      dueAt: day(3 + j),
      instructions: "Submit a working example and explain how you tested it.",
      allowResubmissions: true,
      maxAttempts: 3,
    });
    const q = await create("Quiz", {
      instructorId,
      courseId,
      title: topic,
      dueAt: day(6 + j),
      maxAttempts: 3,
      passPercent: 70,
      questions: [
        { options: [right, wrong], correctOption: 0, prompt, points: 1 },
      ],
    });
    for (const [i, u] of users.slice(2, 14 - 3 * j).entries()) {
      const userId = u._id,
        n = 1 + ((i + j + 1) % 4),
        done = n === 4,
        at = day(-22 + i);
      const orderId = pricing ? new mongoose.Types.ObjectId() : undefined;
      const en = await create("Enrollment", {
        orderId,
        purchaseDate: at,
        accessGrantedAt: at,
        courseId,
        userId,
        source: pricing ? "paid" : "free",
        status: done ? "completed" : "active",
        createdAt: at,
        completedAt: done ? day(-1) : undefined,
      });
      if (pricing)
        await create("Order", {
          _id: orderId,
          userId,
          courseId,
          instructorId,
          userName: u.userName,
          userEmail: u.userEmail,
          courseTitle: title,
          instructorName: names[0],
          coursePricing: String(pricing),
          orderStatus: "confirmed",
          paymentStatus: "paid",
          paymentMethod: "demo",
          orderDate: at,
        });
      for (const l of course.modules[0].lessons.slice(0, n))
        await create("LessonProgress", {
          enrollmentId: en._id,
          userId,
          courseId,
          lessonId: String(l._id),
          completed: true,
          viewed: true,
          completedAt: day(-3),
          dateViewed: day(-3),
          updatedAt: day(-3),
        });
      const attempt = {
        courseId,
        studentId: userId,
        attemptNumber: 1,
        submittedAt: day(-2),
      };
      if (n >= 3)
        await create("Submission", {
          ...attempt,
          assignmentId: a._id,
          content: [
            "GET /courses returns an empty array for an empty catalog. I checked both empty and populated responses.",
            "I compared the median response time against the mean after removing two extreme values.",
            "I used open questions and observed where participants hesitated.",
          ][j],
          status: done ? "graded" : "submitted",
          score: done ? 86 + i : undefined,
          gradedAt: done ? day(-1) : undefined,
        });
      if (n >= 3)
        await create("QuizAttempt", {
          ...attempt,
          quizId: q._id,
          answers: [0],
          startedAt: day(-2.01),
          status: "submitted",
          score: 1,
          maxScore: 1,
        });
      if (done) {
        await create("Certificate", {
          courseId,
          userId,
          enrollmentId: en._id,
          courseTitleSnapshot: title,
          verificationId: "OC-DEMO-" + j + "-" + i,
          issueDate: day(-1),
          evidence: {
            lessonsRequired: 4,
            lessonsCompleted: 4,
            assignmentsRequired: 1,
            assignmentsSatisfied: 1,
            quizzesRequired: 1,
            quizzesSatisfied: 1,
            completedAt: day(-1),
          },
        });
        await create("Review", {
          courseId,
          studentId: userId,
          rating: 4 + (i % 2),
          comment:
            "The workshop helped me apply " +
            topic.toLowerCase() +
            " to my project.",
        });
      }
      await create("Notification", {
        userId,
        title: done ? "Certificate ready" : task,
        message: title,
        type: done ? "success" : "info",
      });
    }
  }
  for (const Model of Object.values(mongoose.models))
    await Model.createIndexes();
  console.log("Seeded", dbName);
}
seed()
  .catch((e) => {
    console.error(
      e.name,
      e.code || "Check demo settings and confirm database is empty",
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
