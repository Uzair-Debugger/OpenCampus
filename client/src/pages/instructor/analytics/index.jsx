import { formatUtcDate } from "@/components/analytics-view/date";
import { Link } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import {
  DateRangeControls,
  MetricCards,
  PaginationControls,
  StatePanel,
  TrendBars,
} from "@/components/analytics-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchInstructorAnalyticsService } from "@/services";

function toQuery(from, to, page = 1) {
  const query = { page, limit: 10 };
  if (from) query.from = from;
  if (to) query.to = to;
  return query;
}

function InstructorAnalyticsPage() {
  const [filters, setFilters] = useState({ from: "", to: "" });
  const [query, setQuery] = useState(toQuery("", ""));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (params) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchInstructorAnalyticsService(params);
      if (!response?.success)
        throw new Error(
          response?.message || "Instructor analytics could not be loaded.",
        );
      setData(response.data);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Instructor analytics could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(query);
  }, [load, query]);

  const summary = data?.summary || {};
  const funnel = data?.completionFunnel || {};
  const coursePage = data?.coursePerformance || { items: [], pagination: null };
  const backlogPage = data?.submissionBacklog || {
    items: [],
    pagination: null,
  };
  const hasContent =
    Boolean(data) &&
    ((coursePage.items || []).length > 0 ||
      (backlogPage.items || []).length > 0 ||
      (summary.enrollmentCount || 0) > 0);

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="mast">
          <span>Instructor analytics</span>
          <h1>Revenue &amp; performance</h1>
        </div>

        <DateRangeControls
          from={filters.from}
          to={filters.to}
          onFromChange={(from) =>
            setFilters((current) => ({ ...current, from }))
          }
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
          emptyMessage="No owned courses, enrollments, or submissions are available for this range."
        >
          <MetricCards
            items={[
              { label: "Owned courses", value: summary.courseCount },
              { label: "Unique students", value: summary.uniqueStudents },
              { label: "Active learners", value: summary.activeLearners },
              { label: "Enrollments", value: summary.enrollmentCount },
              {
                label: "Confirmed revenue",
                value: `$${summary.confirmedRevenue ?? 0}`,
              },
              { label: "Completed", value: summary.completedEnrollments },
              { label: "Submission backlog", value: summary.submissionBacklog },
              { label: "Graded submissions", value: summary.gradedSubmissions },
              { label: "Quiz attempts", value: summary.quizAttempts },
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
                        style={{
                          width: `${funnel.enrolled ? ((value || 0) / funnel.enrolled) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
                <p className="text-sm text-slate-600">
                  Completion rate: {funnel.completionRate ?? 0}%
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Grade distribution</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {!(data?.gradeDistribution || []).length ? (
                  <p className="text-sm text-slate-500">
                    No graded assessments yet.
                  </p>
                ) : (
                  data.gradeDistribution.map((bucket) => (
                    <div
                      key={bucket.label}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="w-16 text-slate-600">
                        {bucket.label}
                      </span>
                      <div className="h-3 flex-1 rounded bg-slate-100">
                        <div
                          className="h-3 rounded bg-indigo-500"
                          style={{
                            width: `${Math.max(2, (bucket.count / Math.max(1, ...data.gradeDistribution.map((item) => item.count))) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="w-8 text-right font-semibold">
                        {bucket.count}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Course performance</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Students</TableHead>
                    <TableHead>Enrollments</TableHead>
                    <TableHead>Completion</TableHead>
                    <TableHead>Backlog</TableHead>
                    <TableHead>Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!coursePage.items?.length ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="text-center text-slate-500"
                      >
                        No owned courses.
                      </TableCell>
                    </TableRow>
                  ) : (
                    coursePage.items.map((course) => (
                      <TableRow key={String(course.courseId)}>
                        <TableCell className="font-medium">
                          {course.title}
                        </TableCell>
                        <TableCell>{course.status}</TableCell>
                        <TableCell>{course.uniqueStudents ?? 0}</TableCell>
                        <TableCell>{course.enrollmentCount ?? 0}</TableCell>
                        <TableCell>
                          {course.completionRate ?? 0}% ({course.completed ?? 0}
                          )
                        </TableCell>
                        <TableCell>{course.submissionBacklog ?? 0}</TableCell>
                        <TableCell>${course.confirmedRevenue ?? 0}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={coursePage.pagination}
                onChange={(page) =>
                  setQuery((current) => ({ ...current, page }))
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Submission backlog</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Assignment</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Submitted</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!backlogPage.items?.length ? (
                    <TableRow>
                      <TableCell
                        colSpan={3}
                        className="text-center text-slate-500"
                      >
                        No submissions waiting for review.
                      </TableCell>
                    </TableRow>
                  ) : (
                    backlogPage.items.map((item) => (
                      <TableRow key={String(item.submissionId)}>
                        <TableCell className="font-medium">
                          <Link
                            className="underline"
                            to={
                              "/instructor/course/" +
                              item.courseId +
                              "/assessments"
                            }
                          >
                            {item.assignmentTitle}
                          </Link>
                        </TableCell>
                        <TableCell>{item.courseTitle}</TableCell>
                        <TableCell>{formatUtcDate(item.submittedAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={backlogPage.pagination}
                onChange={(page) =>
                  setQuery((current) => ({ ...current, page }))
                }
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {Object.entries(data?.trends || {}).map(([key, series]) => (
              <TrendBars
                key={key}
                title={key.replace(/([A-Z])/g, " $1")}
                series={series}
              />
            ))}
          </div>
        </StatePanel>
      </div>
    </div>
  );
}

export default InstructorAnalyticsPage;
