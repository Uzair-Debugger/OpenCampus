import { lazy, Suspense } from "react";
import LiveClasses from "./pages/live-class";
import { Route, Routes } from "react-router-dom";
import AuthPage from "./pages/auth";
import RouteGuard from "./components/route-guard";
import { useContext } from "react";
import { AuthContext } from "./context/auth-context";
import InstructorDashboardpage from "./pages/instructor";
import StudentViewCommonLayout from "./components/student-view/common-layout";
import StudentHomePage from "./pages/student/home";
import NotFoundPage from "./pages/not-found";
import AddNewCoursePage from "./pages/instructor/add-new-course";
import StudentViewCoursesPage from "./pages/student/courses";
import StudentViewCourseDetailsPage from "./pages/student/course-details";
import PaypalPaymentReturnPage from "./pages/student/payment-return";
import StudentCoursesPage from "./pages/student/student-courses";
import StudentViewCourseProgressPage from "./pages/student/course-progress";
import AdminPage from "./pages/admin";
import CourseAssessmentsPage from "./pages/course-assessments";
import InstructorAnalyticsPage from "./pages/instructor/analytics";
import AdminAnalyticsPage from "./pages/admin/analytics";
import StudentAnalyticsPage from "./pages/student/analytics";
import StudentCertificatesPage from "./pages/student/certificates";
import CertificateViewPage from "./pages/student/certificates/view";
import CertificateVerificationPage from "./pages/certificate-verification";
import PreJoinPage from "./pages/live-class/pre-join";

const Classroom = lazy(() => import("./pages/live-class/room"));
function App() {
  const { auth } = useContext(AuthContext);

  return (
    <Routes>
      <Route
        path="/live/room/:id"
        element={
          <RouteGuard
            authenticated={auth?.authenticate}
            user={auth?.user}
            element={
              <Suspense fallback={<p>Opening classroom…</p>}>
                <Classroom />
              </Suspense>
            }
          />
        }
      />
      <Route
        path="/live"
        element={
          <RouteGuard
            authenticated={auth?.authenticate}
            user={auth?.user}
            element={<LiveClasses />}
          />
        }
      />
      <Route
        path="/auth"
        element={
          <RouteGuard
            element={<AuthPage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      <Route
        path="/live/preview"
        element={
          <RouteGuard
            element={<PreJoinPage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />

      <Route
        path="/instructor"
        element={
          <RouteGuard
            element={<InstructorDashboardpage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      <Route
        path="/instructor/create-new-course"
        element={
          <RouteGuard
            element={<AddNewCoursePage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      <Route
        path="/instructor/edit-course/:courseId"
        element={
          <RouteGuard
            element={<AddNewCoursePage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      <Route
        path="/instructor/course/:courseId/assessments"
        element={
          <RouteGuard
            element={<CourseAssessmentsPage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      <Route
        path="/instructor/analytics"
        element={
          <RouteGuard
            element={<InstructorAnalyticsPage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      <Route
        path="/admin"
        element={
          <RouteGuard
            element={<AdminPage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <RouteGuard
            element={<AdminAnalyticsPage />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      />
      {/* Public verification must remain accessible without authentication. */}
      <Route
        path="/verify-certificate"
        element={<CertificateVerificationPage />}
      />
      <Route
        path="/verify-certificate/:verificationId"
        element={<CertificateVerificationPage />}
      />
      <Route
        path="/"
        element={
          <RouteGuard
            element={<StudentViewCommonLayout />}
            authenticated={auth?.authenticate}
            user={auth?.user}
          />
        }
      >
        <Route path="" element={<StudentHomePage />} />
        <Route path="home" element={<StudentHomePage />} />
        <Route path="courses" element={<StudentViewCoursesPage />} />
        <Route
          path="course/details/:id"
          element={<StudentViewCourseDetailsPage />}
        />
        <Route path="payment-return" element={<PaypalPaymentReturnPage />} />
        <Route path="student-courses" element={<StudentCoursesPage />} />
        <Route
          path="course-progress/:id"
          element={<StudentViewCourseProgressPage />}
        />
        <Route
          path="course/:id/assessments"
          element={<CourseAssessmentsPage />}
        />
        <Route
          path="dashboard"
          element={<StudentAnalyticsPage view="dashboard" key="dashboard" />}
        />
        <Route
          path="profile"
          element={<StudentAnalyticsPage view="profile" key="profile" />}
        />
        <Route path="analytics" element={<StudentAnalyticsPage />} />
        <Route path="certificates" element={<StudentCertificatesPage />} />
        <Route
          path="certificates/:certificateId"
          element={<CertificateViewPage />}
        />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
