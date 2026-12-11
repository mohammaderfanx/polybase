/** PolyBase v1 read-only client. Keep API keys in your own server-side secrets. */
export class PolyBase {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {
    if (!baseUrl.startsWith("https://") && !baseUrl.startsWith("http://localhost")) throw new Error("HTTPS required");
  }
  async query<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}/api/public/v1/graphql`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`PolyBase request failed (${response.status})`);
    const result = await response.json() as { data: T; errors?: { message: string }[] };
    if (result.errors?.length) throw new Error(result.errors.map((e) => e.message).join("; "));
    return result.data;
  }
}
