# Assessment 08: Third-Party Commerce Integrations & MCP Tool Calling

## Overview
This module implements resilient **Third-Party Commerce Integrations** (payment gateway intents, carrier shipping labels, and HMAC-signed webhooks) alongside a **Model Context Protocol (MCP) JSON-RPC 2.0 Tool Server** (`integrations_mcp/`) for **MarketSphere**.

## Architecture & Key Design Decisions
- **Resilient External Connectors (`commerceConnectors.js`):**
  - Enforces idempotency keys on payment intents and shipping label generation to prevent duplicate charges or shipments.
  - Verifies HMAC-SHA256 webhook signatures and deduplicates repeated webhook event IDs (`duplicateIgnored: true`).
  - Retries transient payment gateway failures and queues unrecoverable requests into `DEFERRED_RETRY_QUEUE` without dropping order state.
- **MCP Tool Registry & RBAC Execution (`mcpServer.js`):**
  - Exposes standard JSON-RPC 2.0 `tools/list` and `tools/call` methods.
  - Validates every tool call against strict `zod` schemas, enforces role-scoped tool allowlists (`customer`, `seller`, `admin`), and records structured audit trails.

## Verification & Automated Tests
```bash
cd integrations_mcp
npm install
npm test