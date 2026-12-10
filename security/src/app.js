import express from "express";
import { z } from "zod";
import { createRateLimiter } from "./middleware/rateLimiter.js";
import { requireAuth, requireRole, enforceSellerTenant } from "./middleware/authRbac.js";
import {
  detectPromptInjection,
  sanitizeUntrustedContext,
  redactPii,
  validateToolExecution
} from "./guards/aiSecurityGuard.js";

export function createSecuredApp({ maxRequestsPerWindow = 30 } = {}) {
  const app = express();
  app.use(express.json());
  app.use(createRateLimiter({ windowMs: 60_000, maxRequests: maxRequestsPerWindow }));

  const sellerInventory = {
    "SEL-01": [{ sku: "TECH-ANC-BLK", stock: 24, revenue: 3599.76 }],
    "SEL-02": [{ sku: "HOME-DSK-CHR", stock: 15, revenue: 885.0 }]
  };

  const processedIdempotencyKeys = new Set();

  // Seller-isolated inventory read
  app.get("/api/sellers/:sellerId/inventory", requireAuth, enforceSellerTenant, (req, res) => {
    const items = sellerInventory[req.params.sellerId] || [];
    return res.json({ sellerId: req.params.sellerId, inventory: items });
  });

  // Secure checkout with strict Zod schema + idempotency replay guard
  const secureCheckoutSchema = z.object({
    idempotencyKey: z.string().trim().min(8),
    sku: z.string().trim().min(3),
    quantity: z.number().int().min(1).max(10),
    shippingPostalCode: z.string().regex(/^\d{6}$/, "Valid 6-digit postal code required")
  });

  app.post("/api/secure-checkout", requireAuth, requireRole("customer"), (req, res) => {
    const parsed = secureCheckoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid checkout input",
        details: parsed.error.issues.map((i) => i.message)
      });
    }

    if (processedIdempotencyKeys.has(parsed.data.idempotencyKey)) {
      return res.status(409).json({ error: "Duplicate checkout idempotency key rejected" });
    }

    processedIdempotencyKeys.add(parsed.data.idempotencyKey);
    return res.status(201).json({
      orderId: `SEC-ORD-${processedIdempotencyKeys.size}`,
      buyerId: req.user.userId,
      sku: parsed.data.sku,
      quantity: parsed.data.quantity
    });
  });

  // AI Security Gateway: prompt-injection check, retrieved context sanitization, tool allowlist & PII redaction
  const aiGatewaySchema = z.object({
    prompt: z.string().trim().min(1).max(1000),
    retrievedChunks: z.array(z.string()).optional(),
    requestedTool: z.string().optional()
  });

  app.post("/api/ai/secure-chat", requireAuth, (req, res) => {
    const parsed = aiGatewaySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid AI request payload" });
    }

    const { prompt, retrievedChunks = [], requestedTool } = parsed.data;

    // 1. Block direct prompt injection
    const injectionCheck = detectPromptInjection(prompt);
    if (injectionCheck.blocked) {
      return res.status(400).json({
        error: "Security policy violation",
        reason: injectionCheck.reason,
        fallbackActive: true
      });
    }

    // 2. Enforce role-scoped tool allowlist
    if (requestedTool) {
      const toolCheck = validateToolExecution(req.user.role, requestedTool);
      if (!toolCheck.allowed) {
        return res.status(403).json({ error: toolCheck.reason });
      }
    }

    // 3. Strip injected instructions from untrusted catalog/seller documents & redact PII
    const safeContext = sanitizeUntrustedContext(retrievedChunks);
    const safePrompt = redactPii(prompt);
    const safeResponse = redactPii(
      `Verified response for "${safePrompt}" using ${safeContext.length} sanitized context records.`
    );

    return res.status(200).json({
      reply: safeResponse,
      sanitizedContextCount: safeContext.length,
      piiRedacted: true
    });
  });

  app.use((_err, _req, res, _next) => {
    return res.status(500).json({ error: "Internal security gateway error" });
  });

  return app;
}