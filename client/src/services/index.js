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

export async function markLectureAsViewedService(courseId, lectureId, progress = {}) {
  const { data } = await axiosInstance.post(
    `/student/course-progress/mark-lecture-viewed`,
    {
      courseId,
      lectureId,
      ...progress,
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

export async function fetchCourseAssignmentsService(courseId) {
  const { data } = await axiosInstance.get(`/api/courses/${courseId}/assignments`);
  return data;
}

export async function createAssignmentService(courseId, payload) {
  const { data } = await axiosInstance.post(`/api/courses/${courseId}/assignments`, payload);
  return data;
}

export async function updateAssignmentService(assignmentId, payload) {
  const { data } = await axiosInstance.put(`/api/assignments/${assignmentId}`, payload);
  return data;
}

export async function uploadAssignmentFileService(assignmentId, formData) {
  const { data } = await axiosInstance.post(`/api/assignments/${assignmentId}/files`, formData);
  return data;
}

export async function fetchAssignmentFileUrlService(assignmentId, fileId) {
  const { data } = await axiosInstance.get(`/api/assignments/${assignmentId}/files/${fileId}/url`);
  return data;
}

export async function submitAssignmentService(assignmentId, payload) {
  const { data } = await axiosInstance.post(`/api/assignments/${assignmentId}/submissions`, payload);
  return data;
}

export async function gradeSubmissionService(submissionId, payload) {
  const { data } = await axiosInstance.patch(`/api/submissions/${submissionId}/grade`, payload);
  return data;
}

export async function fetchCourseQuizzesService(courseId) {
  const { data } = await axiosInstance.get(`/api/courses/${courseId}/quizzes`);
  return data;
}

export async function createQuizService(courseId, payload) {
  const { data } = await axiosInstance.post(`/api/courses/${courseId}/quizzes`, payload);
  return data;
}

export async function updateQuizService(quizId, payload) {
  const { data } = await axiosInstance.put(`/api/quizzes/${quizId}`, payload);
  return data;
}

export async function startQuizAttemptService(quizId) {
  const { data } = await axiosInstance.post(`/api/quizzes/${quizId}/start`);
  return data;
}

export async function submitQuizAttemptService(quizId, attemptId, answers) {
  const { data } = await axiosInstance.post(`/api/quizzes/${quizId}/attempt`, { attemptId, answers });
  return data;
}

export async function fetchQuizAttemptsService(quizId) {
  const { data } = await axiosInstance.get(`/api/quizzes/${quizId}/attempts`);
  return data;
}

export async function releaseQuizResultsService(quizId) {
  const { data } = await axiosInstance.patch(`/api/quizzes/${quizId}/release-results`);
  return data;
}

export async function fetchCourseAnalyticsService(courseId) {
  const { data } = await axiosInstance.get(`/api/courses/${courseId}/analytics`);
  return data;
}
