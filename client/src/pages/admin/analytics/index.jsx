import { formatUtcDate } from "@/components/analytics-view/date";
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
import { fetchPlatformAnalyticsService } from "@/services";

function toQuery(from, to, page = 1) {
  const query = { page, limit: 10 };
  if (from) query.from = from;
  if (to) query.to = to;
  return query;
}

function CountTable({ title, items = [] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {!items.length ? (
          <p className="text-sm text-slate-500">No records.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {items.map((item) => (
              <li key={String(item._id)} className="flex justify-between gap-3">
                <span className="capitalize">{String(item._id ?? "-")}</span>
                <span className="font-semibold">{item.count ?? 0}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function AdminAnalyticsPage() {
  const [filters, setFilters] = useState({ from: "", to: "" });
  const [query, setQuery] = useState(toQuery("", ""));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (params) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchPlatformAnalyticsService(params);
      if (!response?.success)
        throw new Error(
          response?.message || "Platform analytics could not be loaded.",
        );
      setData(response.data);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Platform analytics could not be loaded.",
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
  const enrollments = data?.recentEnrollments || {
    items: [],
    pagination: null,
  };
  const hasContent =
    Boolean(data) &&
    ((summary.users || 0) > 0 || (enrollments.items || []).length > 0);

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="mast">
          <span>Administration</span>
          <h1>Platform analytics</h1>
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
          emptyMessage="No platform records are available for this range."
        >
          <MetricCards
            items={[
              { label: "Users", value: summary.users },
              { label: "Courses", value: summary.courses },
              { label: "Active learners", value: summary.activeLearners },
              { label: "Enrollments", value: summary.enrollmentCount },
              {
                label: "Confirmed revenue",
                value: `$${summary.confirmedRevenue ?? 0}`,
              },
              { label: "Completed", value: summary.completedEnrollments },
              { label: "Cancelled", value: summary.cancelledEnrollments },
              {
                label: "Pending submissions",
                value: summary.pendingSubmissions,
              },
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

            <div className="grid gap-4 sm:grid-cols-3">
              <CountTable
                title="User roles"
                items={data?.userRoleCounts || []}
              />
              <CountTable
                title="User status"
                items={data?.userStatusCounts || []}
              />
              <CountTable
                title="Course status"
                items={data?.courseStatusCounts || []}
              />
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent canonical enrollments</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Enrollment</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!enrollments.items?.length ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-slate-500"
                      >
                        No enrollments in this range.
                      </TableCell>
                    </TableRow>
                  ) : (
                    enrollments.items.map((item) => (
                      <TableRow key={String(item.enrollmentId)}>
                        <TableCell className="font-mono text-xs">
                          {String(item.enrollmentId).slice(-8)}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {String(item.courseId).slice(-8)}
                        </TableCell>
                        <TableCell>{item.status}</TableCell>
                        <TableCell>{item.source}</TableCell>
                        <TableCell>{formatUtcDate(item.createdAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <PaginationControls
                pagination={enrollments.pagination}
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

export default AdminAnalyticsPage;
