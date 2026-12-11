import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/v1/graphql")({
  server: { handlers: {
    POST: async ({ request }) => { const { developerGraphql } = await import("@/lib/developer-api.server"); return developerGraphql(request); },
  } },
});
