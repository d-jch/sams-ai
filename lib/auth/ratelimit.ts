const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 10;

// ip:username → sorted list of attempt timestamps
const attempts = new Map<string, number[]>();

export function checkLoginRateLimit(
  ip: string | undefined,
  username: string,
): { allowed: boolean; retryAfterSeconds: number } {
  const key = `${ip ?? "unknown"}:${username}`;
  const now = Date.now();
  const windowStart = now - WINDOW_MS;

  const ts = (attempts.get(key) ?? []).filter((t) => t > windowStart);

  if (ts.length >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.ceil((ts[0] + WINDOW_MS - now) / 1000);
    attempts.set(key, ts);
    return { allowed: false, retryAfterSeconds };
  }

  ts.push(now);
  attempts.set(key, ts);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearLoginRateLimit(
  ip: string | undefined,
  username: string,
): void {
  attempts.delete(`${ip ?? "unknown"}:${username}`);
}
