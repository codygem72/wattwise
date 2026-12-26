import { NextResponse, type NextRequest } from "next/server";
import { apiErrorResponse } from "@/lib/api/error";
import { recomputeAnomaliesForUser } from "@/lib/analytics/anomaly-service";
import { getAuthenticatedApiContext } from "@/lib/auth/session";
import { createManualBill, listBills } from "@/lib/billing/bill-service";
import {
  SAMPLE_DEMO_BILLS,
  SAMPLE_TARIFF_PRESETS,
} from "@/lib/demo/sample-presets";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  createTariffProfile,
  listTariffProfiles,
} from "@/lib/tariffs/tariff-service";

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedApiContext(request, {
    allowApiKey: false,
  });
  if (!auth.ok) {
    return auth.response;
  }

  const rate = checkRateLimit(`demo-seed:${auth.user.id}`, 10, 60_000);
  if (!rate.allowed) {
    return apiErrorResponse(
      "RATE_LIMITED",
      "Too many sample data requests. Please wait a moment.",
      429,
      {
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  try {
    const existingBills = await listBills(auth.supabase, auth.user.id, {
      page: 1,
      pageSize: 100,
    });
    const existingKeys = new Set(
      existingBills.bills.map(
        (b) =>
          `${b.provider_name}::${b.billing_period_start}::${b.billing_period_end}`,
      ),
    );

    let billsInserted = 0;
    for (const sample of SAMPLE_DEMO_BILLS) {
      const key = `${sample.provider_name}::${sample.billing_period_start}::${sample.billing_period_end}`;
      if (existingKeys.has(key)) {
        continue;
      }
      await createManualBill(auth.supabase, auth.user.id, {
        provider_name: sample.provider_name,
        billing_period_start: sample.billing_period_start,
        billing_period_end: sample.billing_period_end,
        units_consumed_kwh: sample.units_consumed_kwh,
        total_amount: sample.total_amount,
        currency: sample.currency,
        previous_meter_reading: sample.previous_meter_reading,
        current_meter_reading: sample.current_meter_reading,
        due_date: sample.due_date,
        notes: sample.notes,
      });
      billsInserted += 1;
    }

    if (billsInserted > 0) {
      await recomputeAnomaliesForUser(auth.supabase, auth.user.id).catch(
        () => undefined,
      );
    }

    const existingTariffs = await listTariffProfiles(auth.supabase, auth.user.id);
    let tariffCreated = false;
    if (existingTariffs.length === 0) {
      const firstTariff = SAMPLE_TARIFF_PRESETS[0];
      await createTariffProfile(auth.supabase, auth.user.id, {
        name: firstTariff.name,
        currency: firstTariff.currency,
        slab_mode: firstTariff.slab_mode,
        fixed_charge: Number(firstTariff.fixed_charge),
        additional_charge_flat: Number(firstTariff.additional_charge_flat),
        additional_charge_percent: Number(firstTariff.additional_charge_percent),
        is_default: true,
        slabs: firstTariff.slabs.map((s) => ({
          min_kwh: Number(s.min_kwh),
          max_kwh: s.max_kwh === "" ? null : Number(s.max_kwh),
          rate_per_kwh: Number(s.rate_per_kwh),
        })),
      });
      tariffCreated = true;
    }

    return NextResponse.json(
      {
        billsInserted,
        tariffCreated,
        message:
          billsInserted === 0 && !tariffCreated
            ? "Sample demo bills and tariff are already present in your account."
            : `Loaded ${billsInserted} sample bill(s)${tariffCreated ? " and 1 sample tariff profile" : ""}.`,
      },
      { status: 201 },
    );
  } catch {
    return apiErrorResponse(
      "DEMO_SEED_FAILED",
      "Unable to load sample data right now.",
      500,
    );
  }
}
