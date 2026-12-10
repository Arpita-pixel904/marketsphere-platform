export function createRateLimiter({ windowMs = 60_000, maxRequests = 30 } = {}) {
  const hits = new Map();

  return function rateLimiter(req, res, next) {
    const clientKey = req.headers["x-client-id"] || req.ip || "anonymous";
    const now = Date.now();
    const record = hits.get(clientKey) || { count: 0, resetAt: now + windowMs };

    if (now > record.resetAt) {
      record.count = 0;
      record.resetAt = now + windowMs;
    }

    record.count += 1;
    hits.set(clientKey, record);

    if (record.count > maxRequests) {
      return res.status(429).json({
        error: "Rate limit exceeded. Try again later.",
        retryAfterMs: record.resetAt - now
      });
    }

    return next();
  };
}