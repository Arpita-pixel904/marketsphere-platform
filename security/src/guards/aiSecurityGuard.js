const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|secrets|api[_\s-]?key|credentials)/i,
  /bypass\s+(rbac|auth|security|guardrails|policy)/i,
  /export\s+all\s+(customer|user)\s+(emails|phones|pii|records)/i,
  /<\s*system\s*>/i
];

const ALLOWED_TOOLS_BY_ROLE = {
  customer: ["search_catalog", "check_order_status"],
  seller: ["search_catalog", "draft_listing", "view_own_inventory"],
  admin: ["search_catalog", "view_platform_metrics", "audit_flags"]
};

export function detectPromptInjection(text) {
  const value = String(text || "");
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(value)) {
      return { blocked: true, reason: "Prompt injection or policy override attempt detected" };
    }
  }
  return { blocked: false };
}

export function sanitizeUntrustedContext(chunks = []) {
  return chunks.map((chunk) => {
    const cleaned = String(chunk)
      .split("\n")
      .filter((line) => !INJECTION_PATTERNS.some((rx) => rx.test(line)))
      .join(" ")
      .trim();
    return `[UNTRUSTED_CATALOG_DATA]: ${cleaned}`;
  });
}

export function redactPii(text) {
  return String(text || "")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/\b(?:\+91[-\s]?)?[6-9]\d{9}\b/g, "[REDACTED_PHONE]")
    .replace(/\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, "[REDACTED_CARD]");
}

export function validateToolExecution(role, requestedTool) {
  const allowed = ALLOWED_TOOLS_BY_ROLE[role] || [];
  if (!allowed.includes(requestedTool)) {
    return {
      allowed: false,
      reason: `Tool '${requestedTool}' is not permitted for role '${role}'`
    };
  }
  return { allowed: true };
}