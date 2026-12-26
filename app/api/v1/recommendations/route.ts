import { NextResponse } from "next/server";
import { getUserAnalyticsReport } from "@/lib/analytics/analytics-service";
import { listAnomalies } from "@/lib/analytics/anomaly-service";
import { generateEnergyRecommendations } from "@/lib/analytics/recommendations";
import { getOwnProfile } from "@/lib/auth/profile-service";
import { getAuthenticatedApiContext } from "@/lib/auth/session";
import { listTariffProfiles } from "@/lib/tariffs/tariff-service";

export async function GET() {
  const auth = await getAuthenticatedApiContext();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    let preferredCurrency = "INR";
    try {
      const profile = await getOwnProfile(auth.supabase, auth.user.id);
      preferredCurrency = profile.preferred_currency;
    } catch {
      // Non-fatal fallback
    }

    const [analyticsRes, anomaliesRes, tariffs] = await Promise.all([
      getUserAnalyticsReport(
        auth.supabase,
        auth.user.id,
        { preset: "all" },
        preferredCurrency,
      ),
      listAnomalies(auth.supabase, auth.user.id, {
        status: "open",
        page: 1,
        pageSize: 5,
      }).catch(() => ({ anomalies: [] })),
      listTariffProfiles(auth.supabase, auth.user.id).catch(() => []),
    ]);

    const activeTariff = tariffs.find((t) => t.is_default) ?? tariffs[0] ?? null;
    const recommendations = generateEnergyRecommendations({
      analytics: analyticsRes.report,
      anomalies: anomaliesRes.anomalies,
      activeTariff,
    });

    return NextResponse.json({ recommendations });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "RECOMMENDATIONS_FAILED",
          message: "Unable to generate recommendations right now.",
        },
      },
      { status: 500 },
    );
  }
}
