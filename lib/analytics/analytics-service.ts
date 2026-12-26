import type { SupabaseClient } from "@supabase/supabase-js";
import {
  calculateAnalyticsReport,
  type AnalyticsReport,
} from "@/lib/analytics/consumption";
import { toFiniteNumber } from "@/lib/billing/money";
import {
  analyticsQuerySchema,
  resolveDateRangeFromPreset,
  type AnalyticsQueryInput,
} from "@/lib/validation/analytics";
import type { BillRow, Database } from "@/types/database";

export interface AnalyticsServiceResponse {
  report: AnalyticsReport;
  rangeLabel: string;
  appliedRange: {
    preset: AnalyticsQueryInput["preset"];
    from?: string;
    to?: string;
  };
}

function normalizeRow(row: BillRow): BillRow {
  return {
    ...row,
    units_consumed_kwh: toFiniteNumber(row.units_consumed_kwh),
    total_amount: toFiniteNumber(row.total_amount),
    previous_meter_reading:
      row.previous_meter_reading === null
        ? null
        : toFiniteNumber(row.previous_meter_reading),
    current_meter_reading:
      row.current_meter_reading === null
        ? null
        : toFiniteNumber(row.current_meter_reading),
  };
}

/**
 * Queries user-owned bills inside the requested date range and computes deterministic analytics.
 */
export async function getUserAnalyticsReport(
  supabase: SupabaseClient<Database>,
  userId: string,
  rawQuery: Partial<AnalyticsQueryInput> = {},
  preferredCurrency?: string | null,
): Promise<AnalyticsServiceResponse> {
  const parsed = analyticsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((i) => i.message).join("; "),
    );
  }

  const { preset, from, to, currency } = parsed.data;
  const resolved = resolveDateRangeFromPreset(preset, from, to);

  let query = supabase.from("bills").select("*").eq("user_id", userId);

  if (resolved.from) {
    query = query.gte("billing_period_end", resolved.from);
  }
  if (resolved.to) {
    query = query.lte("billing_period_start", resolved.to);
  }

  const { data, error } = await query
    .order("billing_period_end", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch analytics data: ${error.message}`);
  }

  const normalized = (data ?? []).map(normalizeRow);
  const report = calculateAnalyticsReport(normalized, {
    preferredCurrency,
    selectedCurrency: currency,
  });

  return {
    report,
    rangeLabel: resolved.label,
    appliedRange: {
      preset,
      from: resolved.from,
      to: resolved.to,
    },
  };
}
