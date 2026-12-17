const User = require("../../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { successResponse, errorResponse } = require("../../middleware/http-middleware");

const registerUser = async (req, res, next) => {
 try {
  const { userName, userEmail, password, role } = req.body;
  const normalizedEmail = userEmail.toLowerCase().trim();
  const normalizedName = userName.trim();
  const existingUser = await User.findOne({
    $or: [{ userEmail: normalizedEmail }, { userName: normalizedName }],
  });

  if (existingUser) {
    return errorResponse(res, 409, "CONFLICT", "User name or user email already exists");
  }

  const hashPassword = await bcrypt.hash(password, 10);
  const newUser = new User({
    userName,
    userEmail: normalizedEmail,
    role,
    password: hashPassword,
  });

  await newUser.save();

  return successResponse(res, 201, null, "User registered successfully!");
 } catch (error) {
  next(error);
 }
};

const loginUser = async (req, res, next) => {
 try {
  const { userEmail, password } = req.body;

  const checkUser = await User.findOne({ userEmail: String(userEmail).toLowerCase().trim() });

  if (!checkUser || !(await bcrypt.compare(password, checkUser.password))) {
    return errorResponse(res, 401, "INVALID_CREDENTIALS", "Invalid credentials");
  }
  if (!checkUser.isActive) {
    return errorResponse(res, 403, "ACCOUNT_DISABLED", "This account has been disabled");
  }

  const accessToken = jwt.sign(
    { _id: checkUser._id },
    process.env.JWT_SECRET,
    { expiresIn: "120m" }
  );

  return successResponse(res, 200, {
      accessToken,
      user: {
        _id: checkUser._id,
        userName: checkUser.userName,
        userEmail: checkUser.userEmail,
        role: checkUser.role,
      },
    }, "Logged in successfully");
 } catch (error) {
  next(error);
 }
};

module.exports = { registerUser, loginUser };
