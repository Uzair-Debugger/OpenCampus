import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  DateRangeControls,
  MetricCards,
  PaginationControls,
  StatePanel,
  formatUtcDate,
} from "@/components/analytics-view";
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
import { fetchStudentAnalyticsService } from "@/services";

function toQuery(from, to, page = 1) {
  const query = { page, limit: 10 };
  if (from) query.from = from;
  if (to) query.to = to;
  return query;
}

function StudentAnalyticsPage() {
  const [filters, setFilters] = useState({ from: "", to: "" });
  const [query, setQuery] = useState(toQuery("", ""));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (params) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchStudentAnalyticsService(params);
      if (!response?.success) throw new Error(response?.message || "Analytics could not be loaded.");
      setData(response.data);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError?.message || "Analytics could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(query);
  }, [load, query]);

  const summary = data?.summary || {};
  const funnel = data?.completionFunnel || {};
  const coursePage = data?.courseOverview || { items: [], pagination: null };
  const activityPage = data?.recentActivity || { items: [], pagination: null };
  const assessment = data?.assessmentOverview || {};
  const hasContent =
    Boolean(data) &&
    (coursePage.items?.length > 0 ||
      activityPage.items?.length > 0 ||
      (assessment.deadlines || []).length > 0);

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-indigo-600">My learning</p>
            <h1 className="text-3xl font-bold">Learning analytics</h1>
            <p className="mt-1 text-sm text-slate-600">
              Progress, assessments, and deadlines derived only from your own canonical records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { window.location.href = "/certificates"; }}>
              My certificates
            </Button>
            <Link to="/student-courses">
              <Button variant="outline">My courses</Button>
            </Link>
          </div>
        </div>

        <DateRangeControls
          from={filters.from}
          to={filters.to}
          onFromChange={(from) => setFilters((current) => ({ ...current, from }))}
          onToChange={(to) => setFilters((current) => ({ ...current, to }))}
          onApply={() => setQuery(toQuery(filters.from, filters.to))}
          onReset={() => {
            setFilters({ from: "", to: "" });
            setQuery(toQuery("", ""));
          }}
          busy={loading}
        />

        <StatePanel
          loading={loading}
          error={error}
          empty={!hasContent}
          emptyMessage="No enrollments or learning activity are available for this range."
        >
          <MetricCards
            items={[
              { label: "Enrolled", value: summary.enrolled },
              { label: "In progress", value: summary.inProgress },
              { label: "Completed", value: summary.completed },
              { label: "Lessons completed", value: summary.lessonsCompleted },
              { label: "Assignments submitted", value: summary.assignmentsSubmitted },
              { label: "Quiz attempts", value: summary.quizAttempts },
              { label: "Active this period", value: summary.activeLearner ? "Yes" : "No" },
              {
                label: "Average grade",
                value: summary.averageGrade == null ? "-" : `${summary.averageGrade}%`,
              },
              { label: "Unread notifications", value: summary.unreadNotifications },
            ]}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Completion funnel</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  ["Enrolled", funnel.enrolled],
                  ["Started", funnel.started],
                  ["Completed", funnel.completed],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="flex justify-between text-sm">
                      <span>{label}</span>
                      <span className="font-semibold">{value ?? 0}</span>
                    </div>
                    <div className="mt-1 h-2 w-full rounded bg-slate-100">
                      <div
                        className="h-2 rounded bg-indigo-500"
                        style={{ width: `${funnel.enrolled ? ((value || 0) / funnel.enrolled) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
                <p className="text-sm text-slate-600">Completion rate: {funnel.completionRate ?? 0}%</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Assessment overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>Assignments: {assessment.assignmentsTotal ?? 0} total, {assessment.assignmentsPending ?? 0} pending, {assessment.assignmentsGraded ?? 0} graded</p>
                <p>Quizzes: {assessment.quizzesTotal ?? 0} total, {assessment.quizAttempts ?? 0} submitted attempts</p>
                <div className="pt-2">
                  <p className="font-semibold">Upcoming deadlines</p>
                  {!(assessment.deadlines || []).length ? (
                    <p className="text-slate-500">No upcoming deadlines.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {assessment.deadlines.map((item) => (
                        <li key={`${item.type}-${item.id}`} className="flex justify-between gap-3">
                          <span>{item.title}</span>
                          <span className="text-slate-500">{formatUtcDate(item.dueAt)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Course overview</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Progress</TableHead>
                    <TableHead>Lessons</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!coursePage.items?.length ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-slate-500">No enrolled courses.</TableCell></TableRow>
                  ) : coursePage.items.map((course) => (
                    <TableRow key={String(course.courseId)}>
                      <TableCell className="font-medium">{course.title}</TableCell>
                      <TableCell>{course.status}</TableCell>
                      <TableCell>{course.percentComplete ?? 0}%</TableCell>
                      <TableCell>{course.lessonsCompleted ?? 0} / {course.lessonsRequired ?? 0}</TableCell>
                      <TableCell>
                        <Link to={`/course-progress/${course.courseId}`}>
                          <Button size="sm" variant="outline">Continue</Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={coursePage.pagination}
                onChange={(page) => setQuery((current) => ({ ...current, page }))}
              />
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Continue learning</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {!(data?.continueLearning?.items || []).length ? (
                  <p className="text-sm text-slate-500">No courses in progress.</p>
                ) : data.continueLearning.items.map((course) => (
                  <div key={String(course.courseId)} className="flex items-center justify-between gap-3 rounded border p-3">
                    <div>
                      <p className="font-medium">{course.title}</p>
                      <p className="text-xs text-slate-500">{course.percentComplete ?? 0}% complete</p>
                    </div>
                    <Link to={`/course-progress/${course.courseId}`}>
                      <Button size="sm" variant="outline">Resume</Button>
                    </Link>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
              <CardContent>
                {!activityPage.items?.length ? (
                  <p className="text-sm text-slate-500">No activity in this range.</p>
                ) : (
                  <ul className="space-y-2">
                    {activityPage.items.map((event, index) => (
                      <li key={`${event.type}-${index}`} className="flex justify-between gap-3 text-sm">
                        <span>{event.title || event.type}</span>
                        <span className="text-slate-500">{formatUtcDate(event.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <PaginationControls
                  pagination={activityPage.pagination}
                  onChange={(page) => setQuery((current) => ({ ...current, page }))}
                />
              </CardContent>
            </Card>
          </div>
        </StatePanel>
      </div>
    </div>
  );
}

export default StudentAnalyticsPage;
