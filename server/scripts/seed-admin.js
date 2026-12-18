require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/User");
const bcrypt = require("bcryptjs");

async function seedAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_NAME) {
    console.log("Admin env vars not set (ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME), skipping seed");
    process.exit(0);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);

    const admin = await User.findOneAndUpdate(
      { userEmail: ADMIN_EMAIL.toLowerCase() },
      {
        $setOnInsert: {
          userName: ADMIN_NAME,
          userEmail: ADMIN_EMAIL.toLowerCase(),
          role: "admin",
          password: hash,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    if (admin) {
      console.log(`Admin user ensured: ${admin.userEmail} (${admin.role})`);
    }

    await mongoose.disconnect();
    console.log("Disconnected from MongoDB");
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
}

seedAdmin();