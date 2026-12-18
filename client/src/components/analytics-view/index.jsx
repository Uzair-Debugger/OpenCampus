import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function formatUtcDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return `${date.toISOString().replace("T", " ").slice(0, 16)} UTC`;
}

export function MetricCards({ items = [] }) {
  if (!items.length) return null;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">{item.label}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{item.value ?? "-"}</p>
            {item.hint ? <p className="mt-1 text-xs text-slate-500">{item.hint}</p> : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function DateRangeControls({ from, to, onFromChange, onToChange, onApply, onReset, busy = false }) {
  return (
    <Card className="mb-6">
      <CardContent className="pt-6">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            onApply();
          }}
        >
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            From (UTC)
            <Input type="date" value={from} onChange={(event) => onFromChange(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            To (UTC)
            <Input type="date" value={to} onChange={(event) => onToChange(event.target.value)} />
          </label>
          <Button type="submit" disabled={busy}>Apply</Button>
          <Button type="button" variant="outline" onClick={onReset} disabled={busy}>Reset</Button>
        </form>
        <p className="mt-2 text-xs text-slate-500">
          Date-only ranges are interpreted in UTC. The end date includes the full day (23:59:59.999 UTC).
        </p>
      </CardContent>
    </Card>
  );
}

export function StatePanel({ loading, error, empty, emptyMessage, children }) {
  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p role="status" className="text-sm text-slate-600">Loading analytics…</p>
        </CardContent>
      </Card>
    );
  }
  if (error) {
    return (
      <div role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }
  if (empty) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-slate-600">{emptyMessage || "No data available for this range."}</p>
        </CardContent>
      </Card>
    );
  }
  return children;
}

export function TrendBars({ title, series = [], description }) {
  const points = Array.isArray(series) ? series : [];
  const max = Math.max(1, ...points.map((point) => Number(point.count) || 0));
  const labelEvery = Math.max(1, Math.ceil(points.length / 8));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <p className="text-xs text-slate-500">{description}</p> : null}
      </CardHeader>
      <CardContent>
        {!points.length ? (
          <p className="text-sm text-slate-500">No events in this range.</p>
        ) : (
          <div className="flex h-40 items-end gap-1">
            {points.map((point, index) => (
              <div key={point.date} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <div
                  className="w-full rounded-t bg-indigo-500"
                  style={{ height: `${Math.max(2, ((Number(point.count) || 0) / max) * 100)}%` }}
                  title={`${point.date}: ${point.count || 0}`}
                />
                <span className="h-4 w-full truncate text-center text-[10px] text-slate-500">
                  {index % labelEvery === 0 ? String(point.date).slice(5) : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PaginationControls({ pagination, onChange }) {
  if (!pagination || (pagination.pages || 1) <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
      <span>{pagination.total || 0} records</span>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" disabled={pagination.page <= 1} onClick={() => onChange(pagination.page - 1)}>
          Previous
        </Button>
        <span>Page {pagination.page} / {pagination.pages || 1}</span>
        <Button
          size="sm"
          variant="outline"
          disabled={pagination.page >= (pagination.pages || 1)}
          onClick={() => onChange(pagination.page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
