import { buildSchema, graphql, parse, visit } from "graphql";
import { z } from "zod";
import { capitalInput, capitalVelocity, clearingVenues, sha256, venueAccess } from "./clearing";
const schema = buildSchema(`
  type Capital { exitNet: Float!, resolutionNet: Float!, holdApr: Float, reinvested: Float, advantage: Float }
  type Venue { id: String!, allowed: Boolean!, reason: String! }
  type Query {
    version: String!
    capital(shares: Float!, exitPrice: Float!, days: Float!, exitFees: Float!, settlementFees: Float!, alternativeApr: Float!): Capital!
    venues(category: String!): [Venue!]!
  }
`);
const requestSchema = z.object({ query: z.string().min(1).max(8000), variables: z.record(z.unknown()).optional(), operationName: z.string().max(80).optional() });
const authSchema = z.object({ organization_id: z.string().uuid(), scopes: z.array(z.string()) });
export async function developerGraphql(request: Request) {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  const fail = (message: string, status: number) => Response.json({ errors: [{ message }] }, { status, headers });
  const token = /^Bearer (pb_live_[a-f0-9]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return fail("Unauthorized", 401);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: auth, error } = await db.rpc("consume_developer_key", { _hash: await sha256(token) });
  if (error) return fail("Authorization temporarily unavailable", 503);
  if (auth && typeof auth === "object" && "error" in auth) return fail(auth.error === "rate_limited" ? "Request limit reached" : "Unauthorized", auth.error === "rate_limited" ? 429 : 401);
  const credentials = authSchema.safeParse(auth);
  if (!credentials.success) return fail("Unauthorized", 401);
  let body: z.infer<typeof requestSchema>;
  try {
    if (Number(request.headers.get("content-length") ?? 0) > 16384) return fail("Request too large", 413);
    const reader = request.body?.getReader();
    if (!reader) return fail("Request body required", 400);
    const chunks: Uint8Array[] = []; let length = 0;
    while (true) { const chunk = await reader.read(); if (chunk.done) break; length += chunk.value.byteLength; if (length > 16384) { await reader.cancel(); return fail("Request too large", 413); } chunks.push(chunk.value); }
    const bytes = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    body = requestSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
    const document = parse(body.query); let count = 0;
    visit(document, { Field() { count++; }, FragmentSpread() { throw new Error("Fragments not supported"); }, OperationDefinition(node) { if (node.operation !== "query") throw new Error("Read-only API"); } });
    if (count > 40) return fail("Query exceeds complexity limit", 400);
  } catch { return fail("Invalid or unsupported query", 400); }
  const scopes = credentials.data.scopes;
  const { data: profile, error: profileError } = await db.from("venue_jurisdiction_profiles").select("*").eq("organization_id", credentials.data.organization_id).maybeSingle();
  if (profileError) return fail("Eligibility temporarily unavailable", 503);
  const requireScope = (scope: string) => { if (!scopes.includes(scope)) throw new Error("Scope denied"); };
  const rootValue = {
    version: () => { requireScope("read:models"); return "polybase.v1"; },
    capital: (args: unknown) => { requireScope("read:models"); const parsed = capitalInput.safeParse(args); if (!parsed.success) throw new Error("Capital inputs out of range"); return capitalVelocity(parsed.data); },
    venues: (args: { category: string }) => {
      requireScope("simulate:sor");
      const category = z.string().trim().min(1).max(100).parse(args.category);
      return clearingVenues.map((id) => ({ id, ...venueAccess(profile, id, category) }));
    },
  };
  const result = await graphql({ schema, source: body.query, rootValue, variableValues: body.variables ?? {}, ...(body.operationName ? { operationName: body.operationName } : {}) });
  return Response.json(result, { headers });
}
