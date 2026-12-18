const Notification = require("../models/Notification");
const User = require("../models/User");

async function sendEmailNotification({ to, subject, text }) {
  // Provider-adapter boundary. Configure EMAIL_PROVIDER=console for local/dev visibility.
  // Real providers (SMTP/Resend/etc.) can be added here without changing callers.
  const provider = String(process.env.EMAIL_PROVIDER || "").trim().toLowerCase();
  if (!provider) return { delivered: false, skipped: true, reason: "EMAIL_PROVIDER_NOT_CONFIGURED" };
  if (provider === "console") {
    console.info(JSON.stringify({ level: "info", event: "email_notification", to, subject, text }));
    return { delivered: true, provider: "console" };
  }
  // Unknown/unimplemented provider: do not fail the core action.
  console.warn(JSON.stringify({ level: "warn", event: "email_provider_unsupported", provider }));
  return { delivered: false, skipped: true, reason: "EMAIL_PROVIDER_UNSUPPORTED" };
}

async function createNotification({
  userId,
  title,
  message,
  type = "info",
  link = "",
  sourceType = "",
  sourceId = undefined,
  metadata = {},
  email = null,
}) {
  const notification = await Notification.create({
    userId, title, message, type, link, sourceType, sourceId, metadata,
  });

  if (email && email.subject && email.text) {
    // Fire-and-forget: email failures must not fail the LMS action.
    Promise.resolve()
      .then(async () => {
        const user = await User.findById(userId).select("userEmail emailNotificationsEnabled isActive");
        if (!user || user.isActive === false || user.emailNotificationsEnabled === false || !user.userEmail) {
          return { delivered: false, skipped: true, reason: "USER_OPTED_OUT_OR_INACTIVE" };
        }
        return sendEmailNotification({ to: user.userEmail, subject: email.subject, text: email.text });
      })
      .catch((error) => {
        console.error(JSON.stringify({
          level: "error",
          event: "email_notification_failed",
          userId: String(userId),
          sourceType,
          message: error.message,
        }));
      });
  }

  return notification;
}

async function notifyUsers(userIds, payload) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean).map((id) => String(id)))];
  const results = await Promise.allSettled(uniqueIds.map((userId) => createNotification({ ...payload, userId })));
  return results;
}

module.exports = { createNotification, notifyUsers, sendEmailNotification };
