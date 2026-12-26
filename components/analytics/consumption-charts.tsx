"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartPanel } from "@/components/shared/chart-panel";
import { Button } from "@/components/ui/button";
import type { AnalyticsSeriesPoint } from "@/lib/analytics/consumption";
import { formatCurrency, formatKwh } from "@/lib/billing/money";

interface ChartTooltipPayloadItem {
  payload?: AnalyticsSeriesPoint;
}

function ConsumptionTooltip({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  mode: "daily" | "total";
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] p-3 text-xs shadow-lg">
      <p className="font-semibold text-[var(--ww-text)]">{item.providerName}</p>
      <p className="text-[var(--ww-text-muted)]">
        {item.startDate} → {item.endDate} ({item.days} days)
      </p>
      <p className="mt-1.5 font-medium tabular-nums text-[var(--ww-accent)]">
        {mode === "daily"
          ? `${item.dailyAvgKwh} kWh/day`
          : formatKwh(item.totalKwh)}
      </p>
      <p className="tabular-nums text-[var(--ww-text-muted)]">
        {mode === "daily"
          ? `Total: ${formatKwh(item.totalKwh)}`
          : `Daily avg: ${item.dailyAvgKwh} kWh/day`}
      </p>
    </div>
  );
}

function ExpenseTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] p-3 text-xs shadow-lg">
      <p className="font-semibold text-[var(--ww-text)]">{item.providerName}</p>
      <p className="text-[var(--ww-text-muted)]">
        {item.startDate} → {item.endDate} ({item.days} days)
      </p>
      <p className="mt-1.5 font-medium tabular-nums text-[var(--ww-accent-secondary)]">
        {formatCurrency(item.totalAmount, item.currency)}
      </p>
      <p className="tabular-nums text-[var(--ww-text-muted)]">
        Daily avg: {formatCurrency(item.dailyAvgAmount, item.currency)}/day
      </p>
    </div>
  );
}

export function ConsumptionTrendChart({
  series,
  rangeLabel,
  loading = false,
  error = null,
  onRetry,
}: {
  series: AnalyticsSeriesPoint[];
  rangeLabel: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}) {
  const [mode, setMode] = React.useState<"daily" | "total">("daily");

  const summary =
    series.length === 0
      ? "No verified electricity bills recorded in the selected range."
      : `Showing ${series.length} verified ${series.length === 1 ? "period" : "periods"} plotted as ${
          mode === "daily" ? "daily average kWh/day" : "total kWh"
        }.`;

  return (
    <ChartPanel
      title="Consumption over time"
      unitLabel={mode === "daily" ? "kWh/day" : "kWh"}
      rangeLabel={rangeLabel}
      summary={summary}
      loading={loading}
      error={error}
      empty={series.length === 0}
      emptyTitle="No consumption history yet"
      emptyDescription="Add and verify bills to view daily normalized and total kWh trends."
      onRetry={onRetry}
      actions={
        <div
          className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--ww-bg)] p-0.5"
          role="group"
          aria-label="Consumption metric mode"
        >
          <Button
            type="button"
            variant={mode === "daily" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setMode("daily")}
          >
            kWh/day
          </Button>
          <Button
            type="button"
            variant={mode === "total" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setMode("total")}
          >
            Total kWh
          </Button>
        </div>
      }
    >
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart
            data={series}
            margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="wattwiseKwhFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#263449" />
            <XAxis
              dataKey="label"
              stroke="#94A3B8"
              fontSize={12}
              tickLine={false}
            />
            <YAxis
              stroke="#94A3B8"
              fontSize={12}
              tickLine={false}
              width={48}
            />
            <Tooltip content={<ConsumptionTooltip mode={mode} />} />
            <Area
              type="monotone"
              dataKey={mode === "daily" ? "dailyAvgKwh" : "totalKwh"}
              stroke="#38BDF8"
              strokeWidth={2}
              fill="url(#wattwiseKwhFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}

export function ExpenseTrendChart({
  series,
  currency,
  rangeLabel,
  loading = false,
  error = null,
  onRetry,
}: {
  series: AnalyticsSeriesPoint[];
  currency: string | null;
  rangeLabel: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}) {
  const filteredSeries = React.useMemo(
    () =>
      currency ? series.filter((item) => item.currency === currency) : series,
    [series, currency],
  );

  const displayCurrency = currency ?? "Currency";
  const summary =
    filteredSeries.length === 0
      ? "No verified bills in this currency for the selected range."
      : `Showing ${filteredSeries.length} verified ${filteredSeries.length === 1 ? "bill" : "bills"} in ${displayCurrency}.`;

  return (
    <ChartPanel
      title="Expenses over time"
      unitLabel={displayCurrency}
      rangeLabel={rangeLabel}
      summary={summary}
      loading={loading}
      error={error}
      empty={filteredSeries.length === 0}
      emptyTitle="No expense history yet"
      emptyDescription="Actual billed amounts appear here once bills are verified."
      onRetry={onRetry}
    >
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={filteredSeries}
            margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#263449" />
            <XAxis
              dataKey="label"
              stroke="#94A3B8"
              fontSize={12}
              tickLine={false}
            />
            <YAxis
              stroke="#94A3B8"
              fontSize={12}
              tickLine={false}
              width={56}
            />
            <Tooltip content={<ExpenseTooltip />} />
            <Bar
              dataKey="totalAmount"
              fill="#2DD4BF"
              radius={[6, 6, 0, 0]}
              maxBarSize={48}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartPanel>
  );
}
