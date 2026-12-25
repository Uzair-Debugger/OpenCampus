import MediaProgressbar from "@/components/media-progress-bar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InstructorContext } from "@/context/instructor-context";
import { mediaUploadService } from "@/services";
import { useContext, useState } from "react";

function CourseSettings() {
  const [uploadError, setUploadError] = useState("");
  const {
    courseLandingFormData,
    setCourseLandingFormData,
    mediaUploadProgress,
    setMediaUploadProgress,
    mediaUploadProgressPercentage,
    setMediaUploadProgressPercentage,
  } = useContext(InstructorContext);

  async function handleImageUploadChange(event) {
    const selectedImage = event.target.files[0];

    if (selectedImage) {
      setUploadError("");
      const imageFormData = new FormData();
      imageFormData.append("file", selectedImage);

      setMediaUploadProgress(true);
      try {
        const response = await mediaUploadService(
          imageFormData,
          setMediaUploadProgressPercentage,
        );
        if (response?.success && response.data?.url) {
          setCourseLandingFormData({
            ...courseLandingFormData,
            image: response.data.secure_url || response.data.url,
          });
        } else {
          throw new Error("Image upload returned an invalid response.");
        }
      } catch (error) {
        setUploadError(
          error?.response?.data?.message ||
            error?.message ||
            "Image upload failed.",
        );
      } finally {
        setMediaUploadProgress(false);
      }
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose a cover or upload an image</CardTitle>
      </CardHeader>
      <div className="p-4">
        {mediaUploadProgress ? (
          <MediaProgressbar
            isMediaUploading={mediaUploadProgress}
            progress={mediaUploadProgressPercentage}
          />
        ) : null}
      </div>
      <CardContent>
        {uploadError && (
          <p
            role="alert"
            className="mb-3 rounded border border-red-300 bg-red-50 p-3 text-red-800"
          >
            {uploadError}
          </p>
        )}
        <div className="covers">
          {Array.from({ length: 7 }, (_, i) => "/campus/" + i + ".svg").map(
            (image, i) => (
              <button
                key={image}
                type="button"
                aria-pressed={courseLandingFormData.image === image}
                onClick={() =>
                  setCourseLandingFormData((prev) => ({ ...prev, image }))
                }
              >
                <img src={image} alt={"Select cover " + (i + 1)} />
              </button>
            ),
          )}
        </div>
        {courseLandingFormData?.image && (
          <img
            src={courseLandingFormData.image}
            alt="Course thumbnail preview"
            className="mb-4 max-h-64 rounded object-cover"
          />
        )}
        <div className="flex flex-col gap-3">
          <Label>
            {courseLandingFormData?.image
              ? "Replace Course Image"
              : "Upload Course Image"}
          </Label>
          <Input
            onChange={handleImageUploadChange}
            type="file"
            accept="image/*"
          />
        </div>
      </CardContent>
    </Card>
  );
}

export default CourseSettings;
