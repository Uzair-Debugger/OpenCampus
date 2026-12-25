import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function MetricCards({ items = [] }) {
  if (!items.length) return null;
  return (
    <div className="report-figures grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <Card key={item.label}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              {item.label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {item.value ?? "-"}
            </p>
            {item.hint ? (
              <p className="mt-1 text-xs text-slate-500">{item.hint}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function DateRangeControls({
  from,
  to,
  onFromChange,
  onToChange,
  onApply,
  onReset,
  busy = false,
}) {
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
            <Input
              type="date"
              value={from}
              onChange={(event) => onFromChange(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            To (UTC)
            <Input
              type="date"
              value={to}
              onChange={(event) => onToChange(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy}>
            Apply
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onReset}
            disabled={busy}
          >
            Reset
          </Button>
        </form>
        <p className="mt-2 text-xs text-slate-500">
          The default period is 30 days. Both dates are inclusive.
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
          <p role="status" className="text-sm text-slate-600">
            Loading analytics…
          </p>
        </CardContent>
      </Card>
    );
  }
  if (error) {
    return (
      <div
        role="alert"
        className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        {error}
      </div>
    );
  }
  if (empty) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-slate-600">
            {emptyMessage || "No data available for this range."}
          </p>
        </CardContent>
      </Card>
    );
  }
  return children;
}

export function TrendBars({ title, series = [], description }) {
  const points = Array.isArray(series) ? series : [];
  const max = Math.max(1, ...points.map((point) => Number(point.count) || 0));
  const [index, select] = useState(null);
  const current =
    points[Math.min(index ?? points.length - 1, points.length - 1)];
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="capitalize">{title}</CardTitle>
        {description && <p>{description}</p>}
      </CardHeader>
      <CardContent>
        {!points.length ? (
          <p>No events in this range.</p>
        ) : (
          <>
            <div className="barplot" aria-hidden="true">
              {points.map((p, i) => (
                <div
                  key={p.date}
                  onMouseEnter={() => select(i)}
                  style={{
                    height: ((Number(p.count) || 0) / max) * 100 + "%",
                    background: p === current ? "#986c21" : undefined,
                  }}
                />
              ))}
            </div>
            <input
              className="timeline"
              aria-label={title + " date"}
              aria-valuetext={current.date + ", " + current.count}
              type="range"
              min={0}
              max={points.length - 1}
              value={Math.min(index ?? points.length - 1, points.length - 1)}
              onChange={(e) => select(+e.target.value)}
            />
            <div className="flex justify-between text-sm">
              <span>{points[0].date}</span>
              <strong>
                {current.date} · {current.count}
              </strong>
            </div>
          </>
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
        <Button
          size="sm"
          variant="outline"
          disabled={pagination.page <= 1}
          onClick={() => onChange(pagination.page - 1)}
        >
          Previous
        </Button>
        <span>
          Page {pagination.page} / {pagination.pages || 1}
        </span>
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
