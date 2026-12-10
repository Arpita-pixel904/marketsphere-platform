# Assessment 04: Marketplace Security & AI Guardrails

## Overview
This module implements multi-layered application security for **MarketSphere**, enforcing HMAC-signed session authentication, role-based access control (RBAC), seller tenant isolation, sliding-window rate limiting, checkout idempotency protection, and **AI prompt-injection & PII guardrails**.

## Architecture & Key Design Decisions
- **Authentication & Seller Tenant Isolation (`authRbac.js`):** Verifies signed Bearer tokens, checks role permissions (`customer`, `seller`, `admin`), and blocks sellers from reading or mutating another seller's inventory records.
- **Abuse & Replay Protection (`rateLimiter.js` & `/api/secure-checkout`):** Enforces per-client sliding-window request throttling (`HTTP 429`) and rejects duplicate checkout idempotency keys (`HTTP 409`).
- **AI Security & Prompt-Injection Guardrails (`aiSecurityGuard.js`):**
  - Blocks direct instruction-override and secret-exfiltration prompts before model invocation.
  - Strips injected directives from untrusted catalog/seller documents prior to prompt assembly.
  - Enforces role-scoped tool allowlists so customers cannot invoke seller or admin tools.
  - Redacts emails, phone numbers, and card numbers from prompts and AI outputs.

## Verification & Automated Tests
```bash
cd security
npm install
npm test