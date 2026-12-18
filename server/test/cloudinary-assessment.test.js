const test = require("node:test");
const assert = require("node:assert/strict");
const cloudinary = require("cloudinary").v2;
const {
  uploadPrivateAssignmentFile,
  createPrivateAssignmentDownloadUrl,
  deletePrivateAssignmentFile,
} = require("../helpers/cloudinary");

test("assignment upload uses authenticated raw Cloudinary storage", async () => {
  const originalUpload = cloudinary.uploader.upload;
  let receivedOptions;
  cloudinary.uploader.upload = async (filePath, options) => {
    assert.equal(filePath, "temporary-file");
    receivedOptions = options;
    return { public_id: options.public_id, format: "pdf", bytes: 42 };
  };
  try {
    const result = await uploadPrivateAssignmentFile("temporary-file", "assignments/test");
    assert.equal(result.public_id, "assignments/test");
    assert.equal(receivedOptions.resource_type, "raw");
    assert.equal(receivedOptions.type, "authenticated");
    assert.equal(receivedOptions.access_mode, "authenticated");
  } finally {
    cloudinary.uploader.upload = originalUpload;
  }
});

test("assignment download URL carries the authenticated delivery and expiry policy", () => {
  const originalDownload = cloudinary.utils.private_download_url;
  let receivedOptions;
  cloudinary.utils.private_download_url = (publicId, format, options) => {
    receivedOptions = { publicId, format, options };
    return "https://provider.test/temporary";
  };
  try {
    const result = createPrivateAssignmentDownloadUrl("assignments/file", "pdf", 1900000000);
    assert.equal(result, "https://provider.test/temporary");
    assert.equal(receivedOptions.publicId, "assignments/file");
    assert.equal(receivedOptions.format, "pdf");
    assert.equal(receivedOptions.options.type, "authenticated");
    assert.equal(receivedOptions.options.resource_type, "raw");
    assert.equal(receivedOptions.options.expires_at, 1900000000);
  } finally {
    cloudinary.utils.private_download_url = originalDownload;
  }
});

test("private assignment deletion targets authenticated raw assets", async () => {
  const originalDestroy = cloudinary.uploader.destroy;
  let receivedOptions;
  cloudinary.uploader.destroy = async (publicId, options) => {
    receivedOptions = { publicId, options };
    return { result: "ok" };
  };
  try {
    await deletePrivateAssignmentFile("assignments/file");
    assert.equal(receivedOptions.publicId, "assignments/file");
    assert.equal(receivedOptions.options.resource_type, "raw");
    assert.equal(receivedOptions.options.type, "authenticated");
  } finally {
    cloudinary.uploader.destroy = originalDestroy;
  }
});
