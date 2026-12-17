import axiosInstance from "@/api/axiosInstance";

export async function registerService(formData) {
  const { data } = await axiosInstance.post("/auth/register", formData);

  return data;
}

export async function loginService(formData) {
  const { data } = await axiosInstance.post("/auth/login", formData);

  return data;
}

export async function checkAuthService() {
  const { data } = await axiosInstance.get("/auth/check-auth");

  return data;
}

export async function mediaUploadService(formData, onProgressCallback) {
  const { data } = await axiosInstance.post("/media/upload", formData, {
    onUploadProgress: (progressEvent) => {
      const percentCompleted = Math.round(
        (progressEvent.loaded * 100) / progressEvent.total
      );
      onProgressCallback(percentCompleted);
    },
  });

  return data;
}

export async function mediaDeleteService(id) {
  const { data } = await axiosInstance.delete(`/media/delete/${id}`);

  return data;
}

export async function fetchInstructorCourseListService() {
  const { data } = await axiosInstance.get(`/instructor/course/get`);

  return data;
}

export async function addNewCourseService(formData) {
  const { data } = await axiosInstance.post(`/instructor/course/add`, formData);

  return data;
}

export async function fetchInstructorCourseDetailsService(id) {
  const { data } = await axiosInstance.get(
    `/instructor/course/get/details/${id}`
  );

  return data;
}

export async function updateCourseByIdService(id, formData) {
  const { data } = await axiosInstance.put(
    `/instructor/course/update/${id}`,
    formData
  );

  return data;
}

export async function mediaBulkUploadService(formData, onProgressCallback) {
  const { data } = await axiosInstance.post("/media/bulk-upload", formData, {
    onUploadProgress: (progressEvent) => {
      const percentCompleted = Math.round(
        (progressEvent.loaded * 100) / progressEvent.total
      );
      onProgressCallback(percentCompleted);
    },
  });

  return data;
}

export async function fetchStudentViewCourseListService(query) {
  const { data } = await axiosInstance.get(`/student/course/get?${query}`);

  return data;
}

export async function fetchStudentViewCourseDetailsService(courseId) {
  const { data } = await axiosInstance.get(
    `/student/course/get/details/${courseId}`
  );

  return data;
}

export async function checkCoursePurchaseInfoService(courseId) {
  const { data } = await axiosInstance.get(
    `/student/course/purchase-info/${courseId}`
  );

  return data;
}

export async function createPaymentService(formData) {
  const { data } = await axiosInstance.post(`/student/order/create`, formData);

  return data;
}

export async function enrollInFreeCourseService(courseId) {
  const { data } = await axiosInstance.post(`/student/course/enroll/${courseId}`);
  return data;
}

export async function captureAndFinalizePaymentService(
  paymentId,
  payerId,
  orderId
) {
  const { data } = await axiosInstance.post(`/student/order/capture`, {
    paymentId,
    payerId,
    orderId,
  });

  return data;
}

export async function fetchStudentBoughtCoursesService() {
  const { data } = await axiosInstance.get(
    `/student/courses-bought/get`
  );

  return data;
}

export async function getCurrentCourseProgressService(courseId) {
  const { data } = await axiosInstance.get(
    `/student/course-progress/get/${courseId}`
  );

  return data;
}

export async function markLectureAsViewedService(courseId, lectureId) {
  const { data } = await axiosInstance.post(
    `/student/course-progress/mark-lecture-viewed`,
    {
      courseId,
      lectureId,
    }
  );

  return data;
}

export async function resetCourseProgressService(courseId) {
  const { data } = await axiosInstance.post(
    `/student/course-progress/reset-progress`,
    {
      courseId,
    }
  );

  return data;
}

export async function fetchAdminDashboardService() {
  const { data } = await axiosInstance.get("/api/admin/dashboard");
  return data;
}

export async function fetchAdminUsersService(page = 1, search = "") {
  const { data } = await axiosInstance.get("/api/admin/users", { params: { page, search } });
  return data;
}

export async function updateAdminUserService(id, payload) {
  const { data } = await axiosInstance.patch(`/api/admin/users/${id}`, payload);
  return data;
}

export async function fetchNotificationsService() {
  const { data } = await axiosInstance.get("/api/notifications");
  return data;
}

export async function deleteCourseService(id) {
  const { data } = await axiosInstance.delete(`/instructor/course/${id}`);
  return data;
}
