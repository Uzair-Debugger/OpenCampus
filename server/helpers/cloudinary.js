const cloudinary = require("cloudinary").v2;

//configure with env data
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadMediaToCloudinary = async (filePath) => {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      resource_type: "auto",
    });

    return result;
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      event: "cloudinary_upload_failed",
      message: error.message,
      http_code: error.http_code,
    }));
    throw new Error("Error uploading media to provider");
  }
};

const uploadPrivateAssignmentFile = async (filePath, publicId) => {
  try {
    return await cloudinary.uploader.upload(filePath, {
      public_id: publicId,
      resource_type: "raw",
      type: "authenticated",
      access_mode: "authenticated",
      overwrite: false,
    });
  } catch (error) {
    throw new Error("Error uploading private assignment file", { cause: error });
  }
};

const createPrivateAssignmentDownloadUrl = (publicId, format, expiresAt) =>
  cloudinary.utils.private_download_url(publicId, format, {
    type: "authenticated",
    resource_type: "raw",
    expires_at: expiresAt,
    attachment: true,
  });

const deletePrivateAssignmentFile = async (publicId) => {
  try {
    return await cloudinary.uploader.destroy(publicId, {
      resource_type: "raw",
      type: "authenticated",
    });
  } catch (error) {
    throw new Error("Failed to delete private assignment file", { cause: error });
  }
};

const deleteMediaFromCloudinary = async (publicId) => {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "video" });
  } catch (error) {
    throw new Error("Failed to delete media from provider", { cause: error });
  }
};

module.exports = {
  uploadMediaToCloudinary,
  uploadPrivateAssignmentFile,
  createPrivateAssignmentDownloadUrl,
  deletePrivateAssignmentFile,
  deleteMediaFromCloudinary,
};
