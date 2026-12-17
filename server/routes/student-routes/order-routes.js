const express = require("express");
const {
  createOrder,
  capturePaymentAndFinalizeOrder,
} = require("../../controllers/student-controller/order-controller");

const router = express.Router();
const authenticate = require("../../middleware/auth-middleware");
const { authorize } = require("../../middleware/auth-middleware");
router.use(authenticate, authorize("student", "admin"));

router.post("/create", createOrder);
router.post("/capture", capturePaymentAndFinalizeOrder);

module.exports = router;
