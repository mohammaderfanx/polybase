/** In-app limiter: spaces calls per bucket by a minimum gap (per server instance). Keeps venue APIs under their limits. */
const next = new Map<string, number>();
export async function throttle(bucket: string, minGapMs: number): Promise<void> {
  const now = Date.now();
  const at = Math.max(now, next.get(bucket) ?? 0);
  next.set(bucket, at + minGapMs);
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}
