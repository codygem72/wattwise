import { Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { EnergyRecommendation } from "@/lib/analytics/recommendations";

export function RecommendationsPanel({
  recommendations,
}: {
  recommendations: readonly EnergyRecommendation[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lightbulb
            className="h-4 w-4 text-[var(--ww-accent-secondary)]"
            aria-hidden="true"
          />
          Recommendations
        </CardTitle>
        <CardDescription>
          Whole-home recommendations grounded in your verified bills and
          configured tariffs (without appliance-level sensor claims).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            className="rounded-xl border border-[var(--border)] bg-[var(--ww-bg)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--ww-text)]">
                {rec.title}
              </h3>
              <Badge
                variant={rec.category === "data_informed" ? "info" : "neutral"}
              >
                {rec.category === "data_informed"
                  ? "Data-informed"
                  : "General guidance"}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ww-text-muted)]">
              {rec.description}
            </p>
            <p className="mt-2 text-[11px] text-[var(--ww-text-muted)]">
              Basis: {rec.basis}
            </p>
            {rec.savingsEstimate ? (
              <p className="mt-1.5 rounded-lg border border-[var(--ww-accent)]/30 bg-[var(--ww-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--ww-text)]">
                Estimated savings (if baseline restored): ~
                {rec.savingsEstimate.estimatedKwhSaved} kWh / 30 days ·{" "}
                {rec.savingsEstimate.assumptions}
              </p>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
