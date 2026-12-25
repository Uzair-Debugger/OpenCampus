import FormControls from "@/components/common-form/form-controls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { courseLandingPageFormControls } from "@/config";
import { InstructorContext } from "@/context/instructor-context";
import { useContext, useEffect } from "react";

function CourseLanding() {
  const { courseLandingFormData, setCourseLandingFormData } =
    useContext(InstructorContext);

  useEffect(() => {
    if (
      courseLandingFormData?.isFree === "free" &&
      Number(courseLandingFormData?.pricing || 0) !== 0
    ) {
      setCourseLandingFormData((prev) => ({ ...prev, pricing: 0 }));
    }
  }, [
    courseLandingFormData?.isFree,
    courseLandingFormData?.pricing,
    setCourseLandingFormData,
  ]);

  const controls = courseLandingPageFormControls.map((control) => {
    if (
      control.name === "pricing" &&
      courseLandingFormData?.isFree === "free"
    ) {
      return {
        ...control,
        disabled: true,
        placeholder: "Free course (price is 0)",
      };
    }
    return control;
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Course details</CardTitle>
        <p className="text-sm text-slate-600">
          Choose Free or Paid. Free courses use the no-payment enrollment flow.
        </p>
      </CardHeader>
      <CardContent>
        <FormControls
          formControls={controls}
          formData={courseLandingFormData}
          setFormData={setCourseLandingFormData}
        />
      </CardContent>
    </Card>
  );
}

export default CourseLanding;
