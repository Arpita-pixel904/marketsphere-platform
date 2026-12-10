import crypto from "node:crypto";

const SECRET = process.env.AUTH_SECRET || "marketsphere-dev-signing-secret";

export function signSessionToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  const expectedSig = crypto.createHmac("sha256", SECRET).update(encoded).digest("base64url");
  if (sig !== expectedSig) return null;
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const user = verifySessionToken(token);

  if (!user || !user.userId || !user.role) {
    return res.status(401).json({ error: "Unauthorized: Valid Bearer session token required" });
  }

  req.user = user;
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden: Insufficient role privileges" });
    }
    return next();
  };
}

export function enforceSellerTenant(req, res, next) {
  const targetSellerId = req.params.sellerId || req.body?.sellerId;
  if (req.user.role === "admin") return next();
  if (req.user.role !== "seller" || req.user.sellerId !== targetSellerId) {
    return res.status(403).json({
      error: "Forbidden: Cross-seller tenant access denied"
    });
  }
  return next();
}