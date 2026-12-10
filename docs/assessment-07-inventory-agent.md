# Assessment 07: Inventory Reservation Engine & Stateful HITL Agent

## Overview
This module implements the concurrency-safe **Inventory Reservation Engine** (`inventory_engine/`) and a **Stateful Agentic Workflow** with Human-in-the-Loop (HITL) approval gates for high-impact commerce operations.

## Architecture & Key Design Decisions
- **Concurrency & Overselling Control (`reservationEngine.js`):**
  - Uses per-SKU promise mutex queues (`_withSkuLock`) so competing checkout requests serialize cleanly and never oversell available inventory.
  - Supports idempotency keys, TTL-based reservation expiration (`sweepExpired`), atomic stock commits, and manual releases.
- **Stateful Agentic Workflow & HITL (`agentWorkflow.js`):**
  - Persists explicit workflow states (`PLANNING` -> `VERIFYING_ELIGIBILITY` -> `AWAITING_HUMAN_APPROVAL` -> `EXECUTING_REFUND` -> `COMPLETED`).
  - Pauses high-value refund/restock actions (`>= $100`) until an authorized `admin` or `ops_manager` approves resumption.
  - Enforces a strict `maxSteps` execution budget so runaway loops fail safely.

## Verification & Automated Tests
```bash
cd inventory_engine
npm install
npm test