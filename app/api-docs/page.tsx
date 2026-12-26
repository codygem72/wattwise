import { SwaggerExplorer } from "@/components/api-docs/swagger-explorer";
import { getOpenApiSpecification } from "@/lib/api/openapi";
import { getServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function ApiDocsPage() {
  let serverUrl = "/";
  try {
    serverUrl = getServerEnv().APP_URL;
  } catch {
    serverUrl = "/";
  }

  const spec = getOpenApiSpecification(serverUrl) as unknown as Parameters<
    typeof SwaggerExplorer
  >[0]["spec"];

  return (
    <main className="min-h-screen bg-[var(--ww-bg)] text-[var(--ww-text)]">
      <SwaggerExplorer spec={spec} />
    </main>
  );
}
