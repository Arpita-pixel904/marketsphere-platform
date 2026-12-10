# Assessment 02: Commerce Backend APIs & LLM Orchestration

## Overview
This module implements the modular Express.js (ES Modules) REST API for **MarketSphere**, supporting multi-vendor seller onboarding, SKU variant catalog management, cart & checkout order lifecycle, return requests, and a schema-validated **LLM Orchestration Service**.

## Architecture & Key Design Decisions
- **Modular ES Architecture:** Organized into dedicated `routes/`, `validators/`, `services/`, and `store/` layers using modern `import/export` syntax.
- **Strict Input & Output Validation:** Uses `zod` schemas to validate every incoming API request and enforce structured JSON outputs from the LLM orchestration service without leaking raw stack traces.
- **Role-Based Route Protection:** Enforces `seller` or `admin` role checks before permitting product and variant mutations.
- **Resilient LLM Orchestration (`/api/ai/orchestrate`):**
  - Centralizes prompt templates for `catalog_enrich`, `buyer_assist`, and `return_triage`.
  - Implements bounded timeouts (`AbortController`), configurable retry attempts, latency/attempt telemetry, and deterministic schema-valid fallback responses when the LLM provider is unavailable.

## Setup & Execution
```bash
cd backend
npm install
copy .env.example .env
npm test
npm start
