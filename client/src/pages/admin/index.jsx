import { PaginationControls } from "@/components/analytics-view";
import { useEffect, useMemo, useState } from "react";
import {
  createAdminCategoryService,
  deleteAdminCategoryService,
  fetchAdminAuditEventsService,
  fetchAdminCategoriesService,
  fetchAdminCourseDetailService,
  fetchAdminCoursesService,
  fetchAdminDashboardService,
  fetchAdminEnrollmentsService,
  fetchAdminInstructorsService,
  fetchAdminReviewsService,
  fetchAdminUsersService,
  moderateAdminCourseService,
  moderateAdminReviewService,
  updateAdminCategoryService,
  updateAdminEnrollmentService,
  updateAdminUserService,
} from "@/services";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";

const TABS = [
  "Dashboard",
  "Users",
  "Instructors",
  "Courses",
  "Categories",
  "Enrollments",
  "Reviews",
  "Audit",
];

function StatusPill({ value }) {
  const tone =
    {
      active: "bg-emerald-100 text-emerald-800",
      published: "bg-emerald-100 text-emerald-800",
      visible: "bg-emerald-100 text-emerald-800",
      in_review: "bg-amber-100 text-amber-800",
      reported: "bg-amber-100 text-amber-800",
      changes_requested: "bg-orange-100 text-orange-800",
      draft: "bg-slate-100 text-slate-700",
      archived: "bg-slate-200 text-slate-700",
      disabled: "bg-rose-100 text-rose-800",
      rejected: "bg-rose-100 text-rose-800",
      hidden: "bg-rose-100 text-rose-800",
    }[value] || "bg-slate-100 text-slate-700";
  return (
    <span
      className={`inline-flex rounded px-2 py-1 text-xs font-medium ${tone}`}
    >
      {String(value || "-")}
    </span>
  );
}

function AdminPage() {
  const [tab, setTab] = useState("Dashboard");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState({
    items: [],
    page: 1,
    pages: 1,
    total: 0,
  });
  const [userQuery, setUserQuery] = useState({
    page: 1,
    search: "",
    role: "",
    status: "",
    sort: "createdAt_desc",
  });
  const [instructors, setInstructors] = useState({
    items: [],
    page: 1,
    pages: 1,
  });
  const [courses, setCourses] = useState({ items: [], page: 1, pages: 1 });
  const [courseQuery, setCourseQuery] = useState({
    page: 1,
    status: "in_review",
    search: "",
  });
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseReason, setCourseReason] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoryForm, setCategoryForm] = useState({
    name: "",
    slug: "",
    description: "",
  });
  const [enrollments, setEnrollments] = useState({
    items: [],
    page: 1,
    pages: 1,
  });
  const [enrollmentQuery, setEnrollmentQuery] = useState({
    page: 1,
    status: "",
  });
  const [reviews, setReviews] = useState({ items: [], page: 1, pages: 1 });
  const [reviewQuery, setReviewQuery] = useState({
    page: 1,
    status: "reported",
  });
  const [audit, setAudit] = useState({ items: [], page: 1, pages: 1 });

  async function run(task) {
    setLoading(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(e?.response?.data?.message || e?.message || "Request failed");
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboard() {
    const res = await fetchAdminDashboardService();
    if (res.success) setDashboard(res.data);
  }
  async function loadUsers(query = userQuery) {
    const r = await fetchAdminUsersService(query.page, query.search, query);
    if (r.success) setUsers(r.data);
  }
  async function loadInstructors(page = 1) {
    const res = await fetchAdminInstructorsService({ page, limit: 50 });
    if (res.success) setInstructors(res.data);
  }
  async function loadCourses(query = courseQuery) {
    const res = await fetchAdminCoursesService(query);
    if (res.success) setCourses(res.data);
  }
  async function loadCategories() {
    const res = await fetchAdminCategoriesService(true);
    if (res.success) setCategories(res.data || []);
  }
  async function loadEnrollments(query = enrollmentQuery) {
    const res = await fetchAdminEnrollmentsService(query);
    if (res.success) setEnrollments(res.data);
  }
  async function loadReviews(query = reviewQuery) {
    const res = await fetchAdminReviewsService(query);
    if (res.success) setReviews(res.data);
  }
  async function loadAudit(page = 1) {
    const res = await fetchAdminAuditEventsService({ page, limit: 50 });
    if (res.success) setAudit(res.data);
  }

  useEffect(() => {
    run(async () => {
      if (tab === "Dashboard") await loadDashboard();
      if (tab === "Users") await loadUsers(userQuery);
      if (tab === "Instructors") await loadInstructors();
      if (tab === "Courses") await loadCourses(courseQuery);
      if (tab === "Categories") await loadCategories();
      if (tab === "Enrollments") await loadEnrollments(enrollmentQuery);
      if (tab === "Reviews") await loadReviews(reviewQuery);
      if (tab === "Audit") await loadAudit();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function handleUserUpdate(id, payload) {
    await run(async () => {
      const res = await updateAdminUserService(id, payload);
      if (res.success) {
        setNotice("User updated.");
        await loadUsers(userQuery);
        await loadDashboard();
      }
    });
  }

  async function openCourse(courseId) {
    await run(async () => {
      const res = await fetchAdminCourseDetailService(courseId);
      if (res.success) setSelectedCourse(res.data);
    });
  }

  async function moderateCourse(action) {
    if (!selectedCourse?._id) return;
    await run(async () => {
      const res = await moderateAdminCourseService(selectedCourse._id, {
        action,
        reason: courseReason,
      });
      if (res.success) {
        setNotice(`Course ${action} completed.`);
        setCourseReason("");
        setSelectedCourse(res.data);
        await loadCourses(courseQuery);
        await loadDashboard();
      }
    });
  }

  async function saveCategory(e) {
    e.preventDefault();
    await run(async () => {
      const res = await createAdminCategoryService(categoryForm);
      if (res.success) {
        setCategoryForm({ name: "", slug: "", description: "" });
        setNotice("Category created.");
        await loadCategories();
      }
    });
  }

  async function toggleCategory(cat) {
    await run(async () => {
      const res = cat.isActive
        ? await deleteAdminCategoryService(cat._id)
        : await updateAdminCategoryService(cat._id, { isActive: true });
      if (res.success) {
        setNotice("Category updated.");
        await loadCategories();
      }
    });
  }

  async function changeEnrollmentStatus(id, status) {
    await run(async () => {
      const res = await updateAdminEnrollmentService(id, { status });
      if (res.success) {
        setNotice("Enrollment updated.");
        await loadEnrollments(enrollmentQuery);
      }
    });
  }

  async function moderateReview(id, status) {
    const note = window.prompt("Moderation note (optional):", "") || "";
    await run(async () => {
      const res = await moderateAdminReviewService(id, { status, note });
      if (res.success) {
        setNotice("Review moderated.");
        await loadReviews(reviewQuery);
        await loadDashboard();
      }
    });
  }

  const dashboardCards = useMemo(
    () => [
      ["Courses", dashboard?.courseCount],
      ["Orders", dashboard?.orderCount],
      ["Revenue", `$${dashboard?.revenue || 0}`],
      ["Users", dashboard?.roleCounts?.reduce((n, r) => n + r.count, 0) || 0],
      ["Pending review", dashboard?.pendingCourses || 0],
      ["Reported reviews", dashboard?.reportedReviews || 0],
    ],
    [dashboard],
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mast">
          <div>
            <span>Administration</span>
            <h1 className="text-3xl font-bold">Platform control center</h1>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Button
              key={t}
              variant={tab === t ? "default" : "outline"}
              onClick={() => {
                setNotice("");
                setError("");
                setTab(t);
              }}
            >
              {t}
            </Button>
          ))}
        </div>

        {error ? (
          <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="mb-4 rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            {notice}
          </div>
        ) : null}
        {loading ? (
          <div className="mb-4 text-sm text-slate-600">Loading...</div>
        ) : null}

        {tab === "Dashboard" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dashboardCards.map(([label, value]) => (
              <Card key={label}>
                <CardHeader>
                  <CardTitle className="text-sm text-slate-500">
                    {label}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{value ?? "-"}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {tab === "Users" && (
          <Card>
            <CardHeader>
              <CardTitle>User management</CardTitle>
              <div className="mt-3 grid gap-2 md:grid-cols-5">
                <Input
                  value={userQuery.search}
                  onChange={(e) =>
                    setUserQuery({ ...userQuery, search: e.target.value })
                  }
                  placeholder="Search name or email"
                />
                <select
                  className="rounded border px-2 py-2 text-sm"
                  value={userQuery.role}
                  onChange={(e) =>
                    setUserQuery({ ...userQuery, role: e.target.value })
                  }
                >
                  <option value="">All roles</option>
                  <option value="student">Student</option>
                  <option value="instructor">Instructor</option>
                  <option value="admin">Admin</option>
                </select>
                <select
                  className="rounded border px-2 py-2 text-sm"
                  value={userQuery.status}
                  onChange={(e) =>
                    setUserQuery({ ...userQuery, status: e.target.value })
                  }
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </select>
                <select
                  className="rounded border px-2 py-2 text-sm"
                  value={userQuery.sort}
                  onChange={(e) =>
                    setUserQuery({ ...userQuery, sort: e.target.value })
                  }
                >
                  <option value="createdAt_desc">Newest</option>
                  <option value="createdAt_asc">Oldest</option>
                  <option value="name_asc">Name A-Z</option>
                  <option value="name_desc">Name Z-A</option>
                  <option value="email_asc">Email A-Z</option>
                </select>
                <Button
                  onClick={() =>
                    run(() => loadUsers({ ...userQuery, page: 1 }))
                  }
                >
                  Apply
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.items.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-slate-500"
                      >
                        No users found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    users.items.map((user) => (
                      <TableRow key={user._id}>
                        <TableCell>{user.userName}</TableCell>
                        <TableCell>{user.userEmail}</TableCell>
                        <TableCell>
                          <select
                            className="rounded border px-2 py-1"
                            value={user.role}
                            onChange={(e) =>
                              handleUserUpdate(user._id, {
                                role: e.target.value,
                              })
                            }
                          >
                            <option value="student">Student</option>
                            <option value="instructor">Instructor</option>
                            <option value="admin">Admin</option>
                          </select>
                        </TableCell>
                        <TableCell>
                          <StatusPill
                            value={user.isActive ? "active" : "disabled"}
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleUserUpdate(user._id, {
                                isActive: !user.isActive,
                              })
                            }
                          >
                            {user.isActive ? "Disable" : "Enable"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
                <span>{users.total} users</span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={users.page <= 1}
                    onClick={() => {
                      const q = { ...userQuery, page: users.page - 1 };
                      setUserQuery(q);
                      run(() => loadUsers(q));
                    }}
                  >
                    Prev
                  </Button>
                  <span>
                    Page {users.page} / {users.pages || 1}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={users.page >= (users.pages || 1)}
                    onClick={() => {
                      const q = { ...userQuery, page: users.page + 1 };
                      setUserQuery(q);
                      run(() => loadUsers(q));
                    }}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {tab === "Instructors" && (
          <Card>
            <CardHeader>
              <CardTitle>Instructor management</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Verified</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {instructors.items.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-slate-500"
                      >
                        No instructors found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    instructors.items.map((user) => (
                      <TableRow key={user._id}>
                        <TableCell>{user.userName}</TableCell>
                        <TableCell>{user.userEmail}</TableCell>
                        <TableCell>
                          <StatusPill
                            value={user.instructorVerified ? "active" : "draft"}
                          />
                          {user.instructorVerified
                            ? " Verified"
                            : " Unverified"}
                        </TableCell>
                        <TableCell>
                          <StatusPill
                            value={user.isActive ? "active" : "disabled"}
                          />
                        </TableCell>
                        <TableCell className="space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleUserUpdate(user._id, {
                                instructorVerified: !user.instructorVerified,
                              })
                            }
                          >
                            {user.instructorVerified ? "Unverify" : "Verify"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleUserUpdate(user._id, {
                                isActive: !user.isActive,
                              })
                            }
                          >
                            {user.isActive ? "Disable" : "Enable"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={instructors}
                onChange={(page) => run(() => loadInstructors(page))}
              />
            </CardContent>
          </Card>
        )}

        {tab === "Courses" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Course moderation queue</CardTitle>
                <div className="mt-3 flex gap-2">
                  <select
                    className="rounded border px-2 py-2 text-sm"
                    value={courseQuery.status}
                    onChange={(e) =>
                      setCourseQuery({ ...courseQuery, status: e.target.value })
                    }
                  >
                    <option value="">All statuses</option>
                    <option value="in_review">In review</option>
                    <option value="changes_requested">Changes requested</option>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                  <Input
                    value={courseQuery.search}
                    onChange={(e) =>
                      setCourseQuery({ ...courseQuery, search: e.target.value })
                    }
                    placeholder="Search title"
                  />
                  <Button
                    onClick={() =>
                      run(() => loadCourses({ ...courseQuery, page: 1 }))
                    }
                  >
                    Apply
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Instructor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {courses.items.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center text-slate-500"
                        >
                          No courses found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      courses.items.map((course) => (
                        <TableRow key={course._id}>
                          <TableCell className="font-medium">
                            {course.title || "Untitled"}
                          </TableCell>
                          <TableCell>
                            {course.instructorId?.userName ||
                              course.instructorName ||
                              "-"}
                          </TableCell>
                          <TableCell>
                            <StatusPill
                              value={
                                course.status ||
                                (course.isPublised ? "published" : "draft")
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openCourse(course._id)}
                            >
                              Review
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <PaginationControls
                  pagination={courses}
                  onChange={(page) =>
                    run(() => loadCourses({ ...courseQuery, page }))
                  }
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Course detail / preview</CardTitle>
              </CardHeader>
              <CardContent>
                {!selectedCourse ? (
                  <p className="text-sm text-slate-500">
                    Select a course to review.
                  </p>
                ) : (
                  <div className="space-y-3 text-sm">
                    <div>
                      <span className="font-semibold">Title:</span>{" "}
                      {selectedCourse.title}
                    </div>
                    <div>
                      <span className="font-semibold">Instructor:</span>{" "}
                      {selectedCourse.instructorId?.userName ||
                        selectedCourse.instructorName}{" "}
                      ({selectedCourse.instructorId?.userEmail || "-"})
                    </div>
                    <div>
                      <span className="font-semibold">Status:</span>{" "}
                      <StatusPill value={selectedCourse.status} />
                    </div>
                    <div>
                      <span className="font-semibold">Category:</span>{" "}
                      {selectedCourse.category || "-"} /{" "}
                      {selectedCourse.level || "-"} /{" "}
                      {selectedCourse.primaryLanguage || "-"}
                    </div>
                    <div>
                      <span className="font-semibold">Price:</span> $
                      {selectedCourse.pricing ?? 0}
                    </div>
                    <div>
                      <span className="font-semibold">Enrollments:</span>{" "}
                      {selectedCourse.enrollmentCount ?? 0}
                    </div>
                    <div>
                      <span className="font-semibold">Description:</span>{" "}
                      <p className="mt-1 whitespace-pre-wrap text-slate-700">
                        {selectedCourse.description || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold">Modules/Lessons:</span>{" "}
                      {(selectedCourse.modules || []).length} modules,{" "}
                      {(selectedCourse.modules || []).reduce(
                        (n, m) => n + (m.lessons || []).length,
                        0,
                      )}{" "}
                      lessons
                    </div>
                    {selectedCourse.moderation?.reviewReason ? (
                      <div className="rounded bg-amber-50 p-2">
                        <span className="font-semibold">
                          Last moderation reason:
                        </span>{" "}
                        {selectedCourse.moderation.reviewReason}
                      </div>
                    ) : null}
                    <textarea
                      className="w-full rounded border p-2"
                      rows={3}
                      placeholder="Reason (required for reject/request changes)"
                      value={courseReason}
                      onChange={(e) => setCourseReason(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => moderateCourse("approve")}>
                        Approve / Publish
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => moderateCourse("request_changes")}
                      >
                        Request changes
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => moderateCourse("reject")}
                      >
                        Reject to draft
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => moderateCourse("archive")}
                      >
                        Archive
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => moderateCourse("restore_draft")}
                      >
                        Restore draft
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {tab === "Categories" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Add category</CardTitle>
              </CardHeader>
              <CardContent>
                <form className="space-y-3" onSubmit={saveCategory}>
                  <Input
                    placeholder="Name"
                    value={categoryForm.name}
                    onChange={(e) =>
                      setCategoryForm({ ...categoryForm, name: e.target.value })
                    }
                  />
                  <Input
                    placeholder="Slug (optional)"
                    value={categoryForm.slug}
                    onChange={(e) =>
                      setCategoryForm({ ...categoryForm, slug: e.target.value })
                    }
                  />
                  <Input
                    placeholder="Description"
                    value={categoryForm.description}
                    onChange={(e) =>
                      setCategoryForm({
                        ...categoryForm,
                        description: e.target.value,
                      })
                    }
                  />
                  <Button type="submit">Create category</Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Categories</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Slug</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categories.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center text-slate-500"
                        >
                          No categories.
                        </TableCell>
                      </TableRow>
                    ) : (
                      categories.map((cat) => (
                        <TableRow key={cat._id}>
                          <TableCell>{cat.name}</TableCell>
                          <TableCell>{cat.slug}</TableCell>
                          <TableCell>
                            <StatusPill
                              value={cat.isActive ? "active" : "disabled"}
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleCategory(cat)}
                            >
                              {cat.isActive ? "Disable" : "Enable"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        )}

        {tab === "Enrollments" && (
          <Card>
            <CardHeader>
              <CardTitle>Enrollment management</CardTitle>
              <div className="mt-3 flex gap-2">
                <select
                  className="rounded border px-2 py-2 text-sm"
                  value={enrollmentQuery.status}
                  onChange={(e) =>
                    setEnrollmentQuery({
                      ...enrollmentQuery,
                      status: e.target.value,
                    })
                  }
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="refunded">Refunded</option>
                </select>
                <Button
                  onClick={() =>
                    run(() => loadEnrollments({ ...enrollmentQuery, page: 1 }))
                  }
                >
                  Apply
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollments.items.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="text-center text-slate-500"
                      >
                        No enrollments found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    enrollments.items.map((en) => (
                      <TableRow key={en._id}>
                        <TableCell>
                          {en.userId?.userName || "-"}
                          <div className="text-xs text-slate-500">
                            {en.userId?.userEmail}
                          </div>
                        </TableCell>
                        <TableCell>{en.courseId?.title || "-"}</TableCell>
                        <TableCell>
                          <StatusPill value={en.status} />
                        </TableCell>
                        <TableCell>
                          <select
                            className="rounded border px-2 py-1 text-sm"
                            value={en.status}
                            onChange={(e) =>
                              changeEnrollmentStatus(en._id, e.target.value)
                            }
                          >
                            <option value="active">Active</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                            <option value="refunded">Refunded</option>
                          </select>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={enrollments}
                onChange={(page) =>
                  run(() => loadEnrollments({ ...enrollmentQuery, page }))
                }
              />
            </CardContent>
          </Card>
        )}

        {tab === "Reviews" && (
          <Card>
            <CardHeader>
              <CardTitle>Review moderation</CardTitle>
              <div className="mt-3 flex gap-2">
                <select
                  className="rounded border px-2 py-2 text-sm"
                  value={reviewQuery.status}
                  onChange={(e) =>
                    setReviewQuery({ ...reviewQuery, status: e.target.value })
                  }
                >
                  <option value="">All</option>
                  <option value="reported">Reported</option>
                  <option value="visible">Visible</option>
                  <option value="hidden">Hidden</option>
                  <option value="rejected">Rejected</option>
                </select>
                <Button
                  onClick={() =>
                    run(() => loadReviews({ ...reviewQuery, page: 1 }))
                  }
                >
                  Apply
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Comment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reviews.items.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="text-center text-slate-500"
                      >
                        No reviews found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    reviews.items.map((r) => (
                      <TableRow key={r._id}>
                        <TableCell>{r.courseId?.title || "-"}</TableCell>
                        <TableCell>{r.studentId?.userName || "-"}</TableCell>
                        <TableCell>{r.rating}</TableCell>
                        <TableCell className="max-w-md whitespace-normal">
                          {r.comment || "-"}
                          {r.reportReason ? (
                            <div className="mt-1 text-xs text-amber-700">
                              Report: {r.reportReason}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <StatusPill value={r.status} />
                        </TableCell>
                        <TableCell className="space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => moderateReview(r._id, "visible")}
                          >
                            Visible
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => moderateReview(r._id, "hidden")}
                          >
                            Hide
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => moderateReview(r._id, "rejected")}
                          >
                            Reject
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={reviews}
                onChange={(page) =>
                  run(() => loadReviews({ ...reviewQuery, page }))
                }
              />
            </CardContent>
          </Card>
        )}

        {tab === "Audit" && (
          <Card>
            <CardHeader>
              <CardTitle>Audit events</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Summary</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audit.items.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-slate-500"
                      >
                        No audit events yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    audit.items.map((ev) => (
                      <TableRow key={ev._id}>
                        <TableCell>
                          {ev.createdAt
                            ? new Date(ev.createdAt).toLocaleString()
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {ev.actorId?.userName || ev.actorRole || "-"}
                        </TableCell>
                        <TableCell>{ev.action}</TableCell>
                        <TableCell>{ev.targetType}</TableCell>
                        <TableCell className="max-w-md whitespace-normal">
                          {ev.summary}
                          {ev.reason ? (
                            <div className="text-xs text-slate-500">
                              Reason: {ev.reason}
                            </div>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={audit}
                onChange={(page) => run(() => loadAudit(page))}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default AdminPage;
