const express = require("express");
const authenticate = require("../middleware/auth-middleware");
const { authorize } = require("../middleware/auth-middleware");
const { validateObjectIdParam } = require("../middleware/validation");
const {
  issueMyCertificate,
  listCertificates,
  getCertificate,
  verify,
} = require("../controllers/certificate-controller");

const router = express.Router();

// Public and deliberately minimal: no student identity, grades, or evidence.
router.get("/:verificationId/verify", verify);

router.use(authenticate);

router.post("/", authorize("student"), issueMyCertificate);
router.get("/mine", authorize("student"), listCertificates);
router.get("/mine/:certificateId", authorize("student"), validateObjectIdParam("certificateId"), getCertificate);

module.exports = router;
