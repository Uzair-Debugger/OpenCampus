const {
  issueCertificate,
  listMyCertificates,
  getMyCertificate,
  verifyCertificate,
} = require("../services/certificate-service");

function controller(name, handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error?.status && error?.code) {
        return res.status(error.status).json({
          success: false,
          code: error.code,
          message: error.message,
          ...(error.details?.length ? { details: error.details } : {}),
        });
      }
      console.error(JSON.stringify({ level: "error", event: "certificate_error", controller: name, message: error.message }));
      next(error);
    }
  };
}

const issueMyCertificate = controller("issue", async (req, res) => {
  const courseId = req.body?.courseId || req.params?.courseId;
  const result = await issueCertificate({ userId: req.user._id, courseId, actor: req.user });
  res.status(result.alreadyIssued ? 200 : 201).json({
    success: true,
    message: result.alreadyIssued ? "Certificate was already issued" : "Certificate issued",
    data: { certificate: result.certificate, alreadyIssued: result.alreadyIssued },
  });
});

const listCertificates = controller("list", async (req, res) => {
  const data = await listMyCertificates({ userId: req.user._id, query: req.query });
  res.json({ success: true, data });
});

const getCertificate = controller("detail", async (req, res) => {
  const certificate = await getMyCertificate({ userId: req.user._id, certificateId: req.params.certificateId });
  if (!certificate) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Certificate not found" });
  res.json({ success: true, data: { certificate } });
});

const verify = controller("verify", async (req, res) => {
  const result = await verifyCertificate(req.params.verificationId);
  if (!result) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Certificate not found" });
  res.json({ success: true, data: result });
});

module.exports = { issueMyCertificate, listCertificates, getCertificate, verify };
